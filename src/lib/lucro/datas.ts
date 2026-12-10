// Datas de negócio: o dia é sempre o de São Paulo (America/Sao_Paulo), nunca o
// do servidor (UTC). Um "dia" é a string YYYY-MM-DD.

export type Periodo = { inicio: string; fim: string };

const formatadorDia = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Dia (YYYY-MM-DD) em São Paulo de um instante ISO. */
export function diaBR(iso: string): string {
  const instante = new Date(iso);
  if (Number.isNaN(instante.getTime())) {
    throw new RangeError("Data inválida");
  }
  return formatadorDia.format(instante);
}

const MS_DIA = 86_400_000;

function paraUtc(dia: string): number {
  const [a, m, d] = dia.split("-").map(Number);
  return Date.UTC(a, m - 1, d);
}

function deUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Soma `n` dias (pode ser negativo) a um dia YYYY-MM-DD. */
export function somarDias(dia: string, n: number): string {
  return deUtc(paraUtc(dia) + n * MS_DIA);
}

/** Todos os dias do período, inclusive os dois extremos. */
export function diasDoPeriodo(p: Periodo): string[] {
  const dias: string[] = [];
  for (let d = p.inicio; d <= p.fim; d = somarDias(d, 1)) dias.push(d);
  return dias;
}

export function periodoPreset(
  preset: "7d" | "30d" | "mes" | "mes_anterior",
  hoje: Date,
): Periodo {
  const dia = diaBR(hoje.toISOString());
  switch (preset) {
    case "7d":
      return { inicio: somarDias(dia, -6), fim: dia };
    case "30d":
      return { inicio: somarDias(dia, -29), fim: dia };
    case "mes":
      return { inicio: `${dia.slice(0, 8)}01`, fim: dia };
    case "mes_anterior": {
      const primeiroDoMes = `${dia.slice(0, 8)}01`;
      const fim = somarDias(primeiroDoMes, -1);
      return { inicio: `${fim.slice(0, 8)}01`, fim };
    }
  }
}

/** Mesmo número de dias, imediatamente antes de `p`. */
export function periodoAnterior(p: Periodo): Periodo {
  const dias = (paraUtc(p.fim) - paraUtc(p.inicio)) / MS_DIA + 1;
  const fim = somarDias(p.inicio, -1);
  return { inicio: somarDias(fim, -(dias - 1)), fim };
}

export type CustoHistorico = {
  fornecedorId: string;
  centavos: number;
  vigenteDesde: string;
};

/**
 * Custo do fornecedor que valia na data: o mais recente com `vigenteDesde`
 * até essa data. Sem custo vigente na data (ou sem histórico), null.
 */
export function custoNaData(
  historico: CustoHistorico[],
  fornecedorId: string,
  dataIso: string,
): number | null {
  const data = Date.parse(dataIso);
  if (Number.isNaN(data)) return null;

  let melhor: { quando: number; centavos: number } | null = null;
  for (const c of historico) {
    if (c.fornecedorId !== fornecedorId) continue;
    const quando = Date.parse(c.vigenteDesde);
    if (Number.isNaN(quando) || quando > data) continue;
    if (!melhor || quando > melhor.quando) {
      melhor = { quando, centavos: c.centavos };
    }
  }
  return melhor ? melhor.centavos : null;
}
