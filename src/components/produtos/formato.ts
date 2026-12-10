// Formatação só para exibição (o dinheiro continua em centavos até aqui).

const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  // O servidor pode estar em UTC: as datas são mostradas no horário de Brasília
  timeZone: "America/Sao_Paulo",
});

/** "2026-12-09T13:00:00Z" -> "09/12/2026 às 10:00". */
export function formatarDataHora(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "—";
  return dataHora.format(data).replace(", ", " às ");
}

/** Texto para buscar sem diferença de acento ou maiúscula. */
export function paraBusca(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** Nome do produto como os sócios falam: "Hello · Camiseta". */
export function nomeProduto(p: { estampa: string; peca: string }): string {
  return `${p.estampa} · ${p.peca}`;
}
