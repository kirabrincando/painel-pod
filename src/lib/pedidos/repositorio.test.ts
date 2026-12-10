import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/tipos";
import {
  gravarPedidoNormalizado,
  listarItensSemVinculo,
  vincularItem,
} from "@/lib/pedidos/repositorio";
import type { PedidoNormalizado } from "@/lib/pedidos/tipos";

// "server-only" lança fora do servidor do React; no teste vira um módulo vazio.
vi.mock("server-only", () => ({}));

const PEDIDO: PedidoNormalizado = {
  canal: "mercado_livre",
  idExterno: "2000012345678",
  status: "pago",
  dataVenda: "2026-12-01T12:00:00.000Z",
  canceladoEm: null,
  devolvidoEm: null,
  receitaCentavos: 12990,
  descontoCentavos: 0,
  taxaCanalCentavos: 1819,
  freteVendedorCentavos: 29,
  taxaEstimada: false,
  freteEstimado: true,
  envioIdExterno: "4455",
  packId: null,
  atualizadoExternoEm: "2026-12-01T12:05:00.000Z",
  importacaoId: null,
  itens: [
    {
      chaveItem: "MLB1:0",
      chaveExterna: "CAM-ONCA-PRE-M",
      skuExterno: "CAM-ONCA-PRE-M",
      anuncioIdExterno: "MLB1",
      titulo: "Camiseta Onça",
      quantidade: 2,
      precoUnitarioCentavos: 6495,
    },
  ],
};

function clienteComRpc(resposta: { data: unknown; error: unknown }) {
  const rpc = vi.fn(async () => resposta);
  return { rpc, cliente: { rpc } as unknown as SupabaseClient<Database> };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("gravarPedidoNormalizado", () => {
  it("chama gravar_pedido com o dinheiro em reais e repassa o resultado", async () => {
    const { rpc, cliente } = clienteComRpc({
      data: [{ pedido_id: "uuid-1", novo: true, ignorado: false }],
      error: null,
    });
    const r = await gravarPedidoNormalizado(cliente, PEDIDO);

    expect(r).toEqual({ pedidoId: "uuid-1", novo: true, ignorado: false });
    expect(rpc).toHaveBeenCalledTimes(1);
    const [nome, args] = rpc.mock.calls[0] as unknown as [
      string,
      { p: Record<string, unknown> },
    ];
    expect(nome).toBe("gravar_pedido");
    expect(args.p).toMatchObject({
      canal: "mercado_livre",
      id_externo: "2000012345678",
      status: "pago",
      receita: 129.9,
      desconto: 0,
      taxa_canal: 18.19,
      frete_vendedor: 0.29,
      taxa_estimada: false,
      frete_estimado: true,
      envio_id_externo: "4455",
      pack_id: null,
      importacao_id: null,
    });
    expect(args.p.itens).toEqual([
      {
        chave_item: "MLB1:0",
        chave_externa: "CAM-ONCA-PRE-M",
        sku_externo: "CAM-ONCA-PRE-M",
        anuncio_id_externo: "MLB1",
        titulo: "Camiseta Onça",
        quantidade: 2,
        preco_unitario: 64.95,
      },
    ]);
  });

  it("repassa pedido ignorado (notificação mais velha que a gravada)", async () => {
    const { cliente } = clienteComRpc({
      data: [{ pedido_id: "uuid-1", novo: false, ignorado: true }],
      error: null,
    });
    expect(await gravarPedidoNormalizado(cliente, PEDIDO)).toEqual({
      pedidoId: "uuid-1",
      novo: false,
      ignorado: true,
    });
  });

  it("erro do RPC vira mensagem em pt-BR, sem o payload nem o detalhe do banco", async () => {
    const { cliente } = clienteComRpc({
      data: null,
      error: { code: "22023", message: "gravar_pedido: canal inválido 2000012345678" },
    });
    const erro = await gravarPedidoNormalizado(cliente, PEDIDO).catch((e: Error) => e);
    expect(erro).toBeInstanceOf(Error);
    expect((erro as Error).message).toBe("Não foi possível gravar o pedido. Tente de novo.");
    expect((erro as Error).message).not.toContain("2000012345678");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("Camiseta Onça");
  });

  it("resposta vazia também é erro, não sucesso", async () => {
    const { cliente } = clienteComRpc({ data: [], error: null });
    await expect(gravarPedidoNormalizado(cliente, PEDIDO)).rejects.toThrow(
      "Não foi possível gravar o pedido",
    );
  });

  it("centavos fracionados não são gravados em silêncio", async () => {
    const { rpc, cliente } = clienteComRpc({ data: [], error: null });
    await expect(
      gravarPedidoNormalizado(cliente, { ...PEDIDO, receitaCentavos: 100.5 }),
    ).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("vincularItem", () => {
  it("chama vincular_item e devolve quantos itens foram atualizados", async () => {
    const { rpc, cliente } = clienteComRpc({ data: 3, error: null });
    const n = await vincularItem(cliente, { canal: "shopee", chaveExterna: "X", variacaoId: "v1" });
    expect(n).toBe(3);
    expect(rpc).toHaveBeenCalledWith("vincular_item", {
      p_canal: "shopee",
      p_chave: "X",
      p_variacao: "v1",
    });
  });

  it("erro vira mensagem em pt-BR", async () => {
    const { cliente } = clienteComRpc({ data: null, error: { code: "23503", message: "fk vinculos_sku" } });
    await expect(
      vincularItem(cliente, { canal: "shopee", chaveExterna: "X", variacaoId: "v1" }),
    ).rejects.toThrow("Não foi possível vincular o item. Tente de novo.");
  });
});

describe("listarItensSemVinculo", () => {
  function clienteComItens(linhas: unknown[], erro: unknown = null) {
    let lido = false;
    const consulta: Record<string, unknown> = {};
    for (const m of ["select", "is", "order", "range"]) consulta[m] = () => consulta;
    consulta.then = (resolver: (r: unknown) => void) => {
      const dados = lido ? [] : linhas;
      lido = true;
      resolver({ data: erro ? null : dados, error: erro });
    };
    return { from: vi.fn(() => consulta) } as unknown as SupabaseClient<Database>;
  }

  it("agrupa por canal e chave externa, com contagem e quantidade", async () => {
    const cliente = clienteComItens([
      { chave_externa: "A", sku_externo: "A", titulo: "Cam A", quantidade: 2, pedidos: { canal: "mercado_livre" } },
      { chave_externa: "A", sku_externo: "A", titulo: "Cam A", quantidade: 1, pedidos: { canal: "mercado_livre" } },
      { chave_externa: "A", sku_externo: "A", titulo: "Cam A", quantidade: 1, pedidos: { canal: "shopee" } },
      { chave_externa: "B", sku_externo: null, titulo: "Cam B", quantidade: 5, pedidos: { canal: "mercado_livre" } },
    ]);
    expect(await listarItensSemVinculo(cliente)).toEqual([
      { canal: "mercado_livre", chaveExterna: "A", skuExterno: "A", titulo: "Cam A", pedidos: 2, quantidade: 3 },
      { canal: "mercado_livre", chaveExterna: "B", skuExterno: null, titulo: "Cam B", pedidos: 1, quantidade: 5 },
      { canal: "shopee", chaveExterna: "A", skuExterno: "A", titulo: "Cam A", pedidos: 1, quantidade: 1 },
    ]);
  });

  it("erro de leitura não vira lista vazia", async () => {
    const cliente = clienteComItens([], { code: "XX", message: "detalhe interno" });
    await expect(listarItensSemVinculo(cliente)).rejects.toThrow(
      "Não foi possível carregar os itens sem vínculo. Tente de novo.",
    );
  });
});
