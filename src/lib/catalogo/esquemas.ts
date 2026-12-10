import { z } from "zod";
import { parseValorBR } from "@/lib/catalogo/dinheiro";
import { normalizarSegmento, validarSku } from "@/lib/catalogo/sku";

function obrigatorio(mensagem: string) {
  return z.string({ error: mensagem }).trim().min(1, mensagem);
}

/** Texto obrigatório que vira um segmento do SKU: precisa sobrar algo nele. */
function segmento(mensagemVazio: string, nomeComArtigo: string) {
  return obrigatorio(mensagemVazio).refine(
    // O vazio já foi recusado pelo min(1); não repete a mensagem
    (texto) => texto === "" || normalizarSegmento(texto) !== "",
    `${nomeComArtigo} precisa ter pelo menos uma letra ou número`,
  );
}

// descricao e ativo não têm valor padrão: ausente significa "não mexer"
export const esquemaProduto = z.object({
  estampa: segmento("Informe a estampa", "A estampa"),
  peca: segmento("Informe a peça", "A peça"),
  descricao: z.string({ error: "Descrição inválida" }).trim().optional(),
  ativo: z.boolean({ error: "Situação inválida" }).optional(),
});

export const esquemaVariacao = z.object({
  cor: segmento("Informe a cor", "A cor"),
  tamanho: segmento("Informe o tamanho", "O tamanho"),
  // Campo em branco = sem SKU informado; quem grava gera com gerarSku
  sku: z
    .string({ error: "SKU inválido" })
    .trim()
    .transform((texto) => texto || undefined)
    .refine(
      (sku) => sku === undefined || validarSku(sku),
      "SKU inválido. Use o formato ESTAMPA-PECA-COR-TAM, com letras maiúsculas sem acento e números",
    )
    .optional(),
});

/** Recebe o custo digitado ("38,50") e devolve em centavos (3850). */
export const esquemaCusto = z.object({
  custo: obrigatorio("Informe o custo").transform((texto, contexto) => {
    const negativo = texto.startsWith("-");
    const centavos = parseValorBR(negativo ? texto.slice(1) : texto);

    if (centavos === null) {
      contexto.addIssue({
        code: "custom",
        message:
          "Valor inválido. Use o formato 1.234,56 (até 9.999.999.999,99)",
      });
      return z.NEVER;
    }
    if (negativo || centavos === 0) {
      contexto.addIssue({
        code: "custom",
        message: "O custo precisa ser maior que zero",
      });
      return z.NEVER;
    }
    return centavos;
  }),
});

export type DadosProduto = z.output<typeof esquemaProduto>;
export type DadosVariacao = z.output<typeof esquemaVariacao>;
export type DadosCusto = z.output<typeof esquemaCusto>;
