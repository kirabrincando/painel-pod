import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CLASSE_CARTAO } from "@/components/formulario";
import {
  SeloCanal,
  SeloCustoIncompleto,
  SeloEstimado,
  SeloSemCusto,
  SeloSemFornecedor,
  SeloSemVinculo,
  SeloStatusFornecedor,
  SeloStatusPedido,
} from "@/components/produtos/selos";
import { ContaLucro } from "@/components/vendas/conta-lucro";
import {
  brlComSinal,
  formatarDataHora,
  formatarInteiro,
} from "@/components/visao-geral/formato";
import { exigirMembro } from "@/lib/auth/membro";
import { carregarDetalheVenda } from "@/lib/painel/vendas";

export const metadata: Metadata = { title: "Venda · Painel POD" };

export default async function VendaPage({ params }: PageProps<"/vendas/[id]">) {
  await exigirMembro();
  const { id } = await params;
  // null = ID inválido ou pedido inexistente; erro de leitura lança.
  const venda = await carregarDetalheVenda(id);
  if (!venda) notFound();

  const temEstorno = venda.contas.length > 1;
  const lucro = venda.lucroTotalCentavos;

  return (
    <>
      <Link
        href="/vendas"
        className="-ml-1 mb-2 inline-flex min-h-11 items-center gap-1 rounded-padrao px-1 text-sm font-medium text-texto-suave transition-colors duration-150 hover:text-texto"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          focusable="false"
          className="size-4"
        >
          <path d="m15 18-6-6 6-6" />
        </svg>
        Vendas
      </Link>

      <header className="mb-6 lg:mb-8">
        <h1 className="text-2xl font-semibold tracking-tight break-all">
          Pedido {venda.idExterno}
        </h1>
        <p className="mt-1 text-sm text-texto-suave">
          Vendido em {formatarDataHora(venda.dataVenda)}
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <SeloCanal canal={venda.canal} />
          <SeloStatusPedido status={venda.status} />
          {venda.statusFornecedor ? (
            <SeloStatusFornecedor status={venda.statusFornecedor} />
          ) : venda.horasSemFornecedor !== null ? (
            <SeloSemFornecedor horas={venda.horasSemFornecedor} />
          ) : null}
          {venda.custoIncompleto && <SeloCustoIncompleto />}
          {venda.estimado && <SeloEstimado />}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="flex flex-col gap-6">
          <section aria-labelledby="titulo-lucro" className={CLASSE_CARTAO}>
            <h2 id="titulo-lucro" className="text-sm font-medium text-texto-suave">
              Lucro deste pedido
            </h2>
            <p
              className={`mt-1 text-3xl font-semibold tracking-tight tabular-nums ${
                lucro === null ? "text-texto-suave" : lucro < 0 ? "text-perigo" : ""
              }`}
            >
              {lucro === null ? "—" : brlComSinal(lucro)}
            </p>
            <p className="mt-1 text-sm text-texto-suave">
              {lucro === null
                ? venda.contas.length === 0
                  ? "Este pedido não entra no lucro."
                  : "Não dá para calcular: falta o custo de algum item."
                : temEstorno
                  ? "Soma da venda e do estorno, abaixo."
                  : lucro < 0
                    ? "Prejuízo nesta venda. Veja a conta abaixo."
                    : "Veja abaixo de onde saiu cada real."}
            </p>
          </section>

          {venda.avisos.length > 0 && (
            <section
              aria-labelledby="titulo-avisos"
              className="rounded-padrao border border-alerta p-4 text-alerta sm:p-6"
            >
              <h2 id="titulo-avisos" className="text-base font-semibold">
                Atenção
              </h2>
              <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-base">
                {venda.avisos.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </section>
          )}

          {venda.contas.length > 0 && (
            <section aria-labelledby="titulo-conta" className="flex flex-col gap-4">
              <h2 id="titulo-conta" className="text-lg font-semibold">
                A conta do lucro
              </h2>
              {venda.contas.map((c) => (
                <ContaLucro
                  key={`${c.tipo}-${c.dia}`}
                  conta={c}
                  impostoPercentual={venda.impostoPercentual}
                />
              ))}
              {temEstorno && (
                <p className="flex items-baseline justify-between gap-3 rounded-padrao border border-borda bg-superficie px-4 py-3 font-semibold shadow-padrao sm:px-6">
                  <span>Lucro final do pedido</span>
                  <span
                    className={`text-lg tabular-nums ${
                      lucro === null ? "text-texto-suave" : lucro < 0 ? "text-perigo" : ""
                    }`}
                  >
                    {lucro === null ? "—" : brlComSinal(lucro)}
                  </span>
                </p>
              )}
            </section>
          )}
        </div>

        <section aria-labelledby="titulo-itens" className={CLASSE_CARTAO}>
          <h2 id="titulo-itens" className="text-lg font-semibold">
            Itens
          </h2>
          {venda.descontoCentavos > 0 && (
            <p className="mt-1 text-sm text-texto-suave">
              Desconto dado pelo vendedor: {brlComSinal(venda.descontoCentavos)}
            </p>
          )}
          <ul className="mt-3 flex flex-col divide-y divide-borda/70">
            {venda.itens.map((item, n) => (
              <li key={`${item.chaveExterna}-${n}`} className="py-3 first:pt-0 last:pb-0">
                <p className="text-base font-medium break-words">{item.titulo}</p>
                <p className="mt-1 text-sm text-texto-suave tabular-nums">
                  {formatarInteiro(item.quantidade)} ×{" "}
                  {brlComSinal(item.precoUnitarioCentavos)}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-texto-suave">
                  {item.variacaoId === null ? (
                    <>
                      <SeloSemVinculo />
                      <Link
                        href="/vendas"
                        className="font-medium text-primaria underline underline-offset-4"
                      >
                        Ligar ao catálogo
                      </Link>
                    </>
                  ) : item.custoUnitarioCentavos === null ? (
                    <SeloSemCusto />
                  ) : (
                    <span className="tabular-nums">
                      Custo: {brlComSinal(item.custoUnitarioCentavos)} cada
                    </span>
                  )}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
