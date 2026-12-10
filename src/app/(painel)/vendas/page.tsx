import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina } from "@/components/cabecalho-pagina";
import { EstadoVazio } from "@/components/estado-vazio";
import { CLASSE_BOTAO_PRIMARIO, CLASSE_BOTAO_SECUNDARIO } from "@/components/formulario";
import { FilaSemVinculo } from "@/components/vendas/fila-sem-vinculo";
import { FiltrosVendas } from "@/components/vendas/filtros";
import { ListaVendas } from "@/components/vendas/lista-vendas";
import { Paginacao } from "@/components/vendas/paginacao";
import { formatarPeriodo, plural } from "@/components/visao-geral/formato";
import { SeletorPeriodo } from "@/components/visao-geral/seletor-periodo";
import { exigirMembro } from "@/lib/auth/membro";
import {
  POR_PAGINA,
  carregarFilaSemVinculo,
  filtrosDaUrl,
  listarVendas,
} from "@/lib/painel/vendas";

export const metadata: Metadata = { title: "Vendas · Painel POD" };

export default async function VendasPage({ searchParams }: PageProps<"/vendas">) {
  await exigirMembro();
  const filtros = filtrosDaUrl(await searchParams);
  const { canal, status, preset, periodo, pagina } = filtros;

  // Falha de leitura lança e cai na tela de erro (com "Tentar de novo")
  const [{ linhas, total }, fila] = await Promise.all([
    listarVendas({ canal, status, periodo, pagina }),
    carregarFilaSemVinculo(),
  ]);

  const manter = { canal, status };
  const hrefDaPagina = (n: number) => {
    const p = new URLSearchParams({ periodo: preset });
    if (canal) p.set("canal", canal);
    if (status) p.set("status", status);
    if (n > 1) p.set("pagina", String(n));
    return `/vendas?${p.toString()}`;
  };
  const temFiltro = Boolean(canal || status);
  const paginaVazia = linhas.length === 0 && total > 0;

  return (
    <>
      <CabecalhoPagina
        titulo="Vendas"
        descricao="Pedidos de todos os canais. Toque numa venda para ver de onde saiu o lucro."
      />

      <div className="flex flex-col gap-6">
        <FilaSemVinculo itens={fila.itens} variacoes={fila.variacoes} />

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <SeletorPeriodo atual={preset} caminho="/vendas" manter={manter} />
            <p className="text-sm text-texto-suave">{formatarPeriodo(periodo)}</p>
          </div>
          <FiltrosVendas key={`${canal}-${status}-${preset}`} canal={canal} status={status} preset={preset} />
        </div>

        <section aria-labelledby="titulo-lista" className="flex flex-col gap-4">
          <h2 id="titulo-lista" className="sr-only">
            Lista de vendas
          </h2>
          {total > 0 && (
            <p aria-live="polite" className="text-sm text-texto-suave">
              {plural(total, "venda encontrada", "vendas encontradas")}
            </p>
          )}

          {total === 0 ? (
            <EstadoVazio
              titulo={temFiltro ? "Nenhuma venda com esses filtros" : "Nenhuma venda neste período"}
              descricao={
                temFiltro
                  ? "Tente outro canal, outro status ou um período maior."
                  : "Escolha um período maior ou importe os pedidos da Shopee."
              }
              acao={
                temFiltro ? (
                  <Link href={`/vendas?periodo=${preset}`} className={CLASSE_BOTAO_SECUNDARIO}>
                    Limpar filtros
                  </Link>
                ) : (
                  <Link href="/importar" className={CLASSE_BOTAO_PRIMARIO}>
                    Importar CSV da Shopee
                  </Link>
                )
              }
            />
          ) : paginaVazia ? (
            <EstadoVazio
              titulo="Esta página não existe"
              descricao="A lista tem menos páginas. Volte para a primeira."
              acao={
                <Link href={hrefDaPagina(1)} className={CLASSE_BOTAO_SECUNDARIO}>
                  Ir para a primeira página
                </Link>
              }
            />
          ) : (
            <>
              <ListaVendas linhas={linhas} />
              <Paginacao
                pagina={pagina}
                total={total}
                porPagina={POR_PAGINA}
                hrefDaPagina={hrefDaPagina}
              />
            </>
          )}
        </section>
      </div>
    </>
  );
}
