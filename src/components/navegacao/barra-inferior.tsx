"use client";

import { Drawer } from "@base-ui/react/drawer";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ABAS,
  isAbaAtiva,
  QTD_ABAS_NA_BARRA_INFERIOR,
} from "@/components/navegacao/abas";
import { BotaoSair } from "@/components/navegacao/botao-sair";
import {
  ICONE_DA_ABA,
  IconeFechar,
  IconeMais,
} from "@/components/navegacao/icones";
import type { PropsNavegacao } from "@/components/navegacao/tipos";

const NA_BARRA = ABAS.slice(0, QTD_ABAS_NA_BARRA_INFERIOR);
const NO_MAIS = ABAS.slice(QTD_ABAS_NA_BARRA_INFERIOR);

/** Mesmo ponto do `lg:` do Tailwind, onde a barra lateral assume. */
const MEDIA_DESKTOP = "(min-width: 1024px)";

const CLASSE_ITEM =
  "flex min-h-14 flex-1 flex-col items-center justify-center gap-1 px-1 text-xs font-medium transition-colors duration-150 select-none";

/** Pílula atrás do ícone da aba ativa: destaca por forma, não só por cor. */
function classePilula(ativa: boolean) {
  return `flex h-7 w-14 items-center justify-center rounded-full transition-colors duration-150 ${
    ativa ? "bg-primaria/15" : ""
  }`;
}

/**
 * Navegação do celular e tablet (abaixo de 1024 px): barra fixa embaixo com as
 * primeiras abas e "Mais", que abre uma folha com as outras abas, o nome do
 * membro e o botão Sair.
 */
export function BarraInferior({ nome, email }: PropsNavegacao) {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);
  const abaNoMais = NO_MAIS.find((aba) => isAbaAtiva(pathname, aba.href));
  const maisAtivo = abaNoMais !== undefined;

  // Mudou de página por qualquer caminho (link, voltar do navegador, gesto do
  // Android): fecha a folha. Ajuste durante a renderização, sem efeito.
  const [pathnameAnterior, setPathnameAnterior] = useState(pathname);
  if (pathname !== pathnameAnterior) {
    setPathnameAnterior(pathname);
    setAberto(false);
  }

  // A folha fica num Portal, fora do lg:hidden: se a tela passar a ter
  // largura de computador com ela aberta, fecha (senão o foco e a rolagem
  // continuariam presos por algo invisível).
  useEffect(() => {
    const desktop = window.matchMedia(MEDIA_DESKTOP);
    const fecharSeDesktop = () => {
      if (desktop.matches) setAberto(false);
    };
    desktop.addEventListener("change", fecharSeDesktop);
    return () => desktop.removeEventListener("change", fecharSeDesktop);
  }, []);

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-borda bg-superficie pr-[env(safe-area-inset-right,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg">
        {NA_BARRA.map((aba) => {
          const ativa = isAbaAtiva(pathname, aba.href);
          const Icone = ICONE_DA_ABA[aba.id];
          return (
            <li key={aba.id} className="flex flex-1">
              <Link
                href={aba.href}
                aria-current={ativa ? "page" : undefined}
                className={`${CLASSE_ITEM} ${ativa ? "text-primaria" : "text-texto-suave active:text-texto"}`}
              >
                <span className={classePilula(ativa)}>
                  <Icone />
                </span>
                {aba.rotulo}
              </Link>
            </li>
          );
        })}

        <li className="flex flex-1">
          <Drawer.Root open={aberto} onOpenChange={setAberto}>
            <Drawer.Trigger
              className={`${CLASSE_ITEM} ${maisAtivo ? "text-primaria" : "text-texto-suave active:text-texto"}`}
            >
              <span className={classePilula(maisAtivo)}>
                <IconeMais />
              </span>
              Mais
              {abaNoMais && (
                <span className="sr-only">
                  {`, página atual: ${abaNoMais.rotulo}`}
                </span>
              )}
            </Drawer.Trigger>

            <Drawer.Portal>
              <Drawer.Backdrop className="fixed inset-0 z-40 min-h-dvh bg-black/40 opacity-[calc(1-var(--drawer-swipe-progress))] transition-opacity duration-200 ease-out data-starting-style:opacity-0 data-ending-style:opacity-0 data-swiping:duration-0 motion-reduce:transition-none" />
              <Drawer.Viewport className="fixed inset-0 z-40 flex items-end justify-center">
                <Drawer.Popup className="max-h-[85dvh] w-full max-w-lg rounded-t-xl border-t border-borda bg-superficie pt-3 pr-[max(1rem,env(safe-area-inset-right,0px))] pl-[max(1rem,env(safe-area-inset-left,0px))] pb-[calc(1rem+env(safe-area-inset-bottom,0px))] text-texto shadow-padrao outline-none overflow-y-auto overscroll-contain [transform:translateY(var(--drawer-swipe-movement-y))] transition-transform duration-200 ease-out data-swiping:select-none data-starting-style:[transform:translateY(100%)] data-ending-style:[transform:translateY(100%)] motion-reduce:transition-none">
                  <div
                    aria-hidden="true"
                    className="mx-auto mb-2 h-1 w-10 rounded-full bg-borda"
                  />
                  <Drawer.Content>
                    <div className="flex items-center justify-between">
                      <Drawer.Title className="text-lg font-semibold">
                        Mais opções
                      </Drawer.Title>
                      <Drawer.Close
                        aria-label="Fechar"
                        className="-mr-2 flex size-11 items-center justify-center rounded-padrao text-texto-suave transition-colors duration-150 hover:bg-fundo hover:text-texto active:bg-fundo"
                      >
                        <IconeFechar />
                      </Drawer.Close>
                    </div>

                    <ul className="mt-2 flex flex-col gap-1">
                      {NO_MAIS.map((aba) => {
                        const ativa = isAbaAtiva(pathname, aba.href);
                        const Icone = ICONE_DA_ABA[aba.id];
                        return (
                          <li key={aba.id}>
                            <Link
                              href={aba.href}
                              aria-current={ativa ? "page" : undefined}
                              onClick={() => setAberto(false)}
                              className={`flex min-h-12 items-center gap-3 rounded-padrao px-3 text-base font-medium transition-colors duration-150 select-none ${
                                ativa
                                  ? "bg-primaria/10 text-primaria"
                                  : "text-texto hover:bg-fundo active:bg-fundo"
                              }`}
                            >
                              <Icone />
                              {aba.rotulo}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>

                    <div className="mt-3 border-t border-borda pt-3">
                      <div className="px-3 pb-2">
                        <p className="truncate text-sm font-medium" title={nome}>
                          {nome}
                        </p>
                        {email !== nome && (
                          <p
                            className="truncate text-xs text-texto-suave"
                            title={email}
                          >
                            {email}
                          </p>
                        )}
                      </div>
                      <BotaoSair className="w-full" />
                    </div>
                  </Drawer.Content>
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
        </li>
      </ul>
    </nav>
  );
}
