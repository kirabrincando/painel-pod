import { describe, expect, it } from "vitest";
import { mensagemDeErro } from "@/app/login/mensagens";

describe("mensagemDeErro", () => {
  it("traduz os códigos conhecidos", () => {
    expect(mensagemDeErro("credenciais")).toBe("E-mail ou senha incorretos.");
    expect(mensagemDeErro("nao-autorizado")).toMatch(/não tem acesso/);
  });

  it("ignora código desconhecido, vazio ou repetido", () => {
    expect(mensagemDeErro("qualquer-coisa")).toBeUndefined();
    expect(mensagemDeErro(undefined)).toBeUndefined();
    expect(mensagemDeErro(["credenciais", "campos"])).toBeUndefined();
  });

  // Antes, MENSAGENS[erro] devolvia funções herdadas de Object.prototype e o
  // React quebrava ao tentar mostrá-las.
  it.each(["__proto__", "constructor", "toString", "hasOwnProperty"])(
    "não devolve nada herdado do protótipo (%s)",
    (codigo) => {
      expect(mensagemDeErro(codigo)).toBeUndefined();
    },
  );
});
