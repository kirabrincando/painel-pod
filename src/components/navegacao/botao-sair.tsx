"use client";

import { useFormStatus } from "react-dom";
import { sair } from "@/app/login/actions";
import { IconeSair } from "@/components/navegacao/icones";

function Botao({ className }: { className: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`flex min-h-11 items-center gap-3 rounded-padrao px-3 text-sm font-medium text-texto-suave transition-colors duration-150 select-none hover:bg-fundo hover:text-texto active:bg-fundo disabled:cursor-wait disabled:opacity-60 ${className}`}
    >
      <IconeSair />
      {pending ? "Saindo…" : "Sair"}
    </button>
  );
}

/** Encerra a sessão (Server Action `sair`) e volta para o login. */
export function BotaoSair({ className = "" }: { className?: string }) {
  return (
    <form action={sair}>
      <Botao className={className} />
    </form>
  );
}
