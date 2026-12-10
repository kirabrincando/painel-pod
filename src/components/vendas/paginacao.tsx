import Link from "next/link";
import { formatarInteiro } from "@/components/visao-geral/formato";

type Props = {
  pagina: number;
  total: number;
  porPagina: number;
  /** Monta o link de uma página mantendo os filtros. */
  hrefDaPagina: (pagina: number) => string;
};

const CLASSE =
  "inline-flex min-h-11 items-center gap-1 rounded-padrao border border-borda-campo bg-superficie px-3 text-sm font-medium text-texto transition-colors duration-150 select-none hover:bg-fundo";

export function Paginacao({ pagina, total, porPagina, hrefDaPagina }: Props) {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  if (paginas <= 1) return null;
  const primeiro = (pagina - 1) * porPagina + 1;
  const ultimo = Math.min(total, pagina * porPagina);

  return (
    <nav
      aria-label="Páginas de vendas"
      className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between"
    >
      <p className="text-sm text-texto-suave">
        {formatarInteiro(primeiro)}–{formatarInteiro(ultimo)} de {formatarInteiro(total)} vendas
      </p>
      <div className="flex w-full gap-3 sm:w-auto">
        {pagina > 1 ? (
          <Link href={hrefDaPagina(pagina - 1)} className={`${CLASSE} flex-1 justify-center sm:flex-none`}>
            <span aria-hidden="true">‹</span> Anterior
          </Link>
        ) : (
          <span aria-hidden="true" className="hidden flex-1 sm:block sm:flex-none" />
        )}
        <span className="inline-flex min-h-11 items-center px-1 text-sm text-texto-suave">
          {pagina} de {paginas}
        </span>
        {pagina < paginas ? (
          <Link href={hrefDaPagina(pagina + 1)} className={`${CLASSE} flex-1 justify-center sm:flex-none`}>
            Próxima <span aria-hidden="true">›</span>
          </Link>
        ) : (
          <span aria-hidden="true" className="hidden flex-1 sm:block sm:flex-none" />
        )}
      </div>
    </nav>
  );
}
