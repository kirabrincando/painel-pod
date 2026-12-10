// Leitura paginada do Supabase para o código novo (pedidos e lucro). O banco
// corta cada resposta em 1000 linhas; um erro de leitura nunca vira lista
// vazia: vira uma exceção com mensagem simples, e o detalhe vai só para o log.

const TAMANHO_PAGINA = 1000;

/** IDs por consulta `in`: eles viajam na URL, que tem tamanho máximo. */
const IDS_POR_CONSULTA = 100;

/** Lotes lidos ao mesmo tempo em lerPorLotes. */
const LOTES_SIMULTANEOS = 4;

type Pagina = PromiseLike<{
  data: unknown[] | null;
  error: { code?: string; message: string } | null;
}>;

/** Só código e mensagem do banco vão para o log: nunca o payload. */
export function falhaDeLeitura(mensagem: string, erro: unknown): never {
  const e = erro as { code?: string; message?: string } | null;
  console.error("Falha de leitura:", e?.code ?? "", e?.message ?? "");
  throw new Error(mensagem);
}

/**
 * Lê todas as linhas, página por página, e para numa página vazia. A consulta
 * precisa de uma ordem sem empates, senão as páginas se sobrepõem.
 */
export async function lerTudo<T>(
  pagina: (de: number, ate: number) => Pagina,
  mensagemDeErro: string,
): Promise<T[]> {
  const linhas: T[] = [];
  for (;;) {
    const { data, error } = await pagina(
      linhas.length,
      linhas.length + TAMANHO_PAGINA - 1,
    );
    if (error) falhaDeLeitura(mensagemDeErro, error);
    if (!data?.length) return linhas;
    linhas.push(...(data as T[]));
  }
}

/** lerTudo para cada lote de IDs, juntando o resultado. */
export async function lerPorLotes<T>(
  ids: string[],
  pagina: (lote: string[], de: number, ate: number) => Pagina,
  mensagemDeErro: string,
): Promise<T[]> {
  const lotes: string[][] = [];
  for (let i = 0; i < ids.length; i += IDS_POR_CONSULTA) {
    lotes.push(ids.slice(i, i + IDS_POR_CONSULTA));
  }
  // Poucos lotes por vez: centenas de requisições juntas estouram o limite do
  // PostgREST no plano gratuito. A ordem dos lotes é mantida no resultado.
  const lidos: T[][] = new Array(lotes.length);
  let proximo = 0;
  async function trabalhador() {
    while (proximo < lotes.length) {
      const i = proximo++;
      lidos[i] = await lerTudo<T>(
        (de, ate) => pagina(lotes[i], de, ate),
        mensagemDeErro,
      );
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(LOTES_SIMULTANEOS, lotes.length) }, trabalhador),
  );
  return lidos.flat();
}
