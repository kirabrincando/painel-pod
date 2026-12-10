import { describe, expect, it } from "vitest";
import { gerarGrade, LIMITE_GRADE } from "@/lib/catalogo/grade";

const produto = { estampa: "Onça Pintada", peca: "Camiseta" };

function numerados(prefixo: string, quantos: number) {
  return Array.from({ length: quantos }, (_, i) => `${prefixo}${i + 1}`);
}

describe("gerarGrade", () => {
  it("combina na ordem cor -> tamanho, com o SKU de cada uma", () => {
    expect(
      gerarGrade({
        ...produto,
        cores: ["Preto", "Branco"],
        tamanhos: ["P", "M"],
      }),
    ).toEqual({
      ok: true,
      dados: [
        { cor: "Preto", tamanho: "P", sku: "ONCAPINTADA-CAMISETA-PRETO-P" },
        { cor: "Preto", tamanho: "M", sku: "ONCAPINTADA-CAMISETA-PRETO-M" },
        { cor: "Branco", tamanho: "P", sku: "ONCAPINTADA-CAMISETA-BRANCO-P" },
        { cor: "Branco", tamanho: "M", sku: "ONCAPINTADA-CAMISETA-BRANCO-M" },
      ],
    });
  });

  it("ignora repetidas após normalizar, ficando com a primeira sem espaços", () => {
    const grade = gerarGrade({
      ...produto,
      cores: [" Preto", "preto ", "PRÉTO"],
      tamanhos: ["m", "M"],
    });

    expect(grade).toEqual({
      ok: true,
      dados: [
        { cor: "Preto", tamanho: "m", sku: "ONCAPINTADA-CAMISETA-PRETO-M" },
      ],
    });
  });

  it.each([
    [["Preto", "--"], ["M"], 'A cor "--" precisa ter pelo menos uma letra ou número'],
    [["Preto"], ["M", " / "], 'O tamanho "/" precisa ter pelo menos uma letra ou número'],
    [["  "], ["M"], 'A cor "" precisa ter pelo menos uma letra ou número'],
    [[], ["M"], "Informe pelo menos uma cor"],
    [["Preto"], [], "Informe pelo menos um tamanho"],
  ])("recusa cores %j e tamanhos %j", (cores, tamanhos, erro) => {
    expect(gerarGrade({ ...produto, cores, tamanhos })).toEqual({
      ok: false,
      erro,
    });
  });

  it("recusa produto sem letra nem número, sem lançar", () => {
    expect(
      gerarGrade({ estampa: "!", peca: "x", cores: ["A"], tamanhos: ["M"] }),
    ).toEqual({
      ok: false,
      erro: "A estampa e a peça do produto precisam ter pelo menos uma letra ou número",
    });
  });

  it("aceita o limite exato, contando só as diferentes", () => {
    const grade = gerarGrade({
      ...produto,
      cores: [...numerados("C", 10), "c1"],
      tamanhos: numerados("T", 10),
    });

    expect(grade.ok && grade.dados.length).toBe(LIMITE_GRADE);
  });

  it("recusa acima de 100 combinações", () => {
    expect(
      gerarGrade({
        ...produto,
        cores: numerados("C", 101),
        tamanhos: ["M"],
      }),
    ).toEqual({
      ok: false,
      erro: "São 101 combinações; o máximo é 100 por vez. Cadastre em partes.",
    });
  });
});
