// Configurações do painel: formato gravado em `configuracoes(chave, valor jsonb)`,
// leitura para a tela e validação do formulário. A gravação fica em
// src/app/(painel)/configuracoes/actions.ts.
//
// Formato de cada chave (valor jsonb):
//   imposto_percentual           número de 0 a 100 (percentual, até 2 casas): 6.5 = 6,5%
//   custo_fixo_mensal            número >= 0 em REAIS, até 2 casas (como o seed): 1200.5
//   aliquotas_shopee             {"comissao": %, "servico": %, "transacao": %}, cada um de 0 a 100
//   metas                        objeto com chaves opcionais; ausente = sem meta:
//                                  "faturamento_mensal" (reais), "lucro_mensal" (reais),
//                                  "margem_percentual" (0 a 100)
//   modo_producao_mercado_livre  "nativo_fornecedor" (travado no banco; o app só lê)
//
// Dinheiro vira centavos inteiros ao sair daqui, como no resto do app.
import { z } from "zod";
import {
  centavosParaReais,
  parseValorBR,
  reaisParaCentavos,
} from "@/lib/catalogo/dinheiro";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export type Configuracoes = {
  impostoPercentual: number | null;
  custoFixoMensalCentavos: number | null;
  modoProducaoMercadoLivre: string | null;
  aliquotasShopee: {
    comissao: number | null;
    servico: number | null;
    transacao: number | null;
  };
  metas: {
    faturamentoMensalCentavos: number | null;
    lucroMensalCentavos: number | null;
    margemPercentual: number | null;
  };
};

export type MembroLista = { email: string; nome: string };

/** Nomes dos campos do formulário de Configurações. */
export type CampoConfiguracao =
  | "imposto_percentual"
  | "custo_fixo_mensal"
  | "shopee_comissao"
  | "shopee_servico"
  | "shopee_transacao"
  | "meta_faturamento"
  | "meta_lucro"
  | "meta_margem";

export type ValoresGravados = {
  imposto_percentual: number;
  custo_fixo_mensal: number;
  aliquotas_shopee: { comissao: number; servico: number; transacao: number };
  metas: {
    faturamento_mensal?: number;
    lucro_mensal?: number;
    margem_percentual?: number;
  };
};

export type ResultadoConfiguracoes =
  | { ok: true }
  | { ok: false; erro: string; campo?: CampoConfiguracao };

type Leitura<T> =
  | { ok: true; dados: T }
  | { ok: false; erro: string; campo: CampoConfiguracao };

const MENSAGEM_DINHEIRO = "Valor inválido. Use o formato 1.234,56";

// ---------------------------------------------------------------------------
// Formulário -> valores gravados
// ---------------------------------------------------------------------------

/** "6,5" ou "6,5%" -> 6.5; null se não for um percentual de 0 a 100. */
function lerPercentual(texto: string): number | null {
  // parseValorBR conta em centésimos, então não há erro de ponto flutuante
  const centesimos = parseValorBR(texto.replace(/%\s*$/, "").trim());
  if (centesimos === null || centesimos > 100_00) return null;
  return centesimos / 100;
}

/** Lê os campos, para no primeiro erro e diz em qual campo ele está. */
export function lerFormularioConfiguracoes(
  form: FormData,
): Leitura<ValoresGravados> {
  let erro: { erro: string; campo: CampoConfiguracao } | null = null;

  const texto = (campo: CampoConfiguracao) => {
    const valor = form.get(campo);
    return typeof valor === "string" ? valor.trim() : "";
  };

  function percentual(
    campo: CampoConfiguracao,
    nome: string,
    obrigatorio: string | null,
  ): number | undefined {
    if (erro) return undefined;
    const lido = texto(campo);
    if (!lido) {
      if (obrigatorio) erro = { erro: obrigatorio, campo };
      return undefined;
    }
    const valor = lerPercentual(lido);
    if (valor === null) {
      erro = { erro: `${nome} precisa estar entre 0 e 100%`, campo };
      return undefined;
    }
    return valor;
  }

  function reais(
    campo: CampoConfiguracao,
    obrigatorio: string | null,
  ): number | undefined {
    if (erro) return undefined;
    const lido = texto(campo);
    if (!lido) {
      if (obrigatorio) erro = { erro: obrigatorio, campo };
      return undefined;
    }
    const centavos = parseValorBR(lido);
    if (centavos === null) {
      erro = { erro: MENSAGEM_DINHEIRO, campo };
      return undefined;
    }
    return centavosParaReais(centavos);
  }

  const imposto = percentual(
    "imposto_percentual",
    "O imposto",
    "Informe o imposto (use 0 se não houver)",
  );
  const custoFixo = reais(
    "custo_fixo_mensal",
    "Informe o custo fixo (use 0 se não houver)",
  );
  const comissao = percentual(
    "shopee_comissao",
    "A comissão",
    "Informe a comissão da Shopee (use 0 se não souber)",
  );
  const servico = percentual(
    "shopee_servico",
    "A taxa de serviço",
    "Informe a taxa de serviço da Shopee (use 0 se não houver)",
  );
  const transacao = percentual(
    "shopee_transacao",
    "A taxa de transação",
    "Informe a taxa de transação da Shopee (use 0 se não houver)",
  );
  const faturamento = reais("meta_faturamento", null);
  const lucro = reais("meta_lucro", null);
  const margem = percentual("meta_margem", "A meta de margem", null);

  if (erro) return { ok: false, ...(erro as { erro: string; campo: CampoConfiguracao }) };

  return {
    ok: true,
    dados: {
      imposto_percentual: imposto!,
      custo_fixo_mensal: custoFixo!,
      aliquotas_shopee: {
        comissao: comissao!,
        servico: servico!,
        transacao: transacao!,
      },
      metas: {
        ...(faturamento !== undefined && { faturamento_mensal: faturamento }),
        ...(lucro !== undefined && { lucro_mensal: lucro }),
        ...(margem !== undefined && { margem_percentual: margem }),
      },
    },
  };
}

// ---------------------------------------------------------------------------
// Banco -> tela
// ---------------------------------------------------------------------------

const percentualGravado = z.number().min(0).max(100);
const reaisGravados = z.number().min(0);

/** Valor fora do formato vira null (campo vazio na tela), nunca zero. */
function ou<T>(esquema: z.ZodType<T>, valor: unknown): T | null {
  const lido = esquema.safeParse(valor);
  return lido.success ? lido.data : null;
}

function centavos(reais: number | null): number | null {
  return reais === null ? null : reaisParaCentavos(reais);
}

function falhaDeLeitura(mensagem: string, erro: unknown): never {
  console.error("Falha ao ler as configurações:", erro);
  throw new Error(mensagem);
}

/** Quem chama deve ter passado por exigirMembro(). */
export async function lerConfiguracoes(): Promise<Configuracoes> {
  const supabase = await criarClienteServidor();
  // Poucas linhas (uma por chave): sem risco do limite de 1000.
  const { data, error } = await supabase
    .from("configuracoes")
    .select("chave, valor")
    .order("chave");
  if (error) {
    falhaDeLeitura("Não foi possível carregar as configurações. Tente de novo.", error);
  }

  const valores = new Map<string, unknown>(
    (data ?? []).map((linha: { chave: string; valor: unknown }) => [
      linha.chave,
      linha.valor,
    ]),
  );
  const objeto = (chave: string) => {
    const valor = valores.get(chave);
    return valor && typeof valor === "object" && !Array.isArray(valor)
      ? (valor as Record<string, unknown>)
      : {};
  };
  const shopee = objeto("aliquotas_shopee");
  const metas = objeto("metas");

  return {
    impostoPercentual: ou(percentualGravado, valores.get("imposto_percentual")),
    custoFixoMensalCentavos: centavos(
      ou(reaisGravados, valores.get("custo_fixo_mensal")),
    ),
    modoProducaoMercadoLivre: ou(
      z.string(),
      valores.get("modo_producao_mercado_livre"),
    ),
    aliquotasShopee: {
      comissao: ou(percentualGravado, shopee.comissao),
      servico: ou(percentualGravado, shopee.servico),
      transacao: ou(percentualGravado, shopee.transacao),
    },
    metas: {
      faturamentoMensalCentavos: centavos(
        ou(reaisGravados, metas.faturamento_mensal),
      ),
      lucroMensalCentavos: centavos(ou(reaisGravados, metas.lucro_mensal)),
      margemPercentual: ou(percentualGravado, metas.margem_percentual),
    },
  };
}

/** Membros do painel (só leitura). Quem chama deve ter passado por exigirMembro(). */
export async function listarMembros(): Promise<MembroLista[]> {
  const supabase = await criarClienteServidor();
  // Dois sócios: muito abaixo do limite de 1000 linhas.
  const { data, error } = await supabase
    .from("membros")
    .select("email, nome")
    .order("nome")
    .order("email");
  if (error) {
    falhaDeLeitura("Não foi possível carregar os membros. Tente de novo.", error);
  }
  return (data ?? []) as MembroLista[];
}
