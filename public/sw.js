// Service worker mínimo do Painel POD.
//
// Guarda SÓ arquivos estáticos que não mudam de conteúdo:
//   - /_next/static/*  (JS, CSS e fontes com hash no nome)
//   - /icons/*         (ícones do app)
// Nunca guarda páginas (HTML), dados de navegação do React (RSC), respostas
// de API nem nada que dependa de login. Tudo isso vai direto para a rede.
//
// Ao mudar a lógica deste arquivo ou trocar um ícone (o nome não tem hash),
// troque a VERSAO: o cache antigo é apagado na ativação.

const VERSAO = "v1";
const PREFIXO = "painel-pod-estaticos-";
const CACHE = PREFIXO + VERSAO;

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    (async () => {
      const nomes = await caches.keys();
      await Promise.all(
        nomes
          .filter((nome) => nome.startsWith(PREFIXO) && nome !== CACHE)
          .map((nome) => caches.delete(nome)),
      );
      await self.clients.claim();
    })(),
  );
});

function podeGuardar(request) {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  // Pedidos de navegação do React (RSC) e de página nunca entram.
  if (request.mode === "navigate") return false;
  if (request.headers.has("RSC") || url.searchParams.has("_rsc")) return false;
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/")
  );
}

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  if (!podeGuardar(request)) return; // segue para a rede, sem cache

  evento.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const guardada = await cache.match(request);
      if (guardada) return guardada;

      const resposta = await fetch(request);
      // Só respostas 200 completas da mesma origem.
      if (resposta.status === 200 && resposta.type === "basic") {
        evento.waitUntil(cache.put(request, resposta.clone()));
      }
      return resposta;
    })(),
  );
});
