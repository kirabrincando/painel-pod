"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { adicionarVariacoesEmGrade } from "@/app/(painel)/produtos/actions";
import {
  Aviso,
  CLASSE_BOTAO_PRIMARIO,
  CLASSE_BOTAO_SECUNDARIO,
  CLASSE_CAMPO,
  CLASSE_CARTAO,
  Campo,
  idsDescricao,
} from "@/components/formulario";
import { paraBusca } from "@/components/produtos/formato";
import { formatarBRL, parseValorBR } from "@/lib/catalogo/dinheiro";
import { gerarGrade, type ResultadoGrade } from "@/lib/catalogo/grade";
import type { Fornecedor, Resultado } from "@/lib/catalogo/repositorio";
import { normalizarSegmento } from "@/lib/catalogo/sku";

type Props = {
  produtoId: string;
  estampa: string;
  peca: string;
  fornecedores: Fornecedor[];
  /** Cor e tamanho das variações que o produto já tem (para marcar na prévia). */
  existentes: { cor: string; tamanho: string }[];
};

const TAMANHOS_PADRAO = ["P", "M", "G", "GG", "XG"];

const ERRO_INTERNET = "Não foi possível salvar. Verifique a internet e tente de novo.";

const chave = (cor: string, tamanho: string) =>
  `${normalizarSegmento(cor)}|${normalizarSegmento(tamanho)}`;

const plural = (n: number, um: string, varios: string) =>
  `${n} ${n === 1 ? um : varios}`;

/** "Preto, Branco ," -> ["Preto", "Branco"] */
const separar = (texto: string) =>
  texto
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

/** Acrescenta à lista o que ainda não está nela (comparando como no SKU). */
function juntar(lista: string[], novos: string[]): string[] {
  const resultado = [...lista];
  for (const item of novos) {
    const segmento = normalizarSegmento(item);
    if (!resultado.some((r) => normalizarSegmento(r) === segmento)) {
      resultado.push(item);
    }
  }
  return resultado;
}

function IconeCheck({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

/**
 * Jeito principal de cadastrar variações: marca os tamanhos, digita as cores
 * e cria todas as combinações de uma vez, com um custo opcional para todas.
 */
export function CadastroGrade({
  produtoId,
  estampa,
  peca,
  fornecedores,
  existentes,
}: Props) {
  const id = useId();
  const router = useRouter();

  const [extras, setExtras] = useState<string[]>([]);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [outroTamanho, setOutroTamanho] = useState("");
  const [erroTamanho, setErroTamanho] = useState<string | null>(null);

  const [cores, setCores] = useState<string[]>([]);
  const [corDigitada, setCorDigitada] = useState("");
  const [erroCor, setErroCor] = useState<string | null>(null);
  const [dicaCor, setDicaCor] = useState<string | null>(null);

  const [custo, setCusto] = useState("");
  const [erroCusto, setErroCusto] = useState<string | null>(null);
  const [fornecedorId, setFornecedorId] = useState(
    () =>
      fornecedores.find((f) => paraBusca(f.nome).includes("montink"))?.id ??
      fornecedores[0]?.id ??
      "",
  );

  const [resposta, setResposta] = useState<Resultado<ResultadoGrade> | null>(
    null,
  );
  const [salvando, iniciar] = useTransition();
  const enviando = useRef(false);
  const caixaResposta = useRef<HTMLDivElement>(null);
  const campoCor = useRef<HTMLInputElement>(null);
  const campoCusto = useRef<HTMLInputElement>(null);
  const primeiroTamanho = useRef<HTMLInputElement>(null);

  // Os tamanhos saem na ordem da lista (P, M, G...), não na ordem do clique
  const opcoes = [...TAMANHOS_PADRAO, ...extras];
  const tamanhos = opcoes.filter((t) => marcados.includes(t));

  // A cor ainda no campo (sem Enter) já entra na prévia e na contagem, porque
  // também entra ao salvar. Não vira etiqueta ao sair do campo: isso mudaria o
  // layout bem na hora do clique em "Criar".
  const pendentes = separar(corDigitada).filter((c) => normalizarSegmento(c));
  const coresPrevia = juntar(cores, pendentes);

  const jaTem = new Set(existentes.map((e) => chave(e.cor, e.tamanho)));
  const grade =
    coresPrevia.length > 0 && tamanhos.length > 0
      ? gerarGrade({ estampa, peca, cores: coresPrevia, tamanhos })
      : null;
  const combinacoes = grade?.ok ? grade.dados : [];
  const repetidas = combinacoes.filter((c) => jaTem.has(chave(c.cor, c.tamanho)));
  const novas = combinacoes.length - repetidas.length;

  const centavos = parseValorBR(custo);
  const comCusto = custo.trim() !== "";
  const unicoFornecedor = fornecedores.length === 1;

  function alternarTamanho(tamanho: string) {
    setMarcados((atual) =>
      atual.includes(tamanho)
        ? atual.filter((t) => t !== tamanho)
        : [...atual, tamanho],
    );
    setErroTamanho(null);
  }

  function adicionarTamanho() {
    const texto = outroTamanho.trim();
    if (!texto) return;
    if (!normalizarSegmento(texto)) {
      setErroTamanho(`O tamanho "${texto}" precisa ter pelo menos uma letra ou número.`);
      return;
    }
    const igual = opcoes.find(
      (t) => normalizarSegmento(t) === normalizarSegmento(texto),
    );
    if (!igual) setExtras((atual) => [...atual, texto]);
    const escolhido = igual ?? texto;
    setMarcados((atual) =>
      atual.includes(escolhido) ? atual : [...atual, escolhido],
    );
    setOutroTamanho("");
    setErroTamanho(null);
  }

  /** Põe na lista as cores digitadas. Devolve a lista nova (ou null se inválida). */
  function adicionarCores(texto: string): string[] | null {
    const partes = separar(texto);
    if (partes.length === 0) return cores;
    const invalida = partes.find((p) => !normalizarSegmento(p));
    if (invalida) {
      setErroCor(`A cor "${invalida}" precisa ter pelo menos uma letra ou número.`);
      return null;
    }
    const lista = juntar(cores, partes);
    const ignoradas = partes.length - (lista.length - cores.length);
    setCores(lista);
    setCorDigitada("");
    setErroCor(null);
    setDicaCor(
      ignoradas > 0
        ? ignoradas === 1 && partes.length === 1
          ? `"${partes[0]}" já está na lista.`
          : `${plural(ignoradas, "cor repetida foi ignorada", "cores repetidas foram ignoradas")}.`
        : null,
    );
    return lista;
  }

  function mudouCor(valor: string) {
    setErroCor(null);
    setDicaCor(null);
    // Vírgula digitada ou texto colado com vírgulas: o que vem antes vira cor
    if (valor.includes(",")) {
      const ultima = valor.slice(valor.lastIndexOf(",") + 1);
      const lista = adicionarCores(valor.slice(0, valor.lastIndexOf(",")));
      setCorDigitada(lista ? ultima.trimStart() : valor);
      return;
    }
    setCorDigitada(valor);
  }

  function removerCor(cor: string) {
    setCores((atual) => atual.filter((c) => c !== cor));
    setDicaCor(`Cor "${cor}" removida.`);
    campoCor.current?.focus();
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando.current) return;

    // A cor que ficou no campo sem Enter também entra
    const listaCores = corDigitada.trim() ? adicionarCores(corDigitada) : cores;
    if (!listaCores) return campoCor.current?.focus();

    // Leva o foco ao primeiro campo com problema
    const comErro: (HTMLElement | null)[] = [];
    if (tamanhos.length === 0) {
      setErroTamanho("Marque pelo menos um tamanho.");
      comErro.push(primeiroTamanho.current);
    }
    if (listaCores.length === 0) {
      setErroCor("Adicione pelo menos uma cor.");
      comErro.push(campoCor.current);
    }
    if (comCusto && centavos === null) {
      setErroCusto("Valor inválido. Use vírgula nos centavos. Ex.: 38,50");
      comErro.push(campoCusto.current);
    }
    if (comErro.length > 0) return comErro[0]?.focus();

    const conferida = gerarGrade({ estampa, peca, cores: listaCores, tamanhos });
    if (!conferida.ok) {
      setResposta(conferida);
      return;
    }

    const form = new FormData();
    for (const cor of listaCores) form.append("cor", cor);
    for (const tamanho of tamanhos) form.append("tamanho", tamanho);
    if (comCusto && fornecedores.length > 0) {
      form.set("custo", custo);
      form.set("fornecedorId", fornecedorId);
    }

    enviando.current = true;
    setResposta(null);
    iniciar(async () => {
      let resultado: Resultado<ResultadoGrade>;
      try {
        resultado = await adicionarVariacoesEmGrade(produtoId, form);
      } catch {
        resultado = { ok: false, erro: ERRO_INTERNET };
      }
      enviando.current = false;
      setResposta(resultado);
      if (resultado.ok && resultado.dados.criadas.length > 0) {
        // Os tamanhos costumam se repetir na próxima estampa; as cores e o custo não
        setCores([]);
        setCusto("");
        setDicaCor(null);
      }
      if (resultado.ok) router.refresh();
      requestAnimationFrame(() => caixaResposta.current?.focus());
    });
  }

  const totalTexto = grade?.ok
    ? `${plural(combinacoes.length, "variação", "variações")} (${plural(coresPrevia.length, "cor", "cores")} × ${plural(tamanhos.length, "tamanho", "tamanhos")})`
    : null;

  const textoBotao = salvando
    ? "Salvando…"
    : novas > 0
      ? `Criar ${plural(novas, "variação", "variações")}`
      : "Criar variações";

  return (
    <section aria-labelledby={`${id}-titulo`} className={CLASSE_CARTAO}>
      <h2 id={`${id}-titulo`} className="text-lg font-semibold">
        Cadastrar variações
      </h2>
      <p className="mt-1 text-sm text-texto-suave">
        Marque os tamanhos e digite as cores: o painel cria uma variação para
        cada combinação, cada uma com o seu SKU.
      </p>

      <form onSubmit={enviar} noValidate className="mt-6 flex flex-col gap-6">
        {/* Tamanhos */}
        <fieldset
          className="flex min-w-0 flex-col gap-2"
          aria-describedby={erroTamanho ? `${id}-tam-erro` : undefined}
        >
          <legend className="mb-2 text-sm font-medium text-texto-suave">
            Tamanhos
          </legend>
          <div className="flex flex-wrap gap-2">
            {opcoes.map((t) => {
              const marcado = marcados.includes(t);
              return (
                <label
                  key={t}
                  className={`inline-flex min-h-11 min-w-14 cursor-pointer items-center justify-center gap-1.5 rounded-padrao border px-3 text-base font-medium transition-colors duration-150 select-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primaria ${
                    marcado
                      ? "border-primaria bg-primaria text-sobre-primaria"
                      : "border-borda-campo bg-superficie text-texto hover:bg-fundo"
                  }`}
                >
                  <input
                    ref={t === opcoes[0] ? primeiroTamanho : undefined}
                    type="checkbox"
                    checked={marcado}
                    onChange={() => alternarTamanho(t)}
                    className="sr-only"
                  />
                  {marcado && <IconeCheck className="size-4 shrink-0" />}
                  <span className="break-all">{t}</span>
                </label>
              );
            })}
          </div>

          <div className="mt-2 flex flex-col gap-2">
            <label
              htmlFor={`${id}-outro`}
              className="text-sm font-medium text-texto-suave"
            >
              Outro tamanho <span className="font-normal">(opcional)</span>
            </label>
            <div className="flex gap-2">
              <input
                id={`${id}-outro`}
                value={outroTamanho}
                onChange={(e) => {
                  setOutroTamanho(e.target.value);
                  setErroTamanho(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    adicionarTamanho();
                  }
                }}
                placeholder="Ex.: XGG, Único, 10 anos"
                autoComplete="off"
                aria-invalid={erroTamanho && outroTamanho ? true : undefined}
                aria-describedby={
                  erroTamanho ? `${id}-tam-erro` : undefined
                }
                className={`${CLASSE_CAMPO} flex-1`}
              />
              <button
                type="button"
                onClick={adicionarTamanho}
                className={`${CLASSE_BOTAO_SECUNDARIO} shrink-0`}
              >
                Adicionar
              </button>
            </div>
          </div>
          {erroTamanho && <MensagemErro id={`${id}-tam-erro`} texto={erroTamanho} />}
        </fieldset>

        {/* Cores */}
        <div className="flex min-w-0 flex-col gap-2">
          <label
            htmlFor={`${id}-cor`}
            className="text-sm font-medium text-texto-suave"
          >
            Cores
          </label>
          {cores.length > 0 && (
            <ul aria-label="Cores adicionadas" className="flex flex-wrap gap-2">
              {cores.map((cor) => (
                <li
                  key={cor}
                  className="inline-flex min-h-11 max-w-full items-center rounded-padrao border border-borda bg-fundo pl-3 text-base"
                >
                  <span className="min-w-0 break-words">{cor}</span>
                  <button
                    type="button"
                    onClick={() => removerCor(cor)}
                    aria-label={`Remover a cor ${cor}`}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-padrao text-texto-suave transition-colors duration-150 hover:text-perigo"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      strokeLinecap="round"
                      aria-hidden="true"
                      focusable="false"
                      className="size-4"
                    >
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <input
              ref={campoCor}
              id={`${id}-cor`}
              value={corDigitada}
              onChange={(e) => mudouCor(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  adicionarCores(corDigitada);
                } else if (
                  e.key === "Backspace" &&
                  corDigitada === "" &&
                  cores.length > 0
                ) {
                  removerCor(cores[cores.length - 1]);
                }
              }}
              placeholder={cores.length ? "Mais uma cor" : "Ex.: Preto, Branco"}
              autoComplete="off"
              enterKeyHint="enter"
              aria-invalid={erroCor ? true : undefined}
              aria-describedby={idsDescricao(`${id}-cor`, true, erroCor)}
              className={`${CLASSE_CAMPO} flex-1`}
            />
            <button
              type="button"
              onClick={() => {
                adicionarCores(corDigitada);
                campoCor.current?.focus();
              }}
              className={`${CLASSE_BOTAO_SECUNDARIO} shrink-0`}
            >
              Adicionar
            </button>
          </div>
          {erroCor && <MensagemErro id={`${id}-cor-erro`} texto={erroCor} />}
          <p id={`${id}-cor-dica`} className="text-sm text-texto-suave" aria-live="polite">
            {dicaCor ?? "Digite a cor e aperte Enter ou vírgula. Dá para colar várias separadas por vírgula."}
          </p>
        </div>

        {/* Prévia */}
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 className="text-base font-semibold">Prévia dos SKUs</h3>
            <p className="text-sm text-texto-suave" aria-live="polite">
              {totalTexto}
            </p>
          </div>
          {!grade ? (
            <p className="rounded-padrao border border-dashed border-borda px-4 py-6 text-center text-sm text-texto-suave">
              {coresPrevia.length === 0 && tamanhos.length === 0
                ? "Marque pelo menos um tamanho e adicione uma cor para ver os SKUs."
                : tamanhos.length === 0
                  ? "Falta marcar pelo menos um tamanho."
                  : "Falta adicionar pelo menos uma cor."}
            </p>
          ) : !grade.ok ? (
            <Aviso tipo="erro">{grade.erro}</Aviso>
          ) : (
            <>
              {repetidas.length > 0 && (
                <p className="text-sm text-alerta">
                  {repetidas.length === combinacoes.length
                    ? "Todas essas combinações já existem neste produto: nada novo será criado."
                    : `${plural(repetidas.length, "já existe", "já existem")} neste produto e ${repetidas.length === 1 ? "vai ficar" : "vão ficar"} como ${repetidas.length === 1 ? "está" : "estão"}.`}
                </p>
              )}
              <ul
                aria-label="Prévia dos SKUs"
                tabIndex={combinacoes.length > 8 ? 0 : undefined}
                className="max-h-80 overflow-y-auto rounded-padrao border border-borda"
              >
                {combinacoes.map((c) => {
                  const existe = jaTem.has(chave(c.cor, c.tamanho));
                  return (
                    <li
                      key={c.sku}
                      className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-borda/70 px-3 py-2 last:border-b-0"
                    >
                      <span
                        className={`min-w-0 text-sm font-medium tracking-wide break-all ${existe ? "text-texto-suave line-through" : ""}`}
                      >
                        {c.sku}
                      </span>
                      <span className="text-sm text-texto-suave">
                        {c.cor} · {c.tamanho}
                        {existe && (
                          <span className="ml-2 font-medium text-alerta">
                            já existe
                          </span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>

        {/* Custo */}
        {fornecedores.length === 0 ? (
          <p className="text-sm text-texto-suave">
            Nenhum fornecedor ativo cadastrado: as variações são criadas sem
            custo.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo
              id={`${id}-custo`}
              rotulo="Custo de produção de cada uma"
              opcional
              erro={erroCusto}
              dica={
                <span aria-live="polite">
                  {!comCusto
                    ? "Em branco: cadastre o custo depois, na lista abaixo."
                    : centavos === null
                      ? "Use vírgula nos centavos e ponto só no milhar. Ex.: 1.038,50"
                      : `Vai ser salvo como ${formatarBRL(centavos)} em cada variação nova.`}
                </span>
              }
            >
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base text-texto-suave"
                >
                  R$
                </span>
                <input
                  ref={campoCusto}
                  id={`${id}-custo`}
                  value={custo}
                  onChange={(e) => {
                    setCusto(e.target.value);
                    setErroCusto(null);
                  }}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="38,50"
                  aria-invalid={erroCusto ? true : undefined}
                  aria-describedby={idsDescricao(`${id}-custo`, true, erroCusto)}
                  className={`${CLASSE_CAMPO} pl-10 tabular-nums`}
                />
              </div>
            </Campo>
            {unicoFornecedor ? (
              <p className="text-sm text-texto-suave sm:pt-8">
                Fornecedor:{" "}
                <span className="font-medium text-texto">
                  {fornecedores[0].nome}
                </span>
              </p>
            ) : (
              <Campo id={`${id}-fornecedor`} rotulo="Fornecedor do custo">
                <select
                  id={`${id}-fornecedor`}
                  value={fornecedorId}
                  onChange={(e) => setFornecedorId(e.target.value)}
                  className={CLASSE_CAMPO}
                >
                  {fornecedores.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.nome}
                    </option>
                  ))}
                </select>
              </Campo>
            )}
          </div>
        )}

        <div className="flex sm:justify-end">
          <button
            type="submit"
            disabled={salvando}
            className={`${CLASSE_BOTAO_PRIMARIO} w-full sm:w-auto`}
          >
            {textoBotao}
          </button>
        </div>

        {resposta && (
          <div ref={caixaResposta} tabIndex={-1} className="outline-none">
            <Resumo resposta={resposta} />
          </div>
        )}
      </form>
    </section>
  );
}

function MensagemErro({ id, texto }: { id: string; texto: string }) {
  return (
    <p id={id} className="flex gap-1 text-sm text-perigo">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        className="mt-0.5 size-4 shrink-0"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M12 8v4" />
        <path d="M12 16h.01" />
      </svg>
      <span>{texto}</span>
    </p>
  );
}

function ListaSkus({ itens }: { itens: { sku: string }[] }) {
  return (
    <ul className="mt-1 flex flex-col gap-0.5 pl-4">
      {itens.map((c) => (
        <li key={c.sku} className="list-disc font-medium break-all">
          {c.sku}
        </li>
      ))}
    </ul>
  );
}

/** O que aconteceu de verdade: criadas, puladas, conflitos e o custo. */
function Resumo({ resposta }: { resposta: Resultado<ResultadoGrade> }) {
  if (!resposta.ok) return <Aviso tipo="erro">{resposta.erro}</Aviso>;

  const { criadas, puladas, conflitos, custo } = resposta.dados;
  const tudoCerto =
    criadas.length > 0 && conflitos.length === 0 && custo.situacao !== "falhou";
  const cor = tudoCerto
    ? "border-sucesso"
    : "border-alerta";

  return (
    <div
      role={tudoCerto ? "status" : "alert"}
      className={`flex flex-col gap-3 rounded-padrao border p-3 text-sm sm:p-4 ${cor}`}
    >
      <p
        className={`flex gap-2 text-base font-semibold ${tudoCerto ? "text-sucesso" : "text-alerta"}`}
      >
        {tudoCerto ? (
          <IconeCheck className="mt-1 size-4 shrink-0" />
        ) : (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
            className="mt-1 size-4 shrink-0"
          >
            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
          </svg>
        )}
        {criadas.length === 0
          ? "Nenhuma variação nova foi criada."
          : criadas.length === 1
            ? "1 variação criada."
            : `${criadas.length} variações criadas.`}
      </p>

      {custo.situacao === "salvo" && (
        <p className="text-sucesso">
          Custo de {formatarBRL(custo.centavos)} salvo em{" "}
          {criadas.length === 1 ? "a variação nova" : `todas as ${criadas.length} novas`}.
        </p>
      )}
      {custo.situacao === "nao_informado" && criadas.length > 0 && (
        <p className="text-texto-suave">
          Sem custo: registre o custo de cada uma na lista abaixo.
        </p>
      )}
      {custo.situacao === "falhou" && (
        <p className="rounded-padrao bg-alerta/10 p-2 font-medium text-alerta">
          Atenção: {custo.aviso}
        </p>
      )}
      {custo.situacao === "nao_aplicado" && (
        <p className="text-alerta">
          O custo não foi salvo porque nenhuma variação nova foi criada. Para
          mudar o custo das que já existem, use &quot;Novo custo&quot; na lista
          abaixo.
        </p>
      )}

      {conflitos.length > 0 && (
        <div className="text-alerta">
          <p>
            {conflitos.length === 1
              ? "1 SKU já é usado por outro produto e não foi criado:"
              : `${conflitos.length} SKUs já são usados por outro produto e não foram criados:`}
          </p>
          <ListaSkus itens={conflitos} />
          <p className="mt-1 text-texto-suave">
            Se precisar delas, use &quot;Cadastrar uma variação só&quot; e
            escolha outro SKU.
          </p>
        </div>
      )}

      {puladas.length > 0 && (
        <div className="text-texto-suave">
          <p>
            {puladas.length === 1
              ? "1 já existia neste produto e ficou como estava:"
              : `${puladas.length} já existiam neste produto e ficaram como estavam:`}
          </p>
          <ListaSkus itens={puladas} />
        </div>
      )}
    </div>
  );
}
