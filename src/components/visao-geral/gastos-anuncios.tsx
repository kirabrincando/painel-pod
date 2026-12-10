"use client";

import { useId, useRef, useState, useTransition } from "react";
import {
  registrarGastoAnuncios,
  removerGastoAnuncios,
  type CampoGasto,
} from "@/app/(painel)/actions";
import {
  Aviso,
  CLASSE_BOTAO_PRIMARIO,
  CLASSE_BOTAO_SECUNDARIO,
  CLASSE_CAMPO,
  CLASSE_CARTAO,
  Campo,
  idsDescricao,
} from "@/components/formulario";
import {
  CANAIS,
  NOME_CANAL,
  brlComSinal,
  formatarDia,
} from "@/components/visao-geral/formato";
import type { Periodo } from "@/lib/lucro/datas";
import type { GastoAnuncio } from "@/lib/painel/visao-geral";

const MENSAGEM_INESPERADA =
  "Não foi possível salvar. Verifique a internet e tente de novo.";

type Props = { gastos: GastoAnuncio[]; periodo: Periodo };

/**
 * Lançamento manual do que foi gasto com anúncios num intervalo de datas
 * (ex.: a fatura de anúncios da Shopee do mês). O valor é rateado pelos dias.
 */
export function GastosAnuncios({ gastos, periodo }: Props) {
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState<{ texto: string; campo?: CampoGasto } | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  const erroDe = (campo: CampoGasto) => (erro?.campo === campo ? erro.texto : null);

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = new FormData(evento.currentTarget);
    setErro(null);
    setSucesso(null);
    iniciar(async () => {
      try {
        const r = await registrarGastoAnuncios(form);
        if (!r.ok) {
          setErro({ texto: r.erro, campo: r.campo });
          // Leva o foco ao campo com erro (a mensagem está logo abaixo dele)
          if (r.campo) {
            formRef.current
              ?.querySelector<HTMLElement>(`[name="${r.campo}"]`)
              ?.focus();
          }
          return;
        }
        formRef.current?.reset();
        setAberto(false);
        setSucesso("Gasto salvo. O resultado já foi atualizado.");
      } catch {
        setErro({ texto: MENSAGEM_INESPERADA });
      }
    });
  }

  return (
    <section aria-labelledby={`${id}-titulo`} className={CLASSE_CARTAO}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`${id}-titulo`} className="text-lg font-semibold">
            Gastos com anúncios
          </h2>
          <p className="mt-1 text-sm text-texto-suave">
            Lance o valor de cada fatura de anúncios. Ele é dividido pelos dias
            e entra no resultado.
          </p>
        </div>
        {!aberto && (
          <button
            type="button"
            onClick={() => {
              setAberto(true);
              setSucesso(null);
            }}
            className={`${CLASSE_BOTAO_SECUNDARIO} w-full sm:w-auto`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              focusable="false"
              className="size-5"
            >
              <path d="M5 12h14" />
              <path d="M12 5v14" />
            </svg>
            Lançar gasto
          </button>
        )}
      </div>

      {sucesso && (
        <div className="mt-4">
          <Aviso tipo="sucesso">{sucesso}</Aviso>
        </div>
      )}

      {aberto && (
        <form
          ref={formRef}
          onSubmit={enviar}
          noValidate
          className="mt-4 flex flex-col gap-4 rounded-padrao border border-borda bg-fundo/50 p-4"
        >
          {erro && !erro.campo && <Aviso tipo="erro">{erro.texto}</Aviso>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Campo id={`${id}-valor`} rotulo="Valor (R$)" dica="Ex.: 350,00" erro={erroDe("valor")}>
              <input
                id={`${id}-valor`}
                name="valor"
                inputMode="decimal"
                autoComplete="off"
                autoFocus
                required
                aria-invalid={erroDe("valor") ? true : undefined}
                aria-describedby={idsDescricao(`${id}-valor`, true, erroDe("valor"))}
                className={CLASSE_CAMPO}
              />
            </Campo>
            <Campo id={`${id}-canal`} rotulo="Canal" erro={erroDe("canal")}>
              <select
                id={`${id}-canal`}
                name="canal"
                defaultValue=""
                aria-invalid={erroDe("canal") ? true : undefined}
                aria-describedby={idsDescricao(`${id}-canal`, false, erroDe("canal"))}
                className={CLASSE_CAMPO}
              >
                <option value="">Todos os canais</option>
                {CANAIS.map((c) => (
                  <option key={c} value={c}>
                    {NOME_CANAL[c]}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo id={`${id}-inicio`} rotulo="De" erro={erroDe("inicio")}>
              <input
                id={`${id}-inicio`}
                name="inicio"
                type="date"
                required
                defaultValue={periodo.inicio}
                aria-invalid={erroDe("inicio") ? true : undefined}
                aria-describedby={idsDescricao(`${id}-inicio`, false, erroDe("inicio"))}
                className={CLASSE_CAMPO}
              />
            </Campo>
            <Campo id={`${id}-fim`} rotulo="Até" erro={erroDe("fim")}>
              <input
                id={`${id}-fim`}
                name="fim"
                type="date"
                required
                defaultValue={periodo.fim}
                aria-invalid={erroDe("fim") ? true : undefined}
                aria-describedby={idsDescricao(`${id}-fim`, false, erroDe("fim"))}
                className={CLASSE_CAMPO}
              />
            </Campo>
          </div>
          <Campo id={`${id}-descricao`} rotulo="Descrição" opcional erro={erroDe("descricao")}>
            <input
              id={`${id}-descricao`}
              name="descricao"
              maxLength={200}
              autoComplete="off"
              placeholder="Ex.: Shopee Ads de dezembro"
              aria-invalid={erroDe("descricao") ? true : undefined}
              aria-describedby={idsDescricao(`${id}-descricao`, false, erroDe("descricao"))}
              className={CLASSE_CAMPO}
            />
          </Campo>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={salvando}
              onClick={() => {
                setAberto(false);
                setErro(null);
              }}
              className={CLASSE_BOTAO_SECUNDARIO}
            >
              Cancelar
            </button>
            <button type="submit" disabled={salvando} className={CLASSE_BOTAO_PRIMARIO}>
              {salvando ? "Salvando…" : "Salvar gasto"}
            </button>
          </div>
        </form>
      )}

      {gastos.length === 0 ? (
        <p className="mt-4 text-sm text-texto-suave">
          Nenhum gasto com anúncios lançado neste período.
        </p>
      ) : (
        <ul className="mt-4 flex flex-col divide-y divide-borda/70 border-t border-borda">
          {gastos.map((g) => (
            <ItemGasto key={g.id} gasto={g} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ItemGasto({ gasto }: { gasto: GastoAnuncio }) {
  const [confirmando, setConfirmando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [removendo, iniciar] = useTransition();
  const rateado = gasto.valorNoPeriodoCentavos !== gasto.valorCentavos;

  function remover() {
    setErro(null);
    iniciar(async () => {
      try {
        const r = await removerGastoAnuncios(gasto.id);
        if (!r.ok) setErro(r.erro);
      } catch {
        setErro("Não foi possível remover. Verifique a internet e tente de novo.");
      }
    });
  }

  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-base font-medium break-words">
          {gasto.descricao || "Gasto com anúncios"}
        </p>
        <p className="text-sm text-texto-suave">
          {gasto.canal ? NOME_CANAL[gasto.canal] : "Todos os canais"} ·{" "}
          {formatarDia(gasto.inicio)} a {formatarDia(gasto.fim)}
        </p>
        {erro && (
          <p role="alert" className="mt-1 text-sm text-perigo">
            {erro}
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 sm:justify-end">
        <p className="text-right tabular-nums">
          <span className="block text-base font-medium">
            {brlComSinal(gasto.valorCentavos)}
          </span>
          {rateado && (
            <span className="block text-xs text-texto-suave">
              {brlComSinal(gasto.valorNoPeriodoCentavos)} neste período
            </span>
          )}
        </p>
        {confirmando ? (
          <span className="flex gap-2">
            <button
              type="button"
              onClick={remover}
              disabled={removendo}
              autoFocus
              className="inline-flex min-h-11 items-center rounded-padrao border border-perigo px-3 text-sm font-medium text-perigo transition-colors duration-150 hover:bg-perigo/10 disabled:opacity-50"
            >
              {removendo ? "Removendo…" : "Confirmar"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmando(false)}
              disabled={removendo}
              className="inline-flex min-h-11 items-center rounded-padrao px-3 text-sm font-medium text-texto-suave hover:text-texto"
            >
              Manter
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmando(true)}
            aria-label={`Remover gasto de ${brlComSinal(gasto.valorCentavos)} (${formatarDia(gasto.inicio)} a ${formatarDia(gasto.fim)})`}
            className="inline-flex min-h-11 items-center rounded-padrao px-3 text-sm font-medium text-perigo underline-offset-4 hover:underline"
          >
            Remover
          </button>
        )}
      </div>
    </li>
  );
}
