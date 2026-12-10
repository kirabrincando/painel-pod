import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "@/lib/db/tipos";
import { lerEnvPublico } from "@/lib/env";

/**
 * Cliente do Supabase para Server Components, Server Actions e Route Handlers,
 * com a sessão do usuário (chave publishable: o RLS vale).
 *
 * É assíncrona porque cookies() é assíncrono no Next 16.
 * Lança ErroConfiguracao se as variáveis do .env.local faltarem.
 *
 * Server Components não podem gravar cookies: ali, o que o Supabase tentar
 * gravar (renovar ou apagar a sessão) é ignorado. Quem renova e apaga de
 * verdade é o proxy (src/proxy.ts) e as Server Actions.
 */
export async function criarClienteServidor(): Promise<SupabaseClient<Database>> {
  // cookies() vem antes de tudo: marca a rota como dinâmica mesmo quando a
  // configuração falta. Senão o build pré-renderiza a página com um
  // redirect fixo para /login.
  const loja = await cookies();
  const { supabaseUrl, supabaseAnonKey } = lerEnvPublico();

  return createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return loja.getAll();
      },
      setAll(lista) {
        try {
          for (const { name, value, options } of lista) {
            loja.set(name, value, options);
          }
        } catch {
          // Chamado de um Server Component: não dá para gravar. O proxy cuida.
        }
      },
    },
  });
}
