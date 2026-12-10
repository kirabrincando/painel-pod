// Leitura de CSV (RFC 4180) com detecção de ; ou , e sem dependência do navegador.
import Papa from "papaparse";

export type CsvLido = { cabecalhos: string[]; linhas: string[][]; avisos: string[] };

export function lerCsv(texto: string): CsvLido {
  const limpo = texto.replace(/^﻿/, "");
  const r = Papa.parse<string[]>(limpo, {
    delimitersToGuess: [";", ","],
    skipEmptyLines: "greedy",
  });
  const [cabecalhos = [], ...linhas] = r.data;
  const avisos: string[] = [];
  if (r.errors.some((e) => e.type === "Quotes")) {
    avisos.push(
      "O arquivo tem aspas não fechadas: algumas linhas podem ter sido juntadas. Confira o arquivo",
    );
  }
  return { cabecalhos: cabecalhos.map((c) => c.trim()), linhas, avisos };
}
