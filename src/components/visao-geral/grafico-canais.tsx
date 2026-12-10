"use client";

import { useId, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import {
  CANAIS,
  CLASSE_COR_CANAL,
  NOME_CANAL,
  VAR_COR_CANAL,
  brlComSinal,
  formatarDia,
  formatarDiaCurto,
} from "@/components/visao-geral/formato";
import type { PontoDiario } from "@/lib/lucro/resumo";
import type { Canal } from "@/lib/pedidos/tipos";

type Linha = { dia: string } & Record<Canal, number>;

const compacto = new Intl.NumberFormat("pt-BR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** Eixo em reais arredondados: "R$ 0", "R$ 500", "R$ 1,2 mil". */
function rotuloEixo(centavos: number): string {
  const reais = centavos / 100;
  return reais < 1000 ? `R$ ${Math.round(reais)}` : `R$ ${compacto.format(reais)}`;
}

/**
 * Faturamento por dia, empilhado por canal. Ordem das camadas fixa (ML embaixo,
 * Shopee no meio, Loja em cima) e uma fresta da cor do cartão entre elas: no
 * tema claro o amarelo do ML e o laranja da Shopee quase se confundem para
 * quem tem daltonismo, então a Shopee leva também uma textura listrada, e a
 * legenda, a dica e a tabela dizem o nome de cada canal.
 */
export function GraficoCanais({ serie }: { serie: PontoDiario[] }) {
  const id = useId().replace(/:/g, "");
  const [verTabela, setVerTabela] = useState(false);

  const linhas: Linha[] = serie.map((p) => ({
    dia: p.dia,
    mercado_livre: p.porCanal.mercado_livre.faturamentoCentavos,
    shopee: p.porCanal.shopee.faturamentoCentavos,
    loja: p.porCanal.loja.faturamentoCentavos,
  }));
  const totais = Object.fromEntries(
    CANAIS.map((c) => [c, linhas.reduce((s, l) => s + l[c], 0)]),
  ) as Record<Canal, number>;
  const semVendas = CANAIS.every((c) => totais[c] === 0);
  const textura = `textura-shopee-${id}`;

  return (
    <section
      aria-labelledby={`${id}-titulo`}
      className="rounded-padrao border border-borda bg-superficie p-4 shadow-padrao sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 id={`${id}-titulo`} className="text-lg font-semibold">
            Faturamento por dia, por canal
          </h2>
          <p className="mt-1 text-sm text-texto-suave">
            Inclui pedidos sem custo cadastrado.
          </p>
        </div>
        {!semVendas && (
          <button
            type="button"
            onClick={() => setVerTabela((v) => !v)}
            aria-expanded={verTabela}
            aria-controls={`${id}-tabela`}
            className="inline-flex min-h-11 items-center rounded-padrao px-1 text-sm font-medium text-primaria underline-offset-4 hover:underline"
          >
            {verTabela ? "Ver gráfico" : "Ver em tabela"}
          </button>
        )}
      </div>

      {semVendas ? (
        <p className="mt-4 rounded-padrao border border-dashed border-borda px-4 py-10 text-center text-base text-texto-suave">
          Nenhuma venda neste período.
        </p>
      ) : (
        <>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2" aria-label="Total por canal">
            {CANAIS.map((c) => (
              <li key={c} className="flex items-center gap-2 text-sm">
                <Amostra canal={c} />
                <span className="text-texto-suave">{NOME_CANAL[c]}</span>
                <span className="font-medium tabular-nums">{brlComSinal(totais[c])}</span>
              </li>
            ))}
          </ul>

          {verTabela ? (
            <TabelaDias id={`${id}-tabela`} linhas={linhas} totais={totais} />
          ) : (
            <div
              id={`${id}-tabela`}
              className="mt-4 h-64"
              role="img"
              aria-label="Gráfico de faturamento por dia. Use “Ver em tabela” para ler os valores."
            >
              <BarChart
                responsive
                data={linhas}
                accessibilityLayer={false}
                margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
                barCategoryGap="20%"
                style={{ width: "100%", height: "100%" }}
              >
                <defs>
                  <pattern
                    id={textura}
                    width="6"
                    height="6"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(45)"
                  >
                    <rect width="6" height="6" fill="var(--canal-shopee)" />
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="6"
                      stroke="var(--cor-superficie)"
                      strokeWidth="2"
                      strokeOpacity="0.55"
                    />
                  </pattern>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--cor-borda)" strokeWidth={1} />
                <XAxis
                  dataKey="dia"
                  tickFormatter={formatarDiaCurto}
                  tickLine={false}
                  axisLine={{ stroke: "var(--cor-borda)" }}
                  tick={{ fill: "var(--cor-texto-suave)", fontSize: 12 }}
                  interval="preserveStartEnd"
                  minTickGap={16}
                />
                <YAxis
                  tickFormatter={rotuloEixo}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "var(--cor-texto-suave)", fontSize: 12 }}
                  width={64}
                  allowDecimals={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--cor-fundo)", opacity: 0.7 }}
                  content={(props) => <Dica {...props} />}
                  isAnimationActive={false}
                />
                {CANAIS.map((c) => (
                  <Bar
                    key={c}
                    dataKey={c}
                    name={NOME_CANAL[c]}
                    stackId="dia"
                    fill={c === "shopee" ? `url(#${textura})` : VAR_COR_CANAL[c]}
                    // Fresta de 2 px entre camadas, da cor do cartão
                    stroke="var(--cor-superficie)"
                    strokeWidth={1}
                    maxBarSize={24}
                    isAnimationActive={false}
                  />
                ))}
              </BarChart>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** Quadradinho da legenda: mesma cor (e textura, na Shopee) da barra. */
function Amostra({ canal }: { canal: Canal }) {
  return (
    <span
      aria-hidden="true"
      className={`size-3 shrink-0 rounded-[3px] ${CLASSE_COR_CANAL[canal]}`}
      style={
        canal === "shopee"
          ? {
              backgroundImage:
                "repeating-linear-gradient(45deg, transparent 0 2.5px, color-mix(in srgb, var(--cor-superficie) 55%, transparent) 2.5px 4px)",
            }
          : undefined
      }
    />
  );
}

function Dica({ active, payload, label }: TooltipContentProps) {
  if (!active || !payload?.length) return null;
  const linha = payload[0]?.payload as Linha | undefined;
  if (!linha) return null;
  const total = CANAIS.reduce((s, c) => s + linha[c], 0);
  return (
    <div className="min-w-48 rounded-padrao border border-borda bg-superficie p-3 text-sm shadow-padrao">
      <p className="font-semibold">{formatarDia(String(label))}</p>
      <ul className="mt-2 flex flex-col gap-1">
        {[...CANAIS].reverse().map((c) => (
          <li key={c} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 text-texto-suave">
              <Amostra canal={c} />
              {NOME_CANAL[c]}
            </span>
            <span className="tabular-nums">{brlComSinal(linha[c])}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex justify-between gap-4 border-t border-borda pt-2 font-medium">
        <span>Total</span>
        <span className="tabular-nums">{brlComSinal(total)}</span>
      </p>
    </div>
  );
}

function TabelaDias({
  id,
  linhas,
  totais,
}: {
  id: string;
  linhas: Linha[];
  totais: Record<Canal, number>;
}) {
  const comVenda = linhas.filter((l) => CANAIS.some((c) => l[c] !== 0));
  const totalGeral = CANAIS.reduce((s, c) => s + totais[c], 0);
  return (
    <div id={id} className="mt-4 max-h-96 overflow-auto rounded-padrao border border-borda">
      <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
        <caption className="sr-only">
          Faturamento por dia e por canal (só os dias com venda)
        </caption>
        <thead className="sticky top-0 bg-superficie">
          <tr className="border-b border-borda text-texto-suave">
            <th scope="col" className="px-3 py-2 font-medium">Dia</th>
            {CANAIS.map((c) => (
              <th key={c} scope="col" className="px-3 py-2 text-right font-medium">
                {NOME_CANAL[c]}
              </th>
            ))}
            <th scope="col" className="px-3 py-2 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {comVenda.map((l) => (
            <tr key={l.dia} className="border-b border-borda/70 last:border-b-0">
              <th scope="row" className="px-3 py-2 font-normal">{formatarDia(l.dia)}</th>
              {CANAIS.map((c) => (
                <td key={c} className="px-3 py-2 text-right tabular-nums">
                  {brlComSinal(l[c])}
                </td>
              ))}
              <td className="px-3 py-2 text-right font-medium tabular-nums">
                {brlComSinal(CANAIS.reduce((s, c) => s + l[c], 0))}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-borda font-semibold">
            <th scope="row" className="px-3 py-2">Total</th>
            {CANAIS.map((c) => (
              <td key={c} className="px-3 py-2 text-right tabular-nums">
                {brlComSinal(totais[c])}
              </td>
            ))}
            <td className="px-3 py-2 text-right tabular-nums">{brlComSinal(totalGeral)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
