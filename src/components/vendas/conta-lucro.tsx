import { CLASSE_CARTAO } from "@/components/formulario";
import { brlComSinal, formatarDia, formatarPercentual } from "@/components/visao-geral/formato";
import type { ContaDoLancamento, LinhaConta } from "@/lib/painel/vendas";

/** Com sinal explícito: "+ R$ 89,90" / "− R$ 12,00" (a conta se lê de cima para baixo). */
function efeito(centavos: number): string {
  if (centavos === 0) return brlComSinal(0);
  return centavos > 0 ? `+ ${brlComSinal(centavos)}` : `− ${brlComSinal(-centavos)}`;
}

function tituloDaConta(c: ContaDoLancamento): string {
  if (c.tipo === "venda") return "Venda";
  return c.motivoEstorno === "devolvido" ? "Estorno da devolução" : "Estorno do cancelamento";
}

function rotulo(l: LinhaConta, impostoPercentual: number): string {
  if (l.id === "imposto") return `Imposto (${formatarPercentual(impostoPercentual)})`;
  return l.rotulo;
}

/**
 * A fórmula do lucro linha a linha: receita, menos taxa, frete, custo e
 * imposto. A soma das linhas é exatamente o lucro mostrado no fim.
 */
export function ContaLucro({
  conta,
  impostoPercentual,
}: {
  conta: ContaDoLancamento;
  impostoPercentual: number;
}) {
  const titulo = tituloDaConta(conta);
  return (
    <section aria-label={`${titulo} de ${formatarDia(conta.dia)}`} className={CLASSE_CARTAO}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-lg font-semibold">{titulo}</h3>
        <p className="text-sm text-texto-suave">
          Lançado em {formatarDia(conta.dia)}
          {conta.estornoSemData && " (dia da venda, sem data do estorno)"}
        </p>
      </div>
      {conta.tipo === "estorno" && (
        <p className="mt-1 text-sm text-texto-suave">
          O pedido foi produzido e depois {conta.motivoEstorno === "devolvido" ? "devolvido" : "cancelado"}:
          a receita volta, e o custo de produção fica como prejuízo.
        </p>
      )}

      <table className="mt-4 w-full border-collapse text-base">
        <caption className="sr-only">Conta do lucro: {titulo.toLowerCase()}</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Item da conta</th>
            <th scope="col">Efeito no lucro</th>
          </tr>
        </thead>
        <tbody>
          {conta.linhas.map((l) => {
            const faltaCusto = conta.custoIncompleto && l.id === "custo_fornecedor";
            return (
              <tr key={l.id} className="border-b border-borda/70">
                <th scope="row" className="py-2 pr-3 text-left font-normal text-texto-suave">
                  {rotulo(l, impostoPercentual)}
                  {faltaCusto && (
                    <span className="block text-sm text-alerta">falta custo de algum item</span>
                  )}
                </th>
                <td className="py-2 text-right whitespace-nowrap tabular-nums">
                  {efeito(l.efeitoCentavos)}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="pt-3 text-left font-semibold">
              {conta.tipo === "venda" ? "Lucro da venda" : "Efeito do estorno"}
            </th>
            <td
              className={`pt-3 text-right text-lg font-semibold whitespace-nowrap tabular-nums ${
                conta.custoIncompleto
                  ? "text-texto-suave"
                  : conta.lucroCentavos < 0
                    ? "text-perigo"
                    : ""
              }`}
            >
              {conta.custoIncompleto ? "—" : brlComSinal(conta.lucroCentavos)}
            </td>
          </tr>
        </tfoot>
      </table>
      {conta.custoIncompleto && (
        <p className="mt-2 text-sm text-alerta">
          Sem o custo de todos os itens, este valor fica de fora dos totais.
        </p>
      )}
    </section>
  );
}
