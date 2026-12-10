"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { adicionarVariacao } from "@/app/(painel)/produtos/actions";
import {
  Aviso,
  CLASSE_BOTAO_PRIMARIO,
  CLASSE_BOTAO_TEXTO,
  CLASSE_CAMPO,
  CLASSE_CARTAO,
  Campo,
  idsDescricao,
} from "@/components/formulario";
import { gerarSku, validarSku } from "@/lib/catalogo/sku";

type CampoVariacao = "cor" | "tamanho" | "sku";

type Props = {
  produtoId: string;
  estampa: string;
  peca: string;
};

const TAMANHOS_COMUNS = ["PP", "P", "M", "G", "GG", "XG", "XGG", "Único"];

const MENSAGEM_SKU_INVALIDO =
  "Use o formato ESTAMPA-PECA-COR-TAM: letras maiúsculas sem acento e números, separados por hífen.";

/** Em qual campo mostrar a mensagem que veio do servidor. */
function campoDoErro(erro: string): CampoVariacao | null {
  const texto = erro.toLowerCase();
  if (texto.includes("sku")) return "sku";
  if (texto.includes("cor")) return "cor";
  if (texto.includes("tamanho")) return "tamanho";
  return null;
}

/** O mesmo SKU que o servidor geraria, ou "" se ainda faltar algum pedaço. */
function skuAutomatico(p: Props, cor: string, tamanho: string): string {
  if (!cor.trim() || !tamanho.trim()) return "";
  try {
    return gerarSku({ estampa: p.estampa, peca: p.peca, cor, tamanho });
  } catch {
    return "";
  }
}

/** Nova variação: o SKU aparece enquanto se digita a cor e o tamanho. */
export function NovaVariacao(props: Props) {
  const id = useId();
  const router = useRouter();
  const [cor, setCor] = useState("");
  const [tamanho, setTamanho] = useState("");
  // null = SKU automático; texto = o que a pessoa digitou no campo
  const [skuDigitado, setSkuDigitado] = useState<string | null>(null);
  const [erroServidor, setErroServidor] = useState<string | null>(null);
  const [criada, setCriada] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const campoCor = useRef<HTMLInputElement>(null);

  const automatico = skuAutomatico(props, cor, tamanho);
  const sku = skuDigitado ?? automatico;
  const skuInvalido = sku !== "" && !validarSku(sku);

  const campoServidor = erroServidor ? campoDoErro(erroServidor) : null;
  const erroDe = (campo: CampoVariacao) => {
    if (campoServidor === campo) return erroServidor;
    if (campo === "sku" && skuInvalido && skuDigitado !== null) {
      return MENSAGEM_SKU_INVALIDO;
    }
    return null;
  };

  function mudou(campo: "cor" | "tamanho", valor: string) {
    if (campo === "cor") setCor(valor);
    else setTamanho(valor);
    // O aviso de "criada" fica até o próximo envio: sumir enquanto se digita
    // faria o formulário pular para cima
    // O erro de "SKU duplicado" deixa de valer quando o SKU muda
    if (erroServidor) setErroServidor(null);
  }

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setCriada(null);
    if (skuInvalido) {
      setErroServidor(MENSAGEM_SKU_INVALIDO.replace("Use", "SKU inválido. Use"));
      return;
    }
    const form = new FormData();
    form.set("cor", cor);
    form.set("tamanho", tamanho);
    form.set("sku", sku);
    setErroServidor(null);
    iniciar(async () => {
      try {
        const resultado = await adicionarVariacao(props.produtoId, form);
        if (!resultado.ok) {
          setErroServidor(resultado.erro);
          return;
        }
        setCriada(resultado.dados.sku);
        setCor("");
        setTamanho("");
        setSkuDigitado(null);
        campoCor.current?.focus();
        router.refresh();
      } catch {
        setErroServidor(
          "Não foi possível salvar. Verifique a internet e tente de novo.",
        );
      }
    });
  }

  const dicaSku =
    skuDigitado === null
      ? sku
        ? "Gerado pela estampa, peça, cor e tamanho. Pode editar."
        : "Aparece aqui quando você preencher a cor e o tamanho."
      : "Você editou o SKU.";

  return (
    <section aria-labelledby={`${id}-titulo`} className={CLASSE_CARTAO}>
      <h2 id={`${id}-titulo`} className="text-lg font-semibold">
        Nova variação
      </h2>
      <p className="mt-1 text-sm text-texto-suave">
        Cada combinação de cor e tamanho tem um SKU próprio. Use o mesmo SKU nos
        anúncios do Mercado Livre e da Shopee.
      </p>

      <form onSubmit={enviar} noValidate className="mt-4 flex flex-col gap-4">
        {criada && (
          <Aviso tipo="sucesso">
            Variação <strong className="break-all">{criada}</strong> criada.
            Agora cadastre o custo dela na lista abaixo.
          </Aviso>
        )}
        {erroServidor && !campoServidor && (
          <Aviso tipo="erro">{erroServidor}</Aviso>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Campo
            id={`${id}-cor`}
            rotulo="Cor"
            dica="Ex.: Preto Mescla"
            erro={erroDe("cor")}
          >
            <input
              ref={campoCor}
              id={`${id}-cor`}
              name="cor"
              value={cor}
              onChange={(e) => mudou("cor", e.target.value)}
              required
              autoComplete="off"
              aria-invalid={erroDe("cor") ? true : undefined}
              aria-describedby={idsDescricao(`${id}-cor`, true, erroDe("cor"))}
              className={CLASSE_CAMPO}
            />
          </Campo>
          <Campo
            id={`${id}-tamanho`}
            rotulo="Tamanho"
            dica="Ex.: P, M, G, GG"
            erro={erroDe("tamanho")}
          >
            <input
              id={`${id}-tamanho`}
              name="tamanho"
              value={tamanho}
              onChange={(e) => mudou("tamanho", e.target.value)}
              list={`${id}-tamanhos`}
              required
              autoComplete="off"
              aria-invalid={erroDe("tamanho") ? true : undefined}
              aria-describedby={idsDescricao(`${id}-tamanho`, true, erroDe("tamanho"))}
              className={CLASSE_CAMPO}
            />
            <datalist id={`${id}-tamanhos`}>
              {TAMANHOS_COMUNS.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </Campo>
        </div>

        <Campo id={`${id}-sku`} rotulo="SKU" dica={dicaSku} erro={erroDe("sku")}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              id={`${id}-sku`}
              name="sku"
              value={sku}
              onChange={(e) => {
                setSkuDigitado(e.target.value.toUpperCase());
                if (erroServidor) setErroServidor(null);
              }}
              placeholder="ESTAMPA-PECA-COR-TAM"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-invalid={erroDe("sku") ? true : undefined}
              aria-describedby={idsDescricao(`${id}-sku`, true, erroDe("sku"))}
              className={`${CLASSE_CAMPO} font-medium tracking-wide sm:flex-1`}
            />
            {skuDigitado !== null && (
              <button
                type="button"
                onClick={() => {
                  setSkuDigitado(null);
                  if (erroServidor) setErroServidor(null);
                }}
                className={`${CLASSE_BOTAO_TEXTO} self-start sm:self-auto`}
              >
                Voltar ao automático
              </button>
            )}
          </div>
        </Campo>

        <div className="flex sm:justify-end">
          <button
            type="submit"
            disabled={salvando}
            className={`${CLASSE_BOTAO_PRIMARIO} w-full sm:w-auto`}
          >
            {salvando ? "Salvando…" : "Adicionar variação"}
          </button>
        </div>
      </form>
    </section>
  );
}
