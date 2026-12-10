"use client"; // Limites de erro precisam ser Client Components

import { useEffect } from "react";
import { CLASSE_BOTAO_PRIMARIO } from "@/components/formulario";

/**
 * Erro numa aba do painel: aparece dentro da moldura (a navegação continua
 * funcionando). Não mostra o detalhe técnico: ele vai só para o console.
 */
export default function ErroDoPainel({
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
    <section className="flex flex-col items-center rounded-padrao border border-borda bg-superficie px-4 py-12 text-center shadow-padrao sm:px-6">
      <span className="mb-4 flex size-12 items-center justify-center rounded-full bg-fundo text-perigo">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          focusable="false"
          className="size-6"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M12 8v4" />
          <path d="M12 16h.01" />
        </svg>
      </span>
      <h1 className="text-lg font-semibold text-balance">
        Não foi possível carregar esta página
      </h1>
      <p role="alert" className="mt-2 max-w-md text-base text-pretty text-texto-suave">
        Pode ser a internet ou o banco de dados fora do ar por um instante.
        Tente de novo. Se continuar, avise o outro sócio.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className={`${CLASSE_BOTAO_PRIMARIO} mt-6`}
      >
        Tentar de novo
      </button>
    </section>
  );
}
