import type { ReactNode } from "react";

type PropsEstadoVazio = {
  titulo: string;
  /** O que vai aparecer aqui e o que fazer (ou "em breve", se ainda não dá). */
  descricao: string;
  /** Botão ou link opcional, por exemplo "Cadastrar produto". */
  acao?: ReactNode;
};

/**
 * Tela vazia honesta: diz o que falta e o que fazer, sem fingir dados.
 * Reutilizada por todas as abas (e pelas listas sem resultado das próximas fases).
 */
export function EstadoVazio({ titulo, descricao, acao }: PropsEstadoVazio) {
  return (
    <section className="flex flex-col items-center rounded-padrao border border-dashed border-borda bg-superficie px-4 py-12 text-center sm:px-6">
      <span className="mb-4 flex size-12 items-center justify-center rounded-full bg-fundo text-texto-suave">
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
          <path d="M22 12h-6l-2 3h-4l-2-3H2" />
          <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
        </svg>
      </span>
      <h2 className="text-lg font-semibold text-balance">{titulo}</h2>
      <p className="mt-2 max-w-md text-base text-pretty text-texto-suave">
        {descricao}
      </p>
      {acao && <div className="mt-6">{acao}</div>}
    </section>
  );
}
