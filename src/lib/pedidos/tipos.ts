// Pedido normalizado: o formato único que ML, Shopee (CSV) e loja entregam ao
// painel. Dinheiro em centavos inteiros; datas em ISO. Os enums espelham o
// banco (supabase/migrations/0002_pedidos_integracoes.sql).
import type { Database } from "@/lib/db/tipos";

export type Canal = "mercado_livre" | "shopee" | "loja";

export type StatusPedido =
  | "pendente"
  | "pago"
  | "enviado"
  | "entregue"
  | "cancelado"
  | "devolvido"
  | "em_reclamacao";

export type StatusFornecedor =
  | "aguardando"
  | "produzindo"
  | "enviado"
  | "entregue"
  | "cancelado";

// Se o banco ganhar um valor novo no enum, estas linhas deixam de compilar.
type Enums = Database["public"]["Enums"];
const _canal: Canal = "" as Enums["canal"];
const _status: StatusPedido = "" as Enums["status_pedido"];
const _statusFornecedor: StatusFornecedor = "" as Enums["status_fornecedor"];
const _canalReverso: Enums["canal"] = "" as Canal;
const _statusReverso: Enums["status_pedido"] = "" as StatusPedido;
const _statusFornecedorReverso: Enums["status_fornecedor"] =
  "" as StatusFornecedor;
void [
  _canal,
  _status,
  _statusFornecedor,
  _canalReverso,
  _statusReverso,
  _statusFornecedorReverso,
];

export type ItemNormalizado = {
  /** Identifica a linha dentro do pedido (estável entre reimportações). */
  chaveItem: string;
  /** SKU normalizado ou `item:<id>:<variação>`: liga ao catálogo. */
  chaveExterna: string;
  skuExterno: string | null;
  anuncioIdExterno: string | null;
  titulo: string;
  quantidade: number;
  precoUnitarioCentavos: number;
};

export type PedidoNormalizado = {
  canal: Canal;
  idExterno: string;
  status: StatusPedido;
  dataVenda: string;
  canceladoEm: string | null;
  devolvidoEm: string | null;
  receitaCentavos: number;
  descontoCentavos: number;
  taxaCanalCentavos: number;
  freteVendedorCentavos: number;
  taxaEstimada: boolean;
  freteEstimado: boolean;
  envioIdExterno: string | null;
  packId: string | null;
  atualizadoExternoEm: string | null;
  importacaoId: string | null;
  itens: ItemNormalizado[];
};
