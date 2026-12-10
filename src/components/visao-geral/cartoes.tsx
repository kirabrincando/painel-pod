import Link from "next/link";
import type { ReactNode } from "react";
import {
  brlComSinal,
  brlOuTraco,
  formatarInteiro,
  formatarPercentual,
  formatarVariacao,
  plural,
} from "@/components/visao-geral/formato";
import type { DadosVisaoGeral } from "@/lib/painel/visao-geral";

type Props = {
  dados: Pick<DadosVisaoGeral, "atual" | "variacao">;
  /** "os 30 dias anteriores", "o mês anterior"... */
  comparacao: string;
};

/**
 * Os 5 números do período, com a variação contra o período anterior.
 * O lucro vem primeiro e maior: é a pergunta que o painel responde.
 */
export function CartoesResumo({ dados, comparacao }: Props) {
  const { atual, variacao } = dados;

  return (
    <section aria-labelledby="titulo-numeros">
      <h2 id="titulo-numeros" className="sr-only">
        Números do período
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <Cartao
          destaque
          rotulo="Lucro"
          valor={brlComSinal(atual.lucroCentavos)}
          negativo={atual.lucroCentavos < 0}
          variacao={variacao.lucro}
          unidade="%"
          comparacao={comparacao}
          nota={
            atual.pedidosCustoIncompleto > 0 ? (
              <Link
                href="/vendas"
                className="font-medium text-alerta underline underline-offset-4"
              >
                {plural(
                  atual.pedidosCustoIncompleto,
                  "pedido sem custo ficou",
                  "pedidos sem custo ficaram",
                )}{" "}
                de fora
              </Link>
            ) : null
          }
        />
        <Cartao
          rotulo="Faturamento"
          valor={brlComSinal(atual.faturamentoCentavos)}
          variacao={variacao.faturamento}
          unidade="%"
          comparacao={comparacao}
        />
        <Cartao
          rotulo="Margem"
          valor={formatarPercentual(atual.margemPercentual)}
          negativo={(atual.margemPercentual ?? 0) < 0}
          variacao={variacao.margem}
          unidade="p.p."
          comparacao={comparacao}
        />
        <Cartao
          rotulo="Pedidos"
          valor={formatarInteiro(atual.pedidos)}
          variacao={variacao.pedidos}
          unidade="%"
          comparacao={comparacao}
        />
        <Cartao
          rotulo="Ticket médio"
          valor={brlOuTraco(atual.ticketMedioCentavos)}
          variacao={variacao.ticket}
          unidade="%"
          comparacao={comparacao}
        />
      </ul>
    </section>
  );
}

type PropsCartao = {
  rotulo: string;
  valor: string;
  negativo?: boolean;
  variacao: number | null;
  unidade: "%" | "p.p.";
  comparacao: string;
  destaque?: boolean;
  nota?: ReactNode;
};

function Cartao({
  rotulo,
  valor,
  negativo,
  variacao,
  unidade,
  comparacao,
  destaque,
  nota,
}: PropsCartao) {
  return (
    <li
      className={`@container flex min-w-0 flex-col rounded-padrao border border-borda bg-superficie p-4 shadow-padrao ${
        destaque ? "col-span-2 lg:col-span-1" : ""
      }`}
    >
      <p className="text-sm font-medium text-texto-suave">{rotulo}</p>
      <p
        // O número nunca quebra no meio: a fonte encolhe com a largura do cartão.
        className={`mt-1 leading-tight font-semibold tracking-tight whitespace-nowrap tabular-nums ${
          destaque
            ? "text-[clamp(1.25rem,13cqi,1.875rem)]"
            : "text-[clamp(1rem,14cqi,1.5rem)]"
        } ${negativo ? "text-perigo" : "text-texto"}`}
      >
        {valor}
      </p>
      <Variacao valor={variacao} unidade={unidade} comparacao={comparacao} />
      {nota && <p className="mt-2 text-sm">{nota}</p>}
    </li>
  );
}

/** Seta + número + contra o quê. Subir é bom em todos os 5 cartões. */
function Variacao({
  valor,
  unidade,
  comparacao,
}: {
  valor: number | null;
  unidade: "%" | "p.p.";
  comparacao: string;
}) {
  if (valor === null) {
    return (
      <p className="mt-auto pt-2 text-xs text-texto-suave">
        Sem base para comparar com {comparacao}
      </p>
    );
  }
  const cor =
    valor > 0 ? "text-sucesso" : valor < 0 ? "text-perigo" : "text-texto-suave";
  const leitura =
    valor > 0 ? "subiu" : valor < 0 ? "caiu" : "ficou igual";
  return (
    <p className="mt-auto flex flex-wrap items-center gap-x-1 pt-2 text-xs text-texto-suave">
      <span className={`inline-flex items-center gap-0.5 font-semibold ${cor}`}>
        <Seta direcao={valor > 0 ? "cima" : valor < 0 ? "baixo" : "igual"} />
        <span className="sr-only">{leitura} </span>
        {formatarVariacao(valor, unidade)}
      </span>
      <span>vs. {comparacao}</span>
    </p>
  );
}

function Seta({ direcao }: { direcao: "cima" | "baixo" | "igual" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="size-3.5"
    >
      {direcao === "cima" && <path d="M12 19V5M5 12l7-7 7 7" />}
      {direcao === "baixo" && <path d="M12 5v14M19 12l-7 7-7-7" />}
      {direcao === "igual" && <path d="M5 12h14" />}
    </svg>
  );
}
