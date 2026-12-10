import { beforeEach, describe, expect, it, vi } from "vitest";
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

const { exigirMembro } = await import("@/lib/auth/membro");

const FULANO = { email: "fulano@gmail.com", nome: "Fulano" };

beforeEach(() => {
  criarClienteServidor.mockReset();
});

describe("exigirMembro", () => {
  it("sem sessão, redireciona para /login", async () => {
    const falso = clienteFalso({ email: null, membros: [FULANO] });
    criarClienteServidor.mockResolvedValue(falso.cliente);

    expect(await destinoDe(exigirMembro())).toBe("/login");
    expect(falso.from).not.toHaveBeenCalled();
  });

  it("valida a sessão com getUser (que confere o token no Supabase)", async () => {
    const falso = clienteFalso({ email: "fulano@gmail.com", membros: [FULANO] });
    criarClienteServidor.mockResolvedValue(falso.cliente);

    await exigirMembro();

    expect(falso.getUser).toHaveBeenCalled();
  });

  it("e-mail fora de membros: faz signOut e redireciona com erro", async () => {
    const falso = clienteFalso({ email: "intruso@gmail.com", membros: [FULANO] });
    criarClienteServidor.mockResolvedValue(falso.cliente);

    expect(await destinoDe(exigirMembro())).toBe(
      "/login?erro=nao-autorizado",
    );
    expect(falso.signOut).toHaveBeenCalled();
  });

  it("compara o e-mail sem diferenciar maiúsculas", async () => {
    const falso = clienteFalso({ email: "Fulano@Gmail.com", membros: [FULANO] });
    criarClienteServidor.mockResolvedValue(falso.cliente);

    expect(await exigirMembro()).toEqual(FULANO);
    expect(falso.eq).toHaveBeenCalledWith("email", "fulano@gmail.com");
    expect(falso.signOut).not.toHaveBeenCalled();
  });

  it("sem configuração do Supabase, manda para /login (que mostra o motivo)", async () => {
    criarClienteServidor.mockRejectedValue(
      new ErroConfiguracao("Configuração do Supabase ausente: defina X"),
    );

    expect(await destinoDe(exigirMembro())).toBe("/login");
  });

  it("erro na consulta de membros não libera o acesso", async () => {
    const falso = clienteFalso({
      email: "fulano@gmail.com",
      membros: [FULANO],
      erroConsulta: { message: "falhou" },
    });
    criarClienteServidor.mockResolvedValue(falso.cliente);

    await expect(exigirMembro()).rejects.toThrow("falhou");
  });
});
