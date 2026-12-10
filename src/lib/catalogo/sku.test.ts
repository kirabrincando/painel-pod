import { describe, expect, it } from "vitest";
import { gerarSku, normalizarSegmento, validarSku } from "@/lib/catalogo/sku";

const partes = {
  estampa: "Hello World",
  peca: "Cam",
  cor: "Preto",
  tamanho: "m",
};

describe("normalizarSegmento", () => {
  it.each([
    ["Preto Mescla", "PRETOMESCLA"],
    ["Café", "CAFE"],
    ["  g g  ", "GG"],
    ["Maçã-Verde_2", "MACAVERDE2"],
    ["!!!", ""],
  ])("normaliza %j para %j", (texto, esperado) => {
    expect(normalizarSegmento(texto)).toBe(esperado);
  });
});

describe("gerarSku", () => {
  it("junta os quatro segmentos normalizados", () => {
    expect(gerarSku(partes)).toBe("HELLOWORLD-CAM-PRETO-M");
  });

  it.each(["estampa", "peca", "cor", "tamanho"] as const)(
    "lança erro quando o segmento %s fica vazio",
    (nome) => {
      expect(() => gerarSku({ ...partes, [nome]: "!!!" })).toThrow(
        new Error(`Segmento do SKU vazio: ${nome}`),
      );
    },
  );
});

describe("validarSku", () => {
  it.each(["HELLO-CAM-PRE-M", "A1-B2-C3-42"])("aceita %j", (sku) => {
    expect(validarSku(sku)).toBe(true);
  });

  it.each([
    "hello-cam",
    "A--B-C-D",
    "",
    "A-B-C",
    "A-B-C-D-E",
    "hello-cam-pre-m",
    "CAFÉ-CAM-PRE-M",
    "HELLO WORLD-CAM-PRE-M",
    " HELLO-CAM-PRE-M",
    "HELLO-CAM-PRE-M\n",
  ])("recusa %j", (sku) => {
    expect(validarSku(sku)).toBe(false);
  });
});
