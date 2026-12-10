import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { buscarMembro } from "@/lib/auth/consulta-membro";
import type { Database } from "@/lib/db/tipos";
import { isRotaPublica } from "@/lib/auth/rotas";
import { ErroConfiguracao, lerEnvPublico } from "@/lib/env";

/**
 * Porteiro de todas as requisições (no Next 16, "proxy" substitui o antigo
 * "middleware"). Sem `config.matcher` de propósito: ele roda em todo caminho e
 * quem decide o que é público é só isRotaPublica. Assim nenhuma rota nova
 * fica desprotegida por esquecimento no matcher.
 *
 * Rota protegida só passa com sessão válida (getUser confere o token no
 * Supabase) de um e-mail em `membros`. Quem tem sessão mas não é membro sai
 * aqui, onde o cookie pode ser apagado de verdade.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isRotaPublica(pathname)) return NextResponse.next();

  const ehApi = pathname === "/api" || pathname.startsWith("/api/");

  let env;
  try {
    env = lerEnvPublico();
  } catch (erro) {
    if (!(erro instanceof ErroConfiguracao)) throw erro;
    // A página de login mostra a mensagem; a API responde com ela.
    return ehApi
      ? NextResponse.json({ erro: erro.message }, { status: 503 })
      : redirecionar(request, "/login");
  }

  // Resposta que segue adiante, carregando os cookies que o Supabase renovar.
  let resposta = NextResponse.next({ request });
  const supabase = createServerClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(lista, cabecalhos) {
        for (const { name, value } of lista) request.cookies.set(name, value);
        resposta = NextResponse.next({ request });
        for (const { name, value, options } of lista) {
          resposta.cookies.set(name, value, options);
        }
        for (const [nome, valor] of Object.entries(cabecalhos ?? {})) {
          resposta.headers.set(nome, valor);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    return ehApi
      ? NextResponse.json({ erro: "Não autenticado" }, { status: 401 })
      : redirecionar(request, "/login", resposta);
  }

  const membro = await buscarMembro(supabase, user.email);
  if (!membro) {
    await supabase.auth.signOut();
    return ehApi
      ? copiarCookies(
          resposta,
          NextResponse.json({ erro: "Não autorizado" }, { status: 403 }),
        )
      : redirecionar(request, "/login?erro=nao-autorizado", resposta);
  }

  return resposta;
}

function redirecionar(
  request: NextRequest,
  destino: string,
  origem?: NextResponse,
) {
  const redirecionamento = NextResponse.redirect(new URL(destino, request.url));
  return origem ? copiarCookies(origem, redirecionamento) : redirecionamento;
}

/** Leva para a resposta final os cookies (e o cache-control) que o Supabase gravou. */
function copiarCookies(origem: NextResponse, destino: NextResponse) {
  for (const cookie of origem.cookies.getAll()) destino.cookies.set(cookie);
  const cache = origem.headers.get("cache-control");
  if (cache) destino.headers.set("cache-control", cache);
  return destino;
}
