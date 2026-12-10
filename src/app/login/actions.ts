"use server";

import { redirect } from "next/navigation";
import { ErroConfiguracao } from "@/lib/env";
import { criarClienteServidor } from "@/lib/supabase/servidor";

async function clienteOuLogin() {
  try {
    return await criarClienteServidor();
  } catch (erro) {
    // Sem configuração: a página de login mostra qual variável falta.
    if (erro instanceof ErroConfiguracao) redirect("/login");
    throw erro;
  }
}

/**
 * Entra com e-mail e senha. Não verifica se é membro: o proxy e exigirMembro
 * fazem isso na página seguinte (e encerram a sessão de quem não for).
 */
export async function entrar(formData: FormData) {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const senha = String(formData.get("senha") ?? "");
  if (!email || !senha) redirect("/login?erro=campos");

  const supabase = await clienteOuLogin();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: senha,
  });

  if (error) {
    if (error.code === "invalid_credentials") {
      redirect("/login?erro=credenciais");
    }
    if (error.code === "email_not_confirmed") {
      redirect("/login?erro=nao-confirmado");
    }
    if (error.code === "over_request_rate_limit" || error.status === 429) {
      redirect("/login?erro=muitas-tentativas");
    }
    redirect("/login?erro=falha");
  }
  redirect("/");
}

export async function sair() {
  const supabase = await clienteOuLogin();
  await supabase.auth.signOut();
  redirect("/login");
}
