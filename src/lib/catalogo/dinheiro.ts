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
