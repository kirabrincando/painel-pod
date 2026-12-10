import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/tipos";
import { lerEnvPublico, lerEnvServidor } from "@/lib/env";

/**
 * Cliente com a service role: ignora o RLS. Só no servidor (o import de
 * "server-only" quebra o build se algum componente de cliente o importar).
 *
 * Use só depois de exigirMembro() (ou em rotas autenticadas por segredo, como
 * o cron e o webhook). Sem sessão: não grava nem renova cookie.
 * Lança ErroConfiguracao se as variáveis faltarem.
 */
export function criarClienteServico(): SupabaseClient<Database> {
  const { supabaseUrl } = lerEnvPublico();
  const { supabaseServiceRoleKey } = lerEnvServidor();

  return createClient<Database>(supabaseUrl, supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
