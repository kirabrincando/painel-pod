"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type ReactNode } from "react";
import { salvarConfiguracoes } from "@/app/(painel)/configuracoes/actions";
import {
  Aviso,
  CLASSE_BOTAO_PRIMARIO,
  CLASSE_CAMPO,
  CLASSE_CARTAO,
  Campo,
  idsDescricao,
} from "@/components/formulario";
import { formatarBRL, parseValorBR } from "@/lib/catalogo/dinheiro";
import type {
  CampoConfiguracao,
  Configuracoes,
} from "@/lib/configuracoes/configuracoes";

const numeroBR = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const percentualBR = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 2,
});

/** Valor inicial dos campos: "1.200,50" e "6,5" (sem "R$ " nem "%"). */
function emTextoReais(centavos: number | null) {
  return centavos === null ? "" : numeroBR.format(centavos / 100);
}
function emTextoPercentual(valor: number | null) {
  return valor === null ? "" : percentualBR.format(valor);
}

type Iniciais = Record<CampoConfiguracao, string>;

function iniciais(c: Configuracoes): Iniciais {
  return {
    imposto_percentual: emTextoPercentual(c.impostoPercentual),
    custo_fixo_mensal: emTextoReais(c.custoFixoMensalCentavos),
    shopee_comissao: emTextoPercentual(c.aliquotasShopee.comissao),
    shopee_servico: emTextoPercentual(c.aliquotasShopee.servico),
    shopee_transacao: emTextoPercentual(c.aliquotasShopee.transacao),
    meta_faturamento: emTextoReais(c.metas.faturamentoMensalCentavos),
    meta_lucro: emTextoReais(c.metas.lucroMensalCentavos),
    meta_margem: emTextoPercentual(c.metas.margemPercentual),
  };
}

export function FormConfiguracoes({ configuracoes }: { configuracoes: Configuracoes }) {
  const id = useId();
  const router = useRouter();
  const [valores, setValores] = useState(() => iniciais(configuracoes));
  const [erro, setErro] = useState<{ erro: string; campo?: CampoConfiguracao } | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [salvando, iniciar] = useTransition();

  const erroDe = (campo: CampoConfiguracao) =>
    erro?.campo === campo ? erro.erro : null;

  function mudar(campo: CampoConfiguracao, valor: string) {
    setValores((atual) => ({ ...atual, [campo]: valor }));
    setSalvo(false);
    if (erro?.campo === campo) setErro(null);
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = new FormData(evento.currentTarget);
    setErro(null);
    setSalvo(false);
    iniciar(async () => {
      try {
        const resultado = await salvarConfiguracoes(form);
        if (!resultado.ok) {
          setErro(resultado);
          if (resultado.campo) {
            document.getElementById(`${id}-${resultado.campo}`)?.focus();
          }
          return;
        }
        setSalvo(true);
        router.refresh();
      } catch {
        setErro({ erro: "Não foi possível salvar. Verifique a internet e tente de novo." });
      }
    });
  }

  /** Campo de valor com o sinal (R$ ou %) fora do texto digitado. */
  function campo(
    nome: CampoConfiguracao,
    rotulo: string,
    tipo: "reais" | "percentual",
    opcoes: { dica?: string; opcional?: boolean; vazio?: string } = {},
  ) {
    const campoId = `${id}-${nome}`;
    const texto = valores[nome];
    let dica: ReactNode = opcoes.dica;
    if (tipo === "reais" && texto.trim()) {
      const centavos = parseValorBR(texto);
      // Confirmação: "38.500" é trinta e oito mil e quinhentos reais
      const confirmacao =
        centavos === null
          ? "Use vírgula nos centavos e ponto só no milhar. Ex.: 1.200,50"
          : `Vai ser salvo como ${formatarBRL(centavos)}.`;
      dica = opcoes.dica ? `${confirmacao} ${opcoes.dica}` : confirmacao;
    }
    const erroCampo = erroDe(nome);

    return (
      <Campo
        id={campoId}
        rotulo={rotulo}
        dica={dica && <span aria-live="polite">{dica}</span>}
        erro={erroCampo}
        opcional={opcoes.opcional}
      >
        <div className="relative">
          {tipo === "reais" && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base text-texto-suave"
            >
              R$
            </span>
          )}
          <input
            id={campoId}
            name={nome}
            value={texto}
            onChange={(e) => mudar(nome, e.target.value)}
            inputMode="decimal"
            autoComplete="off"
            placeholder={opcoes.vazio ?? (tipo === "reais" ? "0,00" : "0")}
            aria-invalid={erroCampo ? true : undefined}
            aria-describedby={idsDescricao(campoId, dica, erroCampo)}
            className={`${CLASSE_CAMPO} tabular-nums ${tipo === "reais" ? "pl-10" : "pr-9"}`}
          />
          {tipo === "percentual" && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-base text-texto-suave"
            >
              %
            </span>
          )}
        </div>
      </Campo>
    );
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-6">
      <Secao
        titulo="Imposto e custos fixos"
        descricao="O imposto entra no cálculo do lucro de cada venda. O custo fixo sai só do resultado do mês."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {campo("imposto_percentual", "Imposto sobre a venda", "percentual", {
            dica: "Use 0 enquanto não houver MEI ou empresa.",
          })}
          {campo("custo_fixo_mensal", "Custo fixo por mês", "reais", {
            dica: "Ex.: assinaturas, contador, internet. Use 0 se não houver.",
          })}
        </div>
      </Secao>

      <Secao
        titulo="Taxas da Shopee"
        descricao="Usadas só quando o arquivo da Shopee não trouxer as taxas. Nesses casos, o valor aparece marcado como estimado."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          {campo("shopee_comissao", "Comissão", "percentual")}
          {campo("shopee_servico", "Taxa de serviço", "percentual")}
          {campo("shopee_transacao", "Taxa de transação", "percentual")}
        </div>
      </Secao>

      <Secao
        titulo="Metas do mês"
        descricao="Deixe em branco a meta que não quiser acompanhar."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          {campo("meta_faturamento", "Faturamento", "reais", {
            opcional: true,
            vazio: "Sem meta",
          })}
          {campo("meta_lucro", "Lucro", "reais", { opcional: true, vazio: "Sem meta" })}
          {campo("meta_margem", "Margem", "percentual", {
            opcional: true,
            vazio: "Sem meta",
          })}
        </div>
      </Secao>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
        {erro && !erro.campo && <Aviso tipo="erro">{erro.erro}</Aviso>}
        {erro?.campo && (
          <p role="alert" className="text-sm text-perigo sm:mr-auto">
            Não foi salvo. Confira o campo marcado em vermelho.
          </p>
        )}
        {salvo && (
          <p role="status" className="flex items-center gap-1 text-sm text-sucesso">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              focusable="false"
              className="size-4"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
            Configurações salvas
          </p>
        )}
        <button
          type="submit"
          disabled={salvando}
          className={`${CLASSE_BOTAO_PRIMARIO} w-full sm:w-auto`}
        >
          {salvando ? "Salvando…" : "Salvar configurações"}
        </button>
      </div>
    </form>
  );
}

function Secao({
  titulo,
  descricao,
  children,
}: {
  titulo: string;
  descricao: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={CLASSE_CARTAO}>
      <h2 id={id} className="text-lg font-semibold">
        {titulo}
      </h2>
      <p className="mt-1 mb-4 text-sm text-texto-suave">{descricao}</p>
      {children}
    </section>
  );
}
