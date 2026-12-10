// Pendências de integração: coisas que o dono precisa fazer fora do painel.
// Criado mínimo na Etapa 2 (Shopee por CSV); as outras integrações estendem
// a lista `PENDENCIAS` com novas entradas do mesmo formato.

export type Pendencia = {
  id: string;
  titulo: string;
  /** Passos em ordem, em português simples. */
  passos: string[];
};

export const PENDENCIAS: Pendencia[] = [
  {
    id: "shopee-primeira-importacao",
    titulo: "Importar os pedidos da Shopee (CSV)",
    passos: [
      "Entre no Seller Centre da Shopee (seller.shopee.com.br).",
      "Vá em Pedidos > Meus Pedidos (ou Relatórios de pedidos).",
      "Escolha o período que quer trazer e clique em Exportar.",
      "Baixe o arquivo; se vier em Excel (.xlsx), abra e use Arquivo > Salvar como > CSV.",
      "No painel, abra Importar, envie o arquivo e confira se as colunas foram reconhecidas.",
      "Confira a prévia e clique em Confirmar importação.",
    ],
  },
];

export function buscarPendencia(id: string): Pendencia | undefined {
  return PENDENCIAS.find((p) => p.id === id);
}
