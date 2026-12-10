"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ABAS, isAbaAtiva } from "@/components/navegacao/abas";
import { BotaoSair } from "@/components/navegacao/botao-sair";
import { ICONE_DA_ABA } from "@/components/navegacao/icones";
import type { PropsNavegacao } from "@/components/navegacao/tipos";

/** Navegação do computador (a partir de 1024 px): coluna fixa à esquerda. */
export function BarraLateral({ nome, email }: PropsNavegacao) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-borda bg-superficie lg:flex">
      <div className="px-3 pt-4 pb-2">
        <Link
          href="/"
          className="flex min-h-11 items-center rounded-padrao px-3 text-lg font-semibold tracking-tight text-texto"
        >
          Painel POD
        </Link>
      </div>

      <nav aria-label="Principal" className="flex-1 overflow-y-auto px-3">
        <ul className="flex flex-col gap-1">
          {ABAS.map((aba) => {
            const ativa = isAbaAtiva(pathname, aba.href);
            const Icone = ICONE_DA_ABA[aba.id];
            return (
              <li key={aba.id}>
                <Link
                  href={aba.href}
                  aria-current={ativa ? "page" : undefined}
                  className={`relative flex min-h-11 items-center gap-3 rounded-padrao px-3 text-sm font-medium transition-colors duration-150 select-none ${
                    ativa
                      ? "bg-primaria/10 text-primaria before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-primaria"
                      : "text-texto-suave hover:bg-fundo hover:text-texto"
                  }`}
                >
                  <Icone />
                  {aba.rotulo}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-borda p-3">
        <div className="px-3 pt-1 pb-2">
          <p className="truncate text-sm font-medium text-texto" title={nome}>
            {nome}
          </p>
          {email !== nome && (
            <p className="truncate text-xs text-texto-suave" title={email}>
              {email}
            </p>
          )}
        </div>
        <BotaoSair className="w-full" />
      </div>
    </aside>
  );
}
