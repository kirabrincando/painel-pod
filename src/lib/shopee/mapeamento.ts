// Mapeamento entre as colunas do CSV da Shopee e os campos do painel.
// ATENÇÃO: a lista de nomes prováveis NÃO foi confirmada com um arquivo real;
// por isso a tela deixa o usuário ajustar cada campo.

export type CampoShopee =
  | "id_pedido"
  | "status"
  | "data_pedido"
  | "sku"
  | "titulo"
  | "quantidade"
  | "preco_unitario"
  | "desconto_vendedor"
  | "comissao"
  | "taxa_servico"
  | "taxa_transacao"
  | "frete_vendedor"
  | "data_cancelamento";

export type Mapeamento = Partial<Record<CampoShopee, string>>;

export const CAMPOS_OBRIGATORIOS: CampoShopee[] = [
  "id_pedido",
  "status",
  "data_pedido",
  "quantidade",
  "preco_unitario",
];

export const TODOS_OS_CAMPOS: CampoShopee[] = [
  "id_pedido",
  "status",
  "data_pedido",
  "sku",
  "titulo",
  "quantidade",
  "preco_unitario",
  "desconto_vendedor",
  "comissao",
  "taxa_servico",
  "taxa_transacao",
  "frete_vendedor",
  "data_cancelamento",
];

/** Nomes prováveis, já normalizados (sem acento, minúsculos, só letras e números). */
const NOMES: Record<CampoShopee, string[]> = {
  id_pedido: ["id do pedido", "numero do pedido", "n do pedido", "order id"],
  status: ["status do pedido", "status"],
  data_pedido: [
    "data de criacao do pedido",
    "data do pedido",
    "data de criacao",
    "hora do pedido",
  ],
  sku: [
    "n de referencia do sku",
    "numero de referencia sku",
    "numero de referencia do sku",
    "sku de referencia",
    "sku",
  ],
  titulo: ["nome do produto", "titulo do produto", "produto"],
  quantidade: ["quantidade", "qtd"],
  preco_unitario: ["preco acordado", "preco original", "preco unitario"],
  desconto_vendedor: [
    "desconto do vendedor",
    "cupom do vendedor",
    "desconto vendedor",
  ],
  comissao: ["taxa de comissao", "comissao"],
  taxa_servico: ["taxa de servico"],
  taxa_transacao: ["taxa de transacao"],
  frete_vendedor: [
    "frete pago pelo vendedor",
    "taxa de envio paga pelo vendedor",
    "frete do vendedor",
  ],
  data_cancelamento: [
    "data de cancelamento",
    "hora do cancelamento",
    "data do cancelamento",
  ],
};

export function normalizarNome(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** O mapeamento salvo vence quando a coluna ainda existe; senão compara por nome. */
export function sugerirMapeamento(
  cabecalhos: string[],
  salvo?: Mapeamento,
): Mapeamento {
  const resultado: Mapeamento = {};
  const usadas = new Set<string>();
  const normalizados = cabecalhos.map(normalizarNome);

  for (const campo of TODOS_OS_CAMPOS) {
    const coluna = salvo?.[campo];
    if (coluna && cabecalhos.includes(coluna) && !usadas.has(coluna)) {
      resultado[campo] = coluna;
      usadas.add(coluna);
    }
  }
  for (const campo of TODOS_OS_CAMPOS) {
    if (resultado[campo]) continue;
    for (const nome of NOMES[campo]) {
      const i = normalizados.findIndex(
        (n, idx) => n === nome && !usadas.has(cabecalhos[idx]),
      );
      if (i >= 0) {
        resultado[campo] = cabecalhos[i];
        usadas.add(cabecalhos[i]);
        break;
      }
    }
  }
  return resultado;
}
