import { describe, expect, it } from "vitest";
import { isRotaPublica } from "@/lib/auth/rotas";

describe("isRotaPublica", () => {
  it.each([
    "/login",
    "/api/webhooks/mercadolivre",
    "/manifest.webmanifest",
    "/icons/192.png",
    "/sw.js",
    "/_next/static/x.js",
    "/favicon.ico",
  ])("%s é pública", (caminho) => {
    expect(isRotaPublica(caminho)).toBe(true);
  });

  it.each([
    "/",
    "/vendas",
    "/produtos",
    "/configuracoes",
    "/api/cron/sync",
    "/loginx",
    "/api/webhooksx",
    "/sw.jsx",
    "/iconsx/a.png",
    "/_nextx/a",
    "",
  ])("%s é protegida", (caminho) => {
    expect(isRotaPublica(caminho)).toBe(false);
  });
});
