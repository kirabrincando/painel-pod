import type { ImportacaoRecente } from "@/lib/shopee/importacoes";
import { CLASSE_CARTAO } from "@/components/formulario";
import { formatarDataHora } from "@/components/produtos/formato";
import { plural } from "@/components/importar/textos";

/** Últimas importações, como lista de cartões (sem rolagem lateral no celular). */
export function HistoricoImportacoes({ itens }: { itens: ImportacaoRecente[] }) {
  return (
    <section aria-labelledby="historico-titulo" className={CLASSE_CARTAO}>
      <h2 id="historico-titulo" className="text-lg font-semibold">
        Últimas importações
      </h2>

      {itens.length === 0 ? (
        <p className="mt-2 text-base text-texto-suave">
          Nenhuma importação ainda. Depois de confirmar a primeira, ela aparece aqui.
        </p>
      ) : (
        <ul className="mt-4 flex flex-col divide-y divide-borda">
          {itens.map((i) => (
            <li key={i.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
              <p className="text-base font-medium break-all">{i.nomeArquivo}</p>
              <p className="text-sm text-texto-suave">{formatarDataHora(i.criadoEm)}</p>
              <p className="text-sm text-texto-suave">
                {plural(i.pedidosNovos, "novo", "novos")} ·{" "}
                {plural(i.pedidosAtualizados, "atualizado", "atualizados")}
                {i.linhasIgnoradas > 0 && (
                  <>
                    {" · "}
                    <span className="text-alerta">
                      {plural(i.linhasIgnoradas, "linha ignorada", "linhas ignoradas")}
                    </span>
                  </>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
