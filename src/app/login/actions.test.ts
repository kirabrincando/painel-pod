import { beforeEach, describe, expect, it, vi } from "vitest";
import { mensagemDeErro } from "@/app/login/mensagens";
import { ErroConfiguracao } from "@/lib/env";
import {
  clienteFalso,
  destinoDe,
  Redirecionou,
} from "@/lib/auth/teste-apoio";

const { criarClienteServidor } = vi.hoisted(() => ({
  criarClienteServidor: vi.fn(),
}));

vi.mock("@/lib/supabase/servidor", () => ({ criarClienteServidor }));
vi.mock("next/navigation", () => ({
  redirect: (destino: string) => {
    throw new Redirecionou(destino);
  },
}));

const { entrar, sair } = await import("@/app/login/actions");

function formulario(email: string, senha: string) {
  const dados = new FormData();
  dados.set("email", email);
  dados.set("senha", senha);
  return dados;
}

beforeEach(() => {
  criarClienteServidor.mockReset();
});

describe("entrar", () => {
  it("com e-mail e senha certos, vai para /", async () => {
    const falso = clienteFalso();
    falso.signInWithPassword.mockResolvedValue({ data: {}, error: null });
    criarClienteServidor.mockResolvedValue(falso.cliente);

    expect(await destinoDe(entrar(formulario(" Fulano@Gmail.com ", "x")))).toBe(
      "/",
    );
    expect(falso.signInWithPassword).toHaveBeenCalledWith({
      email: "fulano@gmail.com",
      password: "x",
    });
  });

  it("credenciais erradas voltam para /login com erro", async () => {
    const falso = clienteFalso();
    falso.signInWithPassword.mockResolvedValue({
      data: {},
      error: { code: "invalid_credentials", message: "Invalid login credentials" },
    });
    criarClienteServidor.mockResolvedValue(falso.cliente);

    expect(await destinoDe(entrar(formulario("a@b.com", "errada")))).toBe(
      "/login?erro=credenciais",
    );
  });

  it("outra falha do Supabase (chave ou URL errada) vira erro=falha", async () => {
    const falso = clienteFalso();
    falso.signInWithPassword.mockResolvedValue({
      data: {},
      error: { message: "Invalid API key" },
    });
    criarClienteServidor.mockResolvedValue(falso.cliente);

    expect(await destinoDe(entrar(formulario("a@b.com", "x")))).toBe(
      "/login?erro=falha",
    );
  });

  it("e-mail não confirmado vira erro=nao-confirmado", async () => {
    const falso = clienteFalso();
    falso.signInWithPassword.mockResolvedValue({
      data: {},
      error: { code: "email_not_confirmed", message: "Email not confirmed" },
    });
    criarClienteServidor.mockResolvedValue(falso.cliente);

    expect(await destinoDe(entrar(formulario("a@b.com", "x")))).toBe(
      "/login?erro=nao-confirmado",
    );
    expect(mensagemDeErro("nao-confirmado")).toBe(
      'Este e-mail ainda não foi confirmado no Supabase (marque "Auto Confirm User" ao criar o usuário).',
    );
  });

  it.each([{ code: "over_request_rate_limit" }, { status: 429 }])(
    "limite de tentativas vira erro=muitas-tentativas (%o)",
    async (error) => {
      const falso = clienteFalso();
      falso.signInWithPassword.mockResolvedValue({ data: {}, error });
      criarClienteServidor.mockResolvedValue(falso.cliente);

      expect(await destinoDe(entrar(formulario("a@b.com", "x")))).toBe(
        "/login?erro=muitas-tentativas",
      );
      expect(mensagemDeErro("muitas-tentativas")).toMatch(/alguns minutos/);
    },
  );

  it("campos vazios não chamam o Supabase", async () => {
    const falso = clienteFalso();
    criarClienteServidor.mockResolvedValue(falso.cliente);

    expect(await destinoDe(entrar(formulario("  ", "")))).toBe(
      "/login?erro=campos",
    );
    expect(falso.signInWithPassword).not.toHaveBeenCalled();
  });

  it("sem configuração, volta para /login (que mostra o motivo)", async () => {
    criarClienteServidor.mockRejectedValue(new ErroConfiguracao("faltou X"));

    expect(await destinoDe(entrar(formulario("a@b.com", "x")))).toBe("/login");
  });
});

describe("sair", () => {
  it("faz signOut e vai para /login", async () => {
    const falso = clienteFalso();
    criarClienteServidor.mockResolvedValue(falso.cliente);

    expect(await destinoDe(sair())).toBe("/login");
    expect(falso.signOut).toHaveBeenCalled();
  });
});
