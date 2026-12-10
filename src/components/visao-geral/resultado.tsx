import Link from "next/link";
import { CLASSE_CARTAO } from "@/components/formulario";
import { brlComSinal, plural } from "@/components/visao-geral/formato";
import { diasDoPeriodo, type Periodo } from "@/lib/lucro/datas";
import type { DadosVisaoGeral } from "@/lib/painel/visao-geral";

type Props = {
  resultado: DadosVisaoGeral["resultadoMes"];
  periodo: Periodo;
  /** Título conforme o filtro: "Resultado do mês" só quando o período é um mês. */
  titulo: string;
  pedidosSemCusto: number;
};

function diasNoMes(dia: string): number {
  const [ano, mes] = dia.split("-").map(Number);
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

/** "7 de 31 dias" num mês só; "40 dias" quando o período cruza meses. */
function parteDoMes(p: Periodo): string {
  const dias = diasDoPeriodo(p).length;
  if (p.inicio.slice(0, 7) === p.fim.slice(0, 7)) {
    const total = diasNoMes(p.inicio);
    if (dias === total) return "mês inteiro";
    return `${dias} de ${total} dias`;
  }
  return `${dias} dias, proporcional`;
}

/**
 * Lucro das vendas menos o custo fixo e os anúncios, rateados pelos dias do
 * período escolhido. Responde "o negócio está dando dinheiro?".
 */
export function ResultadoPeriodo({
  resultado,
  periodo,
  titulo,
  pedidosSemCusto,
}: Props) {
  const { lucroCentavos, custoFixoCentavos, gastosAnunciosCentavos, resultadoCentavos } =
    resultado;
  const positivo = resultadoCentavos > 0;
  const negativo = resultadoCentavos < 0;

  return (
    <section aria-labelledby="titulo-resultado" className={`${CLASSE_CARTAO} flex flex-col`}>
      <h2 id="titulo-resultado" className="text-lg font-semibold">
        {titulo}
      </h2>
      <p className="mt-1 text-sm text-texto-suave">
        O que sobra depois do custo fixo e dos anúncios.
      </p>

      <p
        className={`mt-4 text-3xl font-semibold tracking-tight break-words tabular-nums ${
          negativo ? "text-perigo" : positivo ? "text-sucesso" : "text-texto"
        }`}
      >
        {brlComSinal(resultadoCentavos)}
      </p>
      <p className="mt-1 text-sm font-medium text-texto-suave">
        {negativo ? "Prejuízo no período" : positivo ? "Sobrou dinheiro no período" : "Empatou no período"}
      </p>

      <dl className="mt-4 flex flex-col border-t border-borda text-base">
        <Linha rotulo="Lucro das vendas" valor={lucroCentavos} />
        <Linha
          rotulo="Custo fixo"
          detalhe={parteDoMes(periodo)}
          valor={-custoFixoCentavos}
        />
        <Linha rotulo="Gastos com anúncios" valor={-gastosAnunciosCentavos} />
        <div className="flex items-baseline justify-between gap-3 border-t border-borda pt-3 font-semibold">
          <dt>Resultado</dt>
          <dd className={`text-right tabular-nums ${negativo ? "text-perigo" : ""}`}>
            {brlComSinal(resultadoCentavos)}
          </dd>
        </div>
      </dl>

      {(custoFixoCentavos === 0 || pedidosSemCusto > 0) && (
        <ul className="mt-4 flex flex-col gap-2 text-sm">
          {custoFixoCentavos === 0 && (
            <li className="flex gap-2 rounded-padrao border border-alerta p-3 text-alerta">
              <IconeAtencao />
              <span>
                O custo fixo está zerado. Se vocês têm custos mensais (ferramentas,
                contador, internet),{" "}
                <Link
                  href="/configuracoes"
                  className="font-medium underline underline-offset-4"
                >
                  informe em Configurações
                </Link>
                .
              </span>
            </li>
          )}
          {pedidosSemCusto > 0 && (
            <li className="flex gap-2 rounded-padrao border border-alerta p-3 text-alerta">
              <IconeAtencao />
              <span>
                {plural(pedidosSemCusto, "pedido sem custo não entrou", "pedidos sem custo não entraram")}{" "}
                na conta.{" "}
                <Link href="/vendas" className="font-medium underline underline-offset-4">
                  Ver em Vendas
                </Link>
              </span>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

function Linha({
  rotulo,
  detalhe,
  valor,
}: {
  rotulo: string;
  detalhe?: string;
  valor: number;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className="min-w-0 text-texto-suave">
        {rotulo}
        {detalhe && <span className="text-sm"> ({detalhe})</span>}
      </dt>
      {/* Custo e anúncio são esperados: sinal de menos, sem o vermelho de prejuízo. */}
      <dd className="shrink-0 text-right tabular-nums">
        {brlComSinal(valor)}
      </dd>
    </div>
  );
}

function IconeAtencao() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="mt-0.5 size-4 shrink-0"
    >
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}
