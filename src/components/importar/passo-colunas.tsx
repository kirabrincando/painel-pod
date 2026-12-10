"use client";

import { useEffect, useId, useRef, type RefObject } from "react";
import {
  Aviso,
  CLASSE_BOTAO_PRIMARIO,
  CLASSE_BOTAO_SECUNDARIO,
  CLASSE_CAMPO,
} from "@/components/formulario";
import { AvisoColunasNaoConfirmadas } from "@/components/importar/aviso-colunas";
import type { PreviaOk } from "@/components/importar/importador";
import { SeloObrigatorio } from "@/components/importar/selos";
import { CAMPOS_INFO } from "@/components/importar/textos";
import {
  CAMPOS_OBRIGATORIOS,
  TODOS_OS_CAMPOS,
  type CampoShopee,
  type Mapeamento,
} from "@/lib/shopee/mapeamento";

const OPCIONAIS = TODOS_OS_CAMPOS.filter((c) => !CAMPOS_OBRIGATORIOS.includes(c));

type Props = {
  idTitulo: string;
  refTitulo: RefObject<HTMLHeadingElement | null>;
  classeTitulo: string;
  nomeArquivo: string;
  resultado: PreviaOk;
  primeiraLinha: Record<string, string>;
  mapeamento: Mapeamento;
  onMudar: (campo: CampoShopee, coluna: string) => void;
  erro: string | null;
  /** Muda a cada erro de validação: o foco vai para o 1º seletor inválido. */
  focarInvalido: number;
  carregando: boolean;
  desativado: boolean;
  onVoltar: () => void;
  onContinuar: () => void;
};

/** Passo 2: um seletor por campo, com o valor da 1ª linha ao lado. */
export function PassoColunas({
  idTitulo,
  refTitulo,
  classeTitulo,
  nomeArquivo,
  resultado,
  primeiraLinha,
  mapeamento,
  onMudar,
  erro: erroGeral,
  focarInvalido,
  carregando,
  desativado,
  onVoltar,
  onContinuar,
}: Props) {
  const id = useId();
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focarInvalido === 0) return;
    raiz.current?.querySelector<HTMLSelectElement>('select[aria-invalid="true"]')?.focus();
  }, [focarInvalido]);
  const total = TODOS_OS_CAMPOS.length;
  const achados = TODOS_OS_CAMPOS.filter((c) => mapeamento[c]).length;

  // Coluna -> primeiro campo que a usa (a mesma coluna não serve para dois campos)
  const donoDaColuna = new Map<string, CampoShopee>();
  for (const c of TODOS_OS_CAMPOS) {
    const col = mapeamento[c];
    if (col && !donoDaColuna.has(col)) donoDaColuna.set(col, c);
  }

  function exemplo(campo: CampoShopee, coluna: string): string | undefined {
    if (Object.hasOwn(primeiraLinha, coluna)) return primeiraLinha[coluna];
    if (resultado.mapeamento[campo] === coluna) return resultado.exemplos[campo];
    return undefined;
  }

  function linhaCampo(campo: CampoShopee) {
    const info = CAMPOS_INFO[campo];
    const coluna = mapeamento[campo] ?? "";
    const obrigatorio = CAMPOS_OBRIGATORIOS.includes(campo);
    const dono = coluna ? donoDaColuna.get(coluna) : undefined;
    const repetida = dono !== undefined && dono !== campo;
    const erro = repetida
      ? `Esta coluna já está em "${CAMPOS_INFO[dono].rotulo}". Escolha outra.`
      : obrigatorio && !coluna
        ? "Escolha a coluna que tem esta informação."
        : null;
    const idCampo = `${id}-${campo}`;
    const valor = coluna ? exemplo(campo, coluna) : undefined;
    // Obrigatório sem coluna já mostra o erro; não precisa de outra linha
    const semExemplo = obrigatorio && !coluna;

    return (
      <div
        key={campo}
        className="grid gap-2 border-t border-borda py-4 first:border-t-0 first:pt-0 sm:grid-cols-2 sm:gap-4"
      >
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={idCampo} className="text-base font-medium text-texto">
              {info.rotulo}
            </label>
            {obrigatorio && <SeloObrigatorio />}
          </div>
          <p id={`${idCampo}-ajuda`} className="text-sm text-texto-suave">
            {info.ajuda}
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <select
            id={idCampo}
            value={coluna}
            disabled={desativado}
            aria-invalid={erro ? true : undefined}
            aria-describedby={[
              erro ? `${idCampo}-erro` : null,
              `${idCampo}-ajuda`,
              semExemplo ? null : `${idCampo}-exemplo`,
            ]
              .filter(Boolean)
              .join(" ")}
            onChange={(e) => onMudar(campo, e.target.value)}
            className={`${CLASSE_CAMPO} truncate pr-8`}
          >
            <option value="">{obrigatorio ? "Escolha uma coluna…" : "Não usar"}</option>
            {resultado.cabecalhos.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {erro && (
            <p id={`${idCampo}-erro`} className="text-sm text-perigo">
              {erro}
            </p>
          )}
          {!semExemplo && (
          <p id={`${idCampo}-exemplo`} className="text-sm text-texto-suave break-words">
            {!coluna ? (
              "Nenhuma coluna escolhida."
            ) : valor === undefined ? (
              "Exemplo indisponível."
            ) : valor.trim() === "" ? (
              "Na 1ª linha esta coluna está vazia."
            ) : (
              <>
                Exemplo da 1ª linha:{" "}
                <span className="font-medium text-texto">{valor}</span>
              </>
            )}
          </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div ref={raiz} className="flex flex-col gap-6">
      <div>
        <h2 id={idTitulo} ref={refTitulo} tabIndex={-1} className={classeTitulo}>
          Confira as colunas
        </h2>
        <p className="mt-1 text-base text-texto-suave">
          Para cada informação do painel, escolha a coluna do arquivo que tem esse
          dado. Reconhecemos{" "}
          <strong className="font-medium text-texto">
            {achados} de {total}
          </strong>{" "}
          sozinhos.
        </p>
        <p className="mt-2 text-sm text-texto-suave break-all">
          Arquivo: <span className="text-texto">{nomeArquivo}</span> ·{" "}
          {resultado.totalLinhas.toLocaleString("pt-BR")} linhas
        </p>
      </div>

      <AvisoColunasNaoConfirmadas noPasso2 />

      <fieldset className="flex min-w-0 flex-col">
        <legend className="mb-1 text-base font-semibold">Obrigatórios</legend>
        <p className="mb-4 text-sm text-texto-suave">Sem eles não dá para importar.</p>
        {CAMPOS_OBRIGATORIOS.map(linhaCampo)}
      </fieldset>

      <fieldset className="flex min-w-0 flex-col">
        <legend className="mb-1 text-base font-semibold">Opcionais</legend>
        <p className="mb-4 text-sm text-texto-suave">
          Deixam o lucro mais certo. Se faltar algum, o painel estima e marca como
          “estimado”.
        </p>
        {OPCIONAIS.map(linhaCampo)}
      </fieldset>

      {erroGeral && <Aviso tipo="erro">{erroGeral}</Aviso>}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <button
          type="button"
          onClick={onVoltar}
          disabled={desativado}
          className={CLASSE_BOTAO_SECUNDARIO}
        >
          Trocar arquivo
        </button>
        <button
          type="button"
          onClick={onContinuar}
          disabled={desativado}
          className={CLASSE_BOTAO_PRIMARIO}
        >
          {carregando ? "Montando a prévia…" : "Ver prévia"}
        </button>
      </div>
    </div>
  );
}
