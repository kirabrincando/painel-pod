/** Bloco cinza no lugar do conteúdo enquanto a página carrega. */
export function Bloco({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-padrao bg-borda/60 motion-reduce:animate-none ${className}`}
    />
  );
}

/** Título, uma linha de apoio e cartões, no formato das telas de cadastro. */
export function EsqueletoPagina({ cartoes = 3 }: { cartoes?: number }) {
  return (
    <div role="status" aria-label="Carregando">
      <Bloco className="h-8 w-48" />
      <Bloco className="mt-2 mb-6 h-5 w-full max-w-sm lg:mb-8" />
      <div className="flex flex-col gap-6">
        {Array.from({ length: cartoes }, (_, i) => (
          <div
            key={i}
            className="rounded-padrao border border-borda bg-superficie p-4 sm:p-6"
          >
            <Bloco className="h-6 w-40" />
            <Bloco className="mt-4 h-11 w-full" />
            <Bloco className="mt-3 h-11 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
