import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { tabelasFalsas, type TabelasFalsas } from "@/test/tabelas-falsas";

vi.mock("server-only", () => ({}));

const { criarClienteServidor } = vi.hoisted(() => ({ criarClienteServidor: vi.fn() }));
vi.mock("@/lib/supabase/servidor", () => ({ criarClienteServidor }));

const { listarVendas, filtrosDaUrl, carregarDetalheVenda, carregarFilaSemVinculo, POR_PAGINA } =
  await import("@/lib/painel/vendas");

const PERIODO = { inicio: "2026-12-01", fim: "2026-12-10" };
const UUID = "6f1c3a52-1b6e-4f4a-9a53-0d2f5c9e7b11";

const pedido = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  id_externo: `EXT-${id}`,
  canal: "mercado_livre",
  status: "pago",
  data_venda: "2026-12-05T15:00:00Z",
  cancelado_em: null,
  devolvido_em: null,
  receita: 100,
  desconto: 0,
  taxa_canal: 10,
  frete_vendedor: 0,
  taxa_estimada: false,
  frete_estimado: false,
  ...extra,
});
const item = (pedidoId: string, extra: Record<string, unknown> = {}) => ({
  id: `i-${pedidoId}`,
  pedido_id: pedidoId,
  variacao_id: "v1",
  quantidade: 1,
  preco_unitario: 100,
  titulo: `Camiseta ${pedidoId}`,
  chave_externa: `SKU-${pedidoId}`,
  ...extra,
});
const ligacao = (pedidoId: string, extra: Record<string, unknown> = {}) => ({
  id: `l-${pedidoId}`,
  pedido_id: pedidoId,
  fornecedor_id: "f1",
  status: "produzindo",
  custo_real: null,
  frete_fornecedor: null,
  produzido_em: null,
  ativo: true,
  ...extra,
});

function dados(extra: TabelasFalsas = {}): TabelasFalsas {
  return {
    configuracoes: [
      { chave: "imposto_percentual", valor: 10 },
      { chave: "horas_alerta_sem_fornecedor", valor: 48 },
    ],
    fornecedores: [{ id: "f1", slug: "montink" }],
    variacoes: [{ id: "v1", produto_id: "pr1" }],
    custos_fornecedor: [
      { variacao_id: "v1", fornecedor_id: "f1", custo: 40, vigente_desde: "2026-01-01T00:00:00Z" },
    ],
    pedidos: [
      pedido("completo", { data_venda: "2026-12-05T15:00:00Z", taxa_estimada: true }),
      pedido("incompleto", { data_venda: "2026-12-06T15:00:00Z", canal: "shopee" }),
      pedido("cancelado-produzido", {
        data_venda: "2026-12-03T15:00:00Z",
        status: "cancelado",
        cancelado_em: "2026-12-04T15:00:00Z",
      }),
      pedido("recente", { data_venda: "2026-12-10T11:00:00Z" }),
      pedido("fora-do-periodo", { data_venda: "2026-11-20T15:00:00Z" }),
    ],
    itens_pedido: [
      item("completo"),
      item("incompleto", { variacao_id: null }),
      item("cancelado-produzido"),
      item("recente"),
      item("fora-do-periodo"),
    ],
    pedidos_fornecedor: [
      ligacao("completo"),
      ligacao("cancelado-produzido", { status: "produzindo" }),
    ],
    ...extra,
  };
}

let banco: ReturnType<typeof tabelasFalsas>;
function usar(d: TabelasFalsas) {
  banco = tabelasFalsas(d);
  criarClienteServidor.mockResolvedValue(banco.cliente);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
  vi.spyOn(console, "error").mockImplementation(() => {});
  criarClienteServidor.mockReset();
});
afterEach(() => vi.useRealTimers());

describe("filtrosDaUrl", () => {
  const HOJE = new Date("2026-12-10T15:00:00Z");

  it("valores inválidos viram o padrão (30d, página 1, sem filtro)", () => {
    const f = filtrosDaUrl(
      { canal: "amazon", status: "x", periodo: "ontem", pagina: "-3" },
      HOJE,
    );
    expect(f).toEqual({
      canal: undefined,
      status: undefined,
      preset: "30d",
      periodo: { inicio: "2026-11-11", fim: "2026-12-10" },
      pagina: 1,
    });
  });

  it("aceita canal, status, período e página válidos", () => {
    const f = filtrosDaUrl(
      { canal: "shopee", status: "cancelado", periodo: "mes", pagina: "3" },
      HOJE,
    );
    expect(f).toMatchObject({ canal: "shopee", status: "cancelado", preset: "mes", pagina: 3 });
  });

  it("página não numérica, decimal ou gigante volta para 1", () => {
    for (const pagina of ["abc", "2.5", "0", "99999999999", undefined, ["2", "3"]]) {
      const esperado = Array.isArray(pagina) ? 2 : 1;
      expect(filtrosDaUrl({ pagina }, HOJE).pagina).toBe(esperado);
    }
  });
});

describe("listarVendas", () => {
  it("lista os pedidos do período, do mais novo para o mais antigo", async () => {
    usar(dados());
    const { linhas, total } = await listarVendas({ periodo: PERIODO, pagina: 1 });
    expect(total).toBe(4);
    expect(linhas.map((l) => l.id)).toEqual(["recente", "incompleto", "completo", "cancelado-produzido"]);
  });

  it("monta lucro, selos e status do fornecedor de cada linha", async () => {
    usar(dados());
    const { linhas } = await listarVendas({ periodo: PERIODO, pagina: 1 });
    const por = Object.fromEntries(linhas.map((l) => [l.id, l]));

    // 10000 - 1000 (taxa) - 4000 (custo) - 1000 (imposto 10%)
    expect(por.completo).toEqual({
      id: "completo",
      canal: "mercado_livre",
      idExterno: "EXT-completo",
      dataVenda: "2026-12-05T15:00:00Z",
      status: "pago",
      receitaCentavos: 10000,
      lucroCentavos: 4000,
      custoIncompleto: false,
      estimado: true,
      statusFornecedor: "produzindo",
      horasSemFornecedor: null,
    });
    // item sem variação: lucro desconhecido, nunca inventado
    expect(por.incompleto).toMatchObject({ lucroCentavos: null, custoIncompleto: true, statusFornecedor: null });
    // venda (+4000) e estorno (-10000 receita +1000 taxa +1000 imposto = -8000) somam -4000
    expect(por["cancelado-produzido"].lucroCentavos).toBe(-4000);
  });

  it("horasSemFornecedor só aparece acima do limite de horas_alerta_sem_fornecedor", async () => {
    usar(dados());
    const { linhas } = await listarVendas({ periodo: PERIODO, pagina: 1 });
    const por = Object.fromEntries(linhas.map((l) => [l.id, l]));
    expect(por.recente.horasSemFornecedor).toBeNull(); // 1 h
    expect(por.incompleto.horasSemFornecedor).toBe(93); // 6/12 15:00 -> 10/12 12:00 = 93 h
    expect(por.completo.horasSemFornecedor).toBeNull(); // tem fornecedor

    // com limite de 100 h, nenhum passa; com 24 h, "incompleto" continua e "recente" não
    usar(dados({ configuracoes: [
      { chave: "imposto_percentual", valor: 10 },
      { chave: "horas_alerta_sem_fornecedor", valor: 100 },
    ] }));
    const r100 = await listarVendas({ periodo: PERIODO, pagina: 1 });
    expect(r100.linhas.every((l) => l.horasSemFornecedor === null)).toBe(true);
  });

  it("cancelado sem ligação não pede fornecedor (não é venda)", async () => {
    usar(dados({
      pedidos: [pedido("c", { status: "cancelado", cancelado_em: "2026-12-04T15:00:00Z", data_venda: "2026-12-01T15:00:00Z" })],
      itens_pedido: [item("c")],
      pedidos_fornecedor: [],
    }));
    const { linhas } = await listarVendas({ periodo: PERIODO, pagina: 1 });
    expect(linhas[0]).toMatchObject({ horasSemFornecedor: null, lucroCentavos: null });
  });

  it("filtra por canal e por status", async () => {
    usar(dados());
    const shopee = await listarVendas({ periodo: PERIODO, pagina: 1, canal: "shopee" });
    expect(shopee.linhas.map((l) => l.id)).toEqual(["incompleto"]);
    const canc = await listarVendas({ periodo: PERIODO, pagina: 1, status: "cancelado" });
    expect(canc.total).toBe(1);
  });

  it("com filtro cancelado/devolvido, mostra também o pedido cancelado ou devolvido no período, vendido antes", async () => {
    usar(dados({
      pedidos: [
        pedido("canc-nov", { status: "cancelado", data_venda: "2026-11-20T15:00:00Z", cancelado_em: "2026-12-04T15:00:00Z" }),
        pedido("canc-nov-antigo", { status: "cancelado", data_venda: "2026-11-10T15:00:00Z", cancelado_em: "2026-11-12T15:00:00Z" }),
        pedido("dev-nov", { status: "devolvido", data_venda: "2026-11-20T15:00:00Z", devolvido_em: "2026-12-05T15:00:00Z" }),
        pedido("pago-nov", { data_venda: "2026-11-20T15:00:00Z" }),
      ],
      itens_pedido: [item("canc-nov"), item("canc-nov-antigo"), item("dev-nov"), item("pago-nov")],
      pedidos_fornecedor: [ligacao("canc-nov"), ligacao("dev-nov")],
    }));
    const canc = await listarVendas({ periodo: PERIODO, pagina: 1, status: "cancelado" });
    expect(canc.linhas.map((l) => l.id)).toEqual(["canc-nov"]);
    const dev = await listarVendas({ periodo: PERIODO, pagina: 1, status: "devolvido" });
    expect(dev.linhas.map((l) => l.id)).toEqual(["dev-nov"]);
    // sem filtro de status, vale só a data da venda
    const todos = await listarVendas({ periodo: PERIODO, pagina: 1 });
    expect(todos.total).toBe(0);
  });

  it("pagina de 20 em 20 e mantém o total", async () => {
    const muitos = Array.from({ length: POR_PAGINA + 5 }, (_, i) =>
      pedido(`p${String(i).padStart(2, "0")}`, {
        data_venda: `2026-12-0${(i % 9) + 1}T15:00:00Z`,
      }),
    );
    usar(dados({
      pedidos: muitos,
      itens_pedido: muitos.map((p) => item(p.id)),
      pedidos_fornecedor: muitos.map((p) => ligacao(p.id)),
    }));
    const p1 = await listarVendas({ periodo: PERIODO, pagina: 1 });
    const p2 = await listarVendas({ periodo: PERIODO, pagina: 2 });
    expect(p1.total).toBe(25);
    expect(p1.linhas).toHaveLength(20);
    expect(p2.linhas).toHaveLength(5);
    expect(new Set([...p1.linhas, ...p2.linhas].map((l) => l.id)).size).toBe(25);
  });

  it("erro de leitura vira mensagem simples", async () => {
    usar(dados());
    banco.falharEm("pedidos");
    await expect(listarVendas({ periodo: PERIODO, pagina: 1 })).rejects.toThrow(
      "Não foi possível carregar os pedidos. Tente de novo.",
    );
  });
});

describe("carregarDetalheVenda", () => {
  const ID_COMPLETO = UUID;
  const ID_CANC = "7a1c3a52-1b6e-4f4a-9a53-0d2f5c9e7b22";
  const ID_PEND = "8b1c3a52-1b6e-4f4a-9a53-0d2f5c9e7b33";

  function dadosDetalhe() {
    return dados({
      pedidos: [
        pedido(ID_COMPLETO, { taxa_estimada: true, frete_vendedor: 5, desconto: 10 }),
        pedido(ID_CANC, { status: "cancelado", cancelado_em: "2026-12-07T15:00:00Z", data_venda: "2026-12-03T15:00:00Z" }),
        pedido(ID_PEND, { status: "pendente" }),
      ],
      itens_pedido: [
        item(ID_COMPLETO, { quantidade: 2, preco_unitario: 50, titulo: "Camiseta Onça" }),
        item(ID_CANC),
        item(ID_PEND, { variacao_id: null }),
      ],
      pedidos_fornecedor: [ligacao(ID_COMPLETO), ligacao(ID_CANC)],
    });
  }

  it("id que não é UUID ou não existe devolve null (sem consultar o banco)", async () => {
    usar(dadosDetalhe());
    expect(await carregarDetalheVenda("../../etc")).toBeNull();
    expect(banco.chamadasRpc).toHaveLength(0);
    expect(await carregarDetalheVenda("11111111-1111-4111-8111-111111111111")).toBeNull();
  });

  it("conta linha a linha: as linhas somam exatamente o lucro", async () => {
    usar(dadosDetalhe());
    const d = await carregarDetalheVenda(ID_COMPLETO);
    expect(d).not.toBeNull();
    const venda = d!.contas[0];
    // receita 100 - desconto 10 = 90; taxa 10; frete 5; custo 2 x 40 = 80; imposto 10% de 90 = 9
    expect(venda.tipo).toBe("venda");
    expect(venda.linhas.map((l) => [l.id, l.efeitoCentavos])).toEqual([
      ["receita", 9000],
      ["taxa_canal", -1000],
      ["frete_vendedor", -500],
      ["custo_fornecedor", -8000],
      ["imposto", -900],
    ]);
    expect(venda.lucroCentavos).toBe(9000 - 1000 - 500 - 8000 - 900);
    expect(venda.linhas.reduce((n, l) => n + l.efeitoCentavos, 0)).toBe(venda.lucroCentavos);
    expect(d).toMatchObject({
      idExterno: `EXT-${ID_COMPLETO}`,
      descontoCentavos: 1000,
      impostoPercentual: 10,
      estimado: true,
      custoIncompleto: false,
      lucroTotalCentavos: venda.lucroCentavos,
      statusFornecedor: "produzindo",
    });
    expect(d!.itens).toEqual([
      expect.objectContaining({
        titulo: "Camiseta Onça",
        quantidade: 2,
        precoUnitarioCentavos: 5000,
        custoUnitarioCentavos: 4000,
        variacaoId: "v1",
      }),
    ]);
    expect(d!.avisos.join(" ")).toMatch(/estimad/i);
  });

  it("cancelado depois de produzido mostra venda e estorno, e a soma fecha", async () => {
    usar(dadosDetalhe());
    const d = await carregarDetalheVenda(ID_CANC);
    expect(d!.contas.map((c) => c.tipo)).toEqual(["venda", "estorno"]);
    const [venda, estorno] = d!.contas;
    expect(estorno.dia).toBe("2026-12-07");
    expect(estorno.motivoEstorno).toBe("cancelado");
    for (const c of d!.contas) {
      expect(c.linhas.reduce((n, l) => n + l.efeitoCentavos, 0)).toBe(c.lucroCentavos);
    }
    expect(d!.lucroTotalCentavos).toBe(venda.lucroCentavos + estorno.lucroCentavos);
    expect(d!.lucroTotalCentavos).toBe(-4000);
  });

  it("pendente e item sem vínculo: sem contas, lucro null e avisos claros", async () => {
    usar(dadosDetalhe());
    const d = await carregarDetalheVenda(ID_PEND);
    expect(d!.contas).toEqual([]);
    expect(d!.lucroTotalCentavos).toBeNull();
    expect(d!.itens[0]).toMatchObject({ variacaoId: null, custoUnitarioCentavos: null });
    expect(d!.avisos.join(" ")).toMatch(/pago/i);
  });
});

describe("carregarFilaSemVinculo", () => {
  it("agrupa os itens sem vínculo e lista as variações para escolher", async () => {
    usar(dados({
      itens_pedido: [
        item("completo", { variacao_id: null, pedidos: { canal: "mercado_livre" }, quantidade: 2 }),
        item("incompleto", { variacao_id: null, chave_externa: "SKU-completo", pedidos: { canal: "mercado_livre" } }),
      ],
      produtos: [{ id: "pr1", estampa: "Onça", peca: "Camiseta", descricao: null, ativo: true }],
      variacoes: [
        { id: "v1", produto_id: "pr1", cor: "Preta", tamanho: "M", sku: "ONC-CAM-PRE-M", ativo: true },
        { id: "v2", produto_id: "pr1", cor: "Branca", tamanho: "G", sku: "ONC-CAM-BRA-G", ativo: false },
      ],
      custo_vigente: [],
    }));
    const r = await carregarFilaSemVinculo();
    // as duas linhas têm a mesma chave no mesmo canal: um grupo só
    expect(r.itens).toHaveLength(1);
    expect(r.itens[0]).toMatchObject({ chaveExterna: "SKU-completo", pedidos: 2, quantidade: 3 });
    expect(r.variacoes).toEqual([
      { id: "v1", rotulo: "Onça · Camiseta · Preta · M", sku: "ONC-CAM-PRE-M" },
    ]);
  });
});
