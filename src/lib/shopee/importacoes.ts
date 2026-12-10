// Acesso ao banco da importação da Shopee. O cliente vem de quem chama, depois
// de exigirMembro(). Nenhuma função guarda dado de comprador.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { reaisParaCentavos } from "@/lib/catalogo/dinheiro";
import type { Database, Json } from "@/lib/db/tipos";
import { falhaDeLeitura, lerPorLotes, lerTudo } from "@/lib/db/leitura";
import type { PedidoNormalizado, StatusPedido } from "@/lib/pedidos/tipos";
import { hashPedido } from "@/lib/shopee/previa";
import { TODOS_OS_CAMPOS, type Mapeamento } from "@/lib/shopee/mapeamento";

type Cliente = SupabaseClient<Database>;

export type ImportacaoRecente = {
  id: string;
  nomeArquivo: string;
  criadoEm: string;
  linhasTotal: number;
  pedidosNovos: number;
  pedidosAtualizados: number;
  linhasIgnoradas: number;
};

const ERRO_ESCRITA = "Não foi possível registrar a importação. Tente de novo.";

/** Mapeamento salvo em configuracoes.mapeamento_shopee (só campos e textos válidos). */
export async function lerMapeamentoSalvo(cliente: Cliente): Promise<Mapeamento | undefined> {
  const { data, error } = await cliente
    .from("configuracoes")
    .select("valor")
    .eq("chave", "mapeamento_shopee")
    .maybeSingle();
  if (error) falhaDeLeitura("Não foi possível carregar as configurações. Tente de novo.", error);
  const valor = data?.valor;
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return undefined;
  const saida: Mapeamento = {};
  for (const campo of TODOS_OS_CAMPOS) {
    const v = (valor as Record<string, unknown>)[campo];
    if (typeof v === "string" && v) saida[campo] = v;
  }
  return saida;
}

export async function salvarMapeamento(cliente: Cliente, m: Mapeamento): Promise<void> {
  const { error } = await cliente
    .from("configuracoes")
    .upsert({ chave: "mapeamento_shopee", valor: m as NonNullable<Json> }, { onConflict: "chave" });
  if (error) {
    console.error("Falha ao salvar o mapeamento:", error.code ?? "", error.message);
    throw new Error("Não foi possível salvar o mapeamento. Tente de novo.");
  }
}

/** Data da importação mais recente deste arquivo (pelo hash), ou null. */
export async function buscarImportacaoPorHash(
  cliente: Cliente,
  hash: string,
): Promise<string | null> {
  const { data, error } = await cliente
    .from("importacoes")
    .select("criado_em")
    .eq("canal", "shopee")
    .eq("hash_arquivo", hash)
    .order("criado_em", { ascending: false })
    .limit(1);
  if (error) falhaDeLeitura("Não foi possível conferir importações anteriores. Tente de novo.", error);
  return data?.[0]?.criado_em ?? null;
}

type LinhaPedido = {
  id_externo: string;
  status: StatusPedido;
  data_venda: string;
  cancelado_em: string | null;
  devolvido_em: string | null;
  receita: number | string;
  desconto: number | string;
  taxa_canal: number | string;
  frete_vendedor: number | string;
  taxa_estimada: boolean;
  frete_estimado: boolean;
  itens_pedido: {
    chave_item: string;
    chave_externa: string;
    quantidade: number;
    preco_unitario: number | string;
  }[];
};

/** id_externo -> hashPedido do pedido já gravado (só os ids pedidos). */
export async function buscarHashesExistentes(
  cliente: Cliente,
  ids: string[],
): Promise<Map<string, string>> {
  const linhas = await lerPorLotes<LinhaPedido>(
    ids,
    (lote, de, ate) =>
      cliente
        .from("pedidos")
        .select(
          "id_externo, status, data_venda, cancelado_em, devolvido_em, receita, desconto, taxa_canal, frete_vendedor, taxa_estimada, frete_estimado, itens_pedido(chave_item, chave_externa, quantidade, preco_unitario)",
        )
        .eq("canal", "shopee")
        .in("id_externo", lote)
        .order("id_externo")
        .range(de, ate),
    "Não foi possível conferir os pedidos já gravados. Tente de novo.",
  );
  const mapa = new Map<string, string>();
  for (const l of linhas) {
    const p: PedidoNormalizado = {
      canal: "shopee",
      idExterno: l.id_externo,
      status: l.status,
      dataVenda: l.data_venda,
      canceladoEm: l.cancelado_em,
      devolvidoEm: l.devolvido_em,
      receitaCentavos: reaisParaCentavos(l.receita),
      descontoCentavos: reaisParaCentavos(l.desconto),
      taxaCanalCentavos: reaisParaCentavos(l.taxa_canal),
      freteVendedorCentavos: reaisParaCentavos(l.frete_vendedor),
      taxaEstimada: l.taxa_estimada,
      freteEstimado: l.frete_estimado,
      envioIdExterno: null,
      packId: null,
      atualizadoExternoEm: null,
      importacaoId: null,
      itens: l.itens_pedido.map((i) => ({
        chaveItem: i.chave_item,
        chaveExterna: i.chave_externa,
        skuExterno: null,
        anuncioIdExterno: null,
        titulo: "",
        quantidade: i.quantidade,
        precoUnitarioCentavos: reaisParaCentavos(i.preco_unitario),
      })),
    };
    mapa.set(l.id_externo, hashPedido(p));
  }
  return mapa;
}

/** Chaves externas que já ligam a uma variação (SKU do catálogo ou vínculo manual). */
export async function buscarChavesVinculadas(cliente: Cliente): Promise<Set<string>> {
  const skus = await lerTudo<{ sku: string }>(
    (de, ate) => cliente.from("variacoes").select("sku").order("id").range(de, ate),
    "Não foi possível carregar o catálogo. Tente de novo.",
  );
  const vinculos = await lerTudo<{ chave_externa: string }>(
    (de, ate) =>
      cliente
        .from("vinculos_sku")
        .select("chave_externa")
        .eq("canal", "shopee")
        .order("chave_externa")
        .range(de, ate),
    "Não foi possível carregar os vínculos. Tente de novo.",
  );
  return new Set([...skus.map((s) => s.sku), ...vinculos.map((v) => v.chave_externa)]);
}

export async function criarImportacao(
  cliente: Cliente,
  d: {
    nomeArquivo: string;
    hash: string;
    linhasTotal: number;
    novos: number;
    atualizados: number;
    ignoradas: number;
    mapeamento: Mapeamento;
    criadoPor: string;
  },
): Promise<string> {
  const { data, error } = await cliente
    .from("importacoes")
    .insert({
      canal: "shopee",
      nome_arquivo: d.nomeArquivo,
      hash_arquivo: d.hash,
      linhas_total: d.linhasTotal,
      pedidos_novos: d.novos,
      pedidos_atualizados: d.atualizados,
      linhas_ignoradas: d.ignoradas,
      mapeamento: d.mapeamento as Json,
      criado_por: d.criadoPor,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("Falha ao criar a importação:", error?.code ?? "", error?.message ?? "");
    throw new Error(ERRO_ESCRITA);
  }
  return data.id;
}

/** Últimas importações da Shopee, da mais nova para a mais antiga. */
export async function listarImportacoesRecentes(
  cliente: Cliente,
  limite = 10,
): Promise<ImportacaoRecente[]> {
  const { data, error } = await cliente
    .from("importacoes")
    .select(
      "id, nome_arquivo, criado_em, linhas_total, pedidos_novos, pedidos_atualizados, linhas_ignoradas",
    )
    .eq("canal", "shopee")
    .order("criado_em", { ascending: false })
    .limit(limite);
  if (error) falhaDeLeitura("Não foi possível carregar o histórico. Tente de novo.", error);
  return (data ?? []).map((l) => ({
    id: l.id,
    nomeArquivo: l.nome_arquivo,
    criadoEm: l.criado_em,
    linhasTotal: l.linhas_total,
    pedidosNovos: l.pedidos_novos,
    pedidosAtualizados: l.pedidos_atualizados,
    linhasIgnoradas: l.linhas_ignoradas,
  }));
}
