// Dados da tela de Vendas: lista filtrada, fila de itens sem vínculo e o
// detalhe com a conta do lucro linha a linha. Quem chama deve ter passado por
// exigirMembro() (o RLS é a barreira no banco). Dinheiro em centavos inteiros;
// erro de leitura nunca vira lista vazia.
import "server-only";
import { z } from "zod";
import { listarProdutosComVariacoes } from "@/lib/catalogo/repositorio";
import { falhaDeLeitura, lerPorLotes, lerTudo } from "@/lib/db/leitura";
import {
  carregarPedidosParaLucro,
  horasDesde,
  lerConfigDoLucro,
  STATUS_COM_VENDA,
} from "@/lib/lucro/carregar";
import {
  lancamentosDoPedido,
  type Lancamento,
  type PedidoParaLucro,
} from "@/lib/lucro/calculo";
import { diaBR, somarDias, type Periodo } from "@/lib/lucro/datas";
import { resolverPeriodo, type PresetPeriodo } from "@/lib/painel/periodo";
import {
  listarItensSemVinculo,
  type ItemSemVinculo,
} from "@/lib/pedidos/repositorio";
import type { Canal, StatusPedido } from "@/lib/pedidos/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export const POR_PAGINA = 20;

const ERRO_PEDIDOS = "Não foi possível carregar os pedidos. Tente de novo.";

const CANAIS: readonly Canal[] = ["mercado_livre", "shopee", "loja"];
const STATUS: readonly StatusPedido[] = [
  "pendente",
  "pago",
  "enviado",
  "entregue",
  "cancelado",
  "devolvido",
  "em_reclamacao",
];

export type LinhaVenda = {
  id: string;
  canal: Canal;
  idExterno: string;
  /** ISO. */
  dataVenda: string;
  status: StatusPedido;
  /** Receita já sem o desconto do vendedor. */
  receitaCentavos: number;
  /** Lucro do pedido inteiro (venda + estorno, se houver). null = desconhecido. */
  lucroCentavos: number | null;
  custoIncompleto: boolean;
  /** Taxa ou frete do canal foram estimados, não confirmados. */
  estimado: boolean;
  /** Status do pedido no fornecedor; null = sem pedido no fornecedor. */
  statusFornecedor: string | null;
  /** Horas desde a venda; só vem preenchido acima de horas_alerta_sem_fornecedor. */
  horasSemFornecedor: number | null;
};

export type FiltrosVendas = {
  canal?: Canal;
  status?: StatusPedido;
  periodo: Periodo;
  /** Começa em 1. */
  pagina: number;
};

type ParamsUrl = Record<string, string | string[] | undefined>;

const primeiro = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Lê `canal`, `status`, `periodo` e `pagina` da URL; o que for inválido vira o padrão. */
export function filtrosDaUrl(
  sp: ParamsUrl,
  hoje: Date = new Date(),
): FiltrosVendas & { preset: PresetPeriodo } {
  const canal = primeiro(sp.canal);
  const status = primeiro(sp.status);
  const pagina = primeiro(sp.pagina);
  const numero = pagina !== undefined && /^\d{1,6}$/.test(pagina) ? Number(pagina) : 1;
  return {
    canal: CANAIS.find((c) => c === canal),
    status: STATUS.find((s) => s === status),
    ...resolverPeriodo(sp.periodo, hoje),
    pagina: numero >= 1 ? numero : 1,
  };
}

type Cliente = Awaited<ReturnType<typeof criarClienteServidor>>;

type LinhaDaLista = {
  id: string;
  canal: Canal;
  id_externo: string;
  status: StatusPedido;
  data_venda: string;
  cancelado_em: string | null;
  devolvido_em: string | null;
};

type LigacaoAtiva = { pedido_id: string; status: string };

async function lerLigacoesAtivas(
  cliente: Cliente,
  ids: string[],
): Promise<Map<string, string>> {
  const ligacoes = await lerPorLotes<LigacaoAtiva>(
    ids,
    (lote, de, ate) =>
      cliente
        .from("pedidos_fornecedor")
        .select("pedido_id, status")
        .eq("ativo", true)
        .in("pedido_id", lote)
        .order("id")
        .range(de, ate),
    ERRO_PEDIDOS,
  );
  return new Map(ligacoes.map((l) => [l.pedido_id, l.status]));
}

/** Horas sem pedido no fornecedor, só se já passou do limite do alerta. */
function horasSemFornecedor(
  p: Pick<PedidoParaLucro, "status" | "dataVenda">,
  temLigacao: boolean,
  limiteHoras: number,
  agora: Date,
): number | null {
  if (temLigacao || !STATUS_COM_VENDA.has(p.status)) return null;
  const horas = (agora.getTime() - Date.parse(p.dataVenda)) / 3_600_000;
  return horas > limiteHoras ? horasDesde(p.dataVenda, agora) : null;
}

const soma = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

function lucroTotal(lancamentos: Lancamento[]): number | null {
  if (lancamentos.length === 0 || lancamentos.some((l) => l.custoIncompleto)) {
    return null;
  }
  return soma(lancamentos.map((l) => l.lucroCentavos));
}

export async function listarVendas(
  f: FiltrosVendas,
): Promise<{ linhas: LinhaVenda[]; total: number }> {
  const cliente = await criarClienteServidor();
  const agora = new Date();
  const { imposto, horasAlertaSemFornecedor } = await lerConfigDoLucro(cliente);

  // Janela de um dia a mais de cada lado por causa do fuso; o corte final é
  // pelo dia de São Paulo.
  const de = `${somarDias(f.periodo.inicio, -1)}T00:00:00.000Z`;
  const ate = `${somarDias(f.periodo.fim, 2)}T00:00:00.000Z`;
  // Com filtro cancelado/devolvido, o pedido também vale se o cancelamento ou
  // a devolução caiu no período, mesmo que a venda tenha sido antes.
  const porEstorno = f.status === "cancelado" || f.status === "devolvido";
  const naJanela = (coluna: string) => `and(${coluna}.gte.${de},${coluna}.lt.${ate})`;
  const todos = await lerTudo<LinhaDaLista>((a, b) => {
    let q = cliente
      .from("pedidos")
      .select("id, canal, id_externo, status, data_venda, cancelado_em, devolvido_em");
    q = porEstorno
      ? q.or(
          [
            naJanela("data_venda"),
            naJanela(f.status === "cancelado" ? "cancelado_em" : "devolvido_em"),
          ].join(","),
        )
      : q.gte("data_venda", de).lt("data_venda", ate);
    if (f.canal) q = q.eq("canal", f.canal);
    if (f.status) q = q.eq("status", f.status);
    return q.order("id").range(a, b);
  }, ERRO_PEDIDOS);

  const noPeriodo = (iso: string | null) => {
    if (!iso) return false;
    const dia = diaBR(iso);
    return dia >= f.periodo.inicio && dia <= f.periodo.fim;
  };
  const doPeriodo = todos
    .filter(
      (x) =>
        noPeriodo(x.data_venda) ||
        (porEstorno &&
          noPeriodo(f.status === "cancelado" ? x.cancelado_em : x.devolvido_em)),
    )
    .sort(
      (a, b) =>
        Date.parse(b.data_venda) - Date.parse(a.data_venda) ||
        a.id.localeCompare(b.id),
    );
  const pagina = Math.max(1, Math.trunc(f.pagina));
  const daPagina = doPeriodo.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  if (daPagina.length === 0) return { linhas: [], total: doPeriodo.length };

  const ids = daPagina.map((x) => x.id);
  const [{ pedidos }, ligacoes] = await Promise.all([
    carregarPedidosParaLucro(cliente, ids),
    lerLigacoesAtivas(cliente, ids),
  ]);
  const paraLucro = new Map(pedidos.map((p) => [p.id, p]));

  const linhas = daPagina.map((x): LinhaVenda => {
    const p = paraLucro.get(x.id);
    if (!p) falhaDeLeitura(ERRO_PEDIDOS, { code: "SEM_PEDIDO", message: "pedido sumiu" });
    const lancamentos = lancamentosDoPedido(p, imposto);
    return {
      id: x.id,
      canal: x.canal,
      idExterno: x.id_externo,
      dataVenda: x.data_venda,
      status: x.status,
      receitaCentavos: Math.max(0, p.receitaCentavos - p.descontoCentavos),
      lucroCentavos: lucroTotal(lancamentos),
      custoIncompleto: lancamentos.some((l) => l.custoIncompleto),
      estimado: p.estimado,
      statusFornecedor: ligacoes.get(x.id) ?? null,
      horasSemFornecedor: horasSemFornecedor(
        p,
        ligacoes.has(x.id),
        horasAlertaSemFornecedor,
        agora,
      ),
    };
  });
  return { linhas, total: doPeriodo.length };
}

// ---------------------------------------------------------------------------
// Fila "itens sem vínculo"
// ---------------------------------------------------------------------------

export type OpcaoVariacao = { id: string; rotulo: string; sku: string };

/** Itens vendidos sem ligação com o catálogo e as variações ativas para escolher. */
export async function carregarFilaSemVinculo(): Promise<{
  itens: ItemSemVinculo[];
  variacoes: OpcaoVariacao[];
}> {
  const cliente = await criarClienteServidor();
  const [itens, produtos] = await Promise.all([
    listarItensSemVinculo(cliente),
    listarProdutosComVariacoes(),
  ]);
  const variacoes = produtos
    .filter((p) => p.ativo)
    .flatMap((p) =>
      p.variacoes
        .filter((v) => v.ativo)
        .map((v) => ({
          id: v.id,
          rotulo: `${p.estampa} · ${p.peca} · ${v.cor} · ${v.tamanho}`,
          sku: v.sku,
        })),
    );
  return { itens, variacoes };
}

// ---------------------------------------------------------------------------
// Detalhe da venda: a conta do lucro (fórmula 5.6), linha a linha
// ---------------------------------------------------------------------------

export type LinhaConta = {
  id: "receita" | "taxa_canal" | "frete_vendedor" | "custo_fornecedor" | "imposto";
  rotulo: string;
  /** Efeito no lucro, com sinal: receita positiva, descontos negativos. A soma das linhas é o lucro. */
  efeitoCentavos: number;
};

export type ContaDoLancamento = {
  tipo: "venda" | "estorno";
  /** Dia (YYYY-MM-DD, São Paulo) a que o lançamento pertence. */
  dia: string;
  motivoEstorno: "cancelado" | "devolvido" | null;
  /** Estorno sem data de cancelamento/devolução: caiu no dia da venda. */
  estornoSemData: boolean;
  linhas: LinhaConta[];
  lucroCentavos: number;
  custoIncompleto: boolean;
};

export type ItemDoDetalhe = {
  titulo: string;
  chaveExterna: string;
  quantidade: number;
  precoUnitarioCentavos: number;
  /** null = item sem vínculo com o catálogo. */
  variacaoId: string | null;
  /** null = sem custo cadastrado. */
  custoUnitarioCentavos: number | null;
};

export type DetalheVenda = {
  id: string;
  canal: Canal;
  idExterno: string;
  dataVenda: string;
  status: StatusPedido;
  estimado: boolean;
  descontoCentavos: number;
  impostoPercentual: number;
  statusFornecedor: string | null;
  horasSemFornecedor: number | null;
  custoIncompleto: boolean;
  itens: ItemDoDetalhe[];
  /** Vazio quando o pedido não entra no lucro (pendente, cancelado sem produção). */
  contas: ContaDoLancamento[];
  lucroTotalCentavos: number | null;
  /** Frases para a tela explicar o que está faltando ou foi estimado. */
  avisos: string[];
};

function conta(l: Lancamento): ContaDoLancamento {
  return {
    tipo: l.tipo,
    dia: l.dia,
    motivoEstorno: l.motivoEstorno,
    estornoSemData: l.estornoSemData,
    linhas: [
      { id: "receita", rotulo: "Receita (já sem o desconto do vendedor)", efeitoCentavos: l.receitaCentavos },
      { id: "taxa_canal", rotulo: "Taxa do canal", efeitoCentavos: -l.taxaCanalCentavos },
      { id: "frete_vendedor", rotulo: "Frete pago pelo vendedor", efeitoCentavos: -l.freteVendedorCentavos },
      { id: "custo_fornecedor", rotulo: "Custo do fornecedor (com o frete dele)", efeitoCentavos: -l.custoFornecedorCentavos },
      { id: "imposto", rotulo: "Imposto", efeitoCentavos: -l.impostoCentavos },
    ].map((x) => ({ ...x, efeitoCentavos: x.efeitoCentavos === 0 ? 0 : x.efeitoCentavos })) as LinhaConta[],
    lucroCentavos: l.lucroCentavos,
    custoIncompleto: l.custoIncompleto,
  };
}

function avisosDoPedido(
  d: Pick<DetalheVenda, "status" | "estimado" | "custoIncompleto" | "horasSemFornecedor" | "contas">,
  produzido: boolean | null,
): string[] {
  const avisos: string[] = [];
  if (d.status === "pendente") {
    avisos.push("O pedido ainda não foi pago: ele não entra no lucro.");
  }
  if (
    (d.status === "cancelado" || d.status === "devolvido") &&
    produzido !== true
  ) {
    avisos.push(
      "Cancelado ou devolvido sem confirmação de que foi produzido: nada foi lançado no lucro. Confira na Montink.",
    );
  }
  if (d.custoIncompleto) {
    avisos.push(
      "Falta custo cadastrado para algum item: o lucro deste pedido fica de fora dos totais até o custo ser informado.",
    );
  }
  if (d.estimado) {
    avisos.push("Taxa ou frete do canal foram estimados: o valor pode mudar quando o canal confirmar.");
  }
  if (d.contas.some((c) => c.estornoSemData)) {
    avisos.push("O estorno não tem data de cancelamento ou devolução: o prejuízo foi lançado no dia da venda.");
  }
  if (d.horasSemFornecedor !== null) {
    avisos.push(`Sem pedido no fornecedor há ${d.horasSemFornecedor} horas: confira se a produção foi pedida.`);
  }
  return avisos;
}

/** null se o ID não for um UUID ou o pedido não existir. */
export async function carregarDetalheVenda(
  id: string,
): Promise<DetalheVenda | null> {
  if (!z.uuid().safeParse(id).success) return null;

  const cliente = await criarClienteServidor();
  const agora = new Date();
  const { imposto, horasAlertaSemFornecedor } = await lerConfigDoLucro(cliente);

  const { data: base, error } = await cliente
    .from("pedidos")
    .select("id, id_externo")
    .eq("id", id)
    .maybeSingle();
  if (error) falhaDeLeitura(ERRO_PEDIDOS, error);
  if (!base) return null;

  const [{ pedidos, itens }, ligacoes] = await Promise.all([
    carregarPedidosParaLucro(cliente, [id]),
    lerLigacoesAtivas(cliente, [id]),
  ]);
  const p = pedidos[0];
  if (!p) return null;

  const lancamentos = lancamentosDoPedido(p, imposto);
  const contas = lancamentos.map(conta);
  const custoIncompleto = lancamentos.some((l) => l.custoIncompleto);
  const textos = itens.get(id) ?? [];
  const parcial = {
    status: p.status,
    estimado: p.estimado,
    custoIncompleto,
    horasSemFornecedor: horasSemFornecedor(p, ligacoes.has(id), horasAlertaSemFornecedor, agora),
    contas,
  };

  return {
    id: p.id,
    canal: p.canal,
    idExterno: base.id_externo,
    dataVenda: p.dataVenda,
    status: p.status,
    estimado: p.estimado,
    descontoCentavos: p.descontoCentavos,
    impostoPercentual: imposto,
    statusFornecedor: ligacoes.get(id) ?? null,
    horasSemFornecedor: parcial.horasSemFornecedor,
    custoIncompleto,
    itens: p.itens.map((i, n) => ({
      titulo: textos[n]?.titulo || "Item sem título",
      chaveExterna: textos[n]?.chaveExterna ?? "",
      quantidade: i.quantidade,
      precoUnitarioCentavos: i.precoUnitarioCentavos,
      variacaoId: i.variacaoId,
      custoUnitarioCentavos: i.custoUnitarioCentavos,
    })),
    contas,
    lucroTotalCentavos: lucroTotal(lancamentos),
    avisos: avisosDoPedido(parcial, p.produzido),
  };
}

