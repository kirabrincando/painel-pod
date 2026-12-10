import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CadastroGrade } from "@/components/produtos/cadastro-grade";
import { DadosProduto } from "@/components/produtos/dados-produto";
import { nomeProduto } from "@/components/produtos/formato";
import { NovaVariacao } from "@/components/produtos/nova-variacao";
import { SeloInativo } from "@/components/produtos/selos";
import { VariacoesProduto } from "@/components/produtos/variacoes-produto";
import { exigirMembro } from "@/lib/auth/membro";
import {
  buscarProdutoComVariacoes,
  listarFornecedoresAtivos,
  listarHistoricoCustos,
} from "@/lib/catalogo/repositorio";

export const metadata: Metadata = { title: "Produto · Painel POD" };

export default async function ProdutoPage({
  params,
}: PageProps<"/produtos/[id]">) {
  await exigirMembro();
  const { id } = await params;

  const [produto, fornecedores] = await Promise.all([
    buscarProdutoComVariacoes(id),
    listarFornecedoresAtivos(),
  ]);
  if (!produto) notFound();

  const historico = await listarHistoricoCustos(
    produto.variacoes.map((v) => v.id),
  );
  const nomes = Object.fromEntries(fornecedores.map((f) => [f.id, f.nome]));

  return (
    <>
      <Link
        href="/produtos"
        className="-ml-1 mb-2 inline-flex min-h-11 items-center gap-1 rounded-padrao px-1 text-sm font-medium text-texto-suave transition-colors duration-150 hover:text-texto"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          focusable="false"
          className="size-4"
        >
          <path d="m15 18-6-6 6-6" />
        </svg>
        Produtos
      </Link>

      <header className="mb-6 lg:mb-8">
        <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl font-semibold tracking-tight text-balance break-words">
          {nomeProduto(produto)}
          {!produto.ativo && <SeloInativo texto="desativado" />}
        </h1>
        {produto.descricao && (
          <p className="mt-1 text-sm text-texto-suave">{produto.descricao}</p>
        )}
      </header>

      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <CadastroGrade
            produtoId={produto.id}
            estampa={produto.estampa}
            peca={produto.peca}
            fornecedores={fornecedores}
            existentes={produto.variacoes.map((v) => ({
              cor: v.cor,
              tamanho: v.tamanho,
            }))}
          />
          {/* Opção secundária: uma variação só, com o SKU editável */}
          <details className="group">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-padrao px-1 text-sm font-medium text-primaria underline-offset-4 select-none hover:underline [&::-webkit-details-marker]:hidden">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
                className="size-4 transition-transform duration-150 group-open:rotate-90 motion-reduce:transition-none"
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
              Cadastrar uma variação só (com SKU editável)
            </summary>
            <div className="mt-3">
              <NovaVariacao
                produtoId={produto.id}
                estampa={produto.estampa}
                peca={produto.peca}
              />
            </div>
          </details>
        </div>
        <VariacoesProduto
          variacoes={produto.variacoes}
          historico={historico}
          fornecedores={fornecedores}
          nomes={nomes}
        />
        <DadosProduto
          produto={{
            id: produto.id,
            estampa: produto.estampa,
            peca: produto.peca,
            descricao: produto.descricao,
            ativo: produto.ativo,
          }}
        />
      </div>
    </>
  );
}
