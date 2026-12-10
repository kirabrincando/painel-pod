import type { Metadata } from "next";
import { entrar } from "@/app/login/actions";
import { mensagemDeErro } from "@/app/login/mensagens";
import { ErroConfiguracao, lerEnvPublico } from "@/lib/env";

export const metadata: Metadata = { title: "Entrar · Painel POD" };

/** Mensagem do .env.local, mostrada na tela (em produção o Next esconde erros do servidor). */
function problemaDeConfiguracao(): string | null {
  try {
    lerEnvPublico();
    return null;
  } catch (erro) {
    if (erro instanceof ErroConfiguracao) return erro.message;
    throw erro;
  }
}

const CLASSE_CAMPO =
  "min-h-11 w-full rounded-padrao border border-borda-campo bg-superficie px-3 text-base text-texto transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60";

// Não redireciona quem já tem sessão: quem decide isso é o proxy. Assim um
// usuário que não é membro nunca fica num laço entre /login e /.
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { erro } = await searchParams;
  const configuracao = problemaDeConfiguracao();
  const mensagem = configuracao ?? mensagemDeErro(erro);

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Painel POD</h1>
          <p className="mt-1 text-sm text-texto-suave">
            Entre com o seu e-mail e senha.
          </p>
        </div>

        <div className="rounded-padrao border border-borda bg-superficie p-6 shadow-padrao">
          {mensagem && (
            <p
              role="alert"
              id="erro-login"
              className="mb-4 rounded-padrao border border-perigo p-3 text-sm text-perigo"
            >
              {mensagem}
            </p>
          )}

          <form action={entrar} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="email" className="text-sm font-medium text-texto-suave">
                E-mail
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                disabled={configuracao !== null}
                aria-describedby={mensagem ? "erro-login" : undefined}
                className={CLASSE_CAMPO}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="senha" className="text-sm font-medium text-texto-suave">
                Senha
              </label>
              <input
                id="senha"
                name="senha"
                type="password"
                autoComplete="current-password"
                required
                disabled={configuracao !== null}
                className={CLASSE_CAMPO}
              />
            </div>

            <button
              type="submit"
              disabled={configuracao !== null}
              className="mt-2 min-h-11 rounded-padrao bg-primaria px-4 font-medium text-sobre-primaria transition-[filter,transform] duration-150 select-none hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100"
            >
              Entrar
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
