import type { MetadataRoute } from "next";

/**
 * Manifest do app instalável (servido em /manifest.webmanifest).
 * O manifest aceita uma cor só; usamos as do tema claro. Com o app aberto, a
 * barra segue o `theme-color` claro/escuro definido em layout.tsx.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Painel POD",
    short_name: "Painel POD",
    description: "Painel de gestão de print on demand",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f5f7fa",
    theme_color: "#f5f7fa",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
