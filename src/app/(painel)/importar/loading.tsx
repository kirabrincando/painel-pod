import { Bloco } from "@/components/esqueleto";

/** Mesmo formato da tela Importar: cartão dos passos à esquerda, apoio à direita. */
export default function Carregando() {
  const cartao = "rounded-padrao border border-borda bg-superficie p-4 sm:p-6";
  return (
    <div role="status" aria-label="Carregando">
      <Bloco className="h-8 w-40" />
      <Bloco className="mt-2 mb-6 h-5 w-full max-w-sm lg:mb-8" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className={cartao}>
          <div className="grid grid-cols-3 gap-2">
            <Bloco className="h-1" />
            <Bloco className="h-1" />
            <Bloco className="h-1" />
          </div>
          <Bloco className="mt-6 h-6 w-56" />
          <Bloco className="mt-2 h-5 w-full max-w-md" />
          <Bloco className="mt-4 h-40 w-full" />
        </div>
        <div className="flex flex-col gap-6">
          <div className={cartao}>
            <Bloco className="h-6 w-48" />
          </div>
          <div className={cartao}>
            <Bloco className="h-6 w-44" />
            <Bloco className="mt-4 h-5 w-full" />
            <Bloco className="mt-2 h-4 w-32" />
          </div>
        </div>
      </div>
    </div>
  );
}
