"use client";

import type { RefObject } from "react";
import {
  Aviso,
  CLASSE_BOTAO_PRIMARIO,
  CLASSE_BOTAO_SECUNDARIO,
} from "@/components/formulario";
import type { PreviaOk } from "@/components/importar/importador";
import { SeloEstimado } from "@/components/importar/selos";
import { NOME_STATUS, plural } from "@/components/importar/textos";
import { formatarDataHora } from "@/components/produtos/formato";
import { formatarBRL } from "@/lib/catalogo/dinheiro";

type Props = {
  idTitulo: string;
  refTitulo: RefObject<HTMLHeadingElement | null>;
  classeTitulo: string;
  resultado: PreviaOk;
  previa: NonNullable<PreviaOk["previa"]>;
  erro: string | null;
  confirmando: boolean;
  desativado: boolean;
  onVoltar: () => void;
  onConfirmar: () => void;
};

const MAX_AVISOS_VISIVEIS = 3;

function Numero({
  valor,
  rotulo,
  apoio,
  atencao = false,
}: {
  valor: number;
  rotulo: string;
  apoio: string;
  atencao?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-padrao border border-borda p-3">
      <dt className="text-sm font-medium text-texto-suave">{rotulo}</dt>
      <dd
        className={`text-2xl font-semibold tabular-nums ${
          atencao && valor > 0 ? "text-alerta" : "text-texto"
        }`}
      >
        {valor.toLocaleString("pt-BR")}
      </dd>
      <dd className="text-xs text-texto-suave">{apoio}</dd>
    </div>
  );
}

/** Passo 3: o que vai entrar, o que muda, o que tem problema; e o botão de confirmar. */
export function PassoPrevia({
  idTitulo,
  refTitulo,
  classeTitulo,
  resultado,
  previa,
  erro,
  confirmando,
  desativado,
  onVoltar,
  onConfirmar,
}: Props) {
  const aGravar = previa.novos + previa.atualizados;
  const avisosVisiveis = resultado.avisos.slice(0, MAX_AVISOS_VISIVEIS);
  const avisosOcultos = resultado.avisos.slice(MAX_AVISOS_VISIVEIS);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 id={idTitulo} ref={refTitulo} tabIndex={-1} className={classeTitulo}>
          Confira a prévia
        </h2>
        <p className="mt-1 text-base text-texto-suave">
          Ainda não gravamos nada. Veja o que vai acontecer e, se estiver certo,
          confirme.
        </p>
        <p className="mt-2 text-sm text-texto-suave break-all">
          Arquivo: <span className="text-texto">{resultado.nomeArquivo}</span> ·{" "}
          {resultado.totalLinhas.toLocaleString("pt-BR")} linhas
        </p>
      </div>

      {resultado.avisos.length > 0 && (
        <div role="note" className="flex flex-col gap-2 rounded-padrao border border-alerta p-3 text-sm">
          <p className="font-medium text-alerta">Atenção</p>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-texto">
            {avisosVisiveis.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
          {avisosOcultos.length > 0 && (
            <details>
              <summary className="min-h-11 cursor-pointer content-center font-medium text-primaria">
                Ver mais {plural(avisosOcultos.length, "aviso", "avisos")}
              </summary>
              <ul className="mt-1 flex list-disc flex-col gap-1 pl-5 text-texto">
                {avisosOcultos.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero valor={previa.novos} rotulo="Novos" apoio="Vão entrar no painel" />
        <Numero valor={previa.atualizados} rotulo="Atualizados" apoio="Mudaram desde a última vez" />
        <Numero valor={previa.iguais} rotulo="Iguais" apoio="Já estão no painel, nada muda" />
        <Numero
          valor={previa.semVinculo}
          rotulo="Sem vínculo"
          apoio="Sem produto ligado: o lucro fica incompleto"
          atencao
        />
      </dl>

      {(resultado.estimados.taxa > 0 || resultado.estimados.frete > 0) && (
        <div className="flex flex-col items-start gap-2 text-sm text-texto-suave sm:flex-row">
          <SeloEstimado />
          <p>
            {[
              resultado.estimados.taxa > 0 &&
                `Taxa da Shopee estimada em ${plural(resultado.estimados.taxa, "pedido", "pedidos")}`,
              resultado.estimados.frete > 0 &&
                `frete estimado em ${plural(resultado.estimados.frete, "pedido", "pedidos")}`,
            ]
              .filter(Boolean)
              .join(" e ")
              .replace(/^f/, "F")}
            . O arquivo não trouxe esses valores, então usamos as porcentagens de
            Configurações.
          </p>
        </div>
      )}

      {resultado.erros.length > 0 && (
        <section aria-labelledby="previa-erros" className="flex flex-col gap-2">
          <h3 id="previa-erros" className="text-base font-semibold text-perigo">
            Linhas com problema: {resultado.erros.length.toLocaleString("pt-BR")}
          </h3>
          <p className="text-sm text-texto-suave">
            Esta lista mostra só as linhas com problema. Quando uma linha tem
            problema, o pedido dela fica de fora por inteiro,
            mesmo que as outras linhas do pedido estejam certas. Os outros pedidos
            do arquivo entram normalmente. Corrija a linha na planilha e importe de
            novo para trazer esse pedido. O número da linha conta o cabeçalho, igual
            à planilha.
          </p>
          <ul className="max-h-64 overflow-y-auto rounded-padrao border border-borda text-sm">
            {resultado.erros.map((e, i) => (
              <li key={i} className="flex gap-3 border-t border-borda px-3 py-2 first:border-t-0">
                <span className="shrink-0 font-medium tabular-nums">Linha {e.linha}</span>
                <span className="min-w-0 text-texto-suave break-words">{e.motivo}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {previa.amostra.length > 0 && (
        <section aria-labelledby="previa-amostra" className="flex flex-col gap-2">
          <h3 id="previa-amostra" className="text-base font-semibold">
            Alguns pedidos do arquivo
          </h3>
          <ul className="flex flex-col gap-3">
            {previa.amostra.map((p) => (
              <li key={p.idExterno} className="rounded-padrao border border-borda p-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <p className="font-medium break-all">Pedido {p.idExterno}</p>
                  <p className="text-sm text-texto-suave">
                    {NOME_STATUS[p.status]} · {formatarDataHora(p.dataVenda)}
                  </p>
                </div>
                <p className="mt-1 text-sm text-texto-suave break-words">
                  {p.itens
                    .map((i) => `${i.quantidade}× ${i.titulo || i.skuExterno || "Produto sem nome"}`)
                    .join(" · ")}
                </p>
                <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 text-sm min-[420px]:grid-cols-3">
                  <div className="flex justify-between gap-2 min-[420px]:flex-col min-[420px]:justify-start">
                    <dt className="text-texto-suave">Venda</dt>
                    <dd className="tabular-nums">{formatarBRL(p.receitaCentavos)}</dd>
                  </div>
                  <div className="flex justify-between gap-2 min-[420px]:flex-col min-[420px]:justify-start">
                    <dt className="text-texto-suave">Taxa Shopee</dt>
                    <dd className="flex flex-wrap items-center justify-end gap-1 tabular-nums min-[420px]:justify-start">
                      {formatarBRL(p.taxaCanalCentavos)}
                      {p.taxaEstimada && <SeloEstimado />}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 min-[420px]:flex-col min-[420px]:justify-start">
                    <dt className="text-texto-suave">Frete seu</dt>
                    <dd className="flex flex-wrap items-center justify-end gap-1 tabular-nums min-[420px]:justify-start">
                      {formatarBRL(p.freteVendedorCentavos)}
                      {p.freteEstimado && <SeloEstimado />}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </section>
      )}

      {erro && <Aviso tipo="erro">{erro}</Aviso>}

      {aGravar === 0 && (
        <p className="text-base text-texto-suave">
          Nada novo para gravar: todos os pedidos válidos deste arquivo já estão no
          painel, iguais.
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <button
          type="button"
          onClick={onVoltar}
          disabled={desativado}
          className={CLASSE_BOTAO_SECUNDARIO}
        >
          Voltar para as colunas
        </button>
        <button
          type="button"
          onClick={onConfirmar}
          disabled={desativado || aGravar === 0}
          className={CLASSE_BOTAO_PRIMARIO}
        >
          {confirmando ? "Importando…" : "Confirmar importação"}
        </button>
      </div>
    </div>
  );
}
