import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/tipos";
import {
  carregarLancamentos,
  carregarLancamentosComAvisos,
  contarAvisos,
  montarPedidosParaLucro,
} from "@/lib/lucro/carregar";
import type { PedidoParaLucro } from "@/lib/lucro/calculo";

vi.mock("server-only", () => ({}));

const MONTINK = "forn-montink";

const pedidoLinha = (extra: Record<string, unknown> = {}) => ({
  id: "p1",
  canal: "mercado_livre",
  status: "pago",
  data_venda: "2026-12-03T15:00:00Z",
  cancelado_em: null,
  devolvido_em: null,
  receita: 129.9,
  desconto: 0,
  taxa_canal: 18.19,
  frete_vendedor: 0.29,
  taxa_estimada: false,
  frete_estimado: true,
  ...extra,
});
const itemLinha = (extra: Record<string, unknown> = {}) => ({
  pedido_id: "p1",
  variacao_id: "v1",
  quantidade: 2,
  preco_unitario: 64.95,
  ...extra,
});
const custos = [
  { variacao_id: "v1", fornecedor_id: MONTINK, custo: 35.1, vigente_desde: "2026-01-01T00:00:00Z" },
  { variacao_id: "v1", fornecedor_id: MONTINK, custo: 40, vigente_desde: "2026-12-10T00:00:00Z" },
];
const variacoes = [{ id: "v1", produto_id: "pr1" }];

describe("montarPedidosParaLucro", () => {
  it("converte para centavos e usa o custo vigente na data da venda", () => {
    const [p] = montarPedidosParaLucro({
      pedidos: [pedidoLinha()],
      itens: [itemLinha()],
      ligacoes: [],
      custos,
      variacoes,
      fornecedorPadraoId: MONTINK,
    });
    expect(p).toMatchObject({
      receitaCentavos: 12990,
      taxaCanalCentavos: 1819,
      freteVendedorCentavos: 29,
      estimado: true,
      produzido: null,
      custoRealCentavos: null,
    });
    expect(p.itens[0]).toEqual({
      variacaoId: "v1",
      produtoId: "pr1",
      quantidade: 2,
      precoUnitarioCentavos: 6495,
      custoUnitarioCentavos: 3510,
    });
  });

  it("item sem variação fica sem custo (incompleto)", () => {
    const [p] = montarPedidosParaLucro({
      pedidos: [pedidoLinha()],
      itens: [itemLinha({ variacao_id: null })],
      ligacoes: [],
      custos,
      variacoes,
      fornecedorPadraoId: MONTINK,
    });
    expect(p.itens[0]).toMatchObject({ variacaoId: null, produtoId: null, custoUnitarioCentavos: null });
  });

  it.each([
    ["produzindo", null, true],
    ["enviado", null, true],
    ["entregue", null, true],
    ["aguardando", "2026-12-04T10:00:00Z", true],
    ["aguardando", null, false],
    ["cancelado", null, false],
  ])("ligação %s (produzido_em %s) => produzido %s", (status, produzidoEm, esperado) => {
    const [p] = montarPedidosParaLucro({
      pedidos: [pedidoLinha()],
      itens: [itemLinha()],
      ligacoes: [
        { pedido_id: "p1", fornecedor_id: MONTINK, status, custo_real: null, frete_fornecedor: null, produzido_em: produzidoEm },
      ],
      custos,
      variacoes,
      fornecedorPadraoId: MONTINK,
    });
    expect(p.produzido).toBe(esperado);
  });

  it("custo real e frete do fornecedor vêm da ligação; o custo usa o fornecedor ligado", () => {
    const [p] = montarPedidosParaLucro({
      pedidos: [pedidoLinha()],
      itens: [itemLinha()],
      ligacoes: [
        { pedido_id: "p1", fornecedor_id: "outro", status: "produzindo", custo_real: 70.5, frete_fornecedor: 12, produzido_em: null },
      ],
      custos,
      variacoes,
      fornecedorPadraoId: MONTINK,
    });
    expect(p.custoRealCentavos).toBe(7050);
    expect(p.freteFornecedorCentavos).toBe(1200);
    expect(p.itens[0].custoUnitarioCentavos).toBeNull(); // "outro" não tem custo cadastrado
  });

  it("sem fornecedor padrão, o custo fica desconhecido (nunca zero)", () => {
    const [p] = montarPedidosParaLucro({
      pedidos: [pedidoLinha()],
      itens: [itemLinha()],
      ligacoes: [],
      custos,
      variacoes,
      fornecedorPadraoId: null,
    });
    expect(p.itens[0].custoUnitarioCentavos).toBeNull();
  });
});

describe("carregarLancamentos", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  function cliente(respostas: Record<string, { data: unknown; error: unknown }>) {
    // Cada tabela devolve as linhas na 1a leitura e vazio nas seguintes
    // (a paginação para na página vazia).
    const lidas = new Set<string>();
    const from = vi.fn((tabela: string) => {
      const consulta: Record<string, unknown> = {};
      for (const m of ["select", "in", "eq", "or", "order", "range"]) consulta[m] = () => consulta;
      consulta.then = (resolver: (r: unknown) => void) => {
        const r = respostas[tabela] ?? { data: [], error: null };
        const dados = lidas.has(tabela) ? [] : r.data;
        lidas.add(tabela);
        resolver({ data: r.error ? null : dados, error: r.error });
      };
      return consulta;
    });
    return { from } as unknown as SupabaseClient<Database>;
  }

  const base = {
    configuracoes: { data: [{ chave: "imposto_percentual", valor: 6 }], error: null },
    fornecedores: { data: [{ id: MONTINK }], error: null },
    pedidos: { data: [pedidoLinha()], error: null },
    itens_pedido: { data: [itemLinha()], error: null },
    variacoes: { data: variacoes, error: null },
    custos_fornecedor: { data: custos, error: null },
  };

  it("junta pedidos, itens e custos e devolve só os lançamentos do período", async () => {
    const c = cliente(base);
    const l = await carregarLancamentos(c, { inicio: "2026-12-01", fim: "2026-12-07" });
    expect(l).toHaveLength(1);
    // receita 12990, taxa 1819, frete 29, custo 2 x 3510, imposto 6% de 12990 = 779
    expect(l[0]).toMatchObject({ dia: "2026-12-03", lucroCentavos: 12990 - 1819 - 29 - 7020 - 779 });
    expect(await carregarLancamentos(cliente(base), { inicio: "2026-12-04", fim: "2026-12-07" })).toEqual([]);
  });

  it("erro de leitura não vira lista vazia", async () => {
    const c = cliente({ ...base, pedidos: { data: null, error: { code: "XX", message: "detalhe interno" } } });
    await expect(
      carregarLancamentos(c, { inicio: "2026-12-01", fim: "2026-12-07" }),
    ).rejects.toThrow("Não foi possível carregar os pedidos. Tente de novo.");
  });

  it("imposto não configurado: recusa, em vez de calcular lucro sem imposto", async () => {
    const c = cliente({ ...base, configuracoes: { data: [], error: null } });
    await expect(
      carregarLancamentos(c, { inicio: "2026-12-01", fim: "2026-12-07" }),
    ).rejects.toThrow("imposto");
  });
});

function pedidoLucro(extra: Partial<PedidoParaLucro> = {}): PedidoParaLucro {
  return {
    id: "x",
    canal: "mercado_livre",
    status: "pago",
    dataVenda: "2026-12-03T15:00:00Z",
    canceladoEm: null,
    devolvidoEm: null,
    receitaCentavos: 10000,
    descontoCentavos: 0,
    taxaCanalCentavos: 0,
    freteVendedorCentavos: 0,
    estimado: false,
    produzido: null,
    custoRealCentavos: null,
    freteFornecedorCentavos: null,
    itens: [],
    ...extra,
  };
}

describe("contarAvisos", () => {
  const P = { inicio: "2026-12-01", fim: "2026-12-07" };

  it("conta pedidos pagos sem ligação com o fornecedor, só do período", () => {
    const a = contarAvisos(
      [
        pedidoLucro({ id: "1" }),
        pedidoLucro({ id: "2", produzido: true }),
        pedidoLucro({ id: "3", dataVenda: "2026-11-20T15:00:00Z" }),
        pedidoLucro({ id: "4", status: "pendente" }),
      ],
      P,
    );
    expect(a.pedidosSemFornecedor).toBe(1);
  });

  it("cancelado de nov, cancelado em dez, sem ligação: conta no mês do cancelamento", () => {
    const cancelado = pedidoLucro({
      status: "cancelado",
      dataVenda: "2026-11-28T15:00:00Z",
      canceladoEm: "2026-12-02T13:00:00Z",
    });
    expect(contarAvisos([cancelado], P).cancelamentosSemProducaoConfirmada).toBe(1);
    expect(
      contarAvisos([cancelado], { inicio: "2026-11-01", fim: "2026-11-30" })
        .cancelamentosSemProducaoConfirmada,
    ).toBe(0);
    expect(contarAvisos([{ ...cancelado, produzido: false }], P).cancelamentosSemProducaoConfirmada).toBe(0);
  });

  it("devolvido sem ligação também precisa de confirmação", () => {
    const a = contarAvisos(
      [pedidoLucro({ status: "devolvido", devolvidoEm: "2026-12-04T13:00:00Z" })],
      P,
    );
    expect(a.cancelamentosSemProducaoConfirmada).toBe(1);
  });

  it("pedido sem fornecedor só conta depois da janela de horas (padrão 48 h)", () => {
    const agora = new Date("2026-12-05T15:00:00Z");
    const recente = pedidoLucro({ id: "1", dataVenda: "2026-12-05T14:00:00Z" });
    const quaseNaJanela = pedidoLucro({ id: "2", dataVenda: "2026-12-03T15:00:00Z" }); // 48 h exatas
    const antigo = pedidoLucro({ id: "3", dataVenda: "2026-12-03T14:59:00Z" }); // 48 h e 1 min
    const conta = (ps: PedidoParaLucro[], horas?: number) =>
      contarAvisos(ps, P, { agora, horasAlertaSemFornecedor: horas }).pedidosSemFornecedor;
    expect(conta([recente])).toBe(0);
    expect(conta([quaseNaJanela])).toBe(0);
    expect(conta([antigo])).toBe(1);
    expect(conta([recente, quaseNaJanela, antigo], 1)).toBe(2);
    expect(conta([recente, quaseNaJanela, antigo], 24)).toBe(2);
  });

  it("cancelamento sem confirmação não depende da janela de horas", () => {
    const agora = new Date("2026-12-04T00:00:00Z");
    const a = contarAvisos(
      [pedidoLucro({ status: "cancelado", canceladoEm: "2026-12-03T23:00:00Z" })],
      P,
      { agora },
    );
    expect(a.cancelamentosSemProducaoConfirmada).toBe(1);
  });

  it("conta estornos sem data", () => {
    const a = contarAvisos(
      [pedidoLucro({ status: "cancelado", produzido: true, canceladoEm: null })],
      P,
    );
    expect(a.estornosSemData).toBe(1);
  });
});

describe("carregarLancamentosComAvisos", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("venda de nov cancelada em dez sem vínculo: sem lançamento, mas avisada", async () => {
    const lidas = new Set<string>();
    const dados: Record<string, unknown[]> = {
      configuracoes: [{ chave: "imposto_percentual", valor: 6 }],
      fornecedores: [{ id: MONTINK }],
      pedidos: [
        pedidoLinha({
          status: "cancelado",
          data_venda: "2026-11-28T15:00:00Z",
          cancelado_em: "2026-12-02T13:00:00Z",
        }),
      ],
      itens_pedido: [itemLinha()],
      variacoes,
      custos_fornecedor: custos,
    };
    const from = vi.fn((tabela: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "in", "eq", "or", "order", "range"]) q[m] = () => q;
      q.then = (resolver: (r: unknown) => void) => {
        const d = lidas.has(tabela) ? [] : (dados[tabela] ?? []);
        lidas.add(tabela);
        resolver({ data: d, error: null });
      };
      return q;
    });
    const c = { from } as unknown as SupabaseClient<Database>;
    const r = await carregarLancamentosComAvisos(c, { inicio: "2026-12-01", fim: "2026-12-07" });
    expect(r.lancamentos).toEqual([]);
    expect(r.avisos).toEqual({
      cancelamentosSemProducaoConfirmada: 1,
      pedidosSemFornecedor: 0,
      estornosSemData: 0,
    });
  });

  function clienteComConfig(horas: unknown) {
    const dados: Record<string, unknown[]> = {
      configuracoes: [
        { chave: "imposto_percentual", valor: 6 },
        ...(horas === undefined ? [] : [{ chave: "horas_alerta_sem_fornecedor", valor: horas }]),
      ],
      fornecedores: [{ id: MONTINK }],
      pedidos: [pedidoLinha({ data_venda: "2026-12-05T10:00:00Z" })],
      itens_pedido: [itemLinha()],
      variacoes,
      custos_fornecedor: custos,
    };
    const lidas = new Set<string>();
    const from = (tabela: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "in", "eq", "or", "order", "range"]) q[m] = () => q;
      q.then = (resolver: (r: unknown) => void) => {
        const d = lidas.has(tabela) ? [] : (dados[tabela] ?? []);
        lidas.add(tabela);
        resolver({ data: d, error: null });
      };
      return q;
    };
    return { from } as unknown as SupabaseClient<Database>;
  }
  const P7 = { inicio: "2026-12-01", fim: "2026-12-07" };
  const agora = new Date("2026-12-06T12:00:00Z"); // 26 h depois da venda

  it("usa horas_alerta_sem_fornecedor da configuração para o contador", async () => {
    const com24 = await carregarLancamentosComAvisos(clienteComConfig(24), P7, agora);
    expect(com24.avisos.pedidosSemFornecedor).toBe(1);
    const com72 = await carregarLancamentosComAvisos(clienteComConfig(72), P7, agora);
    expect(com72.avisos.pedidosSemFornecedor).toBe(0);
  });

  it("sem a configuração (ou inválida), usa 48 h", async () => {
    for (const valor of [undefined, "abc", -5, 0]) {
      const r = await carregarLancamentosComAvisos(clienteComConfig(valor), P7, agora);
      expect(r.avisos.pedidosSemFornecedor).toBe(0); // 26 h < 48 h
    }
    const depois = new Date("2026-12-07T12:00:00Z"); // 50 h
    const r = await carregarLancamentosComAvisos(clienteComConfig(undefined), P7, depois);
    expect(r.avisos.pedidosSemFornecedor).toBe(1);
  });
});
