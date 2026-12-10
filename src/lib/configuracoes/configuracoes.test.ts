import { beforeEach, describe, expect, it, vi } from "vitest";

const { criarClienteServidor, exigirMembro, revalidatePath } = vi.hoisted(
  () => ({
    criarClienteServidor: vi.fn(),
    exigirMembro: vi.fn(),
    revalidatePath: vi.fn(),
  }),
);

vi.mock("@/lib/supabase/servidor", () => ({ criarClienteServidor }));
vi.mock("@/lib/auth/membro", () => ({ exigirMembro }));
vi.mock("next/cache", () => ({ revalidatePath }));

const { salvarConfiguracoes } = await import(
  "@/app/(painel)/configuracoes/actions"
);
const { lerConfiguracoes, listarMembros, lerFormularioConfiguracoes } =
  await import("@/lib/configuracoes/configuracoes");

type Chamada = { tabela: string; metodo: string; args: unknown[] };
type Resposta = { data: unknown; error: { code?: string; message: string } | null };

function bancoFalso(responder: (consulta: Chamada[]) => Resposta) {
  const chamadas: Chamada[] = [];
  const from = vi.fn((tabela: string) => {
    const consulta: Chamada[] = [];
    const elo: object = new Proxy(
      {},
      {
        get(_alvo, metodo: string) {
          if (metodo === "then") {
            return (resolver: (r: Resposta) => void) =>
              resolver(responder(consulta));
          }
          return (...args: unknown[]) => {
            const chamada = { tabela, metodo, args };
            consulta.push(chamada);
            chamadas.push(chamada);
            return elo;
          };
        },
      },
    );
    return elo;
  });
  criarClienteServidor.mockResolvedValue({ from });
  return { from, chamadas };
}

const ok = (data: unknown): Resposta => ({ data, error: null });
const falha = (code: string): Resposta => ({
  data: null,
  error: { code, message: `detalhe interno ${code}` },
});

const VALIDO = {
  imposto_percentual: "6,5",
  custo_fixo_mensal: "1.200,50",
  shopee_comissao: "14",
  shopee_servico: "6",
  shopee_transacao: "2,5",
  meta_faturamento: "10.000",
  meta_lucro: "",
  meta_margem: "25",
};

function formulario(campos: Record<string, string>) {
  const dados = new FormData();
  for (const [nome, valor] of Object.entries(campos)) dados.set(nome, valor);
  return dados;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  exigirMembro.mockResolvedValue({ email: "a@b.com", nome: "A" });
});

describe("lerFormularioConfiguracoes", () => {
  it("converte para o formato gravado no banco (reais e percentuais como número)", () => {
    expect(lerFormularioConfiguracoes(formulario(VALIDO))).toEqual({
      ok: true,
      dados: {
        imposto_percentual: 6.5,
        custo_fixo_mensal: 1200.5,
        aliquotas_shopee: { comissao: 14, servico: 6, transacao: 2.5 },
        metas: { faturamento_mensal: 10000, margem_percentual: 25 },
      },
    });
  });

  it("zero é válido no imposto e no custo fixo", () => {
    const lido = lerFormularioConfiguracoes(
      formulario({ ...VALIDO, imposto_percentual: "0", custo_fixo_mensal: "0" }),
    );
    expect(lido).toMatchObject({
      ok: true,
      dados: { imposto_percentual: 0, custo_fixo_mensal: 0 },
    });
  });

  it("aceita 100% e o sinal de porcento", () => {
    expect(
      lerFormularioConfiguracoes(formulario({ ...VALIDO, imposto_percentual: "100 %" })),
    ).toMatchObject({ ok: true, dados: { imposto_percentual: 100 } });
  });

  it("metas em branco ficam de fora (objeto vazio)", () => {
    const lido = lerFormularioConfiguracoes(
      formulario({ ...VALIDO, meta_faturamento: "", meta_lucro: " ", meta_margem: "" }),
    );
    expect(lido).toMatchObject({ ok: true, dados: { metas: {} } });
  });

  it.each([
    ["imposto_percentual", "100,01", "O imposto precisa estar entre 0 e 100%"],
    ["imposto_percentual", "-1", "O imposto precisa estar entre 0 e 100%"],
    ["imposto_percentual", "", "Informe o imposto (use 0 se não houver)"],
    ["imposto_percentual", "abc", "O imposto precisa estar entre 0 e 100%"],
    ["custo_fixo_mensal", "-10", "Valor inválido. Use o formato 1.234,56"],
    ["custo_fixo_mensal", "R$ 10", "Valor inválido. Use o formato 1.234,56"],
    ["custo_fixo_mensal", "", "Informe o custo fixo (use 0 se não houver)"],
    ["shopee_comissao", "101", "A comissão precisa estar entre 0 e 100%"],
    ["meta_margem", "150", "A meta de margem precisa estar entre 0 e 100%"],
    ["meta_lucro", "1,2,3", "Valor inválido. Use o formato 1.234,56"],
  ])("%s = %j é recusado com mensagem no campo", (campo, valor, erro) => {
    expect(lerFormularioConfiguracoes(formulario({ ...VALIDO, [campo]: valor }))).toEqual({
      ok: false,
      erro,
      campo,
    });
  });
});

describe("salvarConfiguracoes", () => {
  it("não toca no banco sem exigirMembro passar", async () => {
    const banco = bancoFalso(() => ok(null));
    exigirMembro.mockRejectedValue(new Error("redirect(/login)"));

    await expect(salvarConfiguracoes(formulario(VALIDO))).rejects.toThrow(
      "redirect(/login)",
    );
    expect(banco.from).not.toHaveBeenCalled();
  });

  it("grava as quatro chaves num upsert só, nunca o modo de produção do ML", async () => {
    const banco = bancoFalso(() => ok(null));

    expect(await salvarConfiguracoes(formulario(VALIDO))).toEqual({ ok: true });

    const upserts = banco.chamadas.filter((c) => c.metodo === "upsert");
    expect(upserts).toHaveLength(1);
    expect(upserts[0].tabela).toBe("configuracoes");
    expect(upserts[0].args).toEqual([
      [
        { chave: "imposto_percentual", valor: 6.5 },
        { chave: "custo_fixo_mensal", valor: 1200.5 },
        { chave: "aliquotas_shopee", valor: { comissao: 14, servico: 6, transacao: 2.5 } },
        { chave: "metas", valor: { faturamento_mensal: 10000, margem_percentual: 25 } },
      ],
      { onConflict: "chave" },
    ]);
    expect(JSON.stringify(banco.chamadas)).not.toContain("modo_producao");
    expect(revalidatePath).toHaveBeenCalledWith("/configuracoes");
  });

  it("formulário inválido não grava", async () => {
    const banco = bancoFalso(() => ok(null));

    expect(
      await salvarConfiguracoes(formulario({ ...VALIDO, imposto_percentual: "200" })),
    ).toMatchObject({ ok: false, campo: "imposto_percentual" });
    expect(banco.from).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("erro do banco vira mensagem em português, sem detalhe interno", async () => {
    bancoFalso(() => falha("XX000"));

    expect(await salvarConfiguracoes(formulario(VALIDO))).toEqual({
      ok: false,
      erro: "Não foi possível salvar. Tente de novo.",
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("lerConfiguracoes", () => {
  it("lê os valores do banco, incluindo o modo de produção travado", async () => {
    bancoFalso(() =>
      ok([
        { chave: "imposto_percentual", valor: 6.5 },
        { chave: "custo_fixo_mensal", valor: 0 },
        { chave: "modo_producao_mercado_livre", valor: "nativo_fornecedor" },
        { chave: "aliquotas_shopee", valor: { comissao: 14, servico: 0, transacao: 2 } },
        { chave: "metas", valor: { lucro_mensal: 3000 } },
      ]),
    );

    expect(await lerConfiguracoes()).toEqual({
      impostoPercentual: 6.5,
      custoFixoMensalCentavos: 0,
      modoProducaoMercadoLivre: "nativo_fornecedor",
      aliquotasShopee: { comissao: 14, servico: 0, transacao: 2 },
      metas: { faturamentoMensalCentavos: null, lucroMensalCentavos: 300000, margemPercentual: null },
    });
  });

  it("chave ausente ou com formato estranho fica vazia (null), não vira zero", async () => {
    bancoFalso(() =>
      ok([
        { chave: "imposto_percentual", valor: "seis" },
        { chave: "aliquotas_shopee", valor: { comissao: 14 } },
      ]),
    );

    expect(await lerConfiguracoes()).toEqual({
      impostoPercentual: null,
      custoFixoMensalCentavos: null,
      modoProducaoMercadoLivre: null,
      aliquotasShopee: { comissao: 14, servico: null, transacao: null },
      metas: { faturamentoMensalCentavos: null, lucroMensalCentavos: null, margemPercentual: null },
    });
  });

  it("falha na leitura lança", async () => {
    bancoFalso(() => falha("XX000"));

    await expect(lerConfiguracoes()).rejects.toThrow(
      /^Não foi possível carregar as configurações\. Tente de novo\.$/,
    );
  });
});

describe("listarMembros", () => {
  it("lista nome e e-mail por nome", async () => {
    const banco = bancoFalso(() =>
      ok([{ email: "a@b.com", nome: "Ana" }]),
    );

    expect(await listarMembros()).toEqual([{ email: "a@b.com", nome: "Ana" }]);
    expect(banco.chamadas).toContainEqual({
      tabela: "membros",
      metodo: "order",
      args: ["nome"],
    });
  });

  it("falha na leitura lança", async () => {
    bancoFalso(() => falha("XX000"));

    await expect(listarMembros()).rejects.toThrow(
      /^Não foi possível carregar os membros\. Tente de novo\.$/,
    );
  });
});
