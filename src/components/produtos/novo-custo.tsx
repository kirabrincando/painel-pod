"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { registrarCusto } from "@/app/(painel)/produtos/actions";
import {
  Aviso,
  CLASSE_BOTAO_PRIMARIO,
  CLASSE_BOTAO_SECUNDARIO,
  CLASSE_CAMPO,
  Campo,
  idsDescricao,
} from "@/components/formulario";
import { formatarBRL, parseValorBR } from "@/lib/catalogo/dinheiro";
import type { Fornecedor } from "@/lib/catalogo/repositorio";

type Props = {
  variacaoId: string;
  sku: string;
  fornecedores: Fornecedor[];
};

/**
 * Botão "Novo custo": abre um campo no formato brasileiro e grava uma linha
 * nova no histórico (o custo anterior continua guardado).
 */
export function NovoCusto({ variacaoId, sku, fornecedores }: Props) {
  const id = useId();
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [valor, setValor] = useState("");
  const [fornecedorId, setFornecedorId] = useState(fornecedores[0]?.id ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const devolverFoco = useRef(false);

  if (fornecedores.length === 0) {
    return (
      <p className="text-sm text-texto-suave">
        Nenhum fornecedor ativo cadastrado. Sem fornecedor não dá para
        registrar custo.
      </p>
    );
  }

  const centavos = parseValorBR(valor);
  // Confirmação do que vai ser gravado: "38.500" é trinta e oito mil e quinhentos
  const confirmacao =
    valor.trim() === ""
      ? "Digite com vírgula nos centavos. Ex.: 38,50"
      : centavos === null
        ? "Use vírgula nos centavos e ponto só no milhar. Ex.: 1.038,50"
        : `Vai ser salvo como ${formatarBRL(centavos)}`;

  function fechar() {
    devolverFoco.current = true;
    setAberto(false);
    setValor("");
    setErro(null);
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = new FormData();
    form.set("custo", valor);
    setErro(null);
    iniciar(async () => {
      try {
        const resultado = await registrarCusto(variacaoId, fornecedorId, form);
        if (!resultado.ok) return setErro(resultado.erro);
        setSalvo(`Custo salvo: ${formatarBRL(resultado.dados.centavos)}.`);
        fechar();
        router.refresh();
      } catch {
        setErro("Não foi possível salvar. Verifique a internet e tente de novo.");
      }
    });
  }

  if (!aberto) {
    return (
      <div className="flex flex-col gap-2">
        {salvo && <Aviso tipo="sucesso">{salvo}</Aviso>}
        <button
          type="button"
          ref={(botao) => {
            if (botao && devolverFoco.current) {
              devolverFoco.current = false;
              botao.focus();
            }
          }}
          onClick={() => {
            setSalvo(null);
            setAberto(true);
          }}
          aria-label={`Novo custo para ${sku}`}
          className={`${CLASSE_BOTAO_SECUNDARIO} w-full sm:w-auto sm:self-start`}
        >
          Novo custo
        </button>
      </div>
    );
  }

  const unico = fornecedores.length === 1;

  return (
    <form
      onSubmit={enviar}
      noValidate
      aria-label={`Novo custo para ${sku}`}
      className="flex flex-col gap-4 rounded-padrao border border-borda bg-fundo/60 p-4"
    >
      {unico ? (
        <p className="text-sm text-texto-suave">
          Fornecedor:{" "}
          <span className="font-medium text-texto">{fornecedores[0].nome}</span>
        </p>
      ) : (
        <Campo id={`${id}-fornecedor`} rotulo="Fornecedor">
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

      <Campo
        id={`${id}-custo`}
        rotulo="Custo de produção"
        dica={<span aria-live="polite">{confirmacao}</span>}
        erro={erro}
      >
        <div className="relative">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base text-texto-suave"
          >
            R$
          </span>
          <input
            id={`${id}-custo`}
            name="custo"
            value={valor}
            onChange={(e) => {
              setValor(e.target.value);
              if (erro) setErro(null);
            }}
            inputMode="decimal"
            autoComplete="off"
            autoFocus
            placeholder="38,50"
            required
            aria-invalid={erro ? true : undefined}
            aria-describedby={idsDescricao(`${id}-custo`, true, erro)}
            className={`${CLASSE_CAMPO} pl-10 tabular-nums`}
          />
        </div>
      </Campo>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={fechar}
          disabled={salvando}
          className={CLASSE_BOTAO_SECUNDARIO}
        >
          Cancelar
        </button>
        <button type="submit" disabled={salvando} className={CLASSE_BOTAO_PRIMARIO}>
          {salvando ? "Salvando…" : "Salvar custo"}
        </button>
      </div>
    </form>
  );
}
