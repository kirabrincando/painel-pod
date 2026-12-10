export type IdAba =
  | "visao-geral"
  | "vendas"
  | "produtos"
  | "fornecedores"
  | "importar"
  | "configuracoes";

export type Aba = { id: IdAba; href: string; rotulo: string };

/** As seis abas do painel, na ordem em que aparecem. */
export const ABAS: readonly Aba[] = [
  { id: "visao-geral", href: "/", rotulo: "Visão geral" },
  { id: "vendas", href: "/vendas", rotulo: "Vendas" },
  { id: "produtos", href: "/produtos", rotulo: "Produtos" },
  { id: "fornecedores", href: "/fornecedores", rotulo: "Fornecedores" },
  { id: "importar", href: "/importar", rotulo: "Importar" },
  { id: "configuracoes", href: "/configuracoes", rotulo: "Configurações" },
];

/**
 * No celular a barra inferior mostra as primeiras abas e um botão "Mais" com
 * o resto. Com 4 itens cada um tem ~94 px em 375 px: cabe "Visão geral" sem
 * cortar e sobra área de toque; "Fornecedores" e "Configurações" não caberiam.
 */
export const QTD_ABAS_NA_BARRA_INFERIOR = 3;

/**
 * A aba está ativa se o caminho é ela ou fica dentro dela
 * ("/produtos/123" ativa Produtos). "/" só ativa a Visão geral no início exato.
 */
export function isAbaAtiva(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
