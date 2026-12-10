// Leitura do catálogo e os tipos que as telas consomem. As gravações ficam em
// src/app/(painel)/produtos/actions.ts.
//
// Os tipos são escritos à mão, a partir de supabase/migrations/0001_base.sql,
// e foram conferidos com src/lib/db/tipos.ts (gerado do banco real). Única
// diferença: o gerador marca toda coluna da view custo_vigente como anulável,
// mas as colunas de origem são `not null`, por isso LinhaCusto não usa null.
import { z } from "zod";
import { reaisParaCentavos } from "@/lib/catalogo/dinheiro";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export type Resultado<T> = { ok: true; dados: T } | { ok: false; erro: string };

export type CustoVigente = { fornecedorId: string; centavos: number };

export type Variacao = {
  id: string;
  cor: string;
  tamanho: string;
  sku: string;
  ativo: boolean;
  /** Um por fornecedor. Lista vazia = variação sem custo. */
  custos: CustoVigente[];
};

export type ProdutoComVariacoes = {
  id: string;
  estampa: string;
  peca: string;
  descricao: string | null;
  ativo: boolean;
  variacoes: Variacao[];
};

export type Fornecedor = { id: string; nome: string };

/** Uma linha do histórico de custos (nunca alterada, só acrescentada). */
export type CustoHistorico = {
  id: string;
  variacaoId: string;
  fornecedorId: string;
  centavos: number;
  /** Data e hora ISO em que o custo passou a valer. */
  vigenteDesde: string;
};

type LinhaProduto = Omit<ProdutoComVariacoes, "variacoes">;
type LinhaVariacao = Omit<Variacao, "custos"> & { produto_id: string };
type LinhaCusto = {
  variacao_id: string;
  fornecedor_id: string;
  custo: number;
};
type LinhaHistorico = LinhaCusto & { id: string; vigente_desde: string };

type Pagina = PromiseLike<{
  data: unknown[] | null;
  error: { message: string } | null;
}>;

const TAMANHO_PAGINA = 1000;

/**
 * Quantos IDs vão num filtro `in` por consulta: os IDs viajam na URL, e uma
 * URL longa demais é recusada pelo servidor.
 */
const IDS_POR_CONSULTA = 100;

const ERRO_PRODUTOS = "Não foi possível carregar os produtos. Tente de novo.";
const ERRO_CUSTO_INVALIDO =
  "Há um custo com valor inválido no cadastro. Corrija o custo e tente de novo.";
const ERRO_PRODUTO = "Não foi possível carregar o produto. Tente de novo.";

/** Falha de leitura: detalhe no log do servidor, mensagem simples na tela. */
function falhaDeLeitura(mensagem: string, erro: unknown): never {
  console.error("Falha ao ler o catálogo:", erro);
  throw new Error(mensagem);
}

/**
 * Lê todas as linhas, página por página: o Supabase corta cada resposta num
 * máximo de linhas (1000 por padrão, configurável). Por isso avança pelo que
 * de fato chegou e só para numa página vazia. A consulta precisa de uma ordem
 * sem empates, senão as páginas se sobrepõem.
 */
async function lerTudo<T>(
  pagina: (de: number, ate: number) => Pagina,
  mensagemDeErro = ERRO_PRODUTOS,
): Promise<T[]> {
  const linhas: T[] = [];
  for (;;) {
    const { data, error } = await pagina(
      linhas.length,
      linhas.length + TAMANHO_PAGINA - 1,
    );
    if (error) falhaDeLeitura(mensagemDeErro, error);
    if (!data?.length) return linhas;
    linhas.push(...(data as T[]));
  }
}

/** lerTudo para cada lote de IDs, juntando o resultado. */
async function lerPorLotes<T>(
  ids: string[],
  pagina: (lote: string[], de: number, ate: number) => Pagina,
  mensagemDeErro: string,
): Promise<T[]> {
  const lotes: string[][] = [];
  for (let i = 0; i < ids.length; i += IDS_POR_CONSULTA) {
    lotes.push(ids.slice(i, i + IDS_POR_CONSULTA));
  }
  const lidos = await Promise.all(
    lotes.map((lote) =>
      lerTudo<T>((de, ate) => pagina(lote, de, ate), mensagemDeErro),
    ),
  );
  return lidos.flat();
}

function agrupar<T>(linhas: T[], chave: (linha: T) => string) {
  const grupos = new Map<string, T[]>();
  for (const linha of linhas) {
    const grupo = grupos.get(chave(linha));
    if (grupo) grupo.push(linha);
    else grupos.set(chave(linha), [linha]);
  }
  return grupos;
}

/** Custo do banco em centavos; valor inválido vira erro simples, não tela quebrada. */
function emCentavos(custo: number | string): number {
  try {
    return reaisParaCentavos(custo);
  } catch (erro) {
    return falhaDeLeitura(ERRO_CUSTO_INVALIDO, erro);
  }
}

function montar(
  produtos: LinhaProduto[],
  variacoes: LinhaVariacao[],
  custos: LinhaCusto[],
): ProdutoComVariacoes[] {
  const custosPorVariacao = agrupar(custos, (c) => c.variacao_id);
  const variacoesPorProduto = agrupar(variacoes, (v) => v.produto_id);

  return produtos.map((produto) => ({
    ...produto,
    variacoes: (variacoesPorProduto.get(produto.id) ?? []).map(
      ({ id, cor, tamanho, sku, ativo }) => ({
        id,
        cor,
        tamanho,
        sku,
        ativo,
        custos: (custosPorVariacao.get(id) ?? []).map((c) => ({
          fornecedorId: c.fornecedor_id,
          centavos: emCentavos(c.custo),
        })),
      }),
    ),
  }));
}

/**
 * Todos os produtos (ativos ou não), por estampa e peça, com as variações e o
 * custo vigente de cada fornecedor. Quem chama deve ter passado por
 * exigirMembro(); o RLS é a barreira no banco.
 */
export async function listarProdutosComVariacoes(): Promise<
  ProdutoComVariacoes[]
> {
  const supabase = await criarClienteServidor();

  // Consultas separadas: o limite de linhas também cortaria um select aninhado.
  const [produtos, variacoes, custos] = await Promise.all([
    lerTudo<LinhaProduto>((de, ate) =>
      supabase
        .from("produtos")
        .select("id, estampa, peca, descricao, ativo")
        .order("estampa")
        .order("peca")
        .order("id")
        .range(de, ate),
    ),
    lerTudo<LinhaVariacao>((de, ate) =>
      supabase
        .from("variacoes")
        .select("id, produto_id, cor, tamanho, sku, ativo")
        .order("sku")
        .range(de, ate),
    ),
    lerTudo<LinhaCusto>((de, ate) =>
      supabase
        .from("custo_vigente")
        .select("variacao_id, fornecedor_id, custo")
        .order("variacao_id")
        .order("fornecedor_id")
        .range(de, ate),
    ),
  ]);

  return montar(produtos, variacoes, custos);
}

/**
 * Um produto com as variações (por SKU) e o custo vigente de cada uma, ou null
 * se o ID não existir (ou não for um UUID). Quem chama deve ter passado por
 * exigirMembro().
 */
export async function buscarProdutoComVariacoes(
  id: string,
): Promise<ProdutoComVariacoes | null> {
  if (!z.guid().safeParse(id).success) return null;
  const supabase = await criarClienteServidor();

  const [produto, variacoes] = await Promise.all([
    supabase
      .from("produtos")
      .select("id, estampa, peca, descricao, ativo")
      .eq("id", id)
      .maybeSingle(),
    lerTudo<LinhaVariacao>(
      (de, ate) =>
        supabase
          .from("variacoes")
          .select("id, produto_id, cor, tamanho, sku, ativo")
          .eq("produto_id", id)
          .order("sku")
          .range(de, ate),
      ERRO_PRODUTO,
    ),
  ]);
  if (produto.error) falhaDeLeitura(ERRO_PRODUTO, produto.error);
  if (!produto.data) return null;

  const custos = await lerPorLotes<LinhaCusto>(
    variacoes.map((v) => v.id),
    (lote, de, ate) =>
      supabase
        .from("custo_vigente")
        .select("variacao_id, fornecedor_id, custo")
        .in("variacao_id", lote)
        .order("variacao_id")
        .order("fornecedor_id")
        .range(de, ate),
    ERRO_PRODUTO,
  );

  return montar([produto.data as LinhaProduto], variacoes, custos)[0];
}

/**
 * Cor e tamanho de todas as variações de um produto (ativas ou não). Quem chama
 * deve ter passado por exigirMembro().
 */
export async function listarCoresETamanhos(
  produtoId: string,
): Promise<{ cor: string; tamanho: string }[]> {
  const supabase = await criarClienteServidor();
  return lerTudo<{ cor: string; tamanho: string }>(
    (de, ate) =>
      supabase
        .from("variacoes")
        .select("cor, tamanho")
        .eq("produto_id", produtoId)
        .order("id")
        .range(de, ate),
    ERRO_PRODUTO,
  );
}

/** Fornecedores ativos, por nome. Quem chama deve ter passado por exigirMembro(). */
export async function listarFornecedoresAtivos(): Promise<Fornecedor[]> {
  const supabase = await criarClienteServidor();
  return lerTudo<Fornecedor>(
    (de, ate) =>
      supabase
        .from("fornecedores")
        .select("id, nome")
        .eq("ativo", true)
        .order("nome")
        .order("id")
        .range(de, ate),
    "Não foi possível carregar os fornecedores. Tente de novo.",
  );
}

/**
 * Todo o histórico de custos das variações, com a data de cada um. Dentro de
 * cada variação, do mais recente ao mais antigo (inclui custos com data
 * futura, que ainda não estão em vigor). Quem chama deve ter passado por
 * exigirMembro().
 */
export async function listarHistoricoCustos(
  variacaoIds: string[],
): Promise<CustoHistorico[]> {
  if (variacaoIds.length === 0) return [];
  const supabase = await criarClienteServidor();

  const linhas = await lerPorLotes<LinhaHistorico>(
    variacaoIds,
    (lote, de, ate) =>
      supabase
        .from("custos_fornecedor")
        .select("id, variacao_id, fornecedor_id, custo, vigente_desde")
        .in("variacao_id", lote)
        .order("variacao_id")
        .order("vigente_desde", { ascending: false })
        .order("id", { ascending: false })
        .range(de, ate),
    "Não foi possível carregar o histórico de custos. Tente de novo.",
  );

  return linhas.map((c) => ({
    id: c.id,
    variacaoId: c.variacao_id,
    fornecedorId: c.fornecedor_id,
    centavos: emCentavos(c.custo),
    vigenteDesde: c.vigente_desde,
  }));
}
