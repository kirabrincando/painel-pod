// Parte inteira sem ponto ("1038") ou com milhar bem agrupado ("1.038"), e até
// duas casas depois da vírgula. "38.50" não casa, para não virar R$ 3.850,00.
const VALOR_BR = /^(\d+|[1-9]\d{0,2}(?:\.\d{3})+)(?:,(\d{1,2}))?$/;

/** Maior valor que cabe em numeric(12,2): R$ 9.999.999.999,99. */
const MAXIMO_CENTAVOS = 999_999_999_999;

const formatadorBRL = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

/** Lê um valor no padrão brasileiro e devolve centavos, ou null se inválido. */
export function parseValorBR(texto: string): number | null {
  const partes = VALOR_BR.exec(texto.trim());
  if (!partes) return null;

  const [, reais, decimais = ""] = partes;
  // Conta com inteiros: multiplicar 0.29 * 100 em ponto flutuante não dá 29.
  const centavos =
    Number(reais.replace(/\./g, "")) * 100 + Number(decimais.padEnd(2, "0"));

  return centavos <= MAXIMO_CENTAVOS ? centavos : null;
}

export function formatarBRL(centavos: number): string {
  return formatadorBRL.format(centavos / 100);
}

/**
 * Centavos inteiros -> reais com 2 casas, para gravar em numeric(12,2).
 * Recusa centavos fracionados: arredondar em silêncio esconderia um erro de conta.
 */
export function centavosParaReais(centavos: number): number {
  if (!Number.isSafeInteger(centavos)) {
    throw new RangeError("O valor em centavos precisa ser um número inteiro");
  }
  return centavos / 100;
}

/** numeric(12,2) em reais -> centavos inteiros (0.29 * 100 não dá 29). */
export function reaisParaCentavos(reais: number | string): number {
  const numero = typeof reais === "string" ? Number(reais.trim()) : reais;
  if (typeof reais === "string" && reais.trim() === "") {
    throw new RangeError("O valor em reais é inválido");
  }
  if (!Number.isFinite(numero)) {
    throw new RangeError("O valor em reais é inválido");
  }
  return Math.round(numero * 100);
}
