import { describe, expect, it } from "vitest";
import {
  esquemaCusto,
  esquemaProduto,
  esquemaVariacao,
} from "@/lib/catalogo/esquemas";

function mensagens(resultado: {
  error?: { issues: { message: string }[] };
}): string[] {
  return resultado.error?.issues.map((problema) => problema.message) ?? [];
}

describe("esquemaProduto", () => {
  it("aceita e apara os campos", () => {
    const resultado = esquemaProduto.safeParse({
      estampa: "  Hello World ",
      peca: " Camiseta ",
      descricao: " Algodão ",
      ativo: false,
    });

    expect(resultado.data).toEqual({
      estampa: "Hello World",
      peca: "Camiseta",
      descricao: "Algodão",
      ativo: false,
    });
  });

  // Ausente não pode virar valor padrão: numa edição, reativaria o produto
  it("não inventa descricao nem ativo quando não são enviados", () => {
    const resultado = esquemaProduto.safeParse({
      estampa: "Hello",
      peca: "Cam",
    });

    expect(resultado.data).toStrictEqual({ estampa: "Hello", peca: "Cam" });
  });

  it.each([{}, { estampa: "", peca: "  " }])(
    "exige estampa e peça (%j)",
    (entrada) => {
      expect(mensagens(esquemaProduto.safeParse(entrada))).toEqual([
        "Informe a estampa",
        "Informe a peça",
      ]);
    },
  );

  it("recusa estampa e peça que não geram SKU", () => {
    const resultado = esquemaProduto.safeParse({ estampa: "!!!", peca: "---" });

    expect(mensagens(resultado)).toEqual([
      "A estampa precisa ter pelo menos uma letra ou número",
      "A peça precisa ter pelo menos uma letra ou número",
    ]);
  });
});

describe("esquemaVariacao", () => {
  const variacao = { cor: "Preto Mescla", tamanho: "M" };

  it("aceita um SKU informado e válido", () => {
    const resultado = esquemaVariacao.safeParse({
      ...variacao,
      sku: " HELLO-CAM-PRE-M ",
    });

    expect(resultado.data).toEqual({ ...variacao, sku: "HELLO-CAM-PRE-M" });
  });

  it.each([{}, { sku: "" }, { sku: "   " }])(
    "deixa o SKU indefinido quando não é informado (%j)",
    (extra) => {
      const resultado = esquemaVariacao.safeParse({ ...variacao, ...extra });

      expect(resultado.success).toBe(true);
      expect(resultado.data?.sku).toBeUndefined();
    },
  );

  it.each(["hello-cam-pre-m", "HELLO-CAM", "CAFÉ-CAM-PRE-M"])(
    "recusa o SKU %j",
    (sku) => {
      const resultado = esquemaVariacao.safeParse({ ...variacao, sku });

      expect(mensagens(resultado)).toEqual([
        "SKU inválido. Use o formato ESTAMPA-PECA-COR-TAM, com letras maiúsculas sem acento e números",
      ]);
      expect(resultado.error?.issues[0].path).toEqual(["sku"]);
    },
  );

  it("exige cor e tamanho", () => {
    expect(mensagens(esquemaVariacao.safeParse({}))).toEqual([
      "Informe a cor",
      "Informe o tamanho",
    ]);
  });

  it("recusa cor e tamanho que não geram SKU", () => {
    const resultado = esquemaVariacao.safeParse({ cor: "!!!", tamanho: "?" });

    expect(mensagens(resultado)).toEqual([
      "A cor precisa ter pelo menos uma letra ou número",
      "O tamanho precisa ter pelo menos uma letra ou número",
    ]);
  });
});

describe("esquemaCusto", () => {
  it("converte o texto em centavos", () => {
    expect(esquemaCusto.safeParse({ custo: " 1.038,50 " }).data).toEqual({
      custo: 103850,
    });
  });

  it.each([
    ["0", "O custo precisa ser maior que zero"],
    ["0,00", "O custo precisa ser maior que zero"],
    ["-5", "O custo precisa ser maior que zero"],
    ["-38,50", "O custo precisa ser maior que zero"],
    ["", "Informe o custo"],
    ["   ", "Informe o custo"],
    [undefined, "Informe o custo"],
    ["abc", "Valor inválido. Use o formato 1.234,56 (até 9.999.999.999,99)"],
    ["38.50", "Valor inválido. Use o formato 1.234,56 (até 9.999.999.999,99)"],
    [
      "10.000.000.000",
      "Valor inválido. Use o formato 1.234,56 (até 9.999.999.999,99)",
    ],
  ])("recusa %j com a mensagem certa", (custo, mensagem) => {
    const resultado = esquemaCusto.safeParse({ custo });

    expect(resultado.success).toBe(false);
    expect(mensagens(resultado)).toEqual([mensagem]);
    expect(resultado.error?.issues[0].path).toEqual(["custo"]);
  });
});
