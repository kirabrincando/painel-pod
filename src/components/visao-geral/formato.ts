// Formatação só para exibição, usada pela Visão geral e por Vendas.
// O dinheiro chega em centavos inteiros; a conversão para texto é só aqui.
import { formatarBRL } from "@/lib/catalogo/dinheiro";
import type { Periodo } from "@/lib/lucro/datas";
import type { PresetPeriodo } from "@/lib/painel/periodo";
import type { Canal, StatusPedido } from "@/lib/pedidos/tipos";

export const CANAIS: readonly Canal[] = ["mercado_livre", "shopee", "loja"];

export const NOME_CANAL: Record<Canal, string> = {
  mercado_livre: "Mercado Livre",
  shopee: "Shopee",
  loja: "Loja própria",
};

/** Cor fixa de cada canal (só para marcas: bolinha, barra, faixa). */
export const CLASSE_COR_CANAL: Record<Canal, string> = {
  mercado_livre: "bg-canal-ml",
  shopee: "bg-canal-shopee",
  loja: "bg-canal-loja",
};

export const VAR_COR_CANAL: Record<Canal, string> = {
  mercado_livre: "var(--canal-ml)",
  shopee: "var(--canal-shopee)",
  loja: "var(--canal-loja)",
};

export const NOME_STATUS: Record<StatusPedido, string> = {
  pendente: "Aguardando pagamento",
  pago: "Pago",
  enviado: "Enviado",
  entregue: "Entregue",
  cancelado: "Cancelado",
  devolvido: "Devolvido",
  em_reclamacao: "Em reclamação",
};

export const NOME_STATUS_FORNECEDOR: Record<string, string> = {
  aguardando: "Fornecedor: aguardando",
  produzindo: "Fornecedor: produzindo",
  enviado: "Fornecedor: enviou",
  entregue: "Fornecedor: entregue",
  cancelado: "Fornecedor: cancelado",
};

export const ROTULO_PRESET: Record<PresetPeriodo, string> = {
  "7d": "7 dias",
  "30d": "30 dias",
  mes: "Este mês",
  mes_anterior: "Mês passado",
};

/** Como o período aparece numa frase: "nos últimos 7 dias", "neste mês". */
export const FRASE_PRESET: Record<PresetPeriodo, string> = {
  "7d": "nos últimos 7 dias",
  "30d": "nos últimos 30 dias",
  mes: "neste mês",
  mes_anterior: "no mês passado",
};

/** Sinal de menos de verdade (−), não o hífen. */
export function brlComSinal(centavos: number): string {
  // -0 (ex.: custo fixo zerado com o sinal invertido) não vira "-R$ 0,00".
  if (centavos === 0) return formatarBRL(0);
  if (centavos < 0) return `−${formatarBRL(-centavos)}`;
  return formatarBRL(centavos);
}

/** Valor que pode faltar: "—" quando não há dado (zero e vazio são diferentes). */
export function brlOuTraco(centavos: number | null): string {
  return centavos === null ? "—" : brlComSinal(centavos);
}

const umaCasa = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** 23.456 -> "23,5%"; null -> "—". */
export function formatarPercentual(n: number | null): string {
  if (n === null) return "—";
  const texto = `${umaCasa.format(Math.abs(n))}%`;
  return n < 0 ? `−${texto}` : texto;
}

/** Variação já calculada: "+12,3%" / "−4,0 p.p." (o sinal informa, a cor reforça). */
export function formatarVariacao(n: number, unidade: "%" | "p.p."): string {
  const sinal = n > 0 ? "+" : n < 0 ? "−" : "";
  const sufixo = unidade === "%" ? "%" : " p.p.";
  return `${sinal}${umaCasa.format(Math.abs(n))}${sufixo}`;
}

const inteiro = new Intl.NumberFormat("pt-BR");
export const formatarInteiro = (n: number) => inteiro.format(n);

/** "2026-12-09" -> "09/12/2026" (sem passar por Date: não muda com o fuso). */
export function formatarDia(dia: string): string {
  const [ano, mes, d] = dia.split("-");
  if (!ano || !mes || !d) return "—";
  return `${d}/${mes}/${ano}`;
}

/** "2026-12-09" -> "09/12". */
export function formatarDiaCurto(dia: string): string {
  const [, mes, d] = dia.split("-");
  return mes && d ? `${d}/${mes}` : "—";
}

/** "01/12 a 10/12/2026" (ano só no fim, se for o mesmo). */
export function formatarPeriodo(p: Periodo): string {
  if (p.inicio.slice(0, 4) === p.fim.slice(0, 4)) {
    return `${formatarDiaCurto(p.inicio)} a ${formatarDia(p.fim)}`;
  }
  return `${formatarDia(p.inicio)} a ${formatarDia(p.fim)}`;
}

const dataHora = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

/** ISO -> "09/12/2026 às 10:00", no horário de Brasília. */
export function formatarDataHora(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "—";
  return dataHora.format(data).replace(", ", " às ");
}

const dataSo = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "America/Sao_Paulo",
});

export function formatarData(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "—";
  return dataSo.format(data);
}

/** 50 -> "50 horas"; 72 -> "3 dias" (mesma unidade dos avisos até 3 dias). */
export function formatarHoras(horas: number): string {
  if (horas >= 72) {
    const dias = Math.floor(horas / 24);
    return `${dias} dias`;
  }
  return `${horas} ${horas === 1 ? "hora" : "horas"}`;
}

export function plural(qtd: number, um: string, varios: string): string {
  return `${formatarInteiro(qtd)} ${qtd === 1 ? um : varios}`;
}
