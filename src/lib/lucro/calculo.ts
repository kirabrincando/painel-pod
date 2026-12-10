// Lucro por pedido, em lançamentos (tudo em centavos inteiros).
//
// Um pedido vira um lançamento de `venda` na data da venda e, se foi
// cancelado/devolvido depois de produzido, um `estorno` na data do
// cancelamento. Assim a venda já lançada não muda e a soma dos dois é
// -custo -frete. Exceção: cancelado antes da produção (ou com produção
// desconhecida) não é venda e some também do mês da venda. Os valores do estorno são lançamentos com sinal: receita,
// taxa e imposto negativos (o canal devolve a comissão; suposição ainda não
// confirmada, ver decisão 3 do plano).
import { diaBR } from "@/lib/lucro/datas";
import type { Canal, StatusPedido } from "@/lib/pedidos/tipos";

// Sem literais 0n/1n: o target do tsconfig é menor que ES2020.
const ZERO = BigInt(0);
const UM = BigInt(1);

export type ItemParaLucro = {
  variacaoId: string | null;
  produtoId: string | null;
  quantidade: number;
  precoUnitarioCentavos: number;
  /** Custo vigente na data da venda; null = sem custo cadastrado. */
  custoUnitarioCentavos: number | null;
};

export type PedidoParaLucro = {
  id: string;
  canal: Canal;
  status: StatusPedido;
  dataVenda: string;
  canceladoEm: string | null;
  devolvidoEm: string | null;
  receitaCentavos: number;
  descontoCentavos: number;
  taxaCanalCentavos: number;
  freteVendedorCentavos: number;
  estimado: boolean;
  /** null = sem ligação com o fornecedor (desconhecido). */
  produzido: boolean | null;
  custoRealCentavos: number | null;
  freteFornecedorCentavos: number | null;
  itens: ItemParaLucro[];
};

export type LancamentoItem = {
  produtoId: string | null;
  variacaoId: string | null;
  quantidade: number;
  receitaCentavos: number;
  lucroCentavos: number;
};

export type Lancamento = {
  pedidoId: string;
  canal: Canal;
  /** Dia (YYYY-MM-DD, São Paulo) a que o lançamento pertence. */
  dia: string;
  tipo: "venda" | "estorno";
  receitaCentavos: number;
  taxaCanalCentavos: number;
  freteVendedorCentavos: number;
  custoFornecedorCentavos: number;
  impostoCentavos: number;
  lucroCentavos: number;
  custoIncompleto: boolean;
  estimado: boolean;
  /** Só no estorno: por que o pedido foi estornado. */
  motivoEstorno: "cancelado" | "devolvido" | null;
  /** Estorno sem data de cancelamento/devolução: caiu no dia da venda. */
  estornoSemData: boolean;
  itens: LancamentoItem[];
};

/**
 * Divide `total` em partes proporcionais a `pesos` sem perder centavo (maior
 * resto): a soma das partes é sempre `total`. Aceita total negativo; com
 * todos os pesos zerados, divide por igual.
 */
export function ratear(total: number, pesos: number[]): number[] {
  if (!Number.isSafeInteger(total)) {
    throw new RangeError("O total a ratear precisa ser inteiro (centavos)");
  }
  if (pesos.length === 0) return [];

  const inteiros = pesos.map((x) => BigInt(Math.max(0, Math.trunc(x))));
  const w = inteiros.some((x) => x > ZERO) ? inteiros : inteiros.map(() => UM);
  const soma = w.reduce((a, b) => a + b, ZERO);
  // BigInt: total x peso passa de 2^53 com valores grandes.
  const absoluto = BigInt(Math.abs(total));

  const partes = w.map((x) => (absoluto * x) / soma);
  let faltam = Number(absoluto - partes.reduce((a, b) => a + b, ZERO));
  const porResto = w
    .map((x, i) => ({ i, resto: (absoluto * x) % soma }))
    .sort((a, b) => (a.resto === b.resto ? a.i - b.i : a.resto > b.resto ? -1 : 1));

  const resultado = partes.map(Number);
  for (const { i } of porResto) {
    if (faltam <= 0) break;
    resultado[i] += 1;
    faltam -= 1;
  }
  const sinal = total < 0 ? -1 : 1;
  return resultado.map((x) => (x === 0 ? 0 : sinal * x));
}

function calcularImposto(baseCentavos: number, percentual: number): number {
  if (!Number.isFinite(percentual) || percentual < 0) {
    throw new RangeError("O percentual de imposto é inválido");
  }
  // Percentual em centésimos (6,5% = 650): sem ponto flutuante na conta.
  const centesimos = Math.round(percentual * 100);
  return Math.round((baseCentavos * centesimos) / 10_000);
}

type Parcelas = {
  receita: number;
  taxa: number;
  frete: number;
  custo: number;
  imposto: number;
  /** Custo de cada item (só na venda); no estorno, zeros. */
  custoItens: number[];
};

function montar(
  p: PedidoParaLucro,
  tipo: Lancamento["tipo"],
  dia: string,
  motivoEstorno: Lancamento["motivoEstorno"],
  estornoSemData: boolean,
  parcelas: Parcelas,
  pesos: number[],
  custoIncompleto: boolean,
): Lancamento {
  const receitas = ratear(parcelas.receita, pesos);
  const taxas = ratear(parcelas.taxa, pesos);
  const fretes = ratear(parcelas.frete, pesos);
  const impostos = ratear(parcelas.imposto, pesos);

  return {
    pedidoId: p.id,
    canal: p.canal,
    dia,
    tipo,
    receitaCentavos: parcelas.receita,
    taxaCanalCentavos: parcelas.taxa,
    freteVendedorCentavos: parcelas.frete,
    custoFornecedorCentavos: parcelas.custo,
    impostoCentavos: parcelas.imposto,
    lucroCentavos:
      parcelas.receita -
      parcelas.taxa -
      parcelas.frete -
      parcelas.custo -
      parcelas.imposto,
    custoIncompleto,
    estimado: p.estimado,
    motivoEstorno,
    estornoSemData,
    itens: p.itens.map((item, i) => ({
      produtoId: item.produtoId,
      variacaoId: item.variacaoId,
      quantidade: item.quantidade,
      receitaCentavos: receitas[i],
      lucroCentavos:
        receitas[i] -
        taxas[i] -
        fretes[i] -
        parcelas.custoItens[i] -
        impostos[i],
    })),
  };
}

/**
 * Lançamentos de um pedido. `impostoPercentual` incide sobre receita menos
 * desconto do vendedor.
 *
 * Regras de segurança para o dinheiro:
 * - pendente (ainda não pago) não é venda;
 * - cancelado só gera lançamentos se a produção foi confirmada; "produção
 *   desconhecida" (sem ligação com o fornecedor) conta como não produzido,
 *   e o diagnóstico avisa;
 * - devolvido segue a mesma regra do cancelado (produção desconhecida conta
 *   como não produzida, e o diagnóstico avisa);
 * - estorno sem data de cancelamento/devolução cai no dia da venda, marcado
 *   com `estornoSemData` para o painel avisar;
 * - o custo do pedido é o custo real do fornecedor (se houver) ou a soma dos
 *   custos dos itens; o frete cobrado pelo fornecedor entra no custo.
 */
export function lancamentosDoPedido(
  pedido: PedidoParaLucro,
  impostoPercentual: number,
): Lancamento[] {
  const { status } = pedido;
  if (status === "pendente") return [];
  if (status === "cancelado" && pedido.produzido !== true) return [];
  if (status === "devolvido" && pedido.produzido !== true) return [];

  const receita = Math.max(0, pedido.receitaCentavos - pedido.descontoCentavos);
  const imposto = calcularImposto(receita, impostoPercentual);
  const pesos = pedido.itens.map((i) =>
    Math.max(0, i.quantidade * i.precoUnitarioCentavos),
  );

  const custoIncompleto =
    pedido.custoRealCentavos === null &&
    (pedido.itens.length === 0 ||
      pedido.itens.some((i) => i.custoUnitarioCentavos === null));
  const custoBase =
    pedido.custoRealCentavos !== null
      ? ratear(pedido.custoRealCentavos, pesos)
      : pedido.itens.map((i) => i.quantidade * (i.custoUnitarioCentavos ?? 0));
  const freteFornecedor = ratear(pedido.freteFornecedorCentavos ?? 0, pesos);
  const custoItens = custoBase.map((c, i) => c + freteFornecedor[i]);
  const custo = custoItens.reduce((a, b) => a + b, 0);

  const venda = montar(
    pedido,
    "venda",
    diaBR(pedido.dataVenda),
    null,
    false,
    {
      receita,
      taxa: pedido.taxaCanalCentavos,
      frete: pedido.freteVendedorCentavos,
      custo,
      imposto,
      custoItens,
    },
    pesos,
    custoIncompleto,
  );

  if (status !== "cancelado" && status !== "devolvido") return [venda];

  const motivo = status === "cancelado" ? "cancelado" : "devolvido";
  const dataDoEstorno =
    status === "cancelado" ? pedido.canceladoEm : pedido.devolvidoEm;
  const quando = dataDoEstorno ?? pedido.dataVenda;
  const estorno = montar(
    pedido,
    "estorno",
    diaBR(quando),
    motivo,
    dataDoEstorno === null,
    {
      receita: -receita,
      taxa: -pedido.taxaCanalCentavos,
      frete: 0,
      custo: 0,
      imposto: -imposto,
      custoItens: pedido.itens.map(() => 0),
    },
    pesos,
    custoIncompleto,
  );
  return [venda, estorno];
}
