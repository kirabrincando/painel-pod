import { describe, expect, it } from "vitest";
import {
  centavosParaReais,
  formatarBRL,
  parseValorBR,
  reaisParaCentavos,
} from "@/lib/catalogo/dinheiro";

describe("parseValorBR", () => {
  it.each([
    ["38,50", 3850],
    ["1.038,50", 103850],
    ["38", 3800],
    ["38,5", 3850],
    ["1038,50", 103850],
    ["  38,50  ", 3850],
    ["0,29", 29],
    ["0", 0],
    ["1.234.567,89", 123456789],
    // Maior valor que cabe em numeric(12,2)
    ["9.999.999.999,99", 999999999999],
  ])("lê %j como %i centavos", (texto, centavos) => {
    expect(parseValorBR(texto)).toBe(centavos);
  });

  it.each([
    "",
    "   ",
    "abc",
    "-5",
    // Ponto como separador decimal: ambíguo, não pode virar R$ 3.850,00
    "38.50",
    "38.5",
    "1.038.50",
    "0.500",
    // Estilo americano
    "1,038.50",
    // Milhar mal agrupado
    "10.38,50",
    "1038.500",
    "38,505",
    "38,",
    ",50",
    "3 850",
    "1e3",
    "R$ 38,50",
    // Não cabe em numeric(12,2)
    "10.000.000.000,00",
    "99999999999999999999",
  ])("recusa %j", (texto) => {
    expect(parseValorBR(texto)).toBeNull();
  });
});

describe("formatarBRL", () => {
  // O Intl separa "R$" do número com um espaço não separável
  const comEspacoComum = (texto: string) => texto.replace(/ /g, " ");

  it.each([
    [103850, "R$ 1.038,50"],
    [3850, "R$ 38,50"],
    [5, "R$ 0,05"],
    [0, "R$ 0,00"],
    [-3850, "-R$ 38,50"],
  ])("formata %i centavos como %j", (centavos, esperado) => {
    expect(comEspacoComum(formatarBRL(centavos))).toBe(esperado);
  });
});

describe("centavosParaReais", () => {
  it.each([
    [0, 0],
    [29, 0.29],
    [3850, 38.5],
    [103850, 1038.5],
  ])("%i centavos -> %d reais", (centavos, reais) => {
    expect(centavosParaReais(centavos)).toBe(reais);
  });

  it.each([[0.5], [Number.NaN], [Number.POSITIVE_INFINITY]])(
    "recusa %d: centavos são sempre inteiros",
    (valor) => {
      expect(() => centavosParaReais(valor)).toThrow("centavos");
    },
  );
});

describe("reaisParaCentavos", () => {
  it.each([
    [0.29, 29],
    [1.15, 115],
    [38.5, 3850],
    ["19.90", 1990],
    [1038.5, 103850],
  ])("%s reais -> %i centavos (sem erro de ponto flutuante)", (reais, centavos) => {
    expect(reaisParaCentavos(reais)).toBe(centavos);
  });

  it("recusa valor que não é número", () => {
    expect(() => reaisParaCentavos("abc")).toThrow("reais");
  });
});
