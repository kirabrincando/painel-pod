import type { ReactNode } from "react";

// Peças de formulário usadas por Produtos e Configurações. Sem estado: servem
// em Server e Client Components.

/** text-base (16 px) evita o zoom automático do iPhone ao focar o campo. */
export const CLASSE_CAMPO =
  "min-h-11 w-full min-w-0 rounded-padrao border border-borda-campo bg-superficie px-3 text-base text-texto transition-colors duration-150 placeholder:text-texto-suave/70 aria-invalid:border-perigo disabled:cursor-not-allowed disabled:opacity-60";

export const CLASSE_BOTAO_PRIMARIO =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-padrao bg-primaria px-4 font-medium text-sobre-primaria transition-[filter,transform] duration-150 select-none hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100";

export const CLASSE_BOTAO_SECUNDARIO =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-padrao border border-borda-campo bg-superficie px-4 font-medium text-texto transition-[background-color,transform] duration-150 select-none hover:bg-fundo active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100";

/** Link discreto em forma de texto (ex.: "Voltar ao automático"). */
export const CLASSE_BOTAO_TEXTO =
  "inline-flex min-h-11 items-center rounded-padrao px-1 text-sm font-medium text-primaria underline-offset-4 hover:underline";

export const CLASSE_CARTAO =
  "rounded-padrao border border-borda bg-superficie p-4 shadow-padrao sm:p-6";

type PropsCampo = {
  id: string;
  rotulo: string;
  /** Texto de apoio fixo, embaixo do campo. */
  dica?: ReactNode;
  /** Mensagem de erro (substitui a cor da borda e é lida pelo leitor de tela). */
  erro?: string | null;
  /** Marca o campo como opcional no rótulo. */
  opcional?: boolean;
  className?: string;
  /** O <input>: precisa de id={id} e aria-describedby={idsDescricao(id, ...)}. */
  children: ReactNode;
};

/** IDs que o campo deve citar em aria-describedby. */
export function idsDescricao(id: string, dica: unknown, erro: unknown) {
  return (
    [erro ? `${id}-erro` : null, dica ? `${id}-dica` : null]
      .filter(Boolean)
      .join(" ") || undefined
  );
}

/** Rótulo visível em cima, campo, dica e erro embaixo (perto de onde se olha). */
export function Campo({
  id,
  rotulo,
  dica,
  erro,
  opcional,
  className = "",
  children,
}: PropsCampo) {
  return (
    <div className={`flex min-w-0 flex-col gap-2 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium text-texto-suave">
        {rotulo}
        {opcional && <span className="font-normal"> (opcional)</span>}
      </label>
      {children}
      {erro && (
        <p id={`${id}-erro`} className="flex gap-1 text-sm text-perigo">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
            className="mt-0.5 size-4 shrink-0"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8v4" />
            <path d="M12 16h.01" />
          </svg>
          <span>{erro}</span>
        </p>
      )}
      {dica && (
        <p id={`${id}-dica`} className="text-sm text-texto-suave">
          {dica}
        </p>
      )}
    </div>
  );
}

const CORES_AVISO = {
  sucesso: "border-sucesso text-sucesso",
  alerta: "border-alerta text-alerta",
  erro: "border-perigo text-perigo",
} as const;

/**
 * Aviso de resultado anunciado pelo leitor de tela. "alerta" é para quando deu
 * certo só em parte (ex.: salvou as variações, mas não o custo).
 */
export function Aviso({
  tipo,
  children,
}: {
  tipo: "sucesso" | "alerta" | "erro";
  children: ReactNode;
}) {
  return (
    <p
      role={tipo === "sucesso" ? "status" : "alert"}
      className={`rounded-padrao border p-3 text-sm ${CORES_AVISO[tipo]}`}
    >
      {children}
    </p>
  );
}
