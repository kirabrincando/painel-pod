import { Bloco } from "@/components/esqueleto";

/**
 * Esqueleto da lista de vendas. Também aparece ao abrir o detalhe de uma
 * venda (é o carregamento mais próximo de /vendas/[id]).
 */
export default function Carregando() {
  return (
    <div role="status" aria-label="Carregando">
      <Bloco className="h-8 w-32" />
      <Bloco className="mt-2 mb-6 h-5 w-full max-w-md lg:mb-8" />
      <Bloco className="h-11 w-full max-w-sm" />
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <Bloco className="h-11 w-full sm:w-52" />
        <Bloco className="h-11 w-full sm:w-56" />
      </div>
      <div className="mt-6 flex flex-col gap-3">
        {Array.from({ length: 5 }, (_, i) => (
          <div
            key={i}
            className="rounded-padrao border border-borda bg-superficie p-4"
          >
            <div className="flex justify-between gap-4">
              <Bloco className="h-5 w-40" />
              <Bloco className="h-5 w-24" />
            </div>
            <Bloco className="mt-3 h-5 w-56 max-w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
