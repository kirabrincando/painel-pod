// Totais do período a partir dos lançamentos (centavos inteiros).
//
// Pedido com custo incompleto entra no faturamento, mas fica fora do lucro e
// do denominador da margem: o painel mostra "N pedidos sem custo" à parte em
// vez de somar um lucro que seria inventado.
import type { Lancamento } from "@/lib/lucro/calculo";
import { diasDoPeriodo, type Periodo } from "@/lib/lucro/datas";
import type { Canal } from "@/lib/pedidos/tipos";

export type Resumo = {
  faturamentoCentavos: number;
  lucroCentavos: number;
  /** Lucro / receita bruta das vendas completas do período, em %. null sem base. */
  margemPercentual: number | null;
  pedidos: number;
  ticketMedioCentavos: number | null;
  pedidosCustoIncompleto: number;
  /** Cancelamentos que geraram estorno (pedidos produzidos). */
  cancelados: number;
  devolvidos: number;
  estimados: number;
};

export type ResumoComMedias = Resumo & {
  taxaMediaPercentual: number | null;
  custoMedioPercentual: number | null;
};

const CANAIS: Canal[] = ["mercado_livre", "shopee", "loja"];

function doPeriodo(l: Lancamento[], p: Periodo, canal?: Canal): Lancamento[] {
  return l.filter(
    (x) =>
      x.dia >= p.inicio && x.dia <= p.fim && (!canal || x.canal === canal),
  );
}

const soma = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

export function resumir(l: Lancamento[], p: Periodo, canal?: Canal): Resumo {
  const dentro = doPeriodo(l, p, canal);
  const vendas = dentro.filter((x) => x.tipo === "venda");
  const completos = dentro.filter((x) => !x.custoIncompleto);

  const faturamentoCentavos = soma(dentro.map((x) => x.receitaCentavos));
  const lucroCentavos = soma(completos.map((x) => x.lucroCentavos));
  // Denominador: receita bruta das vendas completas do período. Estornos
  // (de meses anteriores, inclusive) baixam o lucro, mas não a base.
  const baseMargem = soma(
    completos.filter((x) => x.tipo === "venda").map((x) => x.receitaCentavos),
  );
  const pedidos = new Set(vendas.map((x) => x.pedidoId)).size;
  const receitaVendas = soma(vendas.map((x) => x.receitaCentavos));

  const contar = (itens: Lancamento[]) =>
    new Set(itens.map((x) => x.pedidoId)).size;

  return {
    faturamentoCentavos,
    lucroCentavos,
    margemPercentual: baseMargem > 0 ? (lucroCentavos / baseMargem) * 100 : null,
    pedidos,
    ticketMedioCentavos:
      pedidos > 0 ? Math.round(receitaVendas / pedidos) : null,
    pedidosCustoIncompleto: contar(dentro.filter((x) => x.custoIncompleto)),
    cancelados: contar(dentro.filter((x) => x.motivoEstorno === "cancelado")),
    devolvidos: contar(dentro.filter((x) => x.motivoEstorno === "devolvido")),
    estimados: contar(dentro.filter((x) => x.estimado)),
  };
}

/** Resumo mais taxa média e custo médio, em % da receita das vendas. */
export function resumirComMedias(
  l: Lancamento[],
  p: Periodo,
  canal?: Canal,
): ResumoComMedias {
  const vendas = doPeriodo(l, p, canal).filter((x) => x.tipo === "venda");
  const completas = vendas.filter((x) => !x.custoIncompleto);
  const receitaVendas = soma(vendas.map((x) => x.receitaCentavos));
  const receitaCompletas = soma(completas.map((x) => x.receitaCentavos));

  return {
    ...resumir(l, p, canal),
    taxaMediaPercentual:
      receitaVendas > 0
        ? (soma(vendas.map((x) => x.taxaCanalCentavos)) / receitaVendas) * 100
        : null,
    custoMedioPercentual:
      receitaCompletas > 0
        ? (soma(completas.map((x) => x.custoFornecedorCentavos)) /
            receitaCompletas) *
          100
        : null,
  };
}

export type PontoDiario = {
  dia: string;
  porCanal: Record<
    Canal,
    { faturamentoCentavos: number; lucroCentavos: number }
  >;
};

/** Todos os dias do período, com zeros onde não houve venda. */
export function serieDiaria(l: Lancamento[], p: Periodo): PontoDiario[] {
  const pontos = new Map<string, PontoDiario>(
    diasDoPeriodo(p).map((dia) => [
      dia,
      {
        dia,
        porCanal: Object.fromEntries(
          CANAIS.map((c) => [c, { faturamentoCentavos: 0, lucroCentavos: 0 }]),
        ) as PontoDiario["porCanal"],
      },
    ]),
  );
  for (const x of l) {
    const celula = pontos.get(x.dia)?.porCanal[x.canal];
    if (!celula) continue;
    celula.faturamentoCentavos += x.receitaCentavos;
    if (!x.custoIncompleto) celula.lucroCentavos += x.lucroCentavos;
  }
  return [...pontos.values()];
}

/** Lucro do período menos custo fixo e gastos com anúncios. */
export function resultadoDoMes(
  r: Resumo,
  custoFixoCentavos: number,
  gastosAnunciosCentavos: number,
): number {
  return r.lucroCentavos - custoFixoCentavos - gastosAnunciosCentavos;
}
