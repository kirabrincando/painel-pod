import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/tipos";
import { lerEnvPublico } from "@/lib/env";

/** Cliente do Supabase para Client Components (sessão lida dos cookies). */
export function criarClienteNavegador(): SupabaseClient<Database> {
  const { supabaseUrl, supabaseAnonKey } = lerEnvPublico();
  return createBrowserClient<Database>(supabaseUrl, supabaseAnonKey);
}
