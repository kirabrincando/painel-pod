import { BarraInferior } from "@/components/navegacao/barra-inferior";
import { BarraLateral } from "@/components/navegacao/barra-lateral";
import { exigirMembro } from "@/lib/auth/membro";

/**
 * Moldura de todas as abas: barra lateral no computador, barra inferior no
 * celular.
 *
 * Atenção: exigirMembro() aqui serve para mostrar o nome do membro, mas NÃO é a
 * proteção das páginas. O layout não roda de novo quando se navega entre abas
 * (o Next reaproveita o que já renderizou). Quem protege é:
 * 1. o proxy (src/proxy.ts), em toda requisição;
 * 2. a própria página ou Server Action: toda page.tsx que ler dados deve
 *    começar com `await exigirMembro()`, perto da consulta.
 */
export default async function PainelLayout({ children }: LayoutProps<"/">) {
  const membro = await exigirMembro();
  const nome = membro.nome?.trim() || membro.email;

  return (
    <div className="flex flex-1">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-padrao bg-primaria font-medium text-sobre-primaria focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:px-4 focus:py-3"
      >
        Pular para o conteúdo
      </a>

      <BarraLateral nome={nome} email={membro.email} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex min-h-14 items-center border-b border-borda bg-superficie pt-[env(safe-area-inset-top,0px)] pr-[max(1rem,env(safe-area-inset-right,0px))] pl-[max(1rem,env(safe-area-inset-left,0px))] lg:hidden">
          <span className="text-base font-semibold tracking-tight">
            Painel POD
          </span>
        </header>

        {/* No celular, espaço embaixo para o conteúdo não ficar sob a barra inferior. */}
        <main
          id="conteudo"
          tabIndex={-1}
          className="flex-1 pt-6 pr-[max(1rem,env(safe-area-inset-right,0px))] pb-[calc(6rem+env(safe-area-inset-bottom,0px))] pl-[max(1rem,env(safe-area-inset-left,0px))] outline-none sm:pr-[max(1.5rem,env(safe-area-inset-right,0px))] sm:pl-[max(1.5rem,env(safe-area-inset-left,0px))] lg:px-10 lg:pt-12 lg:pb-12"
        >
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>

      <BarraInferior nome={nome} email={membro.email} />
    </div>
  );
}
