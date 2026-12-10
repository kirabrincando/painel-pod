import { Bloco } from "@/components/esqueleto";

/** Esqueleto da Visão geral: período, 5 cartões, resultado e diagnóstico, gráfico. */
export default function Carregando() {
  return (
    <div role="status" aria-label="Carregando">
      <Bloco className="h-8 w-48" />
      <Bloco className="mt-2 mb-6 h-5 w-full max-w-sm lg:mb-8" />
      <Bloco className="mb-6 h-11 w-full max-w-sm sm:h-11" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div
            key={i}
            className={`rounded-padrao border border-borda bg-superficie p-4 ${
              i === 0 ? "col-span-2 lg:col-span-1" : ""
            }`}
          >
            <Bloco className="h-5 w-20" />
            <Bloco className="mt-2 h-8 w-full max-w-36" />
            <Bloco className="mt-3 h-4 w-3/4" />
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <div className="rounded-padrao border border-borda bg-superficie p-4 sm:p-6 lg:col-span-2">
          <Bloco className="h-6 w-44" />
          <Bloco className="mt-4 h-9 w-40" />
          <Bloco className="mt-4 h-32 w-full" />
        </div>
        <div className="rounded-padrao border border-borda bg-superficie p-4 sm:p-6 lg:col-span-3">
          <Bloco className="h-6 w-40" />
          <Bloco className="mt-4 h-6 w-full" />
          <Bloco className="mt-3 h-6 w-5/6" />
          <Bloco className="mt-3 h-6 w-4/6" />
        </div>
      </div>
      <div className="mt-6 rounded-padrao border border-borda bg-superficie p-4 sm:p-6">
        <Bloco className="h-6 w-56" />
        <Bloco className="mt-4 h-64 w-full" />
      </div>
    </div>
  );
}
