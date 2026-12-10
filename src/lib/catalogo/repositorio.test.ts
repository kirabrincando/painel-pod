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

const {
  adicionarVariacao,
  adicionarVariacoesEmGrade,
  alternarAtivoProduto,
  atualizarProduto,
  criarProduto,
  registrarCusto,
} = await import("@/app/(painel)/produtos/actions");
const {
  buscarProdutoComVariacoes,
  listarFornecedoresAtivos,
  listarHistoricoCustos,
  listarProdutosComVariacoes,
} = await import(
  "@/lib/catalogo/repositorio"
);

const PRODUTO = "11111111-1111-4111-8111-111111111111";
const VARIACAO = "22222222-2222-4222-8222-222222222222";
const FORNECEDOR = "33333333-3333-4333-8333-333333333333";

type Chamada = { tabela: string; metodo: string; args: unknown[] };
type Resposta = { data: unknown; error: { code?: string; message: string } | null };

/**
 * Cliente falso: cada from() monta uma consulta encadeável que registra as
 * chamadas e, no await, pergunta a resposta a `responder`.
 */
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

  return {
    from,
    chamadas,
    /** Argumento da primeira chamada de `metodo` (o que foi gravado). */
    gravado: (metodo: string) =>
      chamadas.find((c) => c.metodo === metodo)?.args[0],
    metodos: () => chamadas.map((c) => c.metodo),
  };
}

const ok = (data: unknown): Resposta => ({ data, error: null });
const falha = (code: string): Resposta => ({
  data: null,
  error: { code, message: `detalhe interno ${code} variacoes_sku_key` },
});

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

describe("autorização", () => {
  it.each([
    ["criarProduto", () => criarProduto(formulario({}))],
    ["atualizarProduto", () => atualizarProduto("x", formulario({}))],
    ["alternarAtivoProduto", () => alternarAtivoProduto("x")],
    ["adicionarVariacao", () => adicionarVariacao("x", formulario({}))],
    ["registrarCusto", () => registrarCusto("x", "y", formulario({}))],
  ])("%s não toca no banco sem exigirMembro passar", async (_nome, action) => {
    const banco = bancoFalso(() => ok(null));
    exigirMembro.mockRejectedValue(new Error("redirect(/login)"));

    await expect(action()).rejects.toThrow("redirect(/login)");
    expect(banco.from).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("IDs vindos do cliente", () => {
  const form = formulario({
    estampa: "Hello",
    peca: "Cam",
    cor: "Pre",
    tamanho: "M",
    custo: "10",
  });

  it.each([
    ["atualizarProduto", () => atualizarProduto("1 or 1=1", form), "Produto inválido"],
    ["alternarAtivoProduto", () => alternarAtivoProduto(""), "Produto inválido"],
    ["adicionarVariacao", () => adicionarVariacao("abc", form), "Produto inválido"],
    ["registrarCusto (variação)", () => registrarCusto("abc", FORNECEDOR, form), "Variação inválida"],
    ["registrarCusto (fornecedor)", () => registrarCusto(VARIACAO, "abc", form), "Fornecedor inválido"],
  ])("%s recusa ID que não é UUID", async (_nome, action, erro) => {
    const banco = bancoFalso(() => ok(null));

    expect(await action()).toEqual({ ok: false, erro });
    expect(banco.from).not.toHaveBeenCalled();
  });
});

describe("criarProduto", () => {
  it("grava os dados validados, devolve o id e revalida /produtos", async () => {
    const banco = bancoFalso(() => ok({ id: PRODUTO }));

    const resultado = await criarProduto(
      formulario({ estampa: " Hello ", peca: "Cam", descricao: "  ", ativo: "on" }),
    );

    expect(resultado).toEqual({ ok: true, dados: { id: PRODUTO } });
    expect(banco.gravado("insert")).toEqual({
      estampa: "Hello",
      peca: "Cam",
      descricao: null,
      ativo: true,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/produtos");
  });

  it("formulário inválido devolve a mensagem do esquema sem gravar", async () => {
    const banco = bancoFalso(() => ok(null));

    expect(await criarProduto(formulario({ peca: "Cam" }))).toEqual({
      ok: false,
      erro: "Informe a estampa",
    });
    expect(banco.from).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("erro do banco vira mensagem em português, sem detalhe interno", async () => {
    bancoFalso(() => falha("XX000"));

    expect(
      await criarProduto(formulario({ estampa: "Hello", peca: "Cam" })),
    ).toEqual({ ok: false, erro: "Não foi possível salvar. Tente de novo." });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("atualizarProduto", () => {
  it("campos ausentes (descricao, ativo) não são mexidos", async () => {
    const banco = bancoFalso(() => ok({ id: PRODUTO }));

    await atualizarProduto(PRODUTO, formulario({ estampa: "Oi", peca: "Cam" }));

    expect(banco.gravado("update")).toStrictEqual({ estampa: "Oi", peca: "Cam" });
    expect(banco.chamadas).toContainEqual({
      tabela: "produtos",
      metodo: "eq",
      args: ["id", PRODUTO],
    });
  });

  it('ativo "false" desativa', async () => {
    const banco = bancoFalso(() => ok({ id: PRODUTO }));

    await atualizarProduto(
      PRODUTO,
      formulario({ estampa: "Oi", peca: "Cam", ativo: "false" }),
    );

    expect(banco.gravado("update")).toMatchObject({ ativo: false });
  });

  it("produto que não existe vira erro, não sucesso", async () => {
    bancoFalso(() => ok(null));

    expect(
      await atualizarProduto(PRODUTO, formulario({ estampa: "Oi", peca: "Cam" })),
    ).toEqual({ ok: false, erro: "Produto não encontrado" });
  });
});

describe("alternarAtivoProduto", () => {
  it("inverte o valor atual", async () => {
    const banco = bancoFalso((consulta) =>
      consulta.some((c) => c.metodo === "update")
        ? ok({ id: PRODUTO })
        : ok({ ativo: true }),
    );

    expect(await alternarAtivoProduto(PRODUTO)).toEqual({
      ok: true,
      dados: { id: PRODUTO, ativo: false },
    });
    expect(banco.gravado("update")).toEqual({ ativo: false });
    expect(revalidatePath).toHaveBeenCalledWith("/produtos");
  });

  it("falha na leitura não grava nada", async () => {
    const banco = bancoFalso(() => falha("XX000"));

    expect((await alternarAtivoProduto(PRODUTO)).ok).toBe(false);
    expect(banco.metodos()).not.toContain("update");
  });
});

describe("adicionarVariacao", () => {
  const responder = (consulta: Chamada[]) =>
    consulta[0].tabela === "produtos"
      ? ok({ estampa: "Hello", peca: "Cam" })
      : ok({ id: VARIACAO });

  it("sem SKU no formulário, gera a partir do produto", async () => {
    const banco = bancoFalso(responder);

    const resultado = await adicionarVariacao(
      PRODUTO,
      formulario({ cor: "Preto Mescla", tamanho: "M", sku: "" }),
    );

    expect(resultado).toEqual({
      ok: true,
      dados: { id: VARIACAO, sku: "HELLO-CAM-PRETOMESCLA-M" },
    });
    expect(banco.gravado("insert")).toEqual({
      produto_id: PRODUTO,
      cor: "Preto Mescla",
      tamanho: "M",
      sku: "HELLO-CAM-PRETOMESCLA-M",
    });
  });

  it("com SKU informado, usa o informado", async () => {
    const banco = bancoFalso(responder);

    await adicionarVariacao(
      PRODUTO,
      formulario({ cor: "Preto", tamanho: "M", sku: "A-B-C-D" }),
    );

    expect(banco.gravado("insert")).toMatchObject({ sku: "A-B-C-D" });
  });

  it("SKU duplicado (23505) diz qual é o SKU", async () => {
    bancoFalso((consulta) =>
      consulta[0].tabela === "variacoes" ? falha("23505") : responder(consulta),
    );

    expect(
      await adicionarVariacao(
        PRODUTO,
        formulario({ cor: "Pre", tamanho: "M", sku: "HELLO-CAM-PRE-M" }),
      ),
    ).toEqual({
      ok: false,
      erro: "Já existe uma variação com o SKU HELLO-CAM-PRE-M",
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("produto que não existe não grava variação", async () => {
    const banco = bancoFalso(() => ok(null));

    expect(
      await adicionarVariacao(PRODUTO, formulario({ cor: "Pre", tamanho: "M" })),
    ).toEqual({ ok: false, erro: "Produto não encontrado" });
    expect(banco.metodos()).not.toContain("insert");
  });
});

describe("registrarCusto", () => {
  it("insere uma linha nova em reais e nunca atualiza", async () => {
    const banco = bancoFalso(() => ok({ id: "c1" }));

    const resultado = await registrarCusto(
      VARIACAO,
      FORNECEDOR,
      formulario({ custo: "1.038,50" }),
    );

    expect(resultado).toEqual({ ok: true, dados: { id: "c1", centavos: 103850 } });
    expect(banco.gravado("insert")).toEqual({
      variacao_id: VARIACAO,
      fornecedor_id: FORNECEDOR,
      custo: 1038.5,
    });
    expect(banco.metodos()).not.toContain("update");
    expect(banco.metodos()).not.toContain("upsert");
    expect(revalidatePath).toHaveBeenCalledWith("/produtos");
  });

  it("variação ou fornecedor inexistente (23503)", async () => {
    bancoFalso(() => falha("23503"));

    expect(
      await registrarCusto(VARIACAO, FORNECEDOR, formulario({ custo: "10" })),
    ).toEqual({ ok: false, erro: "Variação ou fornecedor não encontrado" });
  });
});

describe("listarProdutosComVariacoes", () => {
  /** Responde como o Supabase: aplica o range e corta em `maximo` linhas. */
  function comDados(tabelas: Record<string, unknown[]>, maximo = 1000) {
    return bancoFalso((consulta) => {
      const [de, ate] = (consulta.find((c) => c.metodo === "range")?.args ?? [
        0,
        Infinity,
      ]) as [number, number];
      const linhas = tabelas[consulta[0].tabela] ?? [];
      return ok(linhas.slice(de, Math.min(ate + 1, de + maximo)));
    });
  }

  const produto = {
    id: PRODUTO,
    estampa: "Hello",
    peca: "Cam",
    descricao: null,
    ativo: true,
  };
  const variacao = (id: string) => ({
    id,
    produto_id: PRODUTO,
    cor: "Pre",
    tamanho: "M",
    sku: `A-B-C-${id}`,
    ativo: true,
  });

  it("junta variações e custos em centavos; sem custo fica com lista vazia", async () => {
    comDados({
      produtos: [produto],
      variacoes: [variacao("v1"), variacao("v2")],
      custo_vigente: [
        { variacao_id: "v1", fornecedor_id: FORNECEDOR, custo: 0.29 },
      ],
    });

    const [lido] = await listarProdutosComVariacoes();

    expect(lido).toMatchObject(produto);
    expect(lido.variacoes.map((v) => [v.id, v.custos])).toEqual([
      ["v1", [{ fornecedorId: FORNECEDOR, centavos: 29 }]],
      ["v2", []],
    ]);
  });

  it("lê além do limite de linhas por consulta, qualquer que seja ele", async () => {
    const variacoes = Array.from({ length: 1203 }, (_, i) => variacao(`v${i}`));
    comDados({ produtos: [produto], variacoes }, 500);

    const [lido] = await listarProdutosComVariacoes();

    expect(lido.variacoes).toHaveLength(1203);
  });

  it.each(["produtos", "variacoes", "custo_vigente"])(
    "falha ao ler %s lança, em vez de devolver lista vazia",
    async (tabela) => {
      bancoFalso((consulta) =>
        consulta[0].tabela === tabela ? falha("XX000") : ok([]),
      );

      await expect(listarProdutosComVariacoes()).rejects.toThrow(
        /^Não foi possível carregar os produtos\. Tente de novo\.$/,
      );
    },
  );
});

describe("buscarProdutoComVariacoes", () => {
  const produto = {
    id: PRODUTO,
    estampa: "Hello",
    peca: "Cam",
    descricao: null,
    ativo: true,
  };

  it("devolve o produto com variações e custo vigente em centavos", async () => {
    const banco = bancoFalso((consulta) => {
      const tabela = consulta[0].tabela;
      if (tabela === "produtos") return ok(produto);
      const de = (consulta.find((c) => c.metodo === "range")?.args[0] ?? 0) as number;
      if (de > 0) return ok([]);
      if (tabela === "variacoes") {
        return ok([
          { id: VARIACAO, produto_id: PRODUTO, cor: "Pre", tamanho: "M", sku: "A-B-C-D", ativo: true },
        ]);
      }
      return ok([{ variacao_id: VARIACAO, fornecedor_id: FORNECEDOR, custo: 38.5 }]);
    });

    const lido = await buscarProdutoComVariacoes(PRODUTO);

    expect(lido).toEqual({
      ...produto,
      variacoes: [
        {
          id: VARIACAO,
          cor: "Pre",
          tamanho: "M",
          sku: "A-B-C-D",
          ativo: true,
          custos: [{ fornecedorId: FORNECEDOR, centavos: 3850 }],
        },
      ],
    });
    expect(banco.chamadas).toContainEqual({
      tabela: "variacoes",
      metodo: "eq",
      args: ["produto_id", PRODUTO],
    });
    expect(banco.chamadas).toContainEqual({
      tabela: "custo_vigente",
      metodo: "in",
      args: ["variacao_id", [VARIACAO]],
    });
  });

  it("produto que não existe devolve null", async () => {
    bancoFalso(() => ok(null));

    expect(await buscarProdutoComVariacoes(PRODUTO)).toBeNull();
  });

  it("ID que não é UUID devolve null sem consultar", async () => {
    const banco = bancoFalso(() => ok(null));

    expect(await buscarProdutoComVariacoes("abc")).toBeNull();
    expect(banco.from).not.toHaveBeenCalled();
  });

  it("produto sem variações não consulta custos", async () => {
    const banco = bancoFalso((consulta) =>
      consulta[0].tabela === "produtos" ? ok(produto) : ok([]),
    );

    expect((await buscarProdutoComVariacoes(PRODUTO))?.variacoes).toEqual([]);
    expect(banco.from).not.toHaveBeenCalledWith("custo_vigente");
  });

  it.each(["produtos", "variacoes", "custo_vigente"])(
    "falha ao ler %s lança",
    async (tabela) => {
      bancoFalso((consulta) => {
        if (consulta[0].tabela === tabela) return falha("XX000");
        if (consulta[0].tabela === "produtos") return ok(produto);
        const de = (consulta.find((c) => c.metodo === "range")?.args[0] ?? 0) as number;
        return de > 0
          ? ok([])
          : ok([{ id: VARIACAO, produto_id: PRODUTO, cor: "P", tamanho: "M", sku: "A-B-C-D", ativo: true }]);
      });

      await expect(buscarProdutoComVariacoes(PRODUTO)).rejects.toThrow(
        /^Não foi possível carregar o produto\. Tente de novo\.$/,
      );
    },
  );
});

describe("listarFornecedoresAtivos", () => {
  it("só os ativos, por nome, lendo além do limite de linhas", async () => {
    const todos = Array.from({ length: 1203 }, (_, i) => ({
      id: `f${i}`,
      nome: `F${i}`,
    }));
    const banco = bancoFalso((consulta) => {
      const [de, ate] = consulta.find((c) => c.metodo === "range")!.args as [number, number];
      return ok(todos.slice(de, Math.min(ate + 1, de + 500)));
    });

    const lidos = await listarFornecedoresAtivos();

    expect(lidos).toHaveLength(1203);
    expect(lidos[0]).toEqual({ id: "f0", nome: "F0" });
    expect(banco.chamadas).toContainEqual({
      tabela: "fornecedores",
      metodo: "eq",
      args: ["ativo", true],
    });
    expect(banco.chamadas).toContainEqual({
      tabela: "fornecedores",
      metodo: "order",
      args: ["nome"],
    });
  });

  it("falha na leitura lança, em vez de devolver lista vazia", async () => {
    bancoFalso(() => falha("XX000"));

    await expect(listarFornecedoresAtivos()).rejects.toThrow(
      /^Não foi possível carregar os fornecedores\. Tente de novo\.$/,
    );
  });
});

describe("listarHistoricoCustos", () => {
  it("devolve cada custo com a data, em centavos, do mais recente ao mais antigo", async () => {
    const banco = bancoFalso((consulta) => {
      const de = consulta.find((c) => c.metodo === "range")!.args[0] as number;
      return de > 0
        ? ok([])
        : ok([
            { id: "c2", variacao_id: VARIACAO, fornecedor_id: FORNECEDOR, custo: 40, vigente_desde: "2026-12-09T10:00:00+00:00" },
            { id: "c1", variacao_id: VARIACAO, fornecedor_id: FORNECEDOR, custo: 0.29, vigente_desde: "2026-11-01T10:00:00+00:00" },
          ]);
    });

    expect(await listarHistoricoCustos([VARIACAO])).toEqual([
      { id: "c2", variacaoId: VARIACAO, fornecedorId: FORNECEDOR, centavos: 4000, vigenteDesde: "2026-12-09T10:00:00+00:00" },
      { id: "c1", variacaoId: VARIACAO, fornecedorId: FORNECEDOR, centavos: 29, vigenteDesde: "2026-11-01T10:00:00+00:00" },
    ]);
    expect(banco.chamadas).toContainEqual({
      tabela: "custos_fornecedor",
      metodo: "in",
      args: ["variacao_id", [VARIACAO]],
    });
    expect(banco.chamadas).toContainEqual({
      tabela: "custos_fornecedor",
      metodo: "order",
      args: ["vigente_desde", { ascending: false }],
    });
  });

  it("lista vazia de variações não consulta o banco", async () => {
    const banco = bancoFalso(() => ok([]));

    expect(await listarHistoricoCustos([])).toEqual([]);
    expect(banco.from).not.toHaveBeenCalled();
  });

  it("muitas variações viram várias consultas pequenas, sem perder linhas", async () => {
    const ids = Array.from({ length: 250 }, (_, i) => `v${i}`);
    const banco = bancoFalso((consulta) => {
      const de = consulta.find((c) => c.metodo === "range")!.args[0] as number;
      const lote = consulta.find((c) => c.metodo === "in")!.args[1] as string[];
      return de > 0
        ? ok([])
        : ok(lote.map((v) => ({ id: `c-${v}`, variacao_id: v, fornecedor_id: FORNECEDOR, custo: 1, vigente_desde: "2026-12-09T10:00:00+00:00" })));
    });

    const lidos = await listarHistoricoCustos(ids);

    expect(lidos).toHaveLength(250);
    const lotes = banco.chamadas
      .filter((c) => c.metodo === "in")
      .map((c) => (c.args[1] as string[]).length);
    expect(Math.max(...lotes)).toBeLessThanOrEqual(100);
  });

  it("falha na leitura lança", async () => {
    bancoFalso(() => falha("XX000"));

    await expect(listarHistoricoCustos([VARIACAO])).rejects.toThrow(
      /^Não foi possível carregar o histórico de custos\. Tente de novo\.$/,
    );
  });
});

describe("adicionarVariacoesEmGrade", () => {
  const NOVA_P = "33333333-0000-4000-8000-000000000001";
  const sku = (cor: string, tamanho: string) => `ONCA-CAMISETA-${cor}-${tamanho}`;

  function grade(
    campos: { cor?: string[]; tamanho?: string[] } & Record<string, unknown> = {},
  ) {
    const dados = new FormData();
    const {
      cor = ["Preto"],
      tamanho = ["P", "M"],
      ...outros
    } = campos;
    for (const c of cor) dados.append("cor", c);
    for (const t of tamanho) dados.append("tamanho", t);
    for (const [nome, valor] of Object.entries(outros)) {
      dados.set(nome, valor as string);
    }
    return dados;
  }

  /** Banco com o produto Onça/Camiseta; cada resposta pode ser trocada. */
  function banco(
    respostas: {
      produto?: Resposta;
      fornecedor?: Resposta;
      existentes?: Resposta;
      doProduto?: { cor: string; tamanho: string }[] | Resposta;
      variacoes?: Resposta;
      custos?: Resposta;
    } = {},
  ) {
    const falso = bancoFalso((consulta) => {
      const insercao = consulta.find((c) => c.metodo === "insert");
      switch (consulta[0].tabela) {
        case "produtos":
          return respostas.produto ?? ok({ estampa: "Onça", peca: "Camiseta" });
        case "fornecedores":
          return respostas.fornecedor ?? ok({ id: FORNECEDOR });
        case "custos_fornecedor":
          return respostas.custos ?? ok(null);
        default:
          if (!insercao && consulta.some((c) => c.metodo === "eq")) {
            const doProduto = respostas.doProduto ?? [];
            if (!Array.isArray(doProduto)) return doProduto;
            // Leitura paginada: tudo na primeira página, a seguinte vazia
            const de = consulta.find((c) => c.metodo === "range")?.args[0];
            return ok(de === 0 ? doProduto : []);
          }
          if (!insercao) return respostas.existentes ?? ok([]);
          return (
            respostas.variacoes ??
            ok(
              (insercao.args[0] as { sku: string }[]).map((linha) => ({
                id: `id-${linha.sku}`,
                sku: linha.sku,
              })),
            )
          );
      }
    });
    return {
      ...falso,
      insercoes: (tabela: string) =>
        falso.chamadas
          .filter((c) => c.tabela === tabela && c.metodo === "insert")
          .map((c) => c.args[0]),
    };
  }

  const comCusto = { custo: "1.038,50", fornecedorId: FORNECEDOR };

  it("exige membro antes de qualquer coisa", async () => {
    const falso = banco();
    exigirMembro.mockRejectedValue(new Error("NEXT_REDIRECT"));

    await expect(adicionarVariacoesEmGrade("x", grade())).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(falso.from).not.toHaveBeenCalled();
  });

  it.each([
    ["produto inválido", "abc", grade(), "Produto inválido"],
    ["custo mal escrito", PRODUTO, grade({ ...comCusto, custo: "38.50" }), "Valor inválido. Use o formato 1.234,56 (até 9.999.999.999,99)"],
    ["custo zero", PRODUTO, grade({ ...comCusto, custo: "0" }), "O custo precisa ser maior que zero"],
    ["custo sem fornecedor", PRODUTO, grade({ custo: "38,50" }), "Escolha o fornecedor do custo"],
    ["fornecedor inválido", PRODUTO, grade({ custo: "38,50", fornecedorId: "x" }), "Fornecedor inválido"],
  ])("recusa %s sem tocar no banco", async (_caso, id, form, erro) => {
    const falso = banco();

    expect(await adicionarVariacoesEmGrade(id, form)).toEqual({
      ok: false,
      erro,
    });
    expect(falso.from).not.toHaveBeenCalled();
  });

  it.each([
    ["cor sem letra nem número", grade({ cor: ["--"] }), {}, 'A cor "--" precisa ter pelo menos uma letra ou número'],
    ["produto inexistente", grade(), { produto: ok(null) }, "Produto não encontrado"],
    ["fornecedor inexistente", grade(comCusto), { fornecedor: ok(null) }, "Fornecedor não encontrado"],
  ])("recusa %s sem gravar", async (_caso, form, respostas, erro) => {
    const falso = banco(respostas);

    expect(await adicionarVariacoesEmGrade(PRODUTO, form)).toEqual({
      ok: false,
      erro,
    });
    expect(falso.metodos()).not.toContain("insert");
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("cria todas com SKU do servidor, ignorando SKU do cliente", async () => {
    const falso = banco();

    const resultado = await adicionarVariacoesEmGrade(
      PRODUTO,
      grade({ sku: "FORJADO-A-B-C" }),
    );

    expect(falso.insercoes("variacoes")).toEqual([
      [
        { produto_id: PRODUTO, cor: "Preto", tamanho: "P", sku: sku("PRETO", "P") },
        { produto_id: PRODUTO, cor: "Preto", tamanho: "M", sku: sku("PRETO", "M") },
      ],
    ]);
    expect(falso.insercoes("custos_fornecedor")).toEqual([]);
    expect(resultado).toEqual({
      ok: true,
      dados: {
        criadas: ["P", "M"].map((t) => ({
          id: `id-${sku("PRETO", t)}`,
          cor: "Preto",
          tamanho: t,
          sku: sku("PRETO", t),
        })),
        puladas: [],
        conflitos: [],
        custo: { situacao: "nao_informado" },
      },
    });
    expect(revalidatePath).toHaveBeenCalledWith("/produtos");
    expect(revalidatePath).toHaveBeenCalledWith(`/produtos/${PRODUTO}`);
  });

  it("pula as do produto, informa as de outro e só dá custo às criadas", async () => {
    const falso = banco({
      existentes: ok([
        { sku: sku("PRETO", "P"), produto_id: PRODUTO },
        { sku: sku("PRETO", "M"), produto_id: VARIACAO },
      ]),
      variacoes: ok([{ id: NOVA_P, sku: sku("PRETO", "G") }]),
    });

    const resultado = await adicionarVariacoesEmGrade(
      PRODUTO,
      grade({ tamanho: ["P", "M", "G"], ...comCusto }),
    );

    expect(falso.insercoes("variacoes")).toEqual([
      [{ produto_id: PRODUTO, cor: "Preto", tamanho: "G", sku: sku("PRETO", "G") }],
    ]);
    expect(falso.insercoes("custos_fornecedor")).toEqual([
      [{ variacao_id: NOVA_P, fornecedor_id: FORNECEDOR, custo: 1038.5 }],
    ]);
    expect(falso.metodos()).not.toContain("update");
    expect(falso.metodos()).not.toContain("upsert");
    expect(resultado).toMatchObject({
      ok: true,
      dados: {
        criadas: [{ id: NOVA_P, tamanho: "G" }],
        puladas: [{ tamanho: "P", sku: sku("PRETO", "P") }],
        conflitos: [{ tamanho: "M", sku: sku("PRETO", "M") }],
        custo: { situacao: "salvo", centavos: 103850 },
      },
    });
  });

  it("pula cor e tamanho que o produto já tem com outro SKU", async () => {
    // Produto renomeado ou SKU digitado à mão: o SKU gerado não bate
    const falso = banco({
      doProduto: [{ cor: " PRÉTO ", tamanho: "p" }],
    });

    const resultado = await adicionarVariacoesEmGrade(PRODUTO, grade(comCusto));

    expect(falso.insercoes("variacoes")).toEqual([
      [{ produto_id: PRODUTO, cor: "Preto", tamanho: "M", sku: sku("PRETO", "M") }],
    ]);
    expect(falso.insercoes("custos_fornecedor")).toEqual([
      [
        {
          variacao_id: `id-${sku("PRETO", "M")}`,
          fornecedor_id: FORNECEDOR,
          custo: 1038.5,
        },
      ],
    ]);
    expect(resultado).toMatchObject({
      ok: true,
      dados: { puladas: [{ cor: "Preto", tamanho: "P" }], conflitos: [] },
    });
  });

  it("conta como pulada, não conflito, a que o produto já tem", async () => {
    banco({
      doProduto: [{ cor: "Preto", tamanho: "P" }],
      existentes: ok([{ sku: sku("PRETO", "P"), produto_id: VARIACAO }]),
    });

    const resultado = await adicionarVariacoesEmGrade(
      PRODUTO,
      grade({ tamanho: ["P"] }),
    );

    expect(resultado).toMatchObject({
      ok: true,
      dados: { criadas: [], puladas: [{ tamanho: "P" }], conflitos: [] },
    });
  });

  it("não grava se não conseguir ler as variações do produto", async () => {
    const falso = banco({ doProduto: falha("XX000") });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await adicionarVariacoesEmGrade(PRODUTO, grade())).toEqual({
      ok: false,
      erro: "Não foi possível salvar. Tente de novo.",
    });
    expect(falso.metodos()).not.toContain("insert");
    log.mockRestore();
  });

  it("não grava nada quando não sobra variação nova", async () => {
    const falso = banco({
      existentes: ok([{ sku: sku("PRETO", "P"), produto_id: PRODUTO }]),
    });

    const resultado = await adicionarVariacoesEmGrade(
      PRODUTO,
      grade({ tamanho: ["P"], ...comCusto }),
    );

    expect(falso.metodos()).not.toContain("insert");
    expect(resultado).toMatchObject({
      ok: true,
      dados: { criadas: [], custo: { situacao: "nao_aplicado" } },
    });
  });

  it("avisa que o custo falhou quando as variações já entraram", async () => {
    banco({ custos: falha("42501") });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    const resultado = await adicionarVariacoesEmGrade(PRODUTO, grade(comCusto));

    expect(resultado).toMatchObject({ ok: true });
    expect(resultado.ok && resultado.dados.criadas).toHaveLength(2);
    expect(resultado.ok && resultado.dados.custo).toEqual({
      situacao: "falhou",
      aviso:
        "As variações foram criadas, mas o custo NÃO foi salvo. Registre o custo em cada uma delas.",
    });
    expect(revalidatePath).toHaveBeenCalledWith(`/produtos/${PRODUTO}`);
    log.mockRestore();
  });

  it("na corrida (23505) não grava custo nem expõe o detalhe do banco", async () => {
    const falso = banco({ variacoes: falha("23505") });

    expect(
      await adicionarVariacoesEmGrade(PRODUTO, grade(comCusto)),
    ).toEqual({
      ok: false,
      erro: "Alguma dessas variações acabou de ser cadastrada. Nada foi salvo; tente de novo.",
    });
    expect(falso.insercoes("custos_fornecedor")).toEqual([]);
  });

  it("não grava se não conseguir conferir os SKUs existentes", async () => {
    const falso = banco({ existentes: falha("XX000") });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await adicionarVariacoesEmGrade(PRODUTO, grade())).toEqual({
      ok: false,
      erro: "Não foi possível salvar. Tente de novo.",
    });
    expect(falso.metodos()).not.toContain("insert");
    log.mockRestore();
  });
});
