import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/tipos";

export type Membro = { email: string; nome: string | null };

/**
 * Procura o e-mail em `membros` (gravados em minúsculas). Usada pelo proxy e
 * por exigirMembro, por isso não depende de next/headers.
 *
 * O RLS de `membros` só mostra linhas a quem é membro (is_membro(), que também
 * exige e-mail confirmado); para os demais a consulta volta vazia.
 * Erro na consulta lança: na dúvida, ninguém entra.
 */
export async function buscarMembro(
  supabase: SupabaseClient<Database>,
  email: string,
): Promise<Membro | null> {
  const { data, error } = await supabase
    .from("membros")
    .select("email, nome")
    .eq("email", email.trim().toLowerCase())
    .maybeSingle();

  if (error) {
    throw new Error(`Falha ao consultar membros: ${error.message}`);
  }
  return data ? { email: data.email, nome: data.nome ?? null } : null;
}
