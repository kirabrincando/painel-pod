// Nomes e explicações dos campos da importação, em português simples.
import type { CampoShopee } from "@/lib/shopee/mapeamento";
import type { StatusPedido } from "@/lib/pedidos/tipos";

export const CAMPOS_INFO: Record<CampoShopee, { rotulo: string; ajuda: string }> = {
  id_pedido: { rotulo: "Número do pedido", ajuda: "O código que a Shopee dá a cada pedido." },
  status: { rotulo: "Situação do pedido", ajuda: "Ex.: Concluído, Cancelado, A enviar." },
  data_pedido: { rotulo: "Data da venda", ajuda: "Quando o pedido foi feito." },
  quantidade: { rotulo: "Quantidade", ajuda: "Quantas unidades daquele produto." },
  preco_unitario: { rotulo: "Preço de cada unidade", ajuda: "O valor de venda de 1 unidade." },
  sku: {
    rotulo: "SKU (código da variação)",
    ajuda: "Liga a venda ao produto cadastrado, para calcular o lucro.",
  },
  titulo: { rotulo: "Nome do produto", ajuda: "Usado quando o pedido não tem SKU." },
  desconto_vendedor: { rotulo: "Desconto dado por você", ajuda: "Cupom ou desconto pago pela loja." },
  comissao: {
    rotulo: "Comissão da Shopee",
    ajuda: "Sem esta coluna, o painel estima pela porcentagem de Configurações.",
  },
  taxa_servico: {
    rotulo: "Taxa de serviço",
    ajuda: "Sem esta coluna, o painel estima pela porcentagem de Configurações.",
  },
  taxa_transacao: {
    rotulo: "Taxa de transação",
    ajuda: "Sem esta coluna, o painel estima pela porcentagem de Configurações.",
  },
  frete_vendedor: {
    rotulo: "Frete pago por você",
    ajuda: "Sem esta coluna, o frete fica R$ 0,00 e marcado como estimado.",
  },
  data_cancelamento: {
    rotulo: "Data do cancelamento",
    ajuda: "Sem esta coluna, usa a data da venda nos cancelados.",
  },
};

export const NOME_STATUS: Record<StatusPedido, string> = {
  pendente: "Pendente",
  pago: "Pago",
  enviado: "Enviado",
  entregue: "Entregue",
  cancelado: "Cancelado",
  devolvido: "Devolvido",
  em_reclamacao: "Em reclamação",
};

/** "1 pedido" / "3 pedidos". */
export function plural(n: number, singular: string, pluralTexto: string): string {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? singular : pluralTexto}`;
}
