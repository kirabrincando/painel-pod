"use client"; // Limites de erro precisam ser Client Components

import Link from "next/link";
import { useEffect } from "react";

/**
 * Tela de erro inesperado. Pega também erros do layout do painel (que fica
 * acima de qualquer error.tsx dentro de (painel)/). Não mostra o detalhe
 * técnico: ele vai só para o console.
 */
export default function Erro({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          Algo deu errado
        </h1>
        <p role="alert" className="mt-2 text-base text-texto-suave">
          Não foi possível carregar esta página. Verifique a internet e tente
          de novo. Se continuar, avise o outro sócio.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => retry()}
            className="min-h-11 rounded-padrao bg-primaria px-4 font-medium text-sobre-primaria transition-[filter,transform] duration-150 hover:brightness-110 active:scale-[0.98]"
          >
            Tentar de novo
          </button>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-padrao border border-borda-campo px-4 font-medium text-texto transition-colors duration-150 select-none hover:bg-superficie active:bg-superficie"
          >
            Ir para a Visão geral
          </Link>
        </div>
      </div>
    </main>
  );
}
