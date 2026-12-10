import type { CustoVigente } from "@/lib/catalogo/repositorio";
import { formatarBRL } from "@/lib/catalogo/dinheiro";
import { SeloSemCusto } from "@/components/produtos/selos";

type Props = {
  custos: CustoVigente[];
  /** id do fornecedor -> nome (só os ativos). */
  nomes: Record<string, string>;
  /** Mostra o nome do fornecedor ao lado do valor (quando há mais de um). */
  comFornecedor: boolean;
  alinhar?: "inicio" | "fim";
};

/** Custo vigente de uma variação, ou o selo "sem custo" (nunca R$ 0,00). */
export function CustoDaVariacao({
  custos,
  nomes,
  comFornecedor,
  alinhar = "fim",
}: Props) {
  if (custos.length === 0) return <SeloSemCusto />;

  return (
    <ul
      className={`flex flex-col gap-0.5 ${alinhar === "fim" ? "items-end text-right" : "items-start"}`}
    >
      {custos.map((custo) => {
        const nome = nomes[custo.fornecedorId];
        // Fornecedor desativado continua com o custo no histórico
        const mostrarNome = comFornecedor || !nome;
        return (
          <li key={custo.fornecedorId} className="whitespace-nowrap">
            {mostrarNome && (
              <span className="text-sm text-texto-suave">
                {nome ?? "Fornecedor inativo"}{" "}
              </span>
            )}
            <span className="text-base text-texto tabular-nums">
              {formatarBRL(custo.centavos)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
