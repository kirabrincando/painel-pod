// ATENÇÃO: os nomes de coluna da Shopee abaixo são INVENTADOS (lista não
// confirmada com um arquivo real).
import { describe, expect, it } from "vitest";
import { CAMPOS_OBRIGATORIOS, sugerirMapeamento } from "@/lib/shopee/mapeamento";

const CABECALHOS = [
  "ID do pedido",
  "Status do pedido",
  "Data de criação do pedido",
  "Nº de referência do SKU",
  "Nome do Produto",
  "Quantidade",
  "Preço acordado",
  "Taxa de comissão",
];

describe("sugerirMapeamento", () => {
  it("acha os campos obrigatórios sem acento nem caixa", () => {
    const m = sugerirMapeamento(CABECALHOS);
    for (const campo of CAMPOS_OBRIGATORIOS) expect(m[campo]).toBeDefined();
    expect(m.id_pedido).toBe("ID do pedido");
    expect(m.data_pedido).toBe("Data de criação do pedido");
    expect(m.sku).toBe("Nº de referência do SKU");
    expect(m.preco_unitario).toBe("Preço acordado");
    expect(m.comissao).toBe("Taxa de comissão");
    expect(m.taxa_servico).toBeUndefined();
  });

  it("ignora diferença de caixa e acento", () => {
    const m = sugerirMapeamento(["id DO PEDIDO", "STATUS DO PEDIDO"]);
    expect(m.id_pedido).toBe("id DO PEDIDO");
    expect(m.status).toBe("STATUS DO PEDIDO");
  });

  it("o mapeamento salvo vence quando a coluna existe", () => {
    const m = sugerirMapeamento(["Pedido nº", "ID do pedido", "Quantidade"], {
      id_pedido: "Pedido nº",
    });
    expect(m.id_pedido).toBe("Pedido nº");
  });

  it("salvo apontando para coluna inexistente é ignorado", () => {
    const m = sugerirMapeamento(CABECALHOS, { id_pedido: "Coluna que sumiu" });
    expect(m.id_pedido).toBe("ID do pedido");
  });

  it("não usa a mesma coluna para dois campos", () => {
    const m = sugerirMapeamento(["Taxa de serviço", "Taxa de transação"]);
    expect(m.taxa_servico).toBe("Taxa de serviço");
    expect(m.taxa_transacao).toBe("Taxa de transação");
  });
});
