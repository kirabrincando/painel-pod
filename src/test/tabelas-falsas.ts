// Apoio aos testes: cliente Supabase em memória, sem estado entre consultas
// (a paginação por range funciona de verdade). Aceita select, eq, in, is, gte, lt, lte, or,
// order, range, limit, insert, delete e rpc. `or` é ignorado (a janela de datas
// é refiltrada pelo código). Não é código de produção.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/tipos";

type Linha = Record<string, unknown>;

export type TabelasFalsas = Record<string, Linha[]>;

export function tabelasFalsas(dados: TabelasFalsas) {
  const inseridas: { tabela: string; linha: Linha }[] = [];
  const removidas: { tabela: string; filtros: Record<string, unknown> }[] = [];
  const chamadasRpc: { nome: string; args: Linha }[] = [];
  let erroNaTabela: Record<string, { message: string; code?: string }> = {};
  let respostaRpc: { data: unknown; error: { message: string; code?: string } | null } = {
    data: 0,
    error: null,
  };

  function consulta(tabela: string) {
    const filtros: ((l: Linha) => boolean)[] = [];
    const igualdades: Record<string, unknown> = {};
    const ordem: { col: string; asc: boolean }[] = [];
    let faixa: [number, number] | null = null;
    let limite: number | null = null;
    let modo: "select" | "insert" | "delete" = "select";
    let paraInserir: Linha | null = null;

    const executar = () => {
      const erro = erroNaTabela[tabela];
      if (erro) return { data: null, error: erro };
      if (modo === "insert") {
        inseridas.push({ tabela, linha: paraInserir as Linha });
        return { data: null, error: null };
      }
      if (modo === "delete") {
        removidas.push({ tabela, filtros: igualdades });
        // devolve as linhas apagadas (como .delete().select()); sem apagar de verdade
        return { data: (dados[tabela] ?? []).filter((l) => filtros.every((f) => f(l))), error: null };
      }
      let r = (dados[tabela] ?? []).filter((l) => filtros.every((f) => f(l)));
      for (const { col, asc } of [...ordem].reverse()) {
        r = [...r].sort(
          (a, b) =>
            (String(a[col]) < String(b[col]) ? -1 : String(a[col]) > String(b[col]) ? 1 : 0) *
            (asc ? 1 : -1),
        );
      }
      if (faixa) r = r.slice(faixa[0], faixa[1] + 1);
      if (limite !== null) r = r.slice(0, limite);
      return { data: r, error: null };
    };

    const q: Record<string, unknown> = {
      select: () => q,
      eq: (c: string, v: unknown) => {
        igualdades[c] = v;
        filtros.push((l) => l[c] === v);
        return q;
      },
      in: (c: string, vs: unknown[]) => (filtros.push((l) => vs.includes(l[c])), q),
      is: (c: string, v: unknown) => (filtros.push((l) => (l[c] ?? null) === v), q),
      gte: (c: string, v: string) => (filtros.push((l) => String(l[c]) >= v), q),
      lt: (c: string, v: string) => (filtros.push((l) => String(l[c]) < v), q),
      lte: (c: string, v: string) => (filtros.push((l) => String(l[c]) <= v), q),
      or: () => q,
      order: (col: string, o?: { ascending?: boolean }) => (
        ordem.push({ col, asc: o?.ascending ?? true }), q
      ),
      range: (de: number, ate: number) => ((faixa = [de, ate]), q),
      limit: (n: number) => ((limite = n), q),
      insert: (linha: Linha) => ((modo = "insert"), (paraInserir = linha), q),
      delete: () => ((modo = "delete"), q),
      maybeSingle: async () => {
        const r = executar();
        return { data: (r.data as Linha[] | null)?.[0] ?? null, error: r.error };
      },
      then: (ok: (v: unknown) => unknown, nok?: (e: unknown) => unknown) =>
        Promise.resolve(executar()).then(ok, nok),
    };
    return q;
  }

  const cliente = {
    from: (t: string) => consulta(t),
    rpc: async (nome: string, args: Linha) => {
      chamadasRpc.push({ nome, args });
      return respostaRpc;
    },
  } as unknown as SupabaseClient<Database>;

  return {
    cliente,
    inseridas,
    removidas,
    chamadasRpc,
    falharEm: (tabela: string, erro = { message: "detalhe interno", code: "XX" }) => {
      erroNaTabela = { ...erroNaTabela, [tabela]: erro };
    },
    responderRpc: (r: typeof respostaRpc) => {
      respostaRpc = r;
    },
  };
}
