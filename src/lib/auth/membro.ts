import { redirect } from "next/navigation";
import { buscarMembro, type Membro } from "@/lib/auth/consulta-membro";
import { ErroConfiguracao } from "@/lib/env";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export type { Membro };

/**
 * Primeira linha de toda página e Server Action protegida. O proxy já barra
 * quem não tem sessão ou não é membro; esta é a segunda barreira, perto dos
 * dados (o Next recomenda não confiar só no proxy).
 *
 * - sem configuração do Supabase: /login (a página mostra o motivo);
 * - sem sessão válida: /login;
 * - e-mail fora de `membros`: signOut e /login?erro=nao-autorizado.
 *
 * Num Server Component o signOut revoga a sessão no Supabase, mas não consegue
 * apagar o cookie; quem apaga é o proxy, na próxima requisição protegida.
 * A página de login não redireciona quem tem sessão, então não há laço.
 */
export async function exigirMembro(): Promise<Membro> {
  let supabase;
  try {
    supabase = await criarClienteServidor();
  } catch (erro) {
    if (erro instanceof ErroConfiguracao) redirect("/login");
    throw erro;
  }

  // getUser confere o token no servidor do Supabase (getSession só lê o cookie).
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) redirect("/login");

  const membro = await buscarMembro(supabase, user.email);
  if (!membro) {
    await supabase.auth.signOut();
    redirect("/login?erro=nao-autorizado");
  }
  return membro;
}
