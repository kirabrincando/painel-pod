"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import {
  alternarAtivoProduto,
  atualizarProduto,
} from "@/app/(painel)/produtos/actions";
import {
  Aviso,
  CLASSE_BOTAO_PRIMARIO,
  CLASSE_BOTAO_SECUNDARIO,
  CLASSE_CAMPO,
  CLASSE_CARTAO,
  Campo,
  idsDescricao,
} from "@/components/formulario";
import { campoDoErroProduto } from "@/components/produtos/novo-produto";

type Props = {
  produto: {
    id: string;
    estampa: string;
    peca: string;
    descricao: string | null;
    ativo: boolean;
  };
};

const MENSAGEM_INESPERADA =
  "Não foi possível salvar. Verifique a internet e tente de novo.";

/** Editar estampa, peça e descrição; desativar ou reativar o produto. */
export function DadosProduto({ produto }: Props) {
  const id = useId();
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvando, iniciarSalvar] = useTransition();
  const [alternando, iniciarAlternar] = useTransition();

  const campoComErro = erro ? campoDoErroProduto(erro) : null;
  const erroDe = (campo: string) => (campoComErro === campo ? erro : null);

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    // Sem o campo "ativo": a situação muda só pelo botão próprio
    const form = new FormData(evento.currentTarget);
    setErro(null);
    setAviso(null);
    iniciarSalvar(async () => {
      try {
        const resultado = await atualizarProduto(produto.id, form);
        if (!resultado.ok) return setErro(resultado.erro);
        setAviso("Dados do produto salvos.");
        router.refresh();
      } catch {
        setErro(MENSAGEM_INESPERADA);
      }
    });
  }

  function alternar() {
    setErro(null);
    setAviso(null);
    iniciarAlternar(async () => {
      try {
        const resultado = await alternarAtivoProduto(produto.id);
        if (!resultado.ok) return setErro(resultado.erro);
        setAviso(
          resultado.dados.ativo ? "Produto reativado." : "Produto desativado.",
        );
        router.refresh();
      } catch {
        setErro(MENSAGEM_INESPERADA);
      }
    });
  }

  return (
    <section aria-labelledby={`${id}-titulo`} className={CLASSE_CARTAO}>
      <h2 id={`${id}-titulo`} className="text-lg font-semibold">
        Dados do produto
      </h2>

      <form onSubmit={enviar} noValidate className="mt-4 flex flex-col gap-4">
        {erro && !campoComErro && <Aviso tipo="erro">{erro}</Aviso>}
        {aviso && <Aviso tipo="sucesso">{aviso}</Aviso>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo id={`${id}-estampa`} rotulo="Estampa" erro={erroDe("estampa")}>
            <input
              id={`${id}-estampa`}
              name="estampa"
              defaultValue={produto.estampa}
              required
              autoComplete="off"
              aria-invalid={erroDe("estampa") ? true : undefined}
              aria-describedby={idsDescricao(`${id}-estampa`, false, erroDe("estampa"))}
              className={CLASSE_CAMPO}
            />
          </Campo>
          <Campo id={`${id}-peca`} rotulo="Peça" erro={erroDe("peca")}>
            <input
              id={`${id}-peca`}
              name="peca"
              defaultValue={produto.peca}
              required
              autoComplete="off"
              aria-invalid={erroDe("peca") ? true : undefined}
              aria-describedby={idsDescricao(`${id}-peca`, false, erroDe("peca"))}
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
            defaultValue={produto.descricao ?? ""}
            aria-invalid={erroDe("descricao") ? true : undefined}
            aria-describedby={idsDescricao(`${id}-descricao`, false, erroDe("descricao"))}
            className={`${CLASSE_CAMPO} py-2`}
          />
        </Campo>

        <p className="text-sm text-texto-suave">
          Mudar a estampa ou a peça não altera os SKUs já cadastrados.
        </p>

        <div className="flex flex-col gap-3 border-t border-borda pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1 sm:max-w-md">
            <button
              type="button"
              onClick={alternar}
              disabled={alternando || salvando}
              aria-describedby={`${id}-situacao`}
              className={CLASSE_BOTAO_SECUNDARIO}
            >
              {alternando
                ? "Aguarde…"
                : produto.ativo
                  ? "Desativar produto"
                  : "Reativar produto"}
            </button>
            <p id={`${id}-situacao`} className="text-sm text-texto-suave">
              {produto.ativo
                ? "Desativar tira o produto de uso, mas guarda o histórico de custos."
                : "Este produto está desativado. O histórico continua guardado."}
            </p>
          </div>
          <button
            type="submit"
            disabled={salvando || alternando}
            className={CLASSE_BOTAO_PRIMARIO}
          >
            {salvando ? "Salvando…" : "Salvar alterações"}
          </button>
        </div>
      </form>
    </section>
  );
}
