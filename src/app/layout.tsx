import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import { RegistrarSw } from "@/components/registrar-sw";
import "./globals.css";

// Fonte variável (pesos 100 a 700 num arquivo só). O subconjunto "latin"
// cobre todos os acentos do português.
const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Painel POD",
  description: "Painel de gestão de print on demand",
  // Ícone e nome ao adicionar à tela de início do iPhone. O iOS arredonda os
  // cantos sozinho e pinta de preto o que for transparente, por isso usa o
  // ícone sem cantos (maskable).
  appleWebApp: { title: "Painel POD", statusBarStyle: "default" },
  icons: { apple: "/icons/maskable-512.png" },
};

// Cor da barra do navegador no celular, igual ao fundo de cada tema.
// Segue só o sistema: data-theme="light" | "dark" no <html> força o tema da
// página, mas não muda esta cor (quando houver seletor, atualize a meta junto).
export const viewport: Viewport = {
  colorScheme: "light dark",
  // Ocupa a tela toda no iPhone; as barras fixas usam env(safe-area-inset-*).
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f7fa" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1120" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${plexSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-fundo text-texto">
        {children}
        <RegistrarSw />
      </body>
    </html>
  );
}
