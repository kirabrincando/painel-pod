// Selos (pílulas) do catálogo. Sempre com texto: a cor só reforça.

const BASE =
  "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap";

/** Variação sem custo vigente: nunca mostrar como R$ 0,00. */
export function SeloSemCusto() {
  return (
    <span className={`${BASE} border-alerta text-alerta`}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        className="size-3"
      >
        <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
      </svg>
      sem custo
    </span>
  );
}

export function SeloInativo({ texto = "inativo" }: { texto?: string }) {
  return (
    <span className={`${BASE} border-borda-campo text-texto-suave`}>
      {texto}
    </span>
  );
}
