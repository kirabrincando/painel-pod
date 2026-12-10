// ATENÇÃO: as colunas reais do CSV da Shopee NÃO foram confirmadas. Todos os
// arquivos e cabeçalhos usados nestes testes são INVENTADOS.
import { describe, expect, it } from "vitest";
import { lerCsv } from "@/lib/shopee/csv";

describe("lerCsv", () => {
  it("tira o BOM e detecta ponto e vírgula", () => {
    const r = lerCsv("﻿ID do pedido;Status do pedido\n1;Concluído\n");
    expect(r.cabecalhos).toEqual(["ID do pedido", "Status do pedido"]);
    expect(r.linhas).toEqual([["1", "Concluído"]]);
  });

  it("detecta vírgula", () => {
    const r = lerCsv("a,b\n1,2\n");
    expect(r.cabecalhos).toEqual(["a", "b"]);
    expect(r.linhas).toEqual([["1", "2"]]);
  });

  it("campo com separador entre aspas não quebra e aspas duplas escapam", () => {
    const r = lerCsv('a,b\n"R$ 1.234,56","diz ""oi"""\n');
    expect(r.linhas).toEqual([["R$ 1.234,56", 'diz "oi"']]);
  });

  it("ignora linhas vazias", () => {
    const r = lerCsv("a,b\n\n1,2\n   \n,\n3,4\n");
    expect(r.linhas).toEqual([
      ["1", "2"],
      ["3", "4"],
    ]);
  });

  it("texto vazio dá cabeçalhos e linhas vazios", () => {
    expect(lerCsv("")).toMatchObject({ cabecalhos: [], linhas: [] });
  });

  it("aspas não fechadas geram aviso", () => {
    const r = lerCsv('a,b\n1,"2\n3,4\n');
    expect(r.avisos.join(" ")).toMatch(/aspas/i);
  });

  it("CSV certo não tem aviso", () => {
    expect(lerCsv("a,b\n1,2\n").avisos).toEqual([]);
  });
});
