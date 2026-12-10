// Apoio aos testes de autenticação: um cliente Supabase falso, só com o que
// o código usa (auth.getUser, auth.signOut, auth.signInWithPassword e a
// consulta from("membros").select().eq().maybeSingle()).
import { vi } from "vitest";

export type MembroFalso = { email: string; nome: string | null };

export function clienteFalso({
  email = null as string | null,
  membros = [] as MembroFalso[],
  erroConsulta = null as { message: string } | null,
  aoSair = () => {},
} = {}) {
  const eq = vi.fn((_coluna: string, valor: string) => ({
    maybeSingle: async () => ({
      data: erroConsulta
        ? null
        : (membros.find((membro) => membro.email === valor) ?? null),
      error: erroConsulta,
    }),
  }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  const signOut = vi.fn(async () => {
    aoSair();
    return { error: null };
  });
  const getUser = vi.fn(async () => ({
    data: { user: email ? { id: "u1", email } : null },
    error: email ? null : { message: "Auth session missing!" },
  }));
  const signInWithPassword = vi.fn();

  return {
    cliente: { auth: { getUser, signOut, signInWithPassword }, from },
    from,
    eq,
    getUser,
    signOut,
    signInWithPassword,
  };
}

/** O redirect() do Next lança um erro; aqui ele lança este, com o destino. */
export class Redirecionou extends Error {
  constructor(public destino: string) {
    super(`redirect(${destino})`);
  }
}

export async function destinoDe(promessa: Promise<unknown>): Promise<string> {
  try {
    await promessa;
  } catch (erro) {
    if (erro instanceof Redirecionou) return erro.destino;
    throw erro;
  }
  throw new Error("Deveria ter redirecionado");
}
