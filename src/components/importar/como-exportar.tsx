import { buscarPendencia } from "@/lib/integracoes/pendencias";
import { CLASSE_CARTAO } from "@/components/formulario";

/** Passo a passo para baixar o CSV no Seller Centre (abre e fecha). */
export function ComoExportar({ abertoInicialmente }: { abertoInicialmente: boolean }) {
  const pendencia = buscarPendencia("shopee-primeira-importacao");
  if (!pendencia) return null;

  return (
    <details open={abertoInicialmente} className={`${CLASSE_CARTAO} group`}>
      <summary className="-m-2 flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-padrao p-2 [&::-webkit-details-marker]:hidden">
        <span className="text-lg font-semibold">Como exportar da Shopee</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          focusable="false"
          className="size-5 shrink-0 text-texto-suave transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <ol className="mt-4 flex flex-col gap-3">
        {pendencia.passos.map((passo, i) => (
          <li key={i} className="flex gap-3 text-base">
            <span
              aria-hidden="true"
              className="flex size-6 shrink-0 items-center justify-center rounded-full bg-fundo text-sm font-semibold text-texto-suave"
            >
              {i + 1}
            </span>
            <span className="min-w-0 text-pretty">{passo}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm text-texto-suave">
        Os nomes dos menus podem mudar um pouco no site da Shopee. O arquivo
        precisa ser <strong className="font-medium text-texto">.csv</strong> e ter
        até 5 MB.
      </p>
    </details>
  );
}
