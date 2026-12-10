import type { ComponentProps, ReactNode } from "react";
import type { IdAba } from "@/components/navegacao/abas";

type PropsIcone = ComponentProps<"svg">;

/** Base dos ícones (traço, 24×24, estilo Lucide). Sempre decorativos: o texto ao lado dá o nome. */
function Icone({ children, className = "size-5", ...props }: PropsIcone & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 ${className}`}
      {...props}
    >
      {children}
    </svg>
  );
}

export function IconeVisaoGeral(props: PropsIcone) {
  return (
    <Icone {...props}>
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </Icone>
  );
}

export function IconeVendas(props: PropsIcone) {
  return (
    <Icone {...props}>
      <circle cx="8" cy="21" r="1" />
      <circle cx="19" cy="21" r="1" />
      <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
    </Icone>
  );
}

export function IconeProdutos(props: PropsIcone) {
  return (
    <Icone {...props}>
      <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />
    </Icone>
  );
}

export function IconeFornecedores(props: PropsIcone) {
  return (
    <Icone {...props}>
      <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
      <path d="M15 18H9" />
      <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
      <circle cx="17" cy="18" r="2" />
      <circle cx="7" cy="18" r="2" />
    </Icone>
  );
}

export function IconeImportar(props: PropsIcone) {
  return (
    <Icone {...props}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m17 8-5-5-5 5" />
      <path d="M12 3v12" />
    </Icone>
  );
}

export function IconeConfiguracoes(props: PropsIcone) {
  return (
    <Icone {...props}>
      <path d="M20 7h-9" />
      <path d="M14 17H5" />
      <circle cx="17" cy="17" r="3" />
      <circle cx="7" cy="7" r="3" />
    </Icone>
  );
}

export function IconeMais(props: PropsIcone) {
  return (
    <Icone {...props}>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </Icone>
  );
}

export function IconeSair(props: PropsIcone) {
  return (
    <Icone {...props}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5" />
      <path d="M21 12H9" />
    </Icone>
  );
}

export function IconeFechar(props: PropsIcone) {
  return (
    <Icone {...props}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </Icone>
  );
}

export const ICONE_DA_ABA: Record<IdAba, (props: PropsIcone) => ReactNode> = {
  "visao-geral": IconeVisaoGeral,
  vendas: IconeVendas,
  produtos: IconeProdutos,
  fornecedores: IconeFornecedores,
  importar: IconeImportar,
  configuracoes: IconeConfiguracoes,
};
