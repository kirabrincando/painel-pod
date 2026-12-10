"use server";

// Toda action pode ser chamada por POST direto: por isso cada uma começa por
// exigirMembro() e valida os IDs e o formulário antes de tocar no banco.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirMembro } from "@/lib/auth/membro";
import { centavosParaReais } from "@/lib/catalogo/dinheiro";
import {
  esquemaCusto,
  esquemaProduto,
  esquemaVariacao,
} from "@/lib/catalogo/esquemas";
import {
  gerarGrade,
  type Combinacao,
  type ResultadoGrade,
} from "@/lib/catalogo/grade";
import {
  listarCoresETamanhos,
  type Resultado,
} from "@/lib/catalogo/repositorio";
import { gerarSku, normalizarSegmento } from "@/lib/catalogo/sku";
import { criarClienteServidor } from "@/lib/supabase/servidor";

type ErroBanco = { code?: string; message: string };

const PRODUTO_NAO_ENCONTRADO = "Produto não encontrado";

function falha(erro: string): { ok: false; erro: string } {
  return { ok: false, erro };
}

function sucesso<T>(dados: T): Resultado<T> {
  revalidatePath("/produtos");
  return { ok: true, dados };
}

/** Mensagem para a tela; o detalhe do banco fica só no log do servidor. */
function falhaDoBanco(
  erro: ErroBanco | null,
  porCodigo: Record<string, string> = {},
) {
  const conhecida = porCodigo[erro?.code ?? ""];
  if (conhecida) return falha(conhecida);

  console.error("Falha ao gravar no catálogo:", erro);
  return falha("Não foi possível salvar. Tente de novo.");
}

// guid, e não uuid: aceita tudo que a coluna uuid do Postgres aceita no formato
function idValido(id: unknown): id is string {
  return z.guid().safeParse(id).success;
}

function validar<S extends z.ZodType>(
  esquema: S,
  dados: unknown,
): Resultado<z.output<S>> {
  const lido = esquema.safeParse(dados);
  return lido.success
    ? { ok: true, dados: lido.data }
    : falha(lido.error.issues[0].message);
}

/** Campo ausente vira undefined, que nos esquemas significa "não informado". */
function campo(form: FormData, nome: string) {
  return form.get(nome) ?? undefined;
}

function lerProduto(form: FormData) {
  const ativo = campo(form, "ativo");
  const lido = validar(esquemaProduto, {
    estampa: campo(form, "estampa"),
    peca: campo(form, "peca"),
    descricao: campo(form, "descricao"),
    // Checkbox marcado chega como "on"; qualquer outro texto o esquema recusa
    ativo:
      ativo === "on" || ativo === "true"
        ? true
        : ativo === "false"
          ? false
          : ativo,
  });
  if (!lido.ok) return lido;

  const { descricao, ativo: situacao, ...obrigatorios } = lido.dados;
  return {
    ok: true as const,
    // Só vai para o banco o que veio no formulário; descrição em branco apaga
    dados: {
      ...obrigatorios,
      ...(descricao !== undefined && { descricao: descricao || null }),
      ...(situacao !== undefined && { ativo: situacao }),
    },
  };
}

const CUSTO_FORA_DO_LIMITE = "Esse custo é grande demais. Confira o valor";

/** centavos -> reais sem lançar: valor impossível vira mensagem na tela. */
function emReais(centavos: number): { reais: number } | null {
  try {
    return { reais: centavosParaReais(centavos) };
  } catch {
    return null;
  }
}

export async function criarProduto(
  form: FormData,
): Promise<Resultado<{ id: string }>> {
  await exigirMembro();
  const produto = lerProduto(form);
  if (!produto.ok) return produto;

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("produtos")
    .insert(produto.dados)
    .select("id")
    .single();

  if (error || !data) return falhaDoBanco(error);
  return sucesso({ id: data.id });
}

/** Não altera os SKUs das variações que já existem. */
export async function atualizarProduto(
  id: string,
  form: FormData,
): Promise<Resultado<{ id: string }>> {
  await exigirMembro();
  if (!idValido(id)) return falha("Produto inválido");
  const produto = lerProduto(form);
  if (!produto.ok) return produto;

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("produtos")
    .update(produto.dados)
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) return falhaDoBanco(error);
  if (!data) return falha(PRODUTO_NAO_ENCONTRADO);
  return sucesso({ id });
}

export async function alternarAtivoProduto(
  id: string,
): Promise<Resultado<{ id: string; ativo: boolean }>> {
  await exigirMembro();
  if (!idValido(id)) return falha("Produto inválido");

  const supabase = await criarClienteServidor();
  const atual = await supabase
    .from("produtos")
    .select("ativo")
    .eq("id", id)
    .maybeSingle();
  if (atual.error) return falhaDoBanco(atual.error);
  if (!atual.data) return falha(PRODUTO_NAO_ENCONTRADO);

  const ativo = !atual.data.ativo;
  const { data, error } = await supabase
    .from("produtos")
    .update({ ativo })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) return falhaDoBanco(error);
  if (!data) return falha(PRODUTO_NAO_ENCONTRADO);
  return sucesso({ id, ativo });
}

/** Sem SKU no formulário, gera ESTAMPA-PECA-COR-TAM a partir do produto. */
export async function adicionarVariacao(
  produtoId: string,
  form: FormData,
): Promise<Resultado<{ id: string; sku: string }>> {
  await exigirMembro();
  if (!idValido(produtoId)) return falha("Produto inválido");
  const variacao = validar(esquemaVariacao, {
    cor: campo(form, "cor"),
    tamanho: campo(form, "tamanho"),
    sku: campo(form, "sku"),
  });
  if (!variacao.ok) return variacao;
  const { cor, tamanho } = variacao.dados;
  let { sku } = variacao.dados;

  const supabase = await criarClienteServidor();
  if (!sku) {
    const produto = await supabase
      .from("produtos")
      .select("estampa, peca")
      .eq("id", produtoId)
      .maybeSingle();
    if (produto.error) return falhaDoBanco(produto.error);
    if (!produto.data) return falha(PRODUTO_NAO_ENCONTRADO);

    try {
      sku = gerarSku({ ...produto.data, cor, tamanho });
    } catch {
      // Só acontece com produto gravado fora do app (sem letra nem número)
      return falha("Não foi possível gerar o SKU. Informe-o manualmente.");
    }
  }

  const { data, error } = await supabase
    .from("variacoes")
    .insert({ produto_id: produtoId, cor, tamanho, sku })
    .select("id")
    .single();

  if (error || !data) {
    return falhaDoBanco(error, {
      "23505": `Já existe uma variação com o SKU ${sku}`,
      "23503": PRODUTO_NAO_ENCONTRADO,
    });
  }
  return sucesso({ id: data.id, sku });
}

/** Compara cor e tamanho como o SKU compara: sem acento, caixa ou espaço. */
function parCorTamanho({ cor, tamanho }: { cor: string; tamanho: string }) {
  return `${normalizarSegmento(cor)}-${normalizarSegmento(tamanho)}`;
}

/**
 * Cria de uma vez as combinações cor × tamanho (campos repetidos `cor` e
 * `tamanho`), com `custo` e `fornecedorId` opcionais. Os SKUs saem do produto
 * lido do banco. Não altera variações que já existem.
 */
export async function adicionarVariacoesEmGrade(
  produtoId: string,
  form: FormData,
): Promise<Resultado<ResultadoGrade>> {
  await exigirMembro();
  if (!idValido(produtoId)) return falha("Produto inválido");

  const listas = validar(
    z.object({
      cores: z.array(z.string({ error: "Cor inválida" })),
      tamanhos: z.array(z.string({ error: "Tamanho inválido" })),
    }),
    { cores: form.getAll("cor"), tamanhos: form.getAll("tamanho") },
  );
  if (!listas.ok) return listas;

  // O custo é conferido antes de gravar qualquer coisa; em branco = sem custo
  const digitado = campo(form, "custo");
  let custo: { centavos: number; fornecedorId: string } | undefined;
  if (typeof digitado === "string" ? digitado.trim() : digitado) {
    const lido = validar(esquemaCusto, { custo: digitado });
    if (!lido.ok) return lido;
    const fornecedorId = campo(form, "fornecedorId");
    if (!fornecedorId) return falha("Escolha o fornecedor do custo");
    if (!idValido(fornecedorId)) return falha("Fornecedor inválido");
    if (!emReais(lido.dados.custo)) return falha(CUSTO_FORA_DO_LIMITE);
    custo = { centavos: lido.dados.custo, fornecedorId };
  }

  const supabase = await criarClienteServidor();
  const produto = await supabase
    .from("produtos")
    .select("estampa, peca")
    .eq("id", produtoId)
    .maybeSingle();
  if (produto.error) return falhaDoBanco(produto.error);
  if (!produto.data) return falha(PRODUTO_NAO_ENCONTRADO);

  const grade = gerarGrade({ ...produto.data, ...listas.dados });
  if (!grade.ok) return grade;

  // Fornecedor inexistente só apareceria depois das variações já gravadas
  if (custo) {
    const fornecedor = await supabase
      .from("fornecedores")
      .select("id")
      .eq("id", custo.fornecedorId)
      .maybeSingle();
    if (fornecedor.error) return falhaDoBanco(fornecedor.error);
    if (!fornecedor.data) return falha("Fornecedor não encontrado");
  }

  const existentes = await supabase
    .from("variacoes")
    .select("sku, produto_id")
    .in(
      "sku",
      grade.dados.map((c) => c.sku),
    );
  if (existentes.error) return falhaDoBanco(existentes.error);
  const donos = new Map<string, string>(
    existentes.data.map((v) => [v.sku, v.produto_id]),
  );
  // Produto renomeado ou SKU manual: a variação existe com outro SKU
  let doProduto: Set<string>;
  try {
    doProduto = new Set(
      (await listarCoresETamanhos(produtoId)).map(parCorTamanho),
    );
  } catch {
    // O detalhe já foi para o log do servidor
    return falha("Não foi possível salvar. Tente de novo.");
  }

  const novas: Combinacao[] = [];
  const puladas: Combinacao[] = [];
  const conflitos: Combinacao[] = [];
  for (const combinacao of grade.dados) {
    const dono = donos.get(combinacao.sku);
    // O banco devolve o UUID em minúsculas
    if (
      dono === produtoId.toLowerCase() ||
      doProduto.has(parCorTamanho(combinacao))
    ) {
      puladas.push(combinacao);
    } else if (dono !== undefined) conflitos.push(combinacao);
    else novas.push(combinacao);
  }

  function concluir(
    criadas: ResultadoGrade["criadas"],
    situacaoDoCusto: ResultadoGrade["custo"],
  ) {
    revalidatePath(`/produtos/${produtoId}`);
    return sucesso({ criadas, puladas, conflitos, custo: situacaoDoCusto });
  }

  if (novas.length === 0) {
    return concluir([], { situacao: custo ? "nao_aplicado" : "nao_informado" });
  }

  // Um insert só: ou entram todas as novas, ou nenhuma
  const { data, error } = await supabase
    .from("variacoes")
    .insert(novas.map((c) => ({ produto_id: produtoId, ...c })))
    .select("id, sku");
  if (error || !data) {
    return falhaDoBanco(error, {
      "23505":
        "Alguma dessas variações acabou de ser cadastrada. Nada foi salvo; tente de novo.",
      "23503": PRODUTO_NAO_ENCONTRADO,
    });
  }
  const ids = new Map<string, string>(data.map((v) => [v.sku, v.id]));
  const criadas = novas.map((c) => ({ id: ids.get(c.sku)!, ...c }));

  if (!custo) return concluir(criadas, { situacao: "nao_informado" });

  const { fornecedorId, centavos } = custo;
  const gravacao = await supabase.from("custos_fornecedor").insert(
    criadas.map((v) => ({
      variacao_id: v.id,
      fornecedor_id: fornecedorId,
      custo: emReais(centavos)!.reais,
    })),
  );
  if (gravacao.error) {
    console.error("Falha ao gravar o custo da grade:", gravacao.error);
    return concluir(criadas, {
      situacao: "falhou",
      aviso:
        "As variações foram criadas, mas o custo NÃO foi salvo. Registre o custo em cada uma delas.",
    });
  }
  return concluir(criadas, { situacao: "salvo", centavos });
}

/** Histórico: sempre insere uma linha nova, nunca altera as anteriores. */
export async function registrarCusto(
  variacaoId: string,
  fornecedorId: string,
  form: FormData,
): Promise<Resultado<{ id: string; centavos: number }>> {
  await exigirMembro();
  if (!idValido(variacaoId)) return falha("Variação inválida");
  if (!idValido(fornecedorId)) return falha("Fornecedor inválido");
  const lido = validar(esquemaCusto, { custo: campo(form, "custo") });
  if (!lido.ok) return lido;
  const centavos = lido.dados.custo;
  const reais = emReais(centavos);
  if (!reais) return falha(CUSTO_FORA_DO_LIMITE);

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("custos_fornecedor")
    .insert({
      variacao_id: variacaoId,
      fornecedor_id: fornecedorId,
      custo: reais.reais,
    })
    .select("id")
    .single();

  if (error || !data) {
    return falhaDoBanco(error, {
      "23503": "Variação ou fornecedor não encontrado",
    });
  }
  return sucesso({ id: data.id, centavos });
}
