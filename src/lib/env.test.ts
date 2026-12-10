import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErroConfiguracao, lerEnvPublico, lerEnvServidor } from "@/lib/env";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://exemplo.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "chave-anon-de-teste");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "chave-service-role-de-teste");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

function erroDe(funcao: () => unknown): unknown {
  try {
    funcao();
  } catch (erro) {
    return erro;
  }
  throw new Error("A função deveria ter lançado um erro");
}

describe("lerEnvPublico", () => {
  it.each(["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"])(
    "lança ErroConfiguracao quando %s não está definida",
    (nome) => {
      vi.stubEnv(nome, undefined);

      const erro = erroDe(lerEnvPublico);

      expect(erro).toBeInstanceOf(ErroConfiguracao);
      expect((erro as Error).message).toBe(
        `Configuração do Supabase ausente: defina ${nome} no .env.local`,
      );
    },
  );

  it("trata variável vazia como ausente", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");

    expect(lerEnvPublico).toThrow(
      "Configuração do Supabase ausente: defina NEXT_PUBLIC_SUPABASE_URL no .env.local",
    );
  });

  it("retorna os valores quando as duas variáveis existem", () => {
    expect(lerEnvPublico()).toEqual({
      supabaseUrl: "https://exemplo.supabase.co",
      supabaseAnonKey: "chave-anon-de-teste",
    });
  });

  it("recusa URL sem https://", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "exemplo.supabase.co");

    const erro = erroDe(lerEnvPublico);

    expect(erro).toBeInstanceOf(ErroConfiguracao);
    expect((erro as Error).message).toBe(
      "Configuração do Supabase ausente: defina NEXT_PUBLIC_SUPABASE_URL no .env.local (precisa começar com https://)",
    );
  });

  it("recusa a chave secreta (sb_secret_) no lugar da publishable", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "sb_secret_abc123");

    const erro = erroDe(lerEnvPublico);

    expect(erro).toBeInstanceOf(ErroConfiguracao);
    expect((erro as Error).message).toContain("NEXT_PUBLIC_SUPABASE_ANON_KEY");
    expect((erro as Error).message).toContain("sb_secret_");
  });

  it("aceita a chave publishable (sb_publishable_)", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "sb_publishable_abc123");

    expect(lerEnvPublico().supabaseAnonKey).toBe("sb_publishable_abc123");
  });
});

describe("lerEnvServidor", () => {
  it("retorna a service role key", () => {
    expect(lerEnvServidor()).toEqual({
      supabaseServiceRoleKey: "chave-service-role-de-teste",
    });
  });

  it("lança ErroConfiguracao quando a service role key não está definida", () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", undefined);

    const erro = erroDe(lerEnvServidor);

    expect(erro).toBeInstanceOf(ErroConfiguracao);
    expect((erro as Error).message).toBe(
      "Configuração do Supabase ausente: defina SUPABASE_SERVICE_ROLE_KEY no .env.local",
    );
  });
});
