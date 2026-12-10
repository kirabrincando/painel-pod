// ATENÇÃO: as colunas reais do CSV da Shopee NÃO foram confirmadas. Fixtures
// e cabeçalhos destes testes são INVENTADOS (sem dados de compradores).
import { describe, expect, it } from "vitest";
import { converterLinhas, lerValorDinheiro, lerDataShopee } from "@/lib/shopee/converter";
import type { Mapeamento } from "@/lib/shopee/mapeamento";

const CAB = ["pedido", "estado", "data", "sku", "nome", "qtd", "preco"];
const MAP: Mapeamento = {
  id_pedido: "pedido",
  status: "estado",
  data_pedido: "data",
  sku: "sku",
  titulo: "nome",
  quantidade: "qtd",
  preco_unitario: "preco",
};
const ALIQ = { comissao: 14, servico: 2, transacao: 0 };

function conv(
  linhas: string[][],
  extra: Partial<Parameters<typeof converterLinhas>[0]> = {},
) {
  return converterLinhas({
    cabecalhos: CAB,
    linhas,
    mapeamento: MAP,
    aliquotas: ALIQ,
    importacaoId: null,
    ...extra,
  });
}

describe("lerValorDinheiro", () => {
  it.each([
    ["R$ 1.234,56", 123456],
    ["1234,56", 123456],
    ["1234.56", 123456],
    ["64.95", 6495],
    ["1.234", 123400],
    ["0", 0],
    ["", null],
    ["abc", null],
  ])("%s", (texto, esperado) => {
    expect(lerValorDinheiro(texto)).toBe(esperado);
  });
});

describe("lerDataShopee", () => {
  it("dd/mm/aaaa hh:mm em São Paulo (UTC-3)", () => {
    expect(lerDataShopee("01/12/2026 10:30")).toBe("2026-12-01T13:30:00.000Z");
  });
  it("ISO sem fuso é horário de São Paulo", () => {
    expect(lerDataShopee("2026-12-02 08:15:00")).toBe("2026-12-02T11:15:00.000Z");
  });
  it("ISO com fuso respeita o fuso", () => {
    expect(lerDataShopee("2026-12-02T08:15:00Z")).toBe("2026-12-02T08:15:00.000Z");
  });
  it("só data vira meia-noite de São Paulo", () => {
    expect(lerDataShopee("05/12/2026")).toBe("2026-12-05T03:00:00.000Z");
  });
  it("inválida dá null", () => {
    expect(lerDataShopee("31/02/2026 10:00")).toBeNull();
    expect(lerDataShopee("ontem")).toBeNull();
  });
});

describe("converterLinhas", () => {
  it("pedido em 2 linhas vira 1 pedido com 2 itens", () => {
    const r = conv([
      ["A1", "Concluído", "01/12/2026 10:30", "CAM-A", "Camisa A", "2", "50,00"],
      ["A1", "Concluído", "01/12/2026 10:30", "CAM-B", "Camisa B", "1", "30,00"],
    ]);
    expect(r.erros).toEqual([]);
    expect(r.pedidos).toHaveLength(1);
    const p = r.pedidos[0];
    expect(p.canal).toBe("shopee");
    expect(p.itens).toHaveLength(2);
    expect(p.itens[0].chaveItem).not.toBe(p.itens[1].chaveItem);
    expect(p.receitaCentavos).toBe(2 * 5000 + 3000);
    expect(p.status).toBe("entregue");
  });

  it('"R$ 1.234,56" vira 123456 centavos', () => {
    const r = conv([["A1", "Enviado", "01/12/2026", "X", "t", "1", "R$ 1.234,56"]]);
    expect(r.pedidos[0].itens[0].precoUnitarioCentavos).toBe(123456);
    expect(r.pedidos[0].receitaCentavos).toBe(123456);
  });

  it("sem colunas de taxa, estima pelas alíquotas 14/2/0 sobre receita 10000", () => {
    const r = conv([["A1", "Enviado", "01/12/2026", "X", "t", "1", "100,00"]]);
    expect(r.pedidos[0].receitaCentavos).toBe(10000);
    expect(r.pedidos[0].taxaCanalCentavos).toBe(1600);
    expect(r.pedidos[0].taxaEstimada).toBe(true);
    expect(r.pedidos[0].freteVendedorCentavos).toBe(0);
    expect(r.pedidos[0].freteEstimado).toBe(true);
  });

  it("taxas presentes no arquivo são somadas e não estimadas", () => {
    const r = conv(
      [["A1", "Enviado", "01/12/2026", "X", "t", "1", "100,00", "14,00", "2,00", "0,00", "6,00"]],
      {
        cabecalhos: [...CAB, "com", "serv", "trans", "frete"],
        mapeamento: { ...MAP, comissao: "com", taxa_servico: "serv", taxa_transacao: "trans", frete_vendedor: "frete" },
      },
    );
    expect(r.pedidos[0].taxaCanalCentavos).toBe(1600);
    expect(r.pedidos[0].taxaEstimada).toBe(false);
    expect(r.pedidos[0].freteVendedorCentavos).toBe(600);
    expect(r.pedidos[0].freteEstimado).toBe(false);
  });

  it("taxas repetidas em cada linha do pedido contam uma vez", () => {
    const r = conv(
      [
        ["A1", "Enviado", "01/12/2026", "X", "t", "1", "50,00", "8,00"],
        ["A1", "Enviado", "01/12/2026", "Y", "u", "1", "50,00", "8,00"],
      ],
      { cabecalhos: [...CAB, "com"], mapeamento: { ...MAP, comissao: "com", taxa_servico: undefined } },
    );
    // comissão 800 do arquivo + serviço 2% e transação 0% estimados
    expect(r.pedidos[0].taxaCanalCentavos).toBe(800 + 200);
    expect(r.pedidos[0].taxaEstimada).toBe(true);
  });

  it("receita é bruta e o desconto fica separado (não desconta duas vezes)", () => {
    const r = conv(
      [["A1", "Enviado", "01/12/2026", "X", "t", "2", "50,00", "10,00"]],
      { cabecalhos: [...CAB, "desc"], mapeamento: { ...MAP, desconto_vendedor: "desc" } },
    );
    expect(r.pedidos[0].receitaCentavos).toBe(10000);
    expect(r.pedidos[0].descontoCentavos).toBe(1000);
  });

  it("linha sem id_pedido vira erro com o número da linha e as demais seguem", () => {
    const r = conv([
      ["A1", "Enviado", "01/12/2026", "X", "t", "1", "10,00"],
      ["", "Enviado", "01/12/2026", "X", "t", "1", "10,00"],
      ["A2", "Enviado", "01/12/2026", "X", "t", "1", "10,00"],
    ]);
    expect(r.pedidos.map((p) => p.idExterno)).toEqual(["A1", "A2"]);
    expect(r.erros).toEqual([{ linha: 3, motivo: expect.stringContaining("pedido") }]);
  });

  it.each(["0", "abc", "-1", "1,5"])("quantidade %s é erro", (q) => {
    const r = conv([["A1", "Enviado", "01/12/2026", "X", "t", q, "10,00"]]);
    expect(r.pedidos).toEqual([]);
    expect(r.erros).toHaveLength(1);
    expect(r.erros[0].linha).toBe(2);
  });

  it("preço ou data inválidos são erro", () => {
    const r = conv([
      ["A1", "Enviado", "01/12/2026", "X", "t", "1", "grátis"],
      ["A2", "Enviado", "quando?", "X", "t", "1", "10,00"],
    ]);
    expect(r.pedidos).toEqual([]);
    expect(r.erros.map((e) => e.linha)).toEqual([2, 3]);
  });

  it("linha ruim descarta o pedido inteiro (nenhum item vai), com erro e aviso", () => {
    const r = conv([
      ["A1", "Enviado", "01/12/2026", "X", "t", "1", "10,00"],
      ["A1", "Enviado", "01/12/2026", "Y", "t", "0", "10,00"],
      ["A2", "Enviado", "01/12/2026", "X", "t", "1", "10,00"],
    ]);
    expect(r.pedidos.map((p) => p.idExterno)).toEqual(["A2"]);
    expect(r.erros).toHaveLength(1);
    expect(r.erros[0].linha).toBe(3);
    expect(r.avisos).toContain("Pedido A1 ignorado: corrija a linha 3");
  });

  it("linha ruim antes da boa também descarta o pedido", () => {
    const r = conv([
      ["A1", "Enviado", "01/12/2026", "Y", "t", "abc", "10,00"],
      ["A1", "Enviado", "01/12/2026", "X", "t", "1", "10,00"],
    ]);
    expect(r.pedidos).toEqual([]);
    expect(r.avisos).toContain("Pedido A1 ignorado: corrija a linha 2");
  });

  it("taxa estimada incide sobre receita menos desconto do vendedor", () => {
    const r = conv(
      [["A1", "Enviado", "01/12/2026", "X", "t", "1", "100,00", "50,00"]],
      { cabecalhos: [...CAB, "desc"], mapeamento: { ...MAP, desconto_vendedor: "desc" } },
    );
    expect(r.pedidos[0].receitaCentavos).toBe(10000);
    expect(r.pedidos[0].taxaCanalCentavos).toBe(800); // 16% de 50,00
  });

  it("status por palavra contida", () => {
    const r = conv([["A1", "Pedido pago", "01/12/2026", "X", "t", "1", "10,00"]]);
    expect(r.pedidos[0].status).toBe("pago");
  });

  it("data de cancelamento inválida gera aviso próprio", () => {
    const r = conv(
      [["A1", "Cancelado", "01/12/2026 10:00", "X", "t", "1", "10,00", "sei lá"]],
      { cabecalhos: [...CAB, "canc"], mapeamento: { ...MAP, data_cancelamento: "canc" } },
    );
    expect(r.avisos.join(" ")).toContain("Data de cancelamento inválida");
    expect(r.pedidos[0].canceladoEm).toBe(r.pedidos[0].dataVenda);
  });

  it.each([
    ["Cancelado", "cancelado"],
    ["Devolução / Reembolso", "devolvido"],
    ["Concluído", "entregue"],
    ["Entregue", "entregue"],
    ["Enviado", "enviado"],
    ["A enviar", "pago"],
    ["Pago", "pago"],
    ["Pedido pago", "pago"],
    ["Não pago", "pendente"],
    ["Nao pago", "pendente"],
    ["NÃO PAGO", "pendente"],
    ["Aguardando pagamento", "pendente"],
    ["Pagamento pendente", "pendente"],
  ])("status %s vira %s", (texto, esperado) => {
    const r = conv([["A1", texto, "01/12/2026", "X", "t", "1", "10,00"]]);
    expect(r.pedidos[0].status).toBe(esperado);
    expect(r.avisos.join(" ")).not.toContain("Status não reconhecido");
  });

  it("status desconhecido vira pendente com aviso", () => {
    const r = conv([["A1", "Coisa nova", "01/12/2026", "X", "t", "1", "10,00"]]);
    expect(r.pedidos[0].status).toBe("pendente");
    expect(r.avisos.join(" ")).toContain("Coisa nova");
  });

  it("cancelado usa a data de cancelamento; sem ela, cai na data da venda com aviso", () => {
    const comData = conv(
      [["A1", "Cancelado", "01/12/2026 10:00", "X", "t", "1", "10,00", "02/12/2026 12:00"]],
      { cabecalhos: [...CAB, "canc"], mapeamento: { ...MAP, data_cancelamento: "canc" } },
    );
    expect(comData.pedidos[0].canceladoEm).toBe("2026-12-02T15:00:00.000Z");
    const semData = conv([["A1", "Cancelado", "01/12/2026 10:00", "X", "t", "1", "10,00"]]);
    expect(semData.pedidos[0].canceladoEm).toBe(semData.pedidos[0].dataVenda);
    expect(semData.avisos.length).toBeGreaterThan(0);
  });

  it("devolvido preenche devolvidoEm", () => {
    const r = conv([["A1", "Devolvido", "01/12/2026 10:00", "X", "t", "1", "10,00"]]);
    expect(r.pedidos[0].devolvidoEm).not.toBeNull();
    expect(r.pedidos[0].canceladoEm).toBeNull();
  });

  it("chaveExterna é o SKU em maiúsculas ou titulo:<título normalizado>", () => {
    const r = conv([
      ["A1", "Enviado", "01/12/2026", " cam-onca-pre-m ", "Camiseta Onça", "1", "10,00"],
      ["A1", "Enviado", "01/12/2026", "", "  Caneca  LOBO ção ", "1", "10,00"],
    ]);
    const [a, b] = r.pedidos[0].itens;
    expect(a.chaveExterna).toBe("CAM-ONCA-PRE-M");
    expect(a.skuExterno).toBe("CAM-ONCA-PRE-M");
    expect(b.chaveExterna).toBe("titulo:caneca lobo cao");
    expect(b.skuExterno).toBeNull();
  });

  it("propaga o importacaoId e deixa os campos do ML vazios", () => {
    const r = conv([["A1", "Enviado", "01/12/2026", "X", "t", "1", "10,00"]], {
      importacaoId: "imp-1",
    });
    const p = r.pedidos[0];
    expect(p.importacaoId).toBe("imp-1");
    expect(p.atualizadoExternoEm).toBeNull();
    expect(p.envioIdExterno).toBeNull();
  });

  it("alíquota nula estima zero e avisa", () => {
    const r = conv([["A1", "Enviado", "01/12/2026", "X", "t", "1", "100,00"]], {
      aliquotas: { comissao: null, servico: null, transacao: null },
    });
    expect(r.pedidos[0].taxaCanalCentavos).toBe(0);
    expect(r.avisos.join(" ")).toMatch(/alíquota/i);
  });

  it("não guarda colunas fora do mapeamento (dados do comprador)", () => {
    const r = conv(
      [["A1", "Enviado", "01/12/2026", "X", "t", "1", "10,00", "Fulano da Silva", "123.456.789-00"]],
      { cabecalhos: [...CAB, "Nome do comprador", "CPF"] },
    );
    const texto = JSON.stringify(r);
    expect(texto).not.toContain("Fulano");
    expect(texto).not.toContain("123.456");
  });
});
