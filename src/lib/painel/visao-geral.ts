// Dados da Visão geral: cartões com variação contra o período anterior, série
// diária por canal, diagnóstico e "Resultado do mês". Quem chama deve ter
// passado por exigirMembro() (o RLS é a barreira no banco). Dinheiro em
// centavos inteiros; erro de leitura nunca vira zero.
import "server-only";
import { reaisParaCentavos } from "@/lib/catalogo/dinheiro";
import { lerConfiguracoes } from "@/lib/configuracoes/configuracoes";
import { falhaDeLeitura, lerTudo } from "@/lib/db/leitura";
import { carregarLancamentosComAvisos } from "@/lib/lucro/carregar";
import {
  diasDoPeriodo,
  periodoAnterior,
  type Periodo,
} from "@/lib/lucro/datas";
import {
  gerarDiagnostico,
  type FraseDiagnostico,
} from "@/lib/lucro/diagnostico";
import {
  resumir,
  resumirComMedias,
  serieDiaria,
  type PontoDiario,
  type Resumo,
  type ResumoComMedias,
} from "@/lib/lucro/resumo";
import { listarItensSemVinculo } from "@/lib/pedidos/repositorio";
import type { Canal } from "@/lib/pedidos/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export type ChaveVariacao = "faturamento" | "lucro" | "margem" | "pedidos" | "ticket";

export type GastoAnuncio = {
  id: string;
  canal: Canal | null;
  inicio: string;
  fim: string;
  valorCentavos: number;
  /** Parte do gasto que cai dentro do período mostrado (proporcional aos dias). */
  valorNoPeriodoCentavos: number;
  descricao: string | null;
};

export type DadosVisaoGeral = {
  atual: Resumo;
  anterior: Resumo;
  /**
   * Variação contra o período anterior. Faturamento, lucro, pedidos e ticket:
   * em % (uma casa). Margem: em pontos percentuais. null quando o anterior é
   * 0 ou não existe (nunca "infinito").
   */
  variacao: Record<ChaveVariacao, number | null>;
  serie: PontoDiario[];
  diagnostico: FraseDiagnostico[];
  resultadoMes: {
    lucroCentavos: number;
    custoFixoCentavos: number;
    gastosAnunciosCentavos: number;
    resultadoCentavos: number;
  };
  /** Gastos com anúncios que tocam o período (para listar e remover na tela). */
  gastosAnuncios: GastoAnuncio[];
  /** Existe algum pedido no banco (decide o estado vazio "Ainda não há vendas"). */
  temPedidos: boolean;
};

const ERRO_GASTOS = "Não foi possível carregar os gastos com anúncios. Tente de novo.";
const ERRO_PEDIDOS = "Não foi possível carregar os pedidos. Tente de novo.";
const CANAIS: Canal[] = ["mercado_livre", "shopee", "loja"];

const umaCasa = (n: number) => Math.round(n * 10) / 10;

/** (atual - anterior) / |anterior| em %; null sem base de comparação. */
export function variacaoPercentual(
  atual: number | null,
  anterior: number | null,
): number | null {
  if (atual === null || anterior === null || anterior === 0) return null;
  return umaCasa(((atual - anterior) / Math.abs(anterior)) * 100);
}

/** Diferença em pontos percentuais (para a margem). */
export function variacaoEmPontos(
  atual: number | null,
  anterior: number | null,
): number | null {
  if (atual === null || anterior === null) return null;
  return umaCasa(atual - anterior);
}

function diasNoMes(dia: string): number {
  const [ano, mes] = dia.split("-").map(Number);
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

/** Custo fixo mensal rateado por dia, mês a mês (um período pode cruzar meses). */
export function custoFixoDoPeriodo(
  mensalCentavos: number | null,
  p: Periodo,
): number {
  if (mensalCentavos === null) return 0;
  let total = 0;
  for (const dia of diasDoPeriodo(p)) total += mensalCentavos / diasNoMes(dia);
  return Math.round(total);
}

/** Gasto rateado pelos dias em comum com o período. */
export function valorDoGastoNoPeriodo(
  g: { inicio: string; fim: string; valorCentavos: number },
  p: Periodo,
): number {
  const inicio = g.inicio > p.inicio ? g.inicio : p.inicio;
  const fim = g.fim < p.fim ? g.fim : p.fim;
  if (inicio > fim) return 0;
  const diasGasto = diasDoPeriodo({ inicio: g.inicio, fim: g.fim }).length;
  const diasComuns = diasDoPeriodo({ inicio, fim }).length;
  return Math.round((g.valorCentavos * diasComuns) / diasGasto);
}

type LinhaGasto = {
  id: string;
  canal: Canal | null;
  inicio: string;
  fim: string;
  valor: number;
  descricao: string | null;
};

async function lerGastos(
  cliente: Awaited<ReturnType<typeof criarClienteServidor>>,
  p: Periodo,
): Promise<GastoAnuncio[]> {
  const linhas = await lerTudo<LinhaGasto>(
    (de, ate) =>
      cliente
        .from("gastos_anuncios")
        .select("id, canal, inicio, fim, valor, descricao")
        .lte("inicio", p.fim)
        .gte("fim", p.inicio)
        .order("inicio")
        .order("id")
        .range(de, ate),
    ERRO_GASTOS,
  );
  return linhas.map((l) => {
    const valorCentavos = reaisParaCentavos(l.valor);
    return {
      id: l.id,
      canal: l.canal,
      inicio: l.inicio,
      fim: l.fim,
      valorCentavos,
      valorNoPeriodoCentavos: valorDoGastoNoPeriodo(
        { inicio: l.inicio, fim: l.fim, valorCentavos },
        p,
      ),
      descricao: l.descricao,
    };
  });
}

async function existeAlgumPedido(
  cliente: Awaited<ReturnType<typeof criarClienteServidor>>,
): Promise<boolean> {
  const { data, error } = await cliente.from("pedidos").select("id").limit(1);
  if (error) falhaDeLeitura(ERRO_PEDIDOS, error);
  return (data?.length ?? 0) > 0;
}

function porCanal(
  lancamentos: Parameters<typeof resumirComMedias>[0],
  p: Periodo,
): Partial<Record<Canal, ResumoComMedias>> {
  const r: Partial<Record<Canal, ResumoComMedias>> = {};
  for (const canal of CANAIS) r[canal] = resumirComMedias(lancamentos, p, canal);
  return r;
}

export async function carregarVisaoGeral(
  periodo: Periodo,
): Promise<DadosVisaoGeral> {
  const cliente = await criarClienteServidor();
  const anteriorP = periodoAnterior(periodo);
  const agora = new Date();

  const [atualCarga, anteriorCarga, config, itensSemVinculo, gastos, temPedidos] =
    await Promise.all([
      carregarLancamentosComAvisos(cliente, periodo, agora),
      carregarLancamentosComAvisos(cliente, anteriorP, agora),
      lerConfiguracoes(),
      listarItensSemVinculo(cliente),
      lerGastos(cliente, periodo),
      existeAlgumPedido(cliente),
    ]);

  const atual = resumir(atualCarga.lancamentos, periodo);
  const anterior = resumir(anteriorCarga.lancamentos, anteriorP);

  const diagnostico = gerarDiagnostico({
    atual,
    anterior,
    porCanalAtual: porCanal(atualCarga.lancamentos, periodo),
    porCanalAnterior: porCanal(anteriorCarga.lancamentos, anteriorP),
    itensSemVinculo: itensSemVinculo.length,
    // Sem consulta de "produto sem venda" ainda: o diagnóstico não inventa.
    produtosParados: [],
    cancelamentosSemProducaoConfirmada:
      atualCarga.avisos.cancelamentosSemProducaoConfirmada,
    pedidosSemFornecedor: atualCarga.avisos.pedidosSemFornecedor,
    estornosSemData: atualCarga.avisos.estornosSemData,
    metas: config.metas,
  });

  const custoFixoCentavos = custoFixoDoPeriodo(
    config.custoFixoMensalCentavos,
    periodo,
  );
  const gastosAnunciosCentavos = gastos.reduce(
    (soma, g) => soma + g.valorNoPeriodoCentavos,
    0,
  );

  return {
    atual,
    anterior,
    variacao: {
      faturamento: variacaoPercentual(
        atual.faturamentoCentavos,
        anterior.faturamentoCentavos,
      ),
      lucro: variacaoPercentual(atual.lucroCentavos, anterior.lucroCentavos),
      margem: variacaoEmPontos(atual.margemPercentual, anterior.margemPercentual),
      pedidos: variacaoPercentual(atual.pedidos, anterior.pedidos),
      ticket: variacaoPercentual(
        atual.ticketMedioCentavos,
        anterior.ticketMedioCentavos,
      ),
    },
    serie: serieDiaria(atualCarga.lancamentos, periodo),
    diagnostico,
    resultadoMes: {
      lucroCentavos: atual.lucroCentavos,
      custoFixoCentavos,
      gastosAnunciosCentavos,
      resultadoCentavos:
        atual.lucroCentavos - custoFixoCentavos - gastosAnunciosCentavos,
    },
    gastosAnuncios: gastos,
    temPedidos,
  };
}

