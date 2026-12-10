const PASSOS = ["Enviar arquivo", "Conferir colunas", "Prévia e confirmar"] as const;

/** Mostra em qual dos 3 passos a pessoa está. */
export function IndicadorPassos({ atual }: { atual: 1 | 2 | 3 }) {
  return (
    <ol aria-label="Passos da importação" className="grid grid-cols-3 gap-2">
      {PASSOS.map((nome, i) => {
        const n = i + 1;
        const feito = n < atual;
        const ativo = n === atual;
        return (
          <li
            key={nome}
            aria-current={ativo ? "step" : undefined}
            className="flex min-w-0 flex-col gap-2"
          >
            <span
              aria-hidden="true"
              className={`h-1 rounded-full ${feito || ativo ? "bg-primaria" : "bg-borda"}`}
            />
            <span
              className={`flex items-center gap-1 text-xs sm:text-sm ${
                ativo ? "font-semibold text-texto" : "text-texto-suave"
              }`}
            >
              <span className="tabular-nums">{n}.</span>
              <span className="min-w-0">{nome}</span>
              {feito && <span className="sr-only"> (feito)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
