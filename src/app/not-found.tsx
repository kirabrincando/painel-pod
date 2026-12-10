import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Página não encontrada · Painel POD" };

export default function NaoEncontrada() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm text-center">
        <p className="text-sm font-medium text-texto-suave">Erro 404</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          Página não encontrada
        </h1>
        <p className="mt-2 text-base text-texto-suave">
          O endereço pode estar errado ou a página mudou de lugar.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-padrao bg-primaria px-4 font-medium text-sobre-primaria transition-[filter,transform] duration-150 select-none hover:brightness-110 active:scale-[0.98]"
        >
          Voltar para a Visão geral
        </Link>
      </div>
    </main>
  );
}
