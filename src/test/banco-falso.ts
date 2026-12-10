// Apoio aos testes: um "Supabase" em memória, só com o que a importação da
// Shopee usa (from/select/eq/in/order/range/limit/insert/upsert e a rpc
// gravar_pedido). Não é código de produção.
type Linha = Record<string, unknown>;

export function bancoFalso() {
  const tabelas: Record<string, Linha[]> = {
    configuracoes: [],
    importacoes: [],
    variacoes: [],
    vinculos_sku: [],
  };
  const pedidos = new Map<string, Linha>();
  const gravacoes: Linha[] = [];
  let contador = 0;

  function linhasDe(tabela: string): Linha[] {
    if (tabela === "pedidos") return [...pedidos.values()];
    return tabelas[tabela] ?? [];
  }

  function consulta(tabela: string) {
    const filtros: ((l: Linha) => boolean)[] = [];
    let ordem: { col: string; asc: boolean } | null = null;
    let faixa: [number, number] | null = null;
    let limite: number | null = null;
    let modoInsert: Linha | null = null;

    const executar = () => {
      if (modoInsert) {
        const id = `imp-${++contador}`;
        const linha = {
          id,
          criado_em: new Date(Date.UTC(2026, 11, 10, 12, 0, contador)).toISOString(),
          ...modoInsert,
        };
        tabelas[tabela].push(linha);
        return [linha];
      }
      let r = linhasDe(tabela).filter((l) => filtros.every((f) => f(l)));
      if (ordem) {
        const { col, asc } = ordem;
        r = [...r].sort((a, b) => (String(a[col]) < String(b[col]) ? -1 : String(a[col]) > String(b[col]) ? 1 : 0) * (asc ? 1 : -1));
      }
      if (faixa) r = r.slice(faixa[0], faixa[1] + 1);
      if (limite !== null) r = r.slice(0, limite);
      return r;
    };

    const q = {
      select: () => q,
      eq: (c: string, v: unknown) => (filtros.push((l) => l[c] === v), q),
      in: (c: string, vs: unknown[]) => (filtros.push((l) => vs.includes(l[c])), q),
      order: (col: string, o?: { ascending?: boolean }) => ((ordem = { col, asc: o?.ascending ?? true }), q),
      range: (de: number, ate: number) => ((faixa = [de, ate]), q),
      limit: (n: number) => ((limite = n), q),
      insert: (linha: Linha) => ((modoInsert = linha), q),
      upsert: async (linha: Linha | Linha[]) => {
        for (const l of Array.isArray(linha) ? linha : [linha]) {
          const t = tabelas[tabela];
          const i = t.findIndex((x) => x.chave === l.chave);
          if (i >= 0) t[i] = l;
          else t.push(l);
        }
        return { data: null, error: null };
      },
      maybeSingle: async () => ({ data: executar()[0] ?? null, error: null }),
      single: async () => ({ data: executar()[0] ?? null, error: null }),
      then: (ok: (v: unknown) => unknown, nok?: (e: unknown) => unknown) =>
        Promise.resolve({ data: executar(), error: null }).then(ok, nok),
    };
    return q;
  }

  const cliente = {
    from: (t: string) => consulta(t),
    rpc: async (nome: string, { p }: { p: Linha }) => {
      if (nome !== "gravar_pedido") throw new Error(`rpc inesperada: ${nome}`);
      gravacoes.push(p);
      const id = String(p.id_externo);
      const novo = !pedidos.has(id);
      const itens = (p.itens as Linha[]).map((i) => ({ ...i }));
      pedidos.set(id, {
        ...p,
        // o banco devolve timestamptz com +00:00
        data_venda: new Date(String(p.data_venda)).toISOString().replace("Z", "+00:00"),
        itens_pedido: itens,
      });
      return { data: [{ pedido_id: `ped-${id}`, novo, ignorado: false }], error: null };
    },
  };

  return { cliente, tabelas, pedidos, gravacoes };
}
