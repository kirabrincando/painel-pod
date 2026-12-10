import Link from "next/link";
import { ROTULO_PRESET } from "@/components/visao-geral/formato";
import { PRESETS_PERIODO, type PresetPeriodo } from "@/lib/painel/periodo";

type Props = {
  atual: PresetPeriodo;
  /** Caminho da página ("/" ou "/vendas"). */
  caminho: string;
  /** Outros filtros da URL que devem continuar (canal, status). A página volta à 1. */
  manter?: Record<string, string | undefined>;
};

/**
 * Atalhos de período como links (funcionam sem JavaScript e podem ser
 * guardados nos favoritos). O ativo leva aria-current.
 */
export function SeletorPeriodo({ atual, caminho, manter = {} }: Props) {
  return (
    <nav aria-label="Período">
      <ul className="grid grid-cols-4 gap-1 rounded-padrao sm:flex sm:w-max border border-borda bg-superficie p-1 shadow-padrao">
        {PRESETS_PERIODO.map((preset) => {
          const params = new URLSearchParams();
          for (const [k, v] of Object.entries(manter)) if (v) params.set(k, v);
          params.set("periodo", preset);
          const ativo = preset === atual;
          return (
            <li key={preset}>
              <Link
                href={`${caminho}?${params.toString()}`}
                aria-current={ativo ? "page" : undefined}
                scroll={false}
                className={`flex min-h-11 items-center justify-center rounded-[calc(var(--raio)-4px)] px-1 text-center text-sm leading-tight font-medium sm:min-h-9 sm:px-3 sm:whitespace-nowrap transition-colors duration-150 select-none ${
                  ativo
                    ? "bg-primaria text-sobre-primaria"
                    : "text-texto-suave hover:bg-fundo hover:text-texto"
                }`}
              >
                {ROTULO_PRESET[preset]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
