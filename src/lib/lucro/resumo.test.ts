import { describe, expect, it } from "vitest";
import type { Lancamento } from "@/lib/lucro/calculo";
import {
  resultadoDoMes,
  resumir,
  resumirComMedias,
  serieDiaria,
  type Resumo,
} from "@/lib/lucro/resumo";

const PERIODO = { inicio: "2026-12-01", fim: "2026-12-07" };

function lanc(extra: Partial<Lancamento> = {}): Lancamento {
  return {
    pedidoId: "p1",
    canal: "mercado_livre",
    dia: "2026-12-03",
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
    estornoSemData: false,
    itens: [],
    ...extra,
  };
}

describe("resumir", () => {
  it("margem null com faturamento 0", () => {
    const r = resumir([], PERIODO);
    expect(r).toMatchObject({
      faturamentoCentavos: 0,
      lucroCentavos: 0,
      margemPercentual: null,
      pedidos: 0,
      ticketMedioCentavos: null,
    });
  });

  it("soma faturamento, lucro, pedidos e ticket médio", () => {
    const r = resumir(
      [lanc(), lanc({ pedidoId: "p2", receitaCentavos: 20000, lucroCentavos: 5000 })],
      PERIODO,
    );
    expect(r).toMatchObject({
      faturamentoCentavos: 30000,
      lucroCentavos: 7500,
      pedidos: 2,
      ticketMedioCentavos: 15000,
    });
    expect(r.margemPercentual).toBeCloseTo(25, 10);
  });

  it("incompleto entra no faturamento, mas não no lucro nem na margem", () => {
    const r = resumir(
      [lanc(), lanc({ pedidoId: "p2", receitaCentavos: 50000, lucroCentavos: 40000, custoIncompleto: true })],
      PERIODO,
    );
    expect(r.faturamentoCentavos).toBe(60000);
    expect(r.lucroCentavos).toBe(2500);
    expect(r.pedidosCustoIncompleto).toBe(1);
    expect(r.margemPercentual).toBeCloseTo(25, 10); // 2500 / 10000
    expect(r.pedidos).toBe(2);
  });

  it("só considera os dias do período e o canal pedido", () => {
    const r = resumir(
      [
        lanc({ dia: "2026-11-30" }),
        lanc({ pedidoId: "p2", dia: "2026-12-07" }),
        lanc({ pedidoId: "p3", dia: "2026-12-08" }),
        lanc({ pedidoId: "p4", canal: "shopee" }),
      ],
      PERIODO,
      "mercado_livre",
    );
    expect(r.pedidos).toBe(1);
    expect(r.faturamentoCentavos).toBe(10000);
  });

  it("estorno reduz o faturamento e conta cancelado/devolvido, sem virar pedido", () => {
    const r = resumir(
      [
        lanc({ pedidoId: "a", dia: "2026-12-01" }),
        lanc({ pedidoId: "a", tipo: "estorno", motivoEstorno: "cancelado", receitaCentavos: -10000, lucroCentavos: -8000 }),
        lanc({ pedidoId: "b", tipo: "estorno", motivoEstorno: "devolvido", receitaCentavos: -10000, lucroCentavos: -8000 }),
      ],
      PERIODO,
    );
    expect(r.pedidos).toBe(1);
    expect(r.cancelados).toBe(1);
    expect(r.devolvidos).toBe(1);
    expect(r.faturamentoCentavos).toBe(-10000);
    expect(r.lucroCentavos).toBe(2500 - 16000);
  });

  it("margem usa a receita bruta das vendas: estorno de mês anterior não zera a base", () => {
    const r = resumir(
      [
        lanc({ pedidoId: "a", receitaCentavos: 10000, lucroCentavos: 2500 }),
        lanc({
          pedidoId: "velho",
          tipo: "estorno",
          motivoEstorno: "cancelado",
          receitaCentavos: -10000,
          lucroCentavos: -5500,
        }),
      ],
      PERIODO,
    );
    expect(r.lucroCentavos).toBe(-3000);
    expect(r.margemPercentual).toBe(-30);
  });

  it("margem null quando só há estorno (receita bruta 0)", () => {
    const r = resumir(
      [lanc({ tipo: "estorno", motivoEstorno: "cancelado", receitaCentavos: -10000, lucroCentavos: -5500 })],
      PERIODO,
    );
    expect(r.margemPercentual).toBeNull();
  });

  it("conta pedidos estimados sem repetir o mesmo pedido", () => {
    const r = resumir(
      [lanc({ estimado: true }), lanc({ tipo: "estorno", motivoEstorno: "cancelado", estimado: true, receitaCentavos: -1, lucroCentavos: -1 })],
      PERIODO,
    );
    expect(r.estimados).toBe(1);
  });

  it("ticket médio continua inteiro", () => {
    const r = resumir([lanc({ receitaCentavos: 10001 }), lanc({ pedidoId: "x", receitaCentavos: 10000 })], PERIODO);
    expect(Number.isInteger(r.ticketMedioCentavos)).toBe(true);
  });
});

describe("resumirComMedias", () => {
  it("taxa e custo médios em % da receita das vendas completas", () => {
    const r = resumirComMedias([lanc()], PERIODO, "mercado_livre");
    expect(r.taxaMediaPercentual).toBeCloseTo(14, 10);
    expect(r.custoMedioPercentual).toBeCloseTo(35, 10);
  });

  it("null sem vendas", () => {
    const r = resumirComMedias([], PERIODO);
    expect(r.taxaMediaPercentual).toBeNull();
    expect(r.custoMedioPercentual).toBeNull();
  });
});

describe("serieDiaria", () => {
  it("devolve todos os dias do período, com zeros", () => {
    const s = serieDiaria([lanc({ dia: "2026-12-03" })], PERIODO);
    expect(s).toHaveLength(7);
    expect(s.map((d) => d.dia)).toEqual([
      "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04",
      "2026-12-05", "2026-12-06", "2026-12-07",
    ]);
    expect(s[2].porCanal.mercado_livre).toEqual({ faturamentoCentavos: 10000, lucroCentavos: 2500 });
    expect(s[0].porCanal).toEqual({
      mercado_livre: { faturamentoCentavos: 0, lucroCentavos: 0 },
      shopee: { faturamentoCentavos: 0, lucroCentavos: 0 },
      loja: { faturamentoCentavos: 0, lucroCentavos: 0 },
    });
  });

  it("lucro de pedido incompleto fica fora, como no resumo", () => {
    const s = serieDiaria([lanc({ custoIncompleto: true })], PERIODO);
    expect(s[2].porCanal.mercado_livre).toEqual({ faturamentoCentavos: 10000, lucroCentavos: 0 });
  });
});

describe("resultadoDoMes", () => {
  it("lucro menos custo fixo menos anúncios", () => {
    const r = { lucroCentavos: 100000 } as Resumo;
    expect(resultadoDoMes(r, 30000, 20000)).toBe(50000);
  });
});
