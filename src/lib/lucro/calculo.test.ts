import { describe, expect, it } from "vitest";
import {
  lancamentosDoPedido,
  ratear,
  type PedidoParaLucro,
} from "@/lib/lucro/calculo";

function pedido(extra: Partial<PedidoParaLucro> = {}): PedidoParaLucro {
  return {
    id: "p1",
    canal: "mercado_livre",
    status: "pago",
    dataVenda: "2026-11-28T15:00:00-03:00",
    canceladoEm: null,
    devolvidoEm: null,
    receitaCentavos: 10000,
    descontoCentavos: 0,
    taxaCanalCentavos: 1400,
    freteVendedorCentavos: 2000,
    estimado: false,
    produzido: null,
    custoRealCentavos: null,
    freteFornecedorCentavos: null,
    itens: [
      {
        variacaoId: "v1",
        produtoId: "pr1",
        quantidade: 1,
        precoUnitarioCentavos: 10000,
        custoUnitarioCentavos: 3500,
      },
    ],
    ...extra,
  };
}

const soma = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

describe("ratear", () => {
  it("a soma das partes é sempre o total", () => {
    expect(ratear(1000, [6000, 4000])).toEqual([600, 400]);
    const partes = ratear(100, [1, 1, 1]);
    expect(soma(partes)).toBe(100);
    expect([...partes].sort()).toEqual([33, 33, 34]);
  });

  it("funciona com total negativo e com pesos zerados", () => {
    const negativo = ratear(-100, [1, 1, 1]);
    expect(soma(negativo)).toBe(-100);
    expect(soma(ratear(100, [0, 0]))).toBe(100);
    expect(ratear(0, [3, 5])).toEqual([0, 0]);
    expect(ratear(50, [])).toEqual([]);
  });
});

describe("lancamentosDoPedido", () => {
  it("pedido pago: um lançamento de venda com lucro 2500", () => {
    const l = lancamentosDoPedido(pedido(), 6);
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({
      pedidoId: "p1",
      canal: "mercado_livre",
      dia: "2026-11-28",
      tipo: "venda",
      receitaCentavos: 10000,
      taxaCanalCentavos: 1400,
      freteVendedorCentavos: 2000,
      custoFornecedorCentavos: 3500,
      impostoCentavos: 600,
      lucroCentavos: 2500,
      custoIncompleto: false,
      estimado: false,
      motivoEstorno: null,
    });
  });

  it("custo unitário null deixa o lançamento com custo incompleto", () => {
    const base = pedido();
    const l = lancamentosDoPedido(
      pedido({ itens: [{ ...base.itens[0], custoUnitarioCentavos: null }] }),
      6,
    );
    expect(l[0].custoIncompleto).toBe(true);
  });

  it("custo real do fornecedor completa o custo mesmo sem custo unitário", () => {
    const base = pedido();
    const l = lancamentosDoPedido(
      pedido({
        custoRealCentavos: 3000,
        itens: [{ ...base.itens[0], custoUnitarioCentavos: null }],
      }),
      6,
    );
    expect(l[0].custoIncompleto).toBe(false);
    expect(l[0].custoFornecedorCentavos).toBe(3000);
  });

  it.each([false, null])("cancelado com produzido=%s não gera lançamento", (produzido) => {
    expect(
      lancamentosDoPedido(
        pedido({ status: "cancelado", canceladoEm: "2026-12-02T10:00:00-03:00", produzido }),
        6,
      ),
    ).toEqual([]);
  });

  it("cancelado depois de produzido: venda no mês da venda, estorno no do cancelamento", () => {
    const l = lancamentosDoPedido(
      pedido({
        status: "cancelado",
        produzido: true,
        dataVenda: "2026-11-28T15:00:00-03:00",
        canceladoEm: "2026-12-02T10:00:00-03:00",
      }),
      6,
    );
    expect(l.map((x) => [x.tipo, x.dia])).toEqual([
      ["venda", "2026-11-28"],
      ["estorno", "2026-12-02"],
    ]);
    expect(l[1].motivoEstorno).toBe("cancelado");
    expect(soma(l.map((x) => x.lucroCentavos))).toBe(-5500);
    // o estorno devolve receita, taxa e imposto, e só isso
    expect(l[1]).toMatchObject({
      receitaCentavos: -10000,
      taxaCanalCentavos: -1400,
      impostoCentavos: -600,
      freteVendedorCentavos: 0,
      custoFornecedorCentavos: 0,
      lucroCentavos: -8000,
    });
  });

  it("devolvido usa devolvidoEm como dia do estorno", () => {
    const l = lancamentosDoPedido(
      pedido({
        status: "devolvido",
        produzido: true,
        devolvidoEm: "2026-12-09T23:30:00-03:00",
      }),
      6,
    );
    expect(l[1]).toMatchObject({ tipo: "estorno", dia: "2026-12-09", motivoEstorno: "devolvido" });
    expect(soma(l.map((x) => x.lucroCentavos))).toBe(-5500);
  });

  it("devolvido com produção desconhecida não gera lançamento (decisão 4)", () => {
    const l = lancamentosDoPedido(
      pedido({ status: "devolvido", produzido: null, devolvidoEm: "2026-12-09T10:00:00-03:00" }),
      6,
    );
    expect(l).toEqual([]);
  });

  it("estorno sem data de cancelamento cai no dia da venda e fica marcado", () => {
    const l = lancamentosDoPedido(
      pedido({ status: "cancelado", produzido: true, canceladoEm: null }),
      6,
    );
    expect(l.map((x) => [x.tipo, x.dia, x.estornoSemData])).toEqual([
      ["venda", "2026-11-28", false],
      ["estorno", "2026-11-28", true],
    ]);
    const comData = lancamentosDoPedido(
      pedido({ status: "cancelado", produzido: true, canceladoEm: "2026-12-02T10:00:00-03:00" }),
      6,
    );
    expect(comData.every((x) => !x.estornoSemData)).toBe(true);
  });

  it("estorno de pedido com custo incompleto também fica incompleto", () => {
    const base = pedido();
    const l = lancamentosDoPedido(
      pedido({
        status: "cancelado",
        produzido: true,
        canceladoEm: "2026-12-02T10:00:00-03:00",
        itens: [{ ...base.itens[0], custoUnitarioCentavos: null }],
      }),
      6,
    );
    expect(l.map((x) => x.custoIncompleto)).toEqual([true, true]);
  });

  it("custo real substitui a soma dos custos dos itens", () => {
    const l = lancamentosDoPedido(pedido({ custoRealCentavos: 4100 }), 6);
    expect(l[0].custoFornecedorCentavos).toBe(4100);
    expect(l[0].lucroCentavos).toBe(10000 - 1400 - 2000 - 4100 - 600);
  });

  it("frete do fornecedor entra no custo", () => {
    const l = lancamentosDoPedido(pedido({ freteFornecedorCentavos: 800 }), 6);
    expect(l[0].custoFornecedorCentavos).toBe(4300);
  });

  it("2 itens (6000 e 4000) com taxa 1000: rateio 600/400", () => {
    const item = (preco: number, variacaoId: string) => ({
      variacaoId,
      produtoId: "pr1",
      quantidade: 1,
      precoUnitarioCentavos: preco,
      custoUnitarioCentavos: 1000,
    });
    const l = lancamentosDoPedido(
      pedido({
        taxaCanalCentavos: 1000,
        freteVendedorCentavos: 0,
        itens: [item(6000, "v1"), item(4000, "v2")],
      }),
      0,
    );
    expect(l[0].itens.map((i) => i.receitaCentavos)).toEqual([6000, 4000]);
    expect(l[0].itens.map((i) => i.lucroCentavos)).toEqual([6000 - 600 - 1000, 4000 - 400 - 1000]);
    expect(soma(l[0].itens.map((i) => i.lucroCentavos))).toBe(l[0].lucroCentavos);
  });

  it("rateio sem perder centavo: a soma dos itens é o lançamento", () => {
    const item = (variacaoId: string) => ({
      variacaoId,
      produtoId: "pr1",
      quantidade: 1,
      precoUnitarioCentavos: 3333,
      custoUnitarioCentavos: 1000,
    });
    const l = lancamentosDoPedido(
      pedido({
        receitaCentavos: 9999,
        taxaCanalCentavos: 1001,
        freteVendedorCentavos: 1999,
        itens: [item("a"), item("b"), item("c")],
      }),
      6.5,
    );
    const [lanc] = l;
    expect(soma(lanc.itens.map((i) => i.lucroCentavos))).toBe(lanc.lucroCentavos);
    expect(soma(lanc.itens.map((i) => i.receitaCentavos))).toBe(lanc.receitaCentavos);
  });

  it("imposto incide sobre receita menos desconto; desconto reduz o faturamento", () => {
    const l = lancamentosDoPedido(pedido({ descontoCentavos: 1000 }), 10);
    expect(l[0].receitaCentavos).toBe(9000);
    expect(l[0].impostoCentavos).toBe(900);
    expect(l[0].lucroCentavos).toBe(9000 - 1400 - 2000 - 3500 - 900);
  });

  it("percentual com casas decimais não usa ponto flutuante", () => {
    const l = lancamentosDoPedido(pedido({ receitaCentavos: 10000 }), 6.5);
    expect(l[0].impostoCentavos).toBe(650);
  });

  it("pedido pendente ainda não é venda", () => {
    expect(lancamentosDoPedido(pedido({ status: "pendente" }), 6)).toEqual([]);
  });

  it("propaga o estimado e o produto/variação dos itens", () => {
    const l = lancamentosDoPedido(pedido({ estimado: true }), 6);
    expect(l[0].estimado).toBe(true);
    expect(l[0].itens[0]).toMatchObject({ produtoId: "pr1", variacaoId: "v1", quantidade: 1 });
  });
});
