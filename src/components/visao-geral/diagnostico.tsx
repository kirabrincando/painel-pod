import { CLASSE_CARTAO } from "@/components/formulario";
import type { FraseDiagnostico } from "@/lib/lucro/diagnostico";

const ORDEM: Record<FraseDiagnostico["nivel"], number> = {
  perigo: 0,
  alerta: 1,
  info: 2,
};

const ESTILO: Record<
  FraseDiagnostico["nivel"],
  { cor: string; leitura: string }
> = {
  perigo: { cor: "text-perigo", leitura: "Problema:" },
  alerta: { cor: "text-alerta", leitura: "Atenção:" },
  info: { cor: "text-primaria", leitura: "Informação:" },
};

/** Frases prontas do diagnóstico, as mais graves primeiro. */
export function Diagnostico({ frases }: { frases: FraseDiagnostico[] }) {
  const ordenadas = [...frases].sort((a, b) => ORDEM[a.nivel] - ORDEM[b.nivel]);
  const tudoCerto = frases.length === 1 && frases[0].id === "sem-alertas";

  return (
    <section aria-labelledby="titulo-diagnostico" className={CLASSE_CARTAO}>
      <h2 id="titulo-diagnostico" className="text-lg font-semibold">
        O que olhar agora
      </h2>
      <ul className="mt-3 flex flex-col divide-y divide-borda/70">
        {ordenadas.map((f) => {
          const estilo = tudoCerto
            ? { cor: "text-sucesso", leitura: "Tudo certo:" }
            : ESTILO[f.nivel];
          return (
            <li key={f.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
              <span className={`mt-0.5 shrink-0 ${estilo.cor}`}>
                <Icone nivel={tudoCerto ? "ok" : f.nivel} />
              </span>
              <p className="min-w-0 text-base text-pretty">
                <span className="sr-only">{estilo.leitura} </span>
                {f.texto}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Icone({ nivel }: { nivel: FraseDiagnostico["nivel"] | "ok" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="size-5"
    >
      {nivel === "perigo" && (
        <>
          <path d="M7.86 2h8.28L22 7.86v8.28L16.14 22H7.86L2 16.14V7.86z" />
          <path d="M12 8v4" />
          <path d="M12 16h.01" />
        </>
      )}
      {nivel === "alerta" && (
        <>
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
        </>
      )}
      {nivel === "info" && (
        <>
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
        </>
      )}
      {nivel === "ok" && (
        <>
          <circle cx="12" cy="12" r="10" />
          <path d="m9 12 2 2 4-4" />
        </>
      )}
    </svg>
  );
}
