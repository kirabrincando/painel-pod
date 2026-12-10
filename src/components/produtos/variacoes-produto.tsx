import { CLASSE_CARTAO } from "@/components/formulario";
import { CustoDaVariacao } from "@/components/produtos/custo-vigente";
import { formatarDataHora } from "@/components/produtos/formato";
import { NovoCusto } from "@/components/produtos/novo-custo";
import { SeloInativo } from "@/components/produtos/selos";
import { formatarBRL } from "@/lib/catalogo/dinheiro";
import type {
  CustoHistorico,
  Fornecedor,
  Variacao,
} from "@/lib/catalogo/repositorio";

type Props = {
  variacoes: Variacao[];
  historico: CustoHistorico[];
  fornecedores: Fornecedor[];
  /** id -> nome dos fornecedores ativos. */
  nomes: Record<string, string>;
};

/** Variações do produto, cada uma com o custo vigente e o histórico. */
export function VariacoesProduto({
  variacoes,
  historico,
  fornecedores,
  nomes,
}: Props) {
  const comFornecedor = fornecedores.length > 1;
  const semCusto = variacoes.filter((v) => v.custos.length === 0).length;

  return (
    <section aria-labelledby="variacoes-titulo" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="variacoes-titulo" className="text-lg font-semibold">
          Variações e custos
        </h2>
        {semCusto > 0 && (
          <p className="text-sm text-alerta">
            {semCusto === 1
              ? "1 variação sem custo"
              : `${semCusto} variações sem custo`}
          </p>
        )}
      </div>

      {variacoes.length === 0 ? (
        <p className="rounded-padrao border border-dashed border-borda bg-superficie px-4 py-8 text-center text-base text-texto-suave">
          Nenhuma variação ainda. Cadastre a primeira no formulário acima.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {variacoes.map((v) => {
            const linhas = historico.filter((c) => c.variacaoId === v.id);
            return (
              <li key={v.id} className={CLASSE_CARTAO}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold break-all">
                      {v.sku}
                      {!v.ativo && <SeloInativo texto="inativa" />}
                    </h3>
                    <p className="mt-0.5 text-sm text-texto-suave">
                      {v.cor} · {v.tamanho}
                    </p>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 sm:block">
                    <span className="text-sm text-texto-suave sm:sr-only">
                      Custo vigente
                    </span>
                    <CustoDaVariacao
                      custos={v.custos}
                      nomes={nomes}
                      comFornecedor={comFornecedor}
                    />
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-3">
                  <NovoCusto
                    variacaoId={v.id}
                    sku={v.sku}
                    fornecedores={fornecedores}
                  />

                  {linhas.length > 0 && (
                    <details className="group rounded-padrao border border-borda">
                      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-medium text-texto-suave transition-colors duration-150 select-none hover:text-texto [&::-webkit-details-marker]:hidden">
                        <span>
                          Histórico de custos ({linhas.length})
                        </span>
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.75}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          focusable="false"
                          className="size-4 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
                        >
                          <path d="m6 9 6 6 6-6" />
                        </svg>
                      </summary>
                      <ol className="border-t border-borda">
                        {linhas.map((c) => (
                          <li
                            key={c.id}
                            className="flex items-baseline justify-between gap-3 border-b border-borda/70 px-3 py-2 last:border-b-0"
                          >
                            <span className="text-sm text-texto-suave">
                              <time dateTime={c.vigenteDesde}>
                                {formatarDataHora(c.vigenteDesde)}
                              </time>
                              {(comFornecedor || !nomes[c.fornecedorId]) && (
                                <>
                                  {" · "}
                                  {nomes[c.fornecedorId] ?? "Fornecedor inativo"}
                                </>
                              )}
                            </span>
                            <span className="text-base whitespace-nowrap tabular-nums">
                              {formatarBRL(c.centavos)}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </details>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
