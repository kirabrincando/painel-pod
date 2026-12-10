// ATENÇÃO: pedidos e colunas da Shopee destes testes são INVENTADOS.
import { describe, expect, it } from "vitest";
import { classificarPedido, hashPedido, montarPrevia } from "@/lib/shopee/previa";
import type { PedidoNormalizado } from "@/lib/pedidos/tipos";

function pedido(extra: Partial<PedidoNormalizado> = {}): PedidoNormalizado {
  return {
    canal: "shopee",
    idExterno: "A1",
    status: "enviado",
    dataVenda: "2026-12-01T13:30:00.000Z",
    canceladoEm: null,
    devolvidoEm: null,
    receitaCentavos: 10000,
    descontoCentavos: 0,
    taxaCanalCentavos: 1600,
    freteVendedorCentavos: 0,
    taxaEstimada: true,
    freteEstimado: true,
    envioIdExterno: null,
    packId: null,
    atualizadoExternoEm: null,
    importacaoId: null,
    itens: [
      {
        chaveItem: "CAM-A:0",
        chaveExterna: "CAM-A",
        skuExterno: "CAM-A",
        anuncioIdExterno: null,
        titulo: "Camisa",
        quantidade: 1,
        precoUnitarioCentavos: 10000,
      },
    ],
    ...extra,
  };
}

describe("hashPedido", () => {
  it("é estável e ignora importacaoId e título", () => {
    const a = pedido();
    const b = pedido({ importacaoId: "x", itens: [{ ...a.itens[0], titulo: "Outro" }] });
    expect(hashPedido(a)).toBe(hashPedido(b));
  });
  it("muda quando o status muda", () => {
    expect(hashPedido(pedido())).not.toBe(hashPedido(pedido({ status: "cancelado" })));
  });
  it("não depende da ordem dos itens", () => {
    const i1 = pedido().itens[0];
    const i2 = { ...i1, chaveItem: "B:0", chaveExterna: "B" };
    expect(hashPedido(pedido({ itens: [i1, i2] }))).toBe(
      hashPedido(pedido({ itens: [i2, i1] })),
    );
  });
  it("aceita data em outro formato do mesmo instante", () => {
    expect(hashPedido(pedido({ dataVenda: "2026-12-01T10:30:00-03:00" }))).toBe(
      hashPedido(pedido()),
    );
  });
});

describe("classificarPedido / montarPrevia", () => {
  const novo = pedido({ idExterno: "N" });
  const igual = pedido({ idExterno: "I" });
  const mudou = pedido({ idExterno: "M", status: "cancelado" });
  const existentes = new Map([
    ["I", hashPedido(igual)],
    ["M", hashPedido(pedido({ idExterno: "M" }))],
  ]);

  it("classifica", () => {
    expect(classificarPedido(novo, existentes)).toBe("novo");
    expect(classificarPedido(igual, existentes)).toBe("igual");
    expect(classificarPedido(mudou, existentes)).toBe("atualizado");
  });

  it("conta novos, atualizados e iguais e limita a amostra", () => {
    const muitos = Array.from({ length: 30 }, (_, i) => pedido({ idExterno: `P${i}` }));
    const r = montarPrevia([novo, igual, mudou, ...muitos], existentes);
    expect(r).toMatchObject({ novos: 31, atualizados: 1, iguais: 1, semVinculo: 0 });
    expect(r.amostra.length).toBe(10);
  });

  it("conta pedidos com item sem vínculo quando recebe as chaves vinculadas", () => {
    const r = montarPrevia([novo, pedido({ idExterno: "Z", itens: [{ ...novo.itens[0], chaveExterna: "OUTRO" }] })], new Map(), new Set(["CAM-A"]));
    expect(r.semVinculo).toBe(1);
  });
});
