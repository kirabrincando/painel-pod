import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { tabelasFalsas, type TabelasFalsas } from "@/test/tabelas-falsas";

vi.mock("server-only", () => ({}));

const { criarClienteServidor } = vi.hoisted(() => ({ criarClienteServidor: vi.fn() }));
vi.mock("@/lib/supabase/servidor", () => ({ criarClienteServidor }));

const {
  carregarVisaoGeral,
  custoFixoDoPeriodo,
  valorDoGastoNoPeriodo,
  variacaoPercentual,
  variacaoEmPontos,
} = await import("@/lib/painel/visao-geral");

const PERIODO = { inicio: "2026-12-04", fim: "2026-12-10" }; // 7 dias; anterior: 27/11 a 03/12

const pedido = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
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
  titulo: "Camiseta",
  chave_externa: "SKU1",
  ...extra,
});
const ligacao = (pedidoId: string) => ({
  id: `l-${pedidoId}`,
  pedido_id: pedidoId,
  fornecedor_id: "f1",
  status: "produzindo",
  custo_real: null,
  frete_fornecedor: null,
  produzido_em: null,
  ativo: true,
});

function dados(extra: TabelasFalsas = {}): TabelasFalsas {
  return {
    configuracoes: [
      { chave: "imposto_percentual", valor: 10 },
      { chave: "custo_fixo_mensal", valor: 3100 },
      { chave: "horas_alerta_sem_fornecedor", valor: 48 },
    ],
    fornecedores: [{ id: "f1", slug: "montink" }],
    variacoes: [{ id: "v1", produto_id: "pr1" }],
    custos_fornecedor: [
      { variacao_id: "v1", fornecedor_id: "f1", custo: 40, vigente_desde: "2026-01-01T00:00:00Z" },
    ],
    pedidos: [
      // anterior: shopee, lucro 20000-2000-4000-2000 = 12000
      pedido("A", { canal: "shopee", data_venda: "2026-12-01T15:00:00Z", receita: 200, taxa_canal: 20 }),
      // atual: lucro 10000-1000-4000-1000 = 4000
      pedido("B"),
      // atual: item sem variação (custo incompleto) e sem fornecedor há mais de 48 h
      pedido("C", { data_venda: "2026-12-06T15:00:00Z" }),
      // atual: sem fornecedor, mas de 1 h atrás (dentro da janela de 48 h)
      pedido("D", { data_venda: "2026-12-10T11:00:00Z" }),
    ],
    itens_pedido: [
      item("A", { preco_unitario: 200 }),
      item("B"),
      item("C", { variacao_id: null, pedidos: { canal: "mercado_livre" } }),
      item("D"),
    ],
    pedidos_fornecedor: [ligacao("A"), ligacao("B")],
    gastos_anuncios: [
      { id: "g1", canal: null, inicio: "2026-12-01", fim: "2026-12-10", valor: 100, descricao: "Ads" },
      { id: "g2", canal: "shopee", inicio: "2026-11-01", fim: "2026-11-10", valor: 50, descricao: null },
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

describe("variacaoPercentual", () => {
  it("null quando o anterior é 0 ou não existe", () => {
    expect(variacaoPercentual(500, 0)).toBeNull();
    expect(variacaoPercentual(500, null)).toBeNull();
    expect(variacaoPercentual(null, 500)).toBeNull();
  });
  it("percentual com uma casa; base negativa usa o valor absoluto", () => {
    expect(variacaoPercentual(150, 100)).toBe(50);
    expect(variacaoPercentual(100, 300)).toBe(-66.7);
    expect(variacaoPercentual(-50, -100)).toBe(50);
  });
  it("margem varia em pontos percentuais", () => {
    expect(variacaoEmPontos(30, 60)).toBe(-30);
    expect(variacaoEmPontos(30, null)).toBeNull();
  });
});

describe("custo fixo e gastos proporcionais ao período", () => {
  it("custo fixo mensal por dia de cada mês coberto", () => {
    expect(custoFixoDoPeriodo(310000, { inicio: "2026-12-04", fim: "2026-12-10" })).toBe(70000);
    expect(custoFixoDoPeriodo(310000, { inicio: "2026-12-01", fim: "2026-12-31" })).toBe(310000);
    // fevereiro de 2026 tem 28 dias
    expect(custoFixoDoPeriodo(280000, { inicio: "2026-02-01", fim: "2026-02-28" })).toBe(280000);
    expect(custoFixoDoPeriodo(null, { inicio: "2026-12-04", fim: "2026-12-10" })).toBe(0);
  });
  it("gasto entra na proporção dos dias que se sobrepõem ao período", () => {
    const g = { inicio: "2026-12-01", fim: "2026-12-10", valorCentavos: 10000 };
    expect(valorDoGastoNoPeriodo(g, PERIODO)).toBe(7000);
    expect(valorDoGastoNoPeriodo(g, { inicio: "2026-12-11", fim: "2026-12-20" })).toBe(0);
    expect(valorDoGastoNoPeriodo(g, { inicio: "2026-11-01", fim: "2026-12-31" })).toBe(10000);
  });
});

describe("carregarVisaoGeral", () => {
  it("monta cartões, variação contra o período anterior, série e resultado do mês", async () => {
    usar(dados());
    const r = await carregarVisaoGeral(PERIODO);

    expect(r.temPedidos).toBe(true);
    expect(r.atual).toMatchObject({
      faturamentoCentavos: 30000,
      lucroCentavos: 8000,
      margemPercentual: 40,
      pedidos: 3,
      ticketMedioCentavos: 10000,
      pedidosCustoIncompleto: 1,
    });
    expect(r.anterior).toMatchObject({
      faturamentoCentavos: 20000,
      lucroCentavos: 12000,
      margemPercentual: 60,
      pedidos: 1,
    });
    expect(r.variacao).toEqual({
      faturamento: 50,
      lucro: -33.3,
      margem: -20,
      pedidos: 200,
      ticket: -50,
    });
    expect(r.serie).toHaveLength(7);
    expect(r.serie[1].dia).toBe("2026-12-05");
    expect(r.serie[1].porCanal.mercado_livre.faturamentoCentavos).toBe(10000);
    expect(r.resultadoMes).toEqual({
      lucroCentavos: 8000,
      custoFixoCentavos: 70000,
      gastosAnunciosCentavos: 7000,
      resultadoCentavos: 8000 - 70000 - 7000,
    });
    expect(r.gastosAnuncios).toEqual([
      {
        id: "g1",
        canal: null,
        inicio: "2026-12-01",
        fim: "2026-12-10",
        valorCentavos: 10000,
        valorNoPeriodoCentavos: 7000,
        descricao: "Ads",
      },
    ]);
  });

  it("passa os avisos ao diagnóstico, com a janela de horas no 'sem fornecedor'", async () => {
    usar(dados());
    const { diagnostico } = await carregarVisaoGeral(PERIODO);
    const ids = diagnostico.map((f) => f.id);
    expect(ids).toContain("pedidos-sem-fornecedor");
    expect(ids).toContain("itens-sem-vinculo");
    expect(ids).toContain("pedidos-sem-custo");
    // C (4 dias) conta; D (1 hora) não: "1 pedido", não 2
    const frase = diagnostico.find((f) => f.id === "pedidos-sem-fornecedor");
    expect(frase?.texto).toMatch(/^1 pedido sem pedido no fornecedor/);
  });

  it("avisa de cancelamento sem confirmação e estorno sem data", async () => {
    usar(
      dados({
        pedidos: [
          pedido("X", { status: "cancelado", cancelado_em: "2026-12-06T10:00:00Z" }),
          pedido("Y", { status: "cancelado", cancelado_em: null }),
        ],
        itens_pedido: [item("X"), item("Y")],
        pedidos_fornecedor: [ligacao("Y")],
      }),
    );
    const ids = (await carregarVisaoGeral(PERIODO)).diagnostico.map((f) => f.id);
    expect(ids).toContain("cancelamentos-sem-producao");
    expect(ids).toContain("estornos-sem-data");
  });

  it("variação é null quando o período anterior não tem dados", async () => {
    usar(dados({ pedidos: [pedido("B")], itens_pedido: [item("B")], pedidos_fornecedor: [ligacao("B")] }));
    const r = await carregarVisaoGeral(PERIODO);
    expect(r.variacao).toEqual({
      faturamento: null,
      lucro: null,
      margem: null,
      pedidos: null,
      ticket: null,
    });
  });

  it("sem nenhum pedido: temPedidos false e diagnóstico tranquilo", async () => {
    usar(dados({ pedidos: [], itens_pedido: [], pedidos_fornecedor: [], gastos_anuncios: [] }));
    const r = await carregarVisaoGeral(PERIODO);
    expect(r.temPedidos).toBe(false);
    expect(r.atual.pedidos).toBe(0);
    expect(r.diagnostico.map((f) => f.id)).toEqual(["sem-alertas"]);
    expect(r.resultadoMes.gastosAnunciosCentavos).toBe(0);
  });

  it("temPedidos é true se só houver pedidos fora do período", async () => {
    usar(dados({ pedidos: [pedido("Z", { data_venda: "2026-06-01T15:00:00Z" })], itens_pedido: [item("Z")] }));
    const r = await carregarVisaoGeral(PERIODO);
    expect(r.temPedidos).toBe(true);
    expect(r.atual.pedidos).toBe(0);
  });

  it("erro de leitura vira mensagem simples, sem detalhe técnico", async () => {
    usar(dados());
    banco.falharEm("pedidos");
    await expect(carregarVisaoGeral(PERIODO)).rejects.toThrow(
      "Não foi possível carregar os pedidos. Tente de novo.",
    );
  });

  it("erro ao ler os gastos com anúncios não vira zero", async () => {
    usar(dados());
    banco.falharEm("gastos_anuncios");
    await expect(carregarVisaoGeral(PERIODO)).rejects.toThrow(/gastos com anúncios/);
  });
});
