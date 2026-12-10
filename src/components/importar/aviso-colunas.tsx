/**
 * Os nomes de coluna que o painel procura foram adivinhados, sem um CSV real
 * da Shopee. Enquanto isso não for conferido, a tela avisa.
 */
export function AvisoColunasNaoConfirmadas({ noPasso2 = false }: { noPasso2?: boolean }) {
  return (
    <div className="flex gap-3 rounded-padrao border border-alerta/60 p-3 text-sm">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        className="mt-0.5 size-4 shrink-0 text-alerta"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M12 16v-4" />
        <path d="M12 8h.01" />
      </svg>
      <p className="text-texto-suave">
        <strong className="font-medium text-texto">
          As colunas da Shopee ainda não foram conferidas com um arquivo real.
        </strong>{" "}
        {noPasso2
          ? "Olhe o exemplo de cada campo: se o valor não combinar com o nome (ex.: um preço em \"Data da venda\"), escolha outra coluna."
          : "O painel tenta reconhecer cada coluna pelo nome. Se alguma vier errada, dá para escolher a certa no passo 2, vendo um exemplo do valor."}
      </p>
    </div>
  );
}
