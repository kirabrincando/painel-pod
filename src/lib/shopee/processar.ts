// Núcleo das duas Server Actions da Shopee: lê o arquivo do formulário, monta
// o mapeamento, converte e compara com o que já está gravado. Quem chama deve
// ter passado por exigirMembro().
import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/lib/db/tipos";
import type { PedidoNormalizado } from "@/lib/pedidos/tipos";
import { converterLinhas, type Aliquotas, type ErroLinha } from "@/lib/shopee/converter";
import { lerCsv, type CsvLido } from "@/lib/shopee/csv";
import {
  buscarChavesVinculadas,
  buscarHashesExistentes,
  buscarImportacaoPorHash,
  lerMapeamentoSalvo,
} from "@/lib/shopee/importacoes";
import {
  CAMPOS_OBRIGATORIOS,
  TODOS_OS_CAMPOS,
  sugerirMapeamento,
  type CampoShopee,
  type Mapeamento,
} from "@/lib/shopee/mapeamento";
import { montarPrevia, type Previa } from "@/lib/shopee/previa";

export const LIMITE_BYTES = 5 * 1024 * 1024;

export const ERRO_TAMANHO = "Arquivo maior que 5 MB";
export const ERRO_PLANILHA =
  "Salve a planilha como CSV (Arquivo → Salvar como → CSV) e envie de novo";
const ERRO_SEM_ARQUIVO = "Escolha o arquivo CSV de pedidos da Shopee";
const ERRO_VAZIO = "O arquivo está vazio ou não tem pedidos";
const ERRO_MAPEAMENTO = "Mapeamento de colunas inválido";

type Cliente = SupabaseClient<Database>;

export type ResultadoPrevia =
  | {
      ok: true;
      nomeArquivo: string;
      cabecalhos: string[];
      /** Mapeamento em uso (campo -> nome da coluna do arquivo). */
      mapeamento: Mapeamento;
      /** Campos obrigatórios sem coluna: enquanto houver, nada é gravado. */
      faltantes: CampoShopee[];
      /** Valor da 1ª linha de dados em cada campo mapeado (para a tela mostrar). */
      exemplos: Partial<Record<CampoShopee, string>>;
      totalLinhas: number;
      /** null quando faltam colunas obrigatórias. */
      previa: Previa | null;
      erros: ErroLinha[];
      avisos: string[];
      /** Pedidos da prévia com taxa/frete estimados (selo "estimado"). */
      estimados: { taxa: number; frete: number };
      /** ISO da importação anterior do mesmo arquivo, ou null. */
      jaImportadoEm: string | null;
    }
  | { ok: false; erro: string };

export type ResultadoConfirmacao =
  | { ok: true; novos: number; atualizados: number; ignoradas: number; iguais: number }
  | { ok: false; erro: string };

const esquemaMapeamento = z.partialRecord(
  z.enum(TODOS_OS_CAMPOS as [CampoShopee, ...CampoShopee[]]),
  z.string().max(300),
);

export type ArquivoLido = {
  nome: string;
  hash: string;
  csv: CsvLido;
};

function decodificar(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // CSV salvo pelo Excel costuma vir em Windows-1252
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export async function lerArquivoDoFormulario(
  form: FormData,
): Promise<{ ok: true; arquivo: ArquivoLido } | { ok: false; erro: string }> {
  const f = form.get("arquivo");
  if (!(f instanceof File) || !f.name) return { ok: false, erro: ERRO_SEM_ARQUIVO };
  if (/\.xlsx?$/i.test(f.name) || /\.ods$/i.test(f.name)) return { ok: false, erro: ERRO_PLANILHA };
  if (!/\.csv$/i.test(f.name)) return { ok: false, erro: "Envie um arquivo com a extensão .csv" };
  if (f.size > LIMITE_BYTES) return { ok: false, erro: ERRO_TAMANHO };

  const bytes = new Uint8Array(await f.arrayBuffer());
  const csv = lerCsv(decodificar(bytes));
  if (csv.cabecalhos.length === 0 || csv.linhas.length === 0) {
    return { ok: false, erro: ERRO_VAZIO };
  }
  return {
    ok: true,
    arquivo: {
      nome: f.name.slice(0, 200),
      hash: createHash("sha256").update(bytes).digest("hex"),
      csv,
    },
  };
}

/** Mapeamento enviado pela tela (JSON) ou, sem ele, sugerido + o salvo. */
export async function resolverMapeamento(
  form: FormData,
  cabecalhos: string[],
  cliente: Cliente,
): Promise<{ ok: true; mapeamento: Mapeamento } | { ok: false; erro: string }> {
  const bruto = form.get("mapeamento");
  if (typeof bruto === "string" && bruto.trim()) {
    let json: unknown;
    try {
      json = JSON.parse(bruto);
    } catch {
      return { ok: false, erro: ERRO_MAPEAMENTO };
    }
    const lido = esquemaMapeamento.safeParse(json);
    if (!lido.success) return { ok: false, erro: ERRO_MAPEAMENTO };
    const mapeamento: Mapeamento = {};
    const usadas = new Set<string>();
    for (const campo of TODOS_OS_CAMPOS) {
      const coluna = lido.data[campo];
      if (coluna && cabecalhos.includes(coluna) && !usadas.has(coluna)) {
        mapeamento[campo] = coluna;
        usadas.add(coluna);
      }
    }
    return { ok: true, mapeamento };
  }
  return {
    ok: true,
    mapeamento: sugerirMapeamento(cabecalhos, await lerMapeamentoSalvo(cliente)),
  };
}

export function faltantesDe(m: Mapeamento): CampoShopee[] {
  return CAMPOS_OBRIGATORIOS.filter((c) => !m[c]);
}

export type Analise = {
  arquivo: ArquivoLido;
  mapeamento: Mapeamento;
  faltantes: CampoShopee[];
  pedidos: PedidoNormalizado[];
  erros: ErroLinha[];
  avisos: string[];
  existentes: Map<string, string>;
  vinculadas: Set<string>;
};

export async function analisar(
  form: FormData,
  cliente: Cliente,
  aliquotas: Aliquotas,
): Promise<{ ok: true; analise: Analise } | { ok: false; erro: string }> {
  const lido = await lerArquivoDoFormulario(form);
  if (!lido.ok) return lido;
  const { arquivo } = lido;

  const m = await resolverMapeamento(form, arquivo.csv.cabecalhos, cliente);
  if (!m.ok) return m;
  const faltantes = faltantesDe(m.mapeamento);

  if (faltantes.length) {
    return {
      ok: true,
      analise: {
        arquivo,
        mapeamento: m.mapeamento,
        faltantes,
        pedidos: [],
        erros: [],
        avisos: [...arquivo.csv.avisos],
        existentes: new Map(),
        vinculadas: new Set(),
      },
    };
  }

  const conv = converterLinhas({
    cabecalhos: arquivo.csv.cabecalhos,
    linhas: arquivo.csv.linhas,
    mapeamento: m.mapeamento,
    aliquotas,
    importacaoId: null,
  });
  const [existentes, vinculadas] = await Promise.all([
    buscarHashesExistentes(cliente, conv.pedidos.map((p) => p.idExterno)),
    buscarChavesVinculadas(cliente),
  ]);
  return {
    ok: true,
    analise: {
      arquivo,
      mapeamento: m.mapeamento,
      faltantes,
      pedidos: conv.pedidos,
      erros: conv.erros,
      avisos: [...arquivo.csv.avisos, ...conv.avisos],
      existentes,
      vinculadas,
    },
  };
}

function formatarDataBR(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  });
}

export async function montarResultadoPrevia(
  a: Analise,
  cliente: Cliente,
): Promise<ResultadoPrevia> {
  const jaImportadoEm = await buscarImportacaoPorHash(cliente, a.arquivo.hash);
  const avisos = [...a.avisos];
  if (jaImportadoEm) {
    avisos.unshift(`Este arquivo já foi importado em ${formatarDataBR(jaImportadoEm)}`);
  }
  const primeira = a.arquivo.csv.linhas[0] ?? [];
  const exemplos: Partial<Record<CampoShopee, string>> = {};
  for (const campo of TODOS_OS_CAMPOS) {
    const coluna = a.mapeamento[campo];
    const i = coluna ? a.arquivo.csv.cabecalhos.indexOf(coluna) : -1;
    if (i >= 0) exemplos[campo] = primeira[i] ?? "";
  }
  return {
    ok: true,
    nomeArquivo: a.arquivo.nome,
    cabecalhos: a.arquivo.csv.cabecalhos,
    mapeamento: a.mapeamento,
    faltantes: a.faltantes,
    exemplos,
    totalLinhas: a.arquivo.csv.linhas.length,
    previa: a.faltantes.length ? null : montarPrevia(a.pedidos, a.existentes, a.vinculadas),
    erros: a.erros,
    avisos,
    estimados: {
      taxa: a.pedidos.filter((p) => p.taxaEstimada).length,
      frete: a.pedidos.filter((p) => p.freteEstimado).length,
    },
    jaImportadoEm,
  };
}
