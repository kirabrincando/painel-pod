import { describe, expect, it } from "vitest";
import {
  gerarDiagnostico,
  type EntradaDiagnostico,
} from "@/lib/lucro/diagnostico";
import type { Resumo } from "@/lib/lucro/resumo";

function resumo(extra: Partial<Resumo> = {}): Resumo {
  return {
    faturamentoCentavos: 100000,
    lucroCentavos: 30000,
    margemPercentual: 30,
    pedidos: 20,
    ticketMedioCentavos: 5000,
    pedidosCustoIncompleto: 0,
    cancelados: 0,
    devolvidos: 0,
    estimados: 0,
    ...extra,
  };
}

const canal = (margem: number, taxa: number) => ({
  ...resumo({ margemPercentual: margem }),
  taxaMediaPercentual: taxa,
  custoMedioPercentual: 35,
});

function entrada(extra: Partial<EntradaDiagnostico> = {}): EntradaDiagnostico {
  return {
    atual: resumo(),
    anterior: resumo(),
    porCanalAtual: {},
    porCanalAnterior: {},
    itensSemVinculo: 0,
    produtosParados: [],
    cancelamentosSemProducaoConfirmada: 0,
    pedidosSemFornecedor: 0,
    metas: { faturamentoMensalCentavos: null, lucroMensalCentavos: null, margemPercentual: null },
    ...extra,
  };
}

const textos = (e: EntradaDiagnostico) => gerarDiagnostico(e).map((f) => f.texto);

describe("gerarDiagnostico", () => {
  it("nada a dizer: uma frase info", () => {
    expect(gerarDiagnostico(entrada())).toEqual([
      { id: "sem-alertas", nivel: "info", texto: "Sem alertas no período" },
    ]);
  });

  it("margem do ML caiu e a taxa média subiu", () => {
    const frases = textos(
      entrada({
        porCanalAnterior: { mercado_livre: canal(30, 14) },
        porCanalAtual: { mercado_livre: canal(22, 18) },
      }),
    ).join(" ");
    expect(frases).toContain("margem no Mercado Livre caiu de 30% para 22%");
    expect(frases).toContain("taxa média subiu");
  });

  it("queda de margem sem alta de taxa não inventa a causa", () => {
    const frases = textos(
      entrada({
        porCanalAnterior: { shopee: canal(30, 18) },
        porCanalAtual: { shopee: canal(22, 18) },
      }),
    ).join(" ");
    expect(frases).toContain("margem na Shopee caiu de 30% para 22%");
    expect(frases).not.toContain("taxa média subiu");
  });

  it("queda pequena de margem não alerta", () => {
    const frases = gerarDiagnostico(
      entrada({
        porCanalAnterior: { loja: canal(30, 1) },
        porCanalAtual: { loja: canal(29, 1) },
      }),
    );
    expect(frases.map((f) => f.id)).toEqual(["sem-alertas"]);
  });

  it("pedidos sem custo cadastrado", () => {
    expect(textos(entrada({ atual: resumo({ pedidosCustoIncompleto: 3 }) })).join(" ")).toContain(
      "3 pedidos sem custo cadastrado",
    );
    expect(textos(entrada({ atual: resumo({ pedidosCustoIncompleto: 1 }) })).join(" ")).toContain(
      "1 pedido sem custo cadastrado",
    );
  });

  it("produto parado", () => {
    expect(
      textos(entrada({ produtosParados: [{ nome: "Camiseta Onça · Preta", dias: 14 }] })).join(" "),
    ).toContain("Camiseta Onça · Preta vendeu 0 nos últimos 14 dias");
  });

  it("cancelamento + devolução acima de 5% é alerta", () => {
    const frases = gerarDiagnostico(entrada({ atual: resumo({ pedidos: 20, cancelados: 1, devolvidos: 1 }) }));
    expect(frases.find((x) => x.id === "cancelamentos-altos")?.nivel).toBe("alerta");
    const ok = gerarDiagnostico(entrada({ atual: resumo({ pedidos: 100, cancelados: 3, devolvidos: 2 }) }));
    expect(ok.find((x) => x.id === "cancelamentos-altos")).toBeUndefined();
  });

  it("a frase de lucro negativo fala de vocês, não do painel", () => {
    const f = gerarDiagnostico(entrada({ atual: resumo({ lucroCentavos: -1 }) }));
    const texto = f.find((x) => x.id === "lucro-negativo")?.texto ?? "";
    expect(texto).toContain("perdendo dinheiro");
    expect(texto).not.toContain("O painel");
  });

  it("estornos sem data viram alerta", () => {
    const f = gerarDiagnostico(entrada({ estornosSemData: 2 }));
    expect(f.find((x) => x.id === "estornos-sem-data")).toMatchObject({
      nivel: "alerta",
      texto: expect.stringContaining("2 estornos sem data"),
    });
  });

  it("lucro negativo é perigo", () => {
    const f = gerarDiagnostico(entrada({ atual: resumo({ lucroCentavos: -500, margemPercentual: -1 }) }));
    expect(f.find((x) => x.id === "lucro-negativo")?.nivel).toBe("perigo");
  });

  it("margem abaixo da meta", () => {
    const f = gerarDiagnostico(
      entrada({
        atual: resumo({ margemPercentual: 18 }),
        anterior: resumo({ margemPercentual: 18 }),
        metas: { faturamentoMensalCentavos: null, lucroMensalCentavos: null, margemPercentual: 25 },
      }),
    );
    expect(f.find((x) => x.id === "margem-abaixo-da-meta")?.texto).toContain("18%");
  });

  it("itens sem vínculo, cancelamentos sem produção confirmada e sem fornecedor", () => {
    const t = textos(
      entrada({ itensSemVinculo: 2, cancelamentosSemProducaoConfirmada: 4, pedidosSemFornecedor: 5 }),
    ).join(" | ");
    expect(t).toContain("2 itens vendidos sem vínculo");
    expect(t).toContain("4 cancelamentos sem confirmação de produção: confira na Montink");
    expect(t).toContain("5 pedidos sem pedido no fornecedor");
  });

  it("ids estáveis e únicos", () => {
    const e = entrada({
      atual: resumo({ pedidosCustoIncompleto: 3 }),
      itensSemVinculo: 1,
      produtosParados: [{ nome: "A", dias: 14 }, { nome: "B", dias: 20 }],
    });
    const ids = gerarDiagnostico(e).map((f) => f.id);
    expect(ids).toEqual(gerarDiagnostico(e).map((f) => f.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
