// Cadastro em grade (cores × tamanhos). Sem dependência de servidor: a tela usa
// gerarGrade para a prévia e a action usa a mesma função para gravar.
import type { Resultado } from "@/lib/catalogo/repositorio";
import { gerarSku, normalizarSegmento } from "@/lib/catalogo/sku";

export const LIMITE_GRADE = 100;

export type Combinacao = { cor: string; tamanho: string; sku: string };

/** O que a action adicionarVariacoesEmGrade devolve quando dá certo. */
export type ResultadoGrade = {
  criadas: (Combinacao & { id: string })[];
  /**
   * Já existiam neste produto (mesmo SKU, ou mesma cor e tamanho); nada nelas
   * foi alterado. O `sku` é o que a grade geraria, não o da variação existente.
   */
  puladas: Combinacao[];
  /** O SKU já é usado por outro produto; não foram criadas. */
  conflitos: Combinacao[];
  custo:
    | { situacao: "nao_informado" }
    /** Havia custo, mas nenhuma variação nova para recebê-lo. */
    | { situacao: "nao_aplicado" }
    | { situacao: "salvo"; centavos: number }
    /** As variações foram criadas, o custo não. */
    | { situacao: "falhou"; aviso: string };
};

/** Sem espaços nas pontas e sem repetidas após normalizar (fica a primeira). */
function distintos(
  textos: string[],
  nomeComArtigo: string,
): Resultado<string[]> {
  const porSegmento = new Map<string, string>();
  for (const bruto of textos) {
    const texto = bruto.trim();
    const segmento = normalizarSegmento(texto);
    if (!segmento) {
      return {
        ok: false,
        erro: `${nomeComArtigo} "${texto}" precisa ter pelo menos uma letra ou número`,
      };
    }
    if (!porSegmento.has(segmento)) porSegmento.set(segmento, texto);
  }
  return { ok: true, dados: [...porSegmento.values()] };
}

/** Todas as combinações com SKU, na ordem cor -> tamanho. */
export function gerarGrade({
  estampa,
  peca,
  cores,
  tamanhos,
}: {
  estampa: string;
  peca: string;
  cores: string[];
  tamanhos: string[];
}): Resultado<Combinacao[]> {
  if (!normalizarSegmento(estampa) || !normalizarSegmento(peca)) {
    return {
      ok: false,
      erro: "A estampa e a peça do produto precisam ter pelo menos uma letra ou número",
    };
  }
  const listaCores = distintos(cores, "A cor");
  if (!listaCores.ok) return listaCores;
  const listaTamanhos = distintos(tamanhos, "O tamanho");
  if (!listaTamanhos.ok) return listaTamanhos;

  if (listaCores.dados.length === 0) {
    return { ok: false, erro: "Informe pelo menos uma cor" };
  }
  if (listaTamanhos.dados.length === 0) {
    return { ok: false, erro: "Informe pelo menos um tamanho" };
  }

  const total = listaCores.dados.length * listaTamanhos.dados.length;
  if (total > LIMITE_GRADE) {
    return {
      ok: false,
      erro: `São ${total} combinações; o máximo é ${LIMITE_GRADE} por vez. Cadastre em partes.`,
    };
  }

  return {
    ok: true,
    dados: listaCores.dados.flatMap((cor) =>
      listaTamanhos.dados.map((tamanho) => ({
        cor,
        tamanho,
        sku: gerarSku({ estampa, peca, cor, tamanho }),
      })),
    ),
  };
}
