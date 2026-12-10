"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import {
  confirmarImportacao,
  previsualizarImportacao,
  type ResultadoPrevia,
} from "@/app/(painel)/importar/actions";
import {
  Aviso,
  CLASSE_BOTAO_PRIMARIO,
  CLASSE_BOTAO_SECUNDARIO,
  CLASSE_CARTAO,
} from "@/components/formulario";
import { IndicadorPassos } from "@/components/importar/indicador-passos";
import { PassoArquivo } from "@/components/importar/passo-arquivo";
import { PassoColunas } from "@/components/importar/passo-colunas";
import { PassoPrevia } from "@/components/importar/passo-previa";
import { plural } from "@/components/importar/textos";
import { lerCsv } from "@/lib/shopee/csv";
import { CAMPOS_OBRIGATORIOS, type Mapeamento } from "@/lib/shopee/mapeamento";

export type PreviaOk = Extract<ResultadoPrevia, { ok: true }>;
type Confirmado = { novos: number; atualizados: number; ignoradas: number; iguais: number };
type Passo = 1 | 2 | 3 | "pronto";

const LIMITE_BYTES = 5 * 1024 * 1024;
const MENSAGEM_INESPERADA =
  "Não foi possível falar com o servidor. Verifique a internet e tente de novo.";

/** Mesmo teste do servidor, para avisar na hora (o servidor confere de novo). */
function problemaNoArquivo(f: File): string | null {
  if (/\.(xlsx?|ods)$/i.test(f.name)) {
    return "Salve a planilha como CSV (Arquivo → Salvar como → CSV) e envie de novo";
  }
  if (!/\.csv$/i.test(f.name)) return "Envie um arquivo com a extensão .csv";
  if (f.size > LIMITE_BYTES) return "Arquivo maior que 5 MB";
  return null;
}

/** Valores da 1ª linha de dados, por nome de coluna (só para mostrar exemplos). */
async function lerPrimeiraLinha(f: File): Promise<Record<string, string>> {
  const bytes = new Uint8Array(await f.arrayBuffer());
  let texto: string;
  try {
    texto = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    texto = new TextDecoder("windows-1252").decode(bytes);
  }
  const { cabecalhos, linhas } = lerCsv(texto);
  const primeira = linhas[0] ?? [];
  return Object.fromEntries(cabecalhos.map((c, i) => [c, primeira[i] ?? ""]));
}

function mesmoMapeamento(a: Mapeamento, b: Mapeamento): boolean {
  const chaves = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Mapeamento>;
  for (const k of chaves) if ((a[k] ?? "") !== (b[k] ?? "")) return false;
  return true;
}

function formulario(arquivo: File, mapeamento?: Mapeamento): FormData {
  const form = new FormData();
  form.set("arquivo", arquivo);
  if (mapeamento) form.set("mapeamento", JSON.stringify(mapeamento));
  return form;
}

/** Os 3 passos: enviar o CSV, conferir as colunas, ver a prévia e confirmar. */
export function Importador() {
  const id = useId();
  const [passo, setPasso] = useState<Passo>(1);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [primeiraLinha, setPrimeiraLinha] = useState<Record<string, string>>({});
  const [resultado, setResultado] = useState<PreviaOk | null>(null);
  const [mapeamento, setMapeamento] = useState<Mapeamento>({});
  const [erro, setErro] = useState<string | null>(null);
  const [confirmado, setConfirmado] = useState<Confirmado | null>(null);
  const [ocupado, iniciar] = useTransition();
  // Muda a cada erro de validação no passo 2: leva o foco ao 1º campo inválido
  const [focarInvalido, setFocarInvalido] = useState(0);
  const [tarefa, setTarefa] = useState<"lendo" | "previa" | "confirmando" | null>(null);

  // Ao trocar de passo, o foco vai para o título do passo novo
  const titulo = useRef<HTMLHeadingElement>(null);
  const primeiraVez = useRef(true);
  useEffect(() => {
    if (primeiraVez.current) {
      primeiraVez.current = false;
      return;
    }
    titulo.current?.focus();
  }, [passo]);

  function executar(qual: NonNullable<typeof tarefa>, fn: () => Promise<void>) {
    setErro(null);
    setTarefa(qual);
    iniciar(async () => {
      try {
        await fn();
      } catch (e) {
        // Sessão vencida: a action chama redirect("/login"), que chega aqui como
        // erro. Ele precisa seguir para o Next fazer a navegação.
        unstable_rethrow(e);
        setErro(MENSAGEM_INESPERADA);
      } finally {
        setTarefa(null);
      }
    });
  }

  function escolherArquivo(f: File) {
    const problema = problemaNoArquivo(f);
    if (problema) {
      setErro(problema);
      return;
    }
    executar("lendo", async () => {
      const [r, linha] = await Promise.all([
        previsualizarImportacao(formulario(f)),
        lerPrimeiraLinha(f).catch(() => ({})),
      ]);
      if (!r.ok) {
        setErro(r.erro);
        return;
      }
      setArquivo(f);
      setPrimeiraLinha(linha);
      setResultado(r);
      setMapeamento(r.mapeamento);
      setPasso(2);
    });
  }

  function verPrevia() {
    if (!arquivo || !resultado) return;
    const faltam = CAMPOS_OBRIGATORIOS.filter((c) => !mapeamento[c]);
    const usadas = Object.values(mapeamento).filter(Boolean);
    if (faltam.length || new Set(usadas).size !== usadas.length) {
      setErro("Corrija os campos marcados em vermelho antes de continuar.");
      setFocarInvalido((n) => n + 1);
      return;
    }
    if (resultado.previa && mesmoMapeamento(mapeamento, resultado.mapeamento)) {
      setErro(null);
      setPasso(3);
      return;
    }
    executar("previa", async () => {
      const r = await previsualizarImportacao(formulario(arquivo, mapeamento));
      if (!r.ok) {
        setErro(r.erro);
        return;
      }
      setResultado(r);
      setMapeamento(r.mapeamento);
      if (r.previa) setPasso(3);
      else {
        setErro("Ainda faltam colunas obrigatórias. Escolha uma coluna para cada campo marcado.");
        setFocarInvalido((n) => n + 1);
      }
    });
  }

  function confirmar() {
    if (!arquivo || !resultado) return;
    executar("confirmando", async () => {
      const r = await confirmarImportacao(formulario(arquivo, resultado.mapeamento));
      if (!r.ok) {
        setErro(r.erro);
        return;
      }
      setConfirmado(r);
      setPasso("pronto");
    });
  }

  function recomecar() {
    setArquivo(null);
    setPrimeiraLinha({});
    setResultado(null);
    setMapeamento({});
    setConfirmado(null);
    setErro(null);
    setPasso(1);
  }

  const classeTitulo = "text-lg font-semibold outline-none";

  return (
    <section aria-labelledby={`${id}-titulo`} className={`${CLASSE_CARTAO} flex flex-col gap-6`}>
      <IndicadorPassos atual={passo === "pronto" ? 3 : passo} />

      {passo === 1 && (
        <PassoArquivo
          idTitulo={`${id}-titulo`}
          refTitulo={titulo}
          classeTitulo={classeTitulo}
          lendo={tarefa === "lendo"}
          desativado={ocupado}
          erro={erro}
          onArquivo={escolherArquivo}
        />
      )}

      {passo === 2 && resultado && arquivo && (
        <PassoColunas
          idTitulo={`${id}-titulo`}
          refTitulo={titulo}
          classeTitulo={classeTitulo}
          nomeArquivo={arquivo.name}
          resultado={resultado}
          primeiraLinha={primeiraLinha}
          mapeamento={mapeamento}
          onMudar={(campo, coluna) =>
            setMapeamento((m) => {
              const novo = { ...m };
              if (coluna) novo[campo] = coluna;
              else delete novo[campo];
              return novo;
            })
          }
          erro={erro}
          focarInvalido={focarInvalido}
          carregando={tarefa === "previa"}
          desativado={ocupado}
          onVoltar={recomecar}
          onContinuar={verPrevia}
        />
      )}

      {passo === 3 && resultado?.previa && (
        <PassoPrevia
          idTitulo={`${id}-titulo`}
          refTitulo={titulo}
          classeTitulo={classeTitulo}
          resultado={resultado}
          previa={resultado.previa}
          erro={erro}
          confirmando={tarefa === "confirmando"}
          desativado={ocupado}
          onVoltar={() => {
            setErro(null);
            setPasso(2);
          }}
          onConfirmar={confirmar}
        />
      )}

      {passo === "pronto" && confirmado && (
        <div className="flex flex-col gap-4">
          <h2 id={`${id}-titulo`} ref={titulo} tabIndex={-1} className={classeTitulo}>
            Importação concluída
          </h2>
          <Aviso tipo="sucesso">
            {plural(confirmado.novos, "pedido novo entrou", "pedidos novos entraram")} no
            painel e {plural(confirmado.atualizados, "pedido foi atualizado", "pedidos foram atualizados")}.
            {confirmado.iguais > 0 &&
              ` ${plural(confirmado.iguais, "pedido já estava igual", "pedidos já estavam iguais")}.`}
            {confirmado.ignoradas > 0 &&
              ` Linhas que ficaram de fora: ${confirmado.ignoradas.toLocaleString("pt-BR")} (as que tinham problema e as outras linhas dos mesmos pedidos). Corrija a planilha e importe de novo para trazer esses pedidos.`}
          </Aviso>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/vendas" className={CLASSE_BOTAO_SECUNDARIO}>
              Ver vendas
            </Link>
            <button type="button" onClick={recomecar} className={CLASSE_BOTAO_PRIMARIO}>
              Importar outro arquivo
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
