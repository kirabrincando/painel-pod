/**
 * Caminhos que abrem sem login. A comparação é por segmento: "/login" libera
 * "/login" e "/login/qualquer-coisa", mas não "/loginx".
 *
 * "/_next" é interno do Next (JS, CSS, imagens). Nenhuma rota do app pode
 * morar ali: pastas que começam com "_" ficam fora do roteamento.
 */
const PREFIXOS_PUBLICOS = [
  "/login",
  "/api/webhooks",
  "/_next",
  "/icons",
  "/manifest.webmanifest",
  "/sw.js",
  "/favicon.ico",
];

export function isRotaPublica(pathname: string): boolean {
  return PREFIXOS_PUBLICOS.some(
    (prefixo) => pathname === prefixo || pathname.startsWith(`${prefixo}/`),
  );
}
