// Selos (pílulas) do catálogo e das vendas. Sempre com texto: a cor só reforça.
import {
  CLASSE_COR_CANAL,
  NOME_CANAL,
  NOME_STATUS,
  NOME_STATUS_FORNECEDOR,
  formatarHoras,
} from "@/components/visao-geral/formato";
import type { Canal, StatusPedido } from "@/lib/pedidos/tipos";

// O selo "estimado" é o mesmo da importação: um só desenho no painel inteiro.
export { SeloEstimado } from "@/components/importar/selos";

const BASE =
  "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap";

function IconeAtencao() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="size-3"
    >
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

/** Variação sem custo vigente: nunca mostrar como R$ 0,00. */
export function SeloSemCusto() {
  return (
    <span className={`${BASE} border-alerta text-alerta`}>
      <IconeAtencao />
      sem custo
    </span>
  );
}

export function SeloInativo({ texto = "inativo" }: { texto?: string }) {
  return (
    <span className={`${BASE} border-borda-campo text-texto-suave`}>
      {texto}
    </span>
  );
}

/** Pedido com item sem custo: o lucro dele fica de fora dos totais. */
export function SeloCustoIncompleto() {
  return (
    <span className={`${BASE} border-alerta text-alerta`}>
      <IconeAtencao />
      custo incompleto
    </span>
  );
}

/** Item vendido que ainda não foi ligado a uma variação do catálogo. */
export function SeloSemVinculo() {
  return (
    <span className={`${BASE} border-alerta text-alerta`}>
      <IconeAtencao />
      sem vínculo
    </span>
  );
}

/** Venda paga há mais tempo que o limite sem pedido no fornecedor. */
export function SeloSemFornecedor({ horas }: { horas: number }) {
  return (
    <span className={`${BASE} border-perigo text-perigo`}>
      <IconeAtencao />
      sem fornecedor há {formatarHoras(horas)}
    </span>
  );
}

const COR_STATUS: Record<StatusPedido, string> = {
  pendente: "border-borda-campo text-texto-suave",
  pago: "border-borda-campo text-texto",
  enviado: "border-borda-campo text-texto",
  entregue: "border-sucesso text-sucesso",
  cancelado: "border-perigo text-perigo",
  devolvido: "border-perigo text-perigo",
  em_reclamacao: "border-alerta text-alerta",
};

export function SeloStatusPedido({ status }: { status: StatusPedido }) {
  return (
    <span className={`${BASE} ${COR_STATUS[status]}`}>
      {NOME_STATUS[status]}
    </span>
  );
}

export function SeloStatusFornecedor({ status }: { status: string }) {
  return (
    <span
      className={`${BASE} ${
        status === "cancelado"
          ? "border-perigo text-perigo"
          : "border-borda-campo text-texto-suave"
      }`}
    >
      {NOME_STATUS_FORNECEDOR[status] ?? status}
    </span>
  );
}

/** Nome do canal com a bolinha da cor dele (a cor nunca vai no texto). */
export function SeloCanal({ canal }: { canal: Canal }) {
  return (
    <span className={`${BASE} border-borda text-texto`}>
      <span
        aria-hidden="true"
        className={`size-2 rounded-full ${CLASSE_COR_CANAL[canal]}`}
      />
      {NOME_CANAL[canal]}
    </span>
  );
}
