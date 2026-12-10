const MENSAGENS: Record<string, string> = {
  "nao-autorizado":
    "Este e-mail não tem acesso ao painel. Fale com o outro sócio.",
  credenciais: "E-mail ou senha incorretos.",
  campos: "Preencha o e-mail e a senha.",
  "nao-confirmado":
    'Este e-mail ainda não foi confirmado no Supabase (marque "Auto Confirm User" ao criar o usuário).',
  "muitas-tentativas":
    "Muitas tentativas de login seguidas. Espere alguns minutos e tente de novo.",
  falha:
    "Não foi possível falar com o Supabase. Confira NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no .env.local e tente de novo.",
};

/**
 * Texto para o `?erro=` da página de login. O código vem da URL, então
 * qualquer pessoa escolhe o valor: Object.hasOwn impede que "__proto__" ou
 * "constructor" devolvam algo herdado de Object.prototype (que derrubaria a
 * página ao ser renderizado).
 */
export function mensagemDeErro(
  codigo: string | string[] | undefined,
): string | undefined {
  if (typeof codigo !== "string") return undefined;
  return Object.hasOwn(MENSAGENS, codigo) ? MENSAGENS[codigo] : undefined;
}
