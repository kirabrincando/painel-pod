// Leitura dos pedidos do período e montagem dos lançamentos. Quem chama deve
// ter passado por exigirMembro() (o RLS é a barreira no banco). Erro de leitura
// nunca vira lista vazia: lança com mensagem simples.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { reaisParaCentavos } from "@/lib/catalogo/dinheiro";
import { lerPorLotes, lerTudo } from "@/lib/db/leitura";
import type { Database } from "@/lib/db/tipos";
import {
  lancamentosDoPedido,
  type Lancamento,
  type PedidoParaLucro,
} from "@/lib/lucro/calculo";
import {
  custoNaData,
  diaBR,
  somarDias,
  type CustoHistorico,
  type Periodo,
} from "@/lib/lucro/datas";
import type { Canal, StatusPedido } from "@/lib/pedidos/tipos";

type Cliente = SupabaseClient<Database>;

const ERRO_PEDIDOS = "Não foi possível carregar os pedidos. Tente de novo.";
const ERRO_CUSTOS = "Não foi possível carregar os custos. Tente de novo.";
const ERRO_CONFIG = "Não foi possível carregar as configurações. Tente de novo.";
const ERRO_SEM_IMPOSTO =
  "O imposto não está configurado. Informe o imposto em Configurações para calcular o lucro.";

/** Fornecedor usado quando o pedido ainda não tem ligação (decisão 5 do plano). */
const FORNECEDOR_PADRAO = "montink";

type LinhaPedido = {
  id: string;
  canal: string;
  status: string;
  data_venda: string;
  cancelado_em: string | null;
  devolvido_em: string | null;
  receita: number;
  desconto: number;
  taxa_canal: number;
  frete_vendedor: number;
  taxa_estimada: boolean;
  frete_estimado: boolean;
};
type LinhaItem = {
  pedido_id: string;
  variacao_id: string | null;
  quantidade: number;
  preco_unitario: number;
  /** Só para a tela de detalhe; o cálculo não usa. */
  titulo?: string;
  chave_externa?: string;
};
type LinhaLigacao = {
  pedido_id: string;
  fornecedor_id: string;
  status: string;
  custo_real: number | null;
  frete_fornecedor: number | null;
  produzido_em: string | null;
};
type LinhaCusto = {
  variacao_id: string;
  fornecedor_id: string;
  custo: number;
  vigente_desde: string;
};
type LinhaVariacao = { id: string; produto_id: string };

const STATUS_PRODUZINDO = new Set(["produzindo", "enviado", "entregue"]);

/** Une as linhas lidas do banco em pedidos prontos para o cálculo. */
export function montarPedidosParaLucro(d: {
  pedidos: LinhaPedido[];
  itens: LinhaItem[];
  ligacoes: LinhaLigacao[];
  custos: LinhaCusto[];
  variacoes: LinhaVariacao[];
  fornecedorPadraoId: string | null;
}): PedidoParaLucro[] {
  const produtoDaVariacao = new Map(d.variacoes.map((v) => [v.id, v.produto_id]));
  const ligacaoDoPedido = new Map(d.ligacoes.map((l) => [l.pedido_id, l]));

  const itensDoPedido = new Map<string, LinhaItem[]>();
  for (const item of d.itens) {
    const lista = itensDoPedido.get(item.pedido_id);
    if (lista) lista.push(item);
    else itensDoPedido.set(item.pedido_id, [item]);
  }

  const historicoDaVariacao = new Map<string, CustoHistorico[]>();
  for (const c of d.custos) {
    const entrada: CustoHistorico = {
      fornecedorId: c.fornecedor_id,
      centavos: reaisParaCentavos(c.custo),
      vigenteDesde: c.vigente_desde,
    };
    const lista = historicoDaVariacao.get(c.variacao_id);
    if (lista) lista.push(entrada);
    else historicoDaVariacao.set(c.variacao_id, [entrada]);
  }

  return d.pedidos.map((pedido) => {
    const ligacao = ligacaoDoPedido.get(pedido.id);
    const fornecedorId = ligacao?.fornecedor_id ?? d.fornecedorPadraoId;

    return {
      id: pedido.id,
      canal: pedido.canal as Canal,
      status: pedido.status as StatusPedido,
      dataVenda: pedido.data_venda,
      canceladoEm: pedido.cancelado_em,
      devolvidoEm: pedido.devolvido_em,
      receitaCentavos: reaisParaCentavos(pedido.receita),
      descontoCentavos: reaisParaCentavos(pedido.desconto),
      taxaCanalCentavos: reaisParaCentavos(pedido.taxa_canal),
      freteVendedorCentavos: reaisParaCentavos(pedido.frete_vendedor),
      estimado: pedido.taxa_estimada || pedido.frete_estimado,
      produzido: ligacao
        ? STATUS_PRODUZINDO.has(ligacao.status) || ligacao.produzido_em !== null
        : null,
      custoRealCentavos:
        ligacao?.custo_real == null ? null : reaisParaCentavos(ligacao.custo_real),
      freteFornecedorCentavos:
        ligacao?.frete_fornecedor == null
          ? null
          : reaisParaCentavos(ligacao.frete_fornecedor),
      itens: (itensDoPedido.get(pedido.id) ?? []).map((item) => ({
        variacaoId: item.variacao_id,
        produtoId: item.variacao_id
          ? (produtoDaVariacao.get(item.variacao_id) ?? null)
          : null,
        quantidade: item.quantidade,
        precoUnitarioCentavos: reaisParaCentavos(item.preco_unitario),
        custoUnitarioCentavos:
          item.variacao_id && fornecedorId
            ? custoNaData(
                historicoDaVariacao.get(item.variacao_id) ?? [],
                fornecedorId,
                pedido.data_venda,
              )
            : null,
      })),
    };
  });
}

/** Janela padrão (decisão 14 do plano) quando a configuração falta ou é inválida. */
export const HORAS_ALERTA_PADRAO = 48;

/** Imposto e janela do alerta "sem fornecedor", lidos de `configuracoes` numa consulta só. */
export async function lerConfigDoLucro(
  cliente: Cliente,
): Promise<{ imposto: number; horasAlertaSemFornecedor: number }> {
  const linhas = await lerTudo<{ chave: string; valor: unknown }>(
    (de, ate) =>
      cliente
        .from("configuracoes")
        .select("chave, valor")
        .in("chave", ["imposto_percentual", "horas_alerta_sem_fornecedor"])
        .order("chave")
        .range(de, ate),
    ERRO_CONFIG,
  );
  const valorDe = (chave: string) => linhas.find((l) => l.chave === chave)?.valor;
  const imposto = valorDe("imposto_percentual");
  if (typeof imposto !== "number" || !(imposto >= 0 && imposto <= 100)) {
    throw new Error(ERRO_SEM_IMPOSTO);
  }
  const horas = valorDe("horas_alerta_sem_fornecedor");
  return {
    imposto,
    horasAlertaSemFornecedor:
      typeof horas === "number" && Number.isFinite(horas) && horas > 0
        ? horas
        : HORAS_ALERTA_PADRAO,
  };
}

async function lerFornecedorPadrao(cliente: Cliente): Promise<string | null> {
  const linhas = await lerTudo<{ id: string }>(
    (de, ate) =>
      cliente
        .from("fornecedores")
        .select("id")
        .eq("slug", FORNECEDOR_PADRAO)
        .order("id")
        .range(de, ate),
    ERRO_CUSTOS,
  );
  return linhas[0]?.id ?? null;
}

export type AvisosDoPeriodo = {
  /** Cancelados/devolvidos no período sem ligação com o fornecedor. */
  cancelamentosSemProducaoConfirmada: number;
  /** Pedidos vendidos no período (já pagos) sem ligação com o fornecedor. */
  pedidosSemFornecedor: number;
  /** Estornos do período sem data de cancelamento/devolução. */
  estornosSemData: number;
};

export const STATUS_COM_VENDA = new Set<StatusPedido>([
  "pago",
  "enviado",
  "entregue",
  "em_reclamacao",
]);

const MS_HORA = 3_600_000;

/** Horas inteiras desde a venda (arredondadas para baixo); nunca negativo. */
export function horasDesde(dataIso: string, agora: Date): number {
  return Math.max(0, Math.floor((agora.getTime() - Date.parse(dataIso)) / MS_HORA));
}

/**
 * Contadores que o diagnóstico precisa para não esconder o que o cálculo ignora.
 * Pedido sem fornecedor só entra depois da janela de horas (padrão 48 h):
 * pedido de minutos atrás ainda não é problema.
 */
export function contarAvisos(
  pedidos: PedidoParaLucro[],
  p: Periodo,
  opcoes: { agora?: Date; horasAlertaSemFornecedor?: number } = {},
): AvisosDoPeriodo {
  const agora = opcoes.agora ?? new Date();
  const limiteHoras = opcoes.horasAlertaSemFornecedor ?? HORAS_ALERTA_PADRAO;
  const noPeriodo = (iso: string) => {
    const dia = diaBR(iso);
    return dia >= p.inicio && dia <= p.fim;
  };
  const avisos: AvisosDoPeriodo = {
    cancelamentosSemProducaoConfirmada: 0,
    pedidosSemFornecedor: 0,
    estornosSemData: 0,
  };
  for (const x of pedidos) {
    const encerrado = x.status === "cancelado" || x.status === "devolvido";
    if (encerrado) {
      const data = x.status === "cancelado" ? x.canceladoEm : x.devolvidoEm;
      if (!noPeriodo(data ?? x.dataVenda)) continue;
      if (x.produzido === null) avisos.cancelamentosSemProducaoConfirmada += 1;
      if (x.produzido === true && data === null) avisos.estornosSemData += 1;
    } else if (
      STATUS_COM_VENDA.has(x.status) &&
      x.produzido === null &&
      noPeriodo(x.dataVenda) &&
      (agora.getTime() - Date.parse(x.dataVenda)) / MS_HORA > limiteHoras
    ) {
      avisos.pedidosSemFornecedor += 1;
    }
  }
  return avisos;
}

/**
 * Lançamentos do período: pedidos com venda, cancelamento ou devolução nele
 * (a leitura pega um dia a mais de cada lado por causa do fuso; o filtro final
 * é pelo dia de São Paulo). O imposto vem de `configuracoes`.
 */
export async function carregarLancamentos(
  cliente: Cliente,
  p: Periodo,
): Promise<Lancamento[]> {
  return (await carregarLancamentosComAvisos(cliente, p)).lancamentos;
}

/** Como carregarLancamentos, mais os contadores de aviso do período. */
export async function carregarLancamentosComAvisos(
  cliente: Cliente,
  p: Periodo,
  agora: Date = new Date(),
): Promise<{ lancamentos: Lancamento[]; avisos: AvisosDoPeriodo }> {
  const vazio: AvisosDoPeriodo = {
    cancelamentosSemProducaoConfirmada: 0,
    pedidosSemFornecedor: 0,
    estornosSemData: 0,
  };
  const { imposto, horasAlertaSemFornecedor } = await lerConfigDoLucro(cliente);

  const de = `${somarDias(p.inicio, -1)}T00:00:00.000Z`;
  const ate = `${somarDias(p.fim, 2)}T00:00:00.000Z`;
  const naJanela = (coluna: string) =>
    `and(${coluna}.gte.${de},${coluna}.lt.${ate})`;

  const pedidos = await lerTudo<LinhaPedido>(
    (a, b) =>
      cliente
        .from("pedidos")
        .select(COLUNAS_PEDIDO)
        .or(
          [
            naJanela("data_venda"),
            naJanela("cancelado_em"),
            naJanela("devolvido_em"),
          ].join(","),
        )
        .order("id")
        .range(a, b),
    ERRO_PEDIDOS,
  );
  if (pedidos.length === 0) return { lancamentos: [], avisos: vazio };
  const paraLucro = await montarDosPedidos(cliente, pedidos);
  return {
    lancamentos: paraLucro
      .flatMap((pedido) => lancamentosDoPedido(pedido, imposto))
      .filter((l) => l.dia >= p.inicio && l.dia <= p.fim),
    avisos: contarAvisos(paraLucro, p, { agora, horasAlertaSemFornecedor }),
  };
}

const COLUNAS_PEDIDO =
  "id, canal, status, data_venda, cancelado_em, devolvido_em, receita, desconto, taxa_canal, frete_vendedor, taxa_estimada, frete_estimado";

/** Pedidos (e itens, ligações e custos) pelos IDs, prontos para o cálculo. */
export async function carregarPedidosParaLucro(
  cliente: Cliente,
  ids: string[],
): Promise<{
  pedidos: PedidoParaLucro[];
  itens: Map<string, { titulo: string; chaveExterna: string }[]>;
}> {
  const linhas = await lerPorLotes<LinhaPedido>(
    ids,
    (lote, a, b) =>
      cliente
        .from("pedidos")
        .select(COLUNAS_PEDIDO)
        .in("id", lote)
        .order("id")
        .range(a, b),
    ERRO_PEDIDOS,
  );
  const itensBrutos: LinhaItem[] = [];
  const pedidos = await montarDosPedidos(cliente, linhas, itensBrutos);
  const itens = new Map<string, { titulo: string; chaveExterna: string }[]>();
  for (const i of itensBrutos) {
    const lista = itens.get(i.pedido_id) ?? [];
    lista.push({ titulo: i.titulo ?? "", chaveExterna: i.chave_externa ?? "" });
    itens.set(i.pedido_id, lista);
  }
  return { pedidos, itens };
}

async function montarDosPedidos(
  cliente: Cliente,
  pedidos: LinhaPedido[],
  itensDestino?: LinhaItem[],
): Promise<PedidoParaLucro[]> {
  const fornecedorPadraoId = await lerFornecedorPadrao(cliente);
  const pedidoIds = pedidos.map((x) => x.id);

  const [itens, ligacoes] = await Promise.all([
    lerPorLotes<LinhaItem>(
      pedidoIds,
      (lote, a, b) =>
        cliente
          .from("itens_pedido")
          .select("pedido_id, variacao_id, quantidade, preco_unitario, titulo, chave_externa")
          .in("pedido_id", lote)
          .order("id")
          .range(a, b),
      ERRO_PEDIDOS,
    ),
    lerPorLotes<LinhaLigacao>(
      pedidoIds,
      (lote, a, b) =>
        cliente
          .from("pedidos_fornecedor")
          .select(
            "pedido_id, fornecedor_id, status, custo_real, frete_fornecedor, produzido_em",
          )
          .eq("ativo", true)
          .in("pedido_id", lote)
          .order("id")
          .range(a, b),
      ERRO_PEDIDOS,
    ),
  ]);

  const variacaoIds = [
    ...new Set(itens.map((i) => i.variacao_id).filter((v): v is string => !!v)),
  ];
  const [variacoes, custos] = await Promise.all([
    lerPorLotes<LinhaVariacao>(
      variacaoIds,
      (lote, a, b) =>
        cliente
          .from("variacoes")
          .select("id, produto_id")
          .in("id", lote)
          .order("id")
          .range(a, b),
      ERRO_CUSTOS,
    ),
    lerPorLotes<LinhaCusto>(
      variacaoIds,
      (lote, a, b) =>
        cliente
          .from("custos_fornecedor")
          .select("variacao_id, fornecedor_id, custo, vigente_desde")
          .in("variacao_id", lote)
          .order("id")
          .range(a, b),
      ERRO_CUSTOS,
    ),
  ]);

  itensDestino?.push(...itens);
  return montarPedidosParaLucro({
    pedidos,
    itens,
    ligacoes,
    custos,
    variacoes,
    fornecedorPadraoId,
  });
}
