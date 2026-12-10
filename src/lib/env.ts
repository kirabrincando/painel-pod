import { z } from "zod";

export class ErroConfiguracao extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "ErroConfiguracao";
  }
}

function mensagemDe(nome: string) {
  return `Configuração do Supabase ausente: defina ${nome} no .env.local`;
}

function obrigatoria(nome: string) {
  const mensagem = mensagemDe(nome);
  return z.string({ error: mensagem }).trim().min(1, mensagem);
}

const esquemaPublico = z.object({
  NEXT_PUBLIC_SUPABASE_URL: obrigatoria("NEXT_PUBLIC_SUPABASE_URL").startsWith(
    "https://",
    `${mensagemDe("NEXT_PUBLIC_SUPABASE_URL")} (precisa começar com https://)`,
  ),
  // A chave secreta (sb_secret_) daria acesso total a quem abrisse o site:
  // tudo que tem NEXT_PUBLIC_ vai para o navegador.
  NEXT_PUBLIC_SUPABASE_ANON_KEY: obrigatoria(
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  ).refine(
    (chave) => !chave.startsWith("sb_secret_"),
    "Configuração do Supabase errada: NEXT_PUBLIC_SUPABASE_ANON_KEY recebeu a chave secreta (sb_secret_). Use a Publishable key (sb_publishable_) no .env.local",
  ),
});

const esquemaServidor = z.object({
  SUPABASE_SERVICE_ROLE_KEY: obrigatoria("SUPABASE_SERVICE_ROLE_KEY"),
});

function validar<T>(esquema: z.ZodType<T>, valores: unknown): T {
  const resultado = esquema.safeParse(valores);
  if (!resultado.success) {
    throw new ErroConfiguracao(resultado.error.issues[0].message);
  }
  return resultado.data;
}

export function lerEnvPublico(): {
  supabaseUrl: string;
  supabaseAnonKey: string;
} {
  // O Next só embute no navegador o que é lido assim, com o nome escrito por
  // extenso. Não troque por process.env[nome] nem por desestruturação.
  const env = validar(esquemaPublico, {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });

  return {
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}

/** Só no servidor: a service role key ignora as regras de acesso do banco. */
export function lerEnvServidor(): { supabaseServiceRoleKey: string } {
  const env = validar(esquemaServidor, {
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });

  return { supabaseServiceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY };
}
