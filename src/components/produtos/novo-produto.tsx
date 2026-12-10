"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { criarProduto } from "@/app/(painel)/produtos/actions";
import {
  Aviso,
  CLASSE_BOTAO_PRIMARIO,
  CLASSE_BOTAO_SECUNDARIO,
  CLASSE_CAMPO,
  CLASSE_CARTAO,
  Campo,
  idsDescricao,
} from "@/components/formulario";

type CampoProduto = "estampa" | "peca" | "descricao";

/** Em qual campo mostrar a mensagem que veio do servidor. */
export function campoDoErroProduto(erro: string): CampoProduto | null {
  const texto = erro.toLowerCase();
  if (texto.includes("estampa")) return "estampa";
  if (texto.includes("peça")) return "peca";
  if (texto.includes("descrição")) return "descricao";
  return null;
}

const MENSAGEM_INESPERADA =
  "Não foi possível salvar. Verifique a internet e tente de novo.";

/**
 * Botão "Novo produto" que abre o formulário. Depois de criar, leva para a
 * página do produto, onde se cadastram as variações.
 */
export function NovoProduto({ abertoInicialmente = false }: { abertoInicialmente?: boolean }) {
  const id = useId();
  const router = useRouter();
  const [aberto, setAberto] = useState(abertoInicialmente);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  // Ao cancelar, o foco volta para o botão "Novo produto"
  const devolverFoco = useRef(false);

  const campoComErro = erro ? campoDoErroProduto(erro) : null;
  const erroDe = (campo: CampoProduto) => (campoComErro === campo ? erro : null);

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = new FormData(evento.currentTarget);
    setErro(null);
    iniciar(async () => {
      try {
        const resultado = await criarProduto(form);
        if (!resultado.ok) {
          setErro(resultado.erro);
          return;
        }
        router.push(`/produtos/${resultado.dados.id}`);
      } catch {
        setErro(MENSAGEM_INESPERADA);
      }
    });
  }

  if (!aberto) {
    return (
      <button
        ref={(botao) => {
          if (botao && devolverFoco.current) {
            devolverFoco.current = false;
            botao.focus();
          }
        }}
        type="button"
        onClick={() => setAberto(true)}
        className={`${CLASSE_BOTAO_PRIMARIO} w-full sm:w-auto`}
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
        Novo produto
      </button>
    );
  }

  return (
    <section aria-labelledby={`${id}-titulo`} className={CLASSE_CARTAO}>
      <h2 id={`${id}-titulo`} className="text-lg font-semibold">
        Novo produto
      </h2>
      <p className="mt-1 text-sm text-texto-suave">
        Depois de salvar, você cadastra as cores e os tamanhos.
      </p>

      <form onSubmit={enviar} noValidate className="mt-4 flex flex-col gap-4">
        {erro && !campoComErro && <Aviso tipo="erro">{erro}</Aviso>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo
            id={`${id}-estampa`}
            rotulo="Estampa"
            dica="Vira o começo do SKU. Ex.: Hello"
            erro={erroDe("estampa")}
          >
            <input
              id={`${id}-estampa`}
              name="estampa"
              required
              autoFocus={!abertoInicialmente}
              autoComplete="off"
              aria-invalid={erroDe("estampa") ? true : undefined}
              aria-describedby={idsDescricao(`${id}-estampa`, true, erroDe("estampa"))}
              className={CLASSE_CAMPO}
            />
          </Campo>
          <Campo
            id={`${id}-peca`}
            rotulo="Peça"
            dica="Ex.: Camiseta, Moletom, Caneca"
            erro={erroDe("peca")}
          >
            <input
              id={`${id}-peca`}
              name="peca"
              required
              autoComplete="off"
              aria-invalid={erroDe("peca") ? true : undefined}
              aria-describedby={idsDescricao(`${id}-peca`, true, erroDe("peca"))}
              className={CLASSE_CAMPO}
            />
          </Campo>
        </div>

        <Campo
          id={`${id}-descricao`}
          rotulo="Descrição"
          opcional
          erro={erroDe("descricao")}
        >
          <textarea
            id={`${id}-descricao`}
            name="descricao"
            rows={2}
            aria-invalid={erroDe("descricao") ? true : undefined}
            aria-describedby={idsDescricao(`${id}-descricao`, false, erroDe("descricao"))}
            className={`${CLASSE_CAMPO} py-2`}
          />
        </Campo>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {!abertoInicialmente && (
            <button
              type="button"
              onClick={() => {
                devolverFoco.current = true;
                setAberto(false);
                setErro(null);
              }}
              disabled={salvando}
              className={CLASSE_BOTAO_SECUNDARIO}
            >
              Cancelar
            </button>
          )}
          <button type="submit" disabled={salvando} className={CLASSE_BOTAO_PRIMARIO}>
            {salvando ? "Salvando…" : "Salvar e cadastrar variações"}
          </button>
        </div>
      </form>
    </section>
  );
}
