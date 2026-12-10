import { describe, expect, it } from "vitest";
import { ABAS, isAbaAtiva } from "@/components/navegacao/abas";

describe("ABAS", () => {
  it("tem as seis abas na ordem combinada", () => {
    expect(ABAS.map((aba) => aba.rotulo)).toEqual([
      "Visão geral",
      "Vendas",
      "Produtos",
      "Fornecedores",
      "Importar",
      "Configurações",
    ]);
  });
});

describe("isAbaAtiva", () => {
  it("Visão geral só no início exato", () => {
    expect(isAbaAtiva("/", "/")).toBe(true);
    expect(isAbaAtiva("/vendas", "/")).toBe(false);
  });

  it("aba ativa também nas subpáginas", () => {
    expect(isAbaAtiva("/produtos", "/produtos")).toBe(true);
    expect(isAbaAtiva("/produtos/abc/editar", "/produtos")).toBe(true);
  });

  it("compara por segmento", () => {
    expect(isAbaAtiva("/vendasx", "/vendas")).toBe(false);
    expect(isAbaAtiva("/configuracoes", "/vendas")).toBe(false);
  });
});
