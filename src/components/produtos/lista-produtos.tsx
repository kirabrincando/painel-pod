"use client";

import Link from "next/link";
import { useDeferredValue, useId, useMemo, useState } from "react";
import { CLASSE_BOTAO_TEXTO, CLASSE_CAMPO } from "@/components/formulario";
import { CustoDaVariacao } from "@/components/produtos/custo-vigente";
import { nomeProduto, paraBusca } from "@/components/produtos/formato";
import { SeloInativo } from "@/components/produtos/selos";
import type { ProdutoComVariacoes } from "@/lib/catalogo/repositorio";

type Props = {
  produtos: ProdutoComVariacoes[];
  nomesFornecedores: Record<string, string>;
};

type Resultado = ProdutoComVariacoes & { total: number };

/**
 * Busca por nome do produto (estampa, peça) ou da variação (cor, SKU).
 * Se o nome do produto casa, mostra todas as variações dele; senão, só as que
 * casaram.
 */
function filtrar(produtos: ProdutoComVariacoes[], busca: string): Resultado[] {
  const termo = paraBusca(busca);
  if (!termo) return produtos.map((p) => ({ ...p, total: p.variacoes.length }));

  const resultado: Resultado[] = [];
  for (const produto of produtos) {
    const total = produto.variacoes.length;
    const nome = paraBusca(`${produto.estampa} ${produto.peca}`);
    if (nome.includes(termo)) {
      resultado.push({ ...produto, total });
      continue;
    }
    const variacoes = produto.variacoes.filter((v) =>
      paraBusca(`${v.sku} ${v.cor} ${v.tamanho}`).includes(termo),
    );
    if (variacoes.length) resultado.push({ ...produto, variacoes, total });
  }
  return resultado;
}

function contagem(qtd: number, um: string, varios: string) {
  return `${qtd} ${qtd === 1 ? um : varios}`;
}

export function ListaProdutos({ produtos, nomesFornecedores }: Props) {
  const idBusca = useId();
  const [busca, setBusca] = useState("");
  const buscaAdiada = useDeferredValue(busca);
  const visiveis = useMemo(
    () => filtrar(produtos, buscaAdiada),
    [produtos, buscaAdiada],
  );
  const comFornecedor = Object.keys(nomesFornecedores).length > 1;

  return (
    <section aria-labelledby={`${idBusca}-titulo`} className="flex flex-col gap-4">
      <h2 id={`${idBusca}-titulo`} className="sr-only">
        Lista de produtos
      </h2>

      <div className="flex flex-col gap-2 sm:max-w-sm">
        <label htmlFor={idBusca} className="text-sm font-medium text-texto-suave">
          Buscar por nome ou SKU
        </label>
        <div className="relative">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
            className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-texto-suave"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            id={idBusca}
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Ex.: Hello, preto, HELLO-CAM"
            autoComplete="off"
            spellCheck={false}
            className={`${CLASSE_CAMPO} pl-10`}
          />
        </div>
      </div>

      <p aria-live="polite" className="text-sm text-texto-suave">
        {buscaAdiada.trim()
          ? `${contagem(visiveis.length, "produto encontrado", "produtos encontrados")}`
          : contagem(produtos.length, "produto", "produtos")}
      </p>

      {visiveis.length === 0 ? (
        <div className="rounded-padrao border border-dashed border-borda bg-superficie px-4 py-10 text-center">
          <p className="text-base font-medium">
            Nada encontrado para “{buscaAdiada.trim()}”
          </p>
          <p className="mt-1 text-sm text-texto-suave">
            Confira a grafia ou busque por outra parte do nome ou do SKU.
          </p>
          <button
            type="button"
            onClick={() => setBusca("")}
            className={`${CLASSE_BOTAO_TEXTO} mt-2`}
          >
            Limpar a busca
          </button>
        </div>
      ) : (
        <>
          <TabelaProdutos
            produtos={visiveis}
            nomes={nomesFornecedores}
            comFornecedor={comFornecedor}
          />
          <CartoesProdutos
            produtos={visiveis}
            nomes={nomesFornecedores}
            comFornecedor={comFornecedor}
          />
        </>
      )}
    </section>
  );
}

type PropsVisao = {
  produtos: Resultado[];
  nomes: Record<string, string>;
  comFornecedor: boolean;
};

function ResumoVariacoes({ produto }: { produto: Resultado }) {
  if (produto.variacoes.length < produto.total) {
    return <>{`${produto.variacoes.length} de ${produto.total} variações`}</>;
  }
  return <>{contagem(produto.total, "variação", "variações")}</>;
}

/** Computador e tablet: uma tabela, agrupada por produto. */
function TabelaProdutos({ produtos, nomes, comFornecedor }: PropsVisao) {
  return (
    <div className="hidden overflow-hidden rounded-padrao border border-borda bg-superficie shadow-padrao md:block">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">
          Produtos e variações, com o custo de produção vigente
        </caption>
        <thead className="border-b border-borda bg-fundo/60">
          <tr className="text-sm font-medium text-texto-suave">
            <th scope="col" className="px-4 py-3 font-medium">SKU</th>
            <th scope="col" className="px-4 py-3 font-medium">Cor</th>
            <th scope="col" className="px-4 py-3 font-medium">Tamanho</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Custo vigente
            </th>
          </tr>
        </thead>
        {produtos.map((produto) => (
          <tbody key={produto.id} className="border-b border-borda last:border-b-0">
            <tr className="bg-fundo/40">
              <th scope="rowgroup" colSpan={4} className="px-4 py-2 text-left font-normal">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Link
                    href={`/produtos/${produto.id}`}
                    className="inline-flex min-h-11 items-center text-base font-semibold text-texto underline-offset-4 hover:text-primaria hover:underline"
                  >
                    {nomeProduto(produto)}
                  </Link>
                  {!produto.ativo && <SeloInativo />}
                  <span className="text-sm text-texto-suave">
                    <ResumoVariacoes produto={produto} />
                  </span>
                </div>
              </th>
            </tr>
            {produto.variacoes.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-3 text-sm text-texto-suave">
                  Nenhuma variação ainda.{" "}
                  <Link
                    href={`/produtos/${produto.id}`}
                    className="font-medium text-primaria underline-offset-4 hover:underline"
                  >
                    Cadastrar variações
                  </Link>
                </td>
              </tr>
            ) : (
              produto.variacoes.map((v) => (
                <tr key={v.id} className="border-t border-borda/70 align-top">
                  <td className="px-4 py-3 text-sm/6 font-medium break-all text-texto">
                    <span className="flex flex-wrap items-center gap-2">
                      {v.sku}
                      {!v.ativo && <SeloInativo texto="inativa" />}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-base">{v.cor}</td>
                  <td className="px-4 py-3 text-base">{v.tamanho}</td>
                  <td className="px-4 py-3 text-right">
                    <CustoDaVariacao
                      custos={v.custos}
                      nomes={nomes}
                      comFornecedor={comFornecedor}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        ))}
      </table>
    </div>
  );
}

/** Celular: um cartão por produto, variações em lista. */
function CartoesProdutos({ produtos, nomes, comFornecedor }: PropsVisao) {
  return (
    <ul className="flex flex-col gap-3 md:hidden">
      {produtos.map((produto) => (
        <li
          key={produto.id}
          className="rounded-padrao border border-borda bg-superficie shadow-padrao"
        >
          <Link
            href={`/produtos/${produto.id}`}
            className="flex min-h-11 items-center gap-3 px-4 py-3 transition-colors duration-150 active:bg-fundo"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold break-words text-texto">
                {nomeProduto(produto)}
              </span>
              <span className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-texto-suave">
                <ResumoVariacoes produto={produto} />
                {!produto.ativo && <SeloInativo />}
              </span>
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
              className="size-5 shrink-0 text-texto-suave"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </Link>

          {produto.variacoes.length > 0 && (
            <ul className="border-t border-borda">
              {produto.variacoes.map((v) => (
                <li
                  key={v.id}
                  className="flex items-start justify-between gap-3 border-b border-borda/70 px-4 py-3 last:border-b-0"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium break-all text-texto">
                      {v.sku}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-texto-suave">
                      {v.cor} · {v.tamanho}
                      {!v.ativo && <SeloInativo texto="inativa" />}
                    </p>
                  </div>
                  <CustoDaVariacao
                    custos={v.custos}
                    nomes={nomes}
                    comFornecedor={comFornecedor}
                  />
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
