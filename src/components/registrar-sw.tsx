"use client";

import { useEffect } from "react";

/**
 * Registra o service worker (public/sw.js), só no build de produção: em
 * desenvolvimento os arquivos de /_next/static mudam sem trocar de nome e o
 * cache atrapalharia. Não desenha nada na tela.
 */
export function RegistrarSw() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((erro: unknown) => {
        // Sem service worker o painel funciona igual; só registra o motivo.
        console.error("Falha ao registrar o service worker", erro);
      });
  }, []);

  return null;
}
