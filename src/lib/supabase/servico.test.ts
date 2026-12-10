import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErroConfiguracao } from "@/lib/env";

// "server-only" lança fora do servidor do React; no teste vira um módulo vazio.
vi.mock("server-only", () => ({}));

const { criarClienteServico } = await import("@/lib/supabase/servico");

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://exemplo.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "chave-anon-de-teste");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "chave-service-role-de-teste");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("criarClienteServico", () => {
  it("lança ErroConfiguracao sem SUPABASE_SERVICE_ROLE_KEY", () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect(() => criarClienteServico()).toThrow(ErroConfiguracao);
  });

  it("lança ErroConfiguracao sem a URL pública", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(() => criarClienteServico()).toThrow(ErroConfiguracao);
  });

  it("cria o cliente quando tudo está configurado", () => {
    const cliente = criarClienteServico();
    expect(typeof cliente.from).toBe("function");
    expect(typeof cliente.rpc).toBe("function");
  });

  it('o arquivo importa "server-only"', () => {
    const caminho = fileURLToPath(new URL("./servico.ts", import.meta.url));
    const fonte = readFileSync(caminho, "utf8");
    expect(fonte).toMatch(/^import "server-only";$/m);
  });
});
