// Gravação e leitura de pedidos normalizados. O cliente vem de quem chama:
// o do membro (RLS) ou a service role (sincronização), depois de exigirMembro()
// ou de validar o segredo do cron. gravar_pedido e vincular_item são SECURITY
// INVOKER, então valem os grants de quem chama.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { centavosParaReais } from "@/lib/catalogo/dinheiro";
import type { Database } from "@/lib/db/tipos";
import { falhaDeLeitura, lerTudo } from "@/lib/db/leitura";
import type { Canal, PedidoNormalizado } from "@/lib/pedidos/tipos";

type Cliente = SupabaseClient<Database>;

export type ItemSemVinculo = {
  canal: Canal;
  chaveExterna: string;
  skuExterno: string | null;
  titulo: string;
  /** Linhas de pedido com esta chave. */
  pedidos: number;
  /** Soma das quantidades vendidas. */
  quantidade: number;
};

const ERRO_GRAVAR = "Não foi possível gravar o pedido. Tente de novo.";
const ERRO_VINCULAR = "Não foi possível vincular o item. Tente de novo.";
const ERRO_SEM_VINCULO =
  "Não foi possível carregar os itens sem vínculo. Tente de novo.";

/** Erro de escrita: só código e mensagem do banco no log, nunca o payload. */
function falhaDeEscrita(mensagem: string, erro: unknown): never {
  const e = erro as { code?: string; message?: string } | null;
  console.error("Falha ao gravar:", e?.code ?? "", e?.message ?? "");
  throw new Error(mensagem);
}

/** Grava (ou atualiza) o pedido e troca os itens, numa transação do banco. */
export async function gravarPedidoNormalizado(
  cliente: Cliente,
  p: PedidoNormalizado,
): Promise<{ pedidoId: string; novo: boolean; ignorado: boolean }> {
  // Converte antes de chamar o banco: centavo fracionado lança aqui.
  const payload = {
    canal: p.canal,
    id_externo: p.idExterno,
    status: p.status,
    data_venda: p.dataVenda,
    cancelado_em: p.canceladoEm,
    devolvido_em: p.devolvidoEm,
    receita: centavosParaReais(p.receitaCentavos),
    desconto: centavosParaReais(p.descontoCentavos),
    taxa_canal: centavosParaReais(p.taxaCanalCentavos),
    frete_vendedor: centavosParaReais(p.freteVendedorCentavos),
    taxa_estimada: p.taxaEstimada,
    frete_estimado: p.freteEstimado,
    envio_id_externo: p.envioIdExterno,
    pack_id: p.packId,
    atualizado_externo_em: p.atualizadoExternoEm,
    importacao_id: p.importacaoId,
    itens: p.itens.map((i) => ({
      chave_item: i.chaveItem,
      chave_externa: i.chaveExterna,
      sku_externo: i.skuExterno,
      anuncio_id_externo: i.anuncioIdExterno,
      titulo: i.titulo,
      quantidade: i.quantidade,
      preco_unitario: centavosParaReais(i.precoUnitarioCentavos),
    })),
  };

  const { data, error } = await cliente.rpc("gravar_pedido", { p: payload });
  if (error) falhaDeEscrita(ERRO_GRAVAR, error);

  const linha = data?.[0];
  if (!linha) {
    // Sucesso sem resposta não existe: não finge que gravou.
    falhaDeEscrita(ERRO_GRAVAR, { code: "SEM_RESPOSTA", message: "gravar_pedido sem retorno" });
  }
  return {
    pedidoId: linha.pedido_id,
    novo: linha.novo,
    ignorado: linha.ignorado,
  };
}

/** Liga a chave externa a uma variação e atualiza os itens já gravados. */
export async function vincularItem(
  cliente: Cliente,
  a: { canal: Canal; chaveExterna: string; variacaoId: string },
): Promise<number> {
  const { data, error } = await cliente.rpc("vincular_item", {
    p_canal: a.canal,
    p_chave: a.chaveExterna,
    p_variacao: a.variacaoId,
  });
  if (error) falhaDeEscrita(ERRO_VINCULAR, error);
  if (typeof data !== "number") {
    falhaDeEscrita(ERRO_VINCULAR, { code: "SEM_RESPOSTA", message: "vincular_item sem retorno" });
  }
  return data;
}

type LinhaSemVinculo = {
  chave_externa: string;
  sku_externo: string | null;
  titulo: string;
  quantidade: number;
  pedidos: { canal: Canal } | null;
};

/** Itens de pedido sem variação, agrupados por canal e chave externa. */
export async function listarItensSemVinculo(
  cliente: Cliente,
): Promise<ItemSemVinculo[]> {
  const linhas = await lerTudo<LinhaSemVinculo>(
    (de, ate) =>
      cliente
        .from("itens_pedido")
        .select("chave_externa, sku_externo, titulo, quantidade, pedidos!inner(canal)")
        .is("variacao_id", null)
        .order("id")
        .range(de, ate),
    ERRO_SEM_VINCULO,
  );

  const grupos = new Map<string, ItemSemVinculo>();
  for (const l of linhas) {
    if (!l.pedidos) {
      falhaDeLeitura(ERRO_SEM_VINCULO, { code: "SEM_PEDIDO", message: "item sem pedido" });
    }
    const chave = `${l.pedidos.canal}\u0000${l.chave_externa}`;
    const grupo = grupos.get(chave);
    if (grupo) {
      grupo.pedidos += 1;
      grupo.quantidade += l.quantidade;
    } else {
      grupos.set(chave, {
        canal: l.pedidos.canal,
        chaveExterna: l.chave_externa,
        skuExterno: l.sku_externo,
        titulo: l.titulo,
        pedidos: 1,
        quantidade: l.quantidade,
      });
    }
  }
  return [...grupos.values()].sort(
    (a, b) =>
      a.canal.localeCompare(b.canal) ||
      a.chaveExterna.localeCompare(b.chaveExterna),
  );
}
