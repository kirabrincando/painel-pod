"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { vincularItemAction } from "@/app/(painel)/actions";
import {
  Aviso,
  CLASSE_BOTAO_PRIMARIO,
  CLASSE_BOTAO_TEXTO,
  CLASSE_CAMPO,
} from "@/components/formulario";
import { SeloCanal } from "@/components/produtos/selos";
import { plural } from "@/components/visao-geral/formato";
import type { OpcaoVariacao } from "@/lib/painel/vendas";
import type { ItemSemVinculo } from "@/lib/pedidos/repositorio";

type Props = { itens: ItemSemVinculo[]; variacoes: OpcaoVariacao[] };

/** Quantos itens aparecem antes do "Ver todos". */
const VISIVEIS = 5;

/**
 * Itens vendidos que ainda não apontam para uma variação do catálogo: sem
 * isso o custo deles não entra no lucro. Escolher a variação e "Ligar" grava
 * o vínculo e atualiza os pedidos já importados.
 */
export function FilaSemVinculo({ itens, variacoes }: Props) {
  const id = useId();
  const [todos, setTodos] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);

  if (itens.length === 0) return null;
  const mostrados = todos ? itens : itens.slice(0, VISIVEIS);

  return (
    <section
      aria-labelledby={`${id}-titulo`}
      className="rounded-padrao border border-alerta/60 bg-superficie p-4 shadow-padrao sm:p-6"
    >
      <h2 id={`${id}-titulo`} className="flex items-center gap-2 text-lg font-semibold">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          focusable="false"
          className="size-5 shrink-0 text-alerta"
        >
          <path d="M9 17H7A5 5 0 0 1 7 7h2" />
          <path d="M15 7h2a5 5 0 1 1 0 10h-2" />
          <path d="M8 12h8" />
        </svg>
        {plural(itens.length, "item vendido sem vínculo", "itens vendidos sem vínculo")}
      </h2>
      <p className="mt-1 text-sm text-texto-suave">
        Diga qual produto do catálogo é cada um. Sem isso, o custo deles não
        entra no lucro.
      </p>

      {mensagem && (
        <div className="mt-4">
          <Aviso tipo="sucesso">{mensagem}</Aviso>
        </div>
      )}

      {variacoes.length === 0 && (
        <p className="mt-4 text-sm">
          Nenhuma variação ativa no catálogo.{" "}
          <Link href="/produtos" className="font-medium text-primaria underline underline-offset-4">
            Cadastre os produtos
          </Link>{" "}
          para poder ligar estes itens.
        </p>
      )}

      <ul className="mt-4 flex flex-col divide-y divide-borda/70 border-t border-borda">
        {mostrados.map((item) => (
          <ItemFila
            key={`${item.canal}|${item.chaveExterna}`}
            item={item}
            variacoes={variacoes}
            aoLigar={(texto) => setMensagem(texto)}
          />
        ))}
      </ul>

      {itens.length > VISIVEIS && (
        <button
          type="button"
          onClick={() => setTodos((v) => !v)}
          className={`${CLASSE_BOTAO_TEXTO} mt-2`}
        >
          {todos ? "Mostrar menos" : `Ver todos os ${itens.length}`}
        </button>
      )}
    </section>
  );
}

function ItemFila({
  item,
  variacoes,
  aoLigar,
}: {
  item: ItemSemVinculo;
  variacoes: OpcaoVariacao[];
  aoLigar: (texto: string) => void;
}) {
  const id = useId();
  const [variacaoId, setVariacaoId] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [ligando, iniciar] = useTransition();

  function ligar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!variacaoId) {
      setErro("Escolha a variação do catálogo.");
      return;
    }
    setErro(null);
    iniciar(async () => {
      try {
        const r = await vincularItemAction({
          canal: item.canal,
          chaveExterna: item.chaveExterna,
          variacaoId,
        });
        if (!r.ok) {
          setErro(r.erro);
          return;
        }
        const escolhida = variacoes.find((v) => v.id === variacaoId);
        aoLigar(
          `“${item.titulo}” agora é ${escolhida?.rotulo ?? "a variação escolhida"}. ${plural(
            r.itensAtualizados,
            "item de pedido foi atualizado",
            "itens de pedido foram atualizados",
          )}.`,
        );
      } catch {
        setErro("Não foi possível ligar. Verifique a internet e tente de novo.");
      }
    });
  }

  const desabilitado = variacoes.length === 0 || ligando;

  return (
    <li className="py-4 last:pb-0">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 lg:max-w-[45%]">
          <p className="text-base font-medium break-words">{item.titulo}</p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-texto-suave">
            <SeloCanal canal={item.canal} />
            {item.skuExterno && <span className="break-all">SKU {item.skuExterno}</span>}
            <span>
              {plural(item.pedidos, "pedido", "pedidos")} ·{" "}
              {plural(item.quantidade, "unidade", "unidades")}
            </span>
          </p>
        </div>
        <form
          onSubmit={ligar}
          noValidate
          className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end lg:w-[55%]"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <label htmlFor={`${id}-variacao`} className="text-sm font-medium text-texto-suave">
              Variação do catálogo
            </label>
            <select
              id={`${id}-variacao`}
              value={variacaoId}
              onChange={(e) => {
                setVariacaoId(e.target.value);
                setErro(null);
              }}
              disabled={desabilitado}
              aria-invalid={erro ? true : undefined}
              aria-describedby={erro ? `${id}-erro` : undefined}
              className={`${CLASSE_CAMPO} truncate`}
            >
              <option value="">Escolha…</option>
              {variacoes.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.rotulo} ({v.sku})
                </option>
              ))}
            </select>
          </div>
          <button type="submit" disabled={desabilitado} className={`${CLASSE_BOTAO_PRIMARIO} shrink-0`}>
            {ligando ? "Ligando…" : "Ligar à variação"}
          </button>
        </form>
      </div>
      {erro && (
        <p id={`${id}-erro`} role="alert" className="mt-2 text-sm text-perigo">
          {erro}
        </p>
      )}
    </li>
  );
}
