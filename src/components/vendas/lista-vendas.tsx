import Link from "next/link";
import {
  SeloCanal,
  SeloCustoIncompleto,
  SeloEstimado,
  SeloSemFornecedor,
  SeloStatusFornecedor,
  SeloStatusPedido,
} from "@/components/produtos/selos";
import {
  brlComSinal,
  formatarDataHora,
} from "@/components/visao-geral/formato";
import type { LinhaVenda } from "@/lib/painel/vendas";

/** Lucro do pedido: "—" quando não dá para saber (e o motivo vai no selo). */
function Lucro({ linha }: { linha: LinhaVenda }) {
  if (linha.lucroCentavos === null) {
    return (
      <span className="text-texto-suave">
        —
        <span className="sr-only">
          {linha.custoIncompleto ? " (falta custo)" : " (não entra no lucro)"}
        </span>
      </span>
    );
  }
  return (
    <span className={linha.lucroCentavos < 0 ? "text-perigo" : ""}>
      {brlComSinal(linha.lucroCentavos)}
    </span>
  );
}

function Selos({ linha }: { linha: LinhaVenda }) {
  const tem = linha.custoIncompleto || linha.estimado || linha.horasSemFornecedor !== null;
  if (!tem) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {linha.horasSemFornecedor !== null && (
        <SeloSemFornecedor horas={linha.horasSemFornecedor} />
      )}
      {linha.custoIncompleto && <SeloCustoIncompleto />}
      {linha.estimado && <SeloEstimado />}
    </span>
  );
}

function Fornecedor({ linha }: { linha: LinhaVenda }) {
  if (linha.statusFornecedor) return <SeloStatusFornecedor status={linha.statusFornecedor} />;
  return <span className="text-sm text-texto-suave">Sem pedido</span>;
}

/** Tabela no computador, cartões no celular. Cada venda abre o detalhe. */
export function ListaVendas({ linhas }: { linhas: LinhaVenda[] }) {
  return (
    <>
      <div className="hidden overflow-hidden rounded-padrao border border-borda bg-superficie shadow-padrao md:block">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">
            Vendas do período, da mais nova para a mais antiga
          </caption>
          <thead className="border-b border-borda bg-fundo/60">
            <tr className="text-sm text-texto-suave">
              <th scope="col" className="px-4 py-3 font-medium">Pedido</th>
              <th scope="col" className="px-4 py-3 font-medium">Status</th>
              <th scope="col" className="hidden px-4 py-3 font-medium lg:table-cell">
                Fornecedor
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Receita</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Lucro</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr
                key={l.id}
                className="border-b border-borda/70 align-top transition-colors duration-150 last:border-b-0 hover:bg-fundo/60"
              >
                <td className="px-4 py-3">
                  <Link
                    href={`/vendas/${l.id}`}
                    className="inline-flex min-h-6 font-medium break-all text-primaria underline underline-offset-4 hover:no-underline"
                  >
                    {l.idExterno}
                  </Link>
                  <span className="mt-1 flex flex-wrap items-center gap-2 text-sm text-texto-suave">
                    <SeloCanal canal={l.canal} />
                    {formatarDataHora(l.dataVenda)}
                  </span>
                  <span className="mt-2 block">
                    <Selos linha={l} />
                  </span>
                </td>
                <td className="px-4 py-3">
                  <SeloStatusPedido status={l.status} />
                </td>
                <td className="hidden px-4 py-3 lg:table-cell">
                  <Fornecedor linha={l} />
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {brlComSinal(l.receitaCentavos)}
                </td>
                <td className="px-4 py-3 text-right font-medium tabular-nums">
                  <Lucro linha={l} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-3 md:hidden">
        {linhas.map((l) => (
          <li key={l.id}>
            <Link
              href={`/vendas/${l.id}`}
              className="block rounded-padrao border border-borda bg-superficie p-4 shadow-padrao transition-colors duration-150 active:bg-fundo"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block text-base font-semibold break-all text-texto">
                    {l.idExterno}
                  </span>
                  <span className="mt-0.5 block text-sm text-texto-suave">
                    {formatarDataHora(l.dataVenda)}
                  </span>
                </span>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.75}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  focusable="false"
                  className="mt-0.5 size-5 shrink-0 text-texto-suave"
                >
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </span>
              <span className="mt-2 flex flex-wrap gap-1.5">
                <SeloCanal canal={l.canal} />
                <SeloStatusPedido status={l.status} />
                {l.statusFornecedor && <SeloStatusFornecedor status={l.statusFornecedor} />}
              </span>
              <span className="mt-2 block empty:hidden">
                <Selos linha={l} />
              </span>
              <span className="mt-3 grid grid-cols-2 gap-3 border-t border-borda/70 pt-3">
                <span>
                  <span className="block text-sm text-texto-suave">Receita</span>
                  <span className="block text-base tabular-nums">
                    {brlComSinal(l.receitaCentavos)}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block text-sm text-texto-suave">Lucro</span>
                  <span className="block text-base font-semibold tabular-nums">
                    <Lucro linha={l} />
                  </span>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
