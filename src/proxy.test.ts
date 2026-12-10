import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { clienteFalso } from "@/lib/auth/teste-apoio";

type OpcoesCookies = {
  cookies: {
    setAll: (
      lista: { name: string; value: string; options: object }[],
      headers: Record<string, string>,
    ) => void;
  };
};

const { createServerClient } = vi.hoisted(() => ({
  createServerClient: vi.fn(),
}));
vi.mock("@supabase/ssr", () => ({ createServerClient }));

const { proxy } = await import("@/proxy");

const FULANO = { email: "fulano@gmail.com", nome: "Fulano" };

function requisicao(caminho: string) {
  return new NextRequest(new URL(caminho, "https://painel.exemplo"));
}

/** Liga o cliente falso ao createServerClient; o signOut apaga o cookie. */
function usarCliente(opcoes: Parameters<typeof clienteFalso>[0]) {
  let setAll: OpcoesCookies["cookies"]["setAll"] = () => {};
  const falso = clienteFalso({
    ...opcoes,
    aoSair: () =>
      setAll(
        [{ name: "sb-x-auth-token", value: "", options: { maxAge: 0 } }],
        {},
      ),
  });
  createServerClient.mockImplementation(
    (_url: string, _chave: string, config: OpcoesCookies) => {
      setAll = config.cookies.setAll;
      return falso.cliente;
    },
  );
  return falso;
}

function destino(resposta: Response) {
  const location = resposta.headers.get("location");
  if (!location) return null;
  const url = new URL(location);
  return url.pathname + url.search;
}

function liberou(resposta: Response) {
  return resposta.headers.get("x-middleware-next") === "1";
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://exemplo.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "sb_publishable_teste");
  createServerClient.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("proxy", () => {
  it("rota pública passa sem consultar o Supabase", async () => {
    const resposta = await proxy(requisicao("/login"));

    expect(liberou(resposta)).toBe(true);
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it("rota protegida sem sessão vai para /login", async () => {
    usarCliente({ email: null });

    const resposta = await proxy(requisicao("/vendas"));

    expect(destino(resposta)).toBe("/login");
    expect(liberou(resposta)).toBe(false);
  });

  it("API protegida sem sessão responde 401, sem conteúdo da rota", async () => {
    usarCliente({ email: null });

    const resposta = await proxy(requisicao("/api/cron/sync"));

    expect(resposta.status).toBe(401);
    expect(liberou(resposta)).toBe(false);
  });

  it("membro passa", async () => {
    usarCliente({ email: "Fulano@Gmail.com", membros: [FULANO] });

    const resposta = await proxy(requisicao("/"));

    expect(liberou(resposta)).toBe(true);
  });

  it("autenticado fora de membros: sai, limpa o cookie e vai para /login?erro=nao-autorizado", async () => {
    const falso = usarCliente({
      email: "intruso@gmail.com",
      membros: [FULANO],
    });

    const resposta = await proxy(requisicao("/vendas"));

    expect(falso.signOut).toHaveBeenCalled();
    expect(destino(resposta)).toBe("/login?erro=nao-autorizado");
    expect(liberou(resposta)).toBe(false);
    expect(resposta.headers.get("set-cookie")).toMatch(
      /sb-x-auth-token=;.*Max-Age=0/i,
    );
  });

  it("erro na consulta de membros não libera a rota", async () => {
    usarCliente({
      email: "fulano@gmail.com",
      membros: [FULANO],
      erroConsulta: { message: "falhou" },
    });

    await expect(proxy(requisicao("/"))).rejects.toThrow("falhou");
  });

  it.each([
    ["ausente", undefined],
    ["com a chave secreta", "sb_secret_abc"],
  ])(
    "configuração %s: rota protegida vai para /login e o Supabase não é chamado",
    async (_caso, chave) => {
      vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", chave);

      const resposta = await proxy(requisicao("/produtos"));

      expect(destino(resposta)).toBe("/login");
      expect(liberou(resposta)).toBe(false);
      expect(createServerClient).not.toHaveBeenCalled();
    },
  );

  it("configuração ausente: API protegida responde 503 com o motivo", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", undefined);

    const resposta = await proxy(requisicao("/api/cron/sync"));

    expect(resposta.status).toBe(503);
    expect(await resposta.text()).toContain("NEXT_PUBLIC_SUPABASE_URL");
  });
});
