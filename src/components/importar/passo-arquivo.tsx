"use client";

import { useId, useState, type RefObject } from "react";
import { Aviso } from "@/components/formulario";
import { AvisoColunasNaoConfirmadas } from "@/components/importar/aviso-colunas";

type Props = {
  idTitulo: string;
  refTitulo: RefObject<HTMLHeadingElement | null>;
  classeTitulo: string;
  lendo: boolean;
  desativado: boolean;
  erro: string | null;
  onArquivo: (f: File) => void;
};

/** Passo 1: escolher (ou arrastar) o CSV exportado da Shopee. */
export function PassoArquivo({
  idTitulo,
  refTitulo,
  classeTitulo,
  lendo,
  desativado,
  erro,
  onArquivo,
}: Props) {
  const id = useId();
  const [arrastando, setArrastando] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 id={idTitulo} ref={refTitulo} tabIndex={-1} className={classeTitulo}>
          Envie o arquivo de pedidos
        </h2>
        <p className="mt-1 text-base text-texto-suave">
          Use o arquivo CSV que você baixa no Seller Centre da Shopee. Nada é
          gravado agora: primeiro você confere tudo.
        </p>
      </div>

      {erro && <Aviso tipo="erro">{erro}</Aviso>}

      <label
        htmlFor={`${id}-arquivo`}
        aria-busy={lendo || undefined}
        onDragOver={(e) => {
          e.preventDefault();
          if (!desativado) setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastando(false);
          const f = e.dataTransfer.files[0];
          if (f && !desativado) onArquivo(f);
        }}
        className={`flex min-h-40 flex-col items-center justify-center gap-3 rounded-padrao border-2 border-dashed px-4 py-8 text-center transition-colors duration-150 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-primaria ${
          desativado ? "cursor-wait opacity-70" : "cursor-pointer hover:bg-fundo"
        } ${arrastando ? "border-primaria bg-fundo" : "border-borda-campo"}`}
      >
        <span className="flex size-12 items-center justify-center rounded-full bg-fundo text-primaria">
          {lendo ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              aria-hidden="true"
              focusable="false"
              className="size-6 animate-spin motion-reduce:animate-none"
            >
              <path d="M21 12a9 9 0 1 1-6.22-8.56" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.75}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              focusable="false"
              className="size-6"
            >
              <path d="M12 3v12" />
              <path d="m17 8-5-5-5 5" />
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            </svg>
          )}
        </span>
        {lendo ? (
          <span className="text-base font-medium" role="status">
            Lendo o arquivo…
          </span>
        ) : (
          <>
            <span className="text-base font-medium text-primaria">Escolher arquivo CSV</span>
            <span className="text-sm text-texto-suave">
              <span className="hidden sm:inline">ou arraste o arquivo para cá · </span>
              até 5 MB
            </span>
          </>
        )}
        <input
          id={`${id}-arquivo`}
          type="file"
          accept=".csv,text/csv"
          disabled={desativado}
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            // Limpa para que escolher o mesmo arquivo de novo também funcione
            e.target.value = "";
            if (f) onArquivo(f);
          }}
        />
      </label>

      <AvisoColunasNaoConfirmadas />
    </div>
  );
}
