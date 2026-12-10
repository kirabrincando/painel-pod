// Diagnóstico em frases: o painel diz o que mudou e o que precisa de atenção,
// em vez de só mostrar números. Só afirma o que os dados mostram (por
// exemplo, só aponta a taxa como causa se ela de fato subiu).
import type { Configuracoes } from "@/lib/configuracoes/configuracoes";
import type { Resumo } from "@/lib/lucro/resumo";
import type { Canal } from "@/lib/pedidos/tipos";

export type FraseDiagnostico = {
  /** Estável entre chamadas: a tela usa para chave e para dispensar. */
  id: string;
  nivel: "info" | "alerta" | "perigo";
  texto: string;
};

type ResumoDoCanal = Resumo & {
  taxaMediaPercentual: number | null;
  custoMedioPercentual: number | null;
};

export type EntradaDiagnostico = {
  atual: Resumo;
  anterior: Resumo;
  porCanalAtual: Partial<Record<Canal, ResumoDoCanal>>;
  porCanalAnterior: Partial<Record<Canal, ResumoDoCanal>>;
  itensSemVinculo: number;
  produtosParados: { nome: string; dias: number }[];
  cancelamentosSemProducaoConfirmada: number;
  pedidosSemFornecedor: number;
  metas: Configuracoes["metas"];
  /** Estornos sem data de cancelamento/devolução (caíram no dia da venda). */
  estornosSemData?: number;
};

/** Queda de margem (em pontos percentuais) que merece uma frase. */
const QUEDA_MINIMA_PONTOS = 3;
/** Variação de taxa/custo (em pontos) para apontar como causa. */
const ALTA_MINIMA_PONTOS = 0.5;
const LIMITE_CANCELAMENTO = 5;
const LIMITE_CANCELAMENTO_PERIGO = 15;

const NOME_DO_CANAL: Record<Canal, { com: string; id: string }> = {
  mercado_livre: { com: "no Mercado Livre", id: "mercado_livre" },
  shopee: { com: "na Shopee", id: "shopee" },
  loja: { com: "na loja", id: "loja" },
};

const ORDEM_NIVEL = { perigo: 0, alerta: 1, info: 2 } as const;

/** 22 -> "22"; 22.46 -> "22,5" (uma casa, sem ",0" sobrando). */
function pct(n: number): string {
  return (Math.round(n * 10) / 10).toString().replace(".", ",");
}

function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`;
}

function slug(texto: string): string {
  return (
    texto
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "sem-nome"
  );
}

function fraseDeMargemPorCanal(e: EntradaDiagnostico): FraseDiagnostico[] {
  const frases: FraseDiagnostico[] = [];
  for (const canal of Object.keys(NOME_DO_CANAL) as Canal[]) {
    const atual = e.porCanalAtual[canal];
    const anterior = e.porCanalAnterior[canal];
    if (!atual || !anterior) continue;
    const antes = anterior.margemPercentual;
    const agora = atual.margemPercentual;
    if (antes === null || agora === null) continue;
    if (antes - agora < QUEDA_MINIMA_PONTOS) continue;

    const causas: string[] = [];
    if (
      atual.taxaMediaPercentual !== null &&
      anterior.taxaMediaPercentual !== null &&
      atual.taxaMediaPercentual - anterior.taxaMediaPercentual >=
        ALTA_MINIMA_PONTOS
    ) {
      causas.push(
        `a taxa média subiu de ${pct(anterior.taxaMediaPercentual)}% para ${pct(atual.taxaMediaPercentual)}%`,
      );
    }
    if (
      atual.custoMedioPercentual !== null &&
      anterior.custoMedioPercentual !== null &&
      atual.custoMedioPercentual - anterior.custoMedioPercentual >=
        ALTA_MINIMA_PONTOS
    ) {
      causas.push(
        `o custo médio subiu de ${pct(anterior.custoMedioPercentual)}% para ${pct(atual.custoMedioPercentual)}%`,
      );
    }

    frases.push({
      id: `margem-caiu-${NOME_DO_CANAL[canal].id}`,
      nivel: agora < 0 ? "perigo" : "alerta",
      texto:
        `A margem ${NOME_DO_CANAL[canal].com} caiu de ${pct(antes)}% para ${pct(agora)}%` +
        (causas.length ? `: ${causas.join(" e ")}.` : "."),
    });
  }
  return frases;
}

export function gerarDiagnostico(e: EntradaDiagnostico): FraseDiagnostico[] {
  const frases: FraseDiagnostico[] = [];

  if (e.atual.lucroCentavos < 0) {
    frases.push({
      id: "lucro-negativo",
      nivel: "perigo",
      texto: "O lucro do período está negativo: vocês estão perdendo dinheiro nas vendas.",
    });
  }

  frases.push(...fraseDeMargemPorCanal(e));

  const meta = e.metas.margemPercentual;
  if (
    meta !== null &&
    e.atual.margemPercentual !== null &&
    e.atual.margemPercentual < meta
  ) {
    frases.push({
      id: "margem-abaixo-da-meta",
      nivel: "alerta",
      texto: `A margem do período é ${pct(e.atual.margemPercentual)}%, abaixo da meta de ${pct(meta)}%.`,
    });
  }

  if (e.atual.pedidosCustoIncompleto > 0) {
    frases.push({
      id: "pedidos-sem-custo",
      nivel: "alerta",
      texto: `${plural(e.atual.pedidosCustoIncompleto, "pedido sem custo cadastrado", "pedidos sem custo cadastrado")}: ficam fora do lucro até o custo ser informado.`,
    });
  }

  if (e.itensSemVinculo > 0) {
    frases.push({
      id: "itens-sem-vinculo",
      nivel: "alerta",
      texto: `${plural(e.itensSemVinculo, "item vendido sem vínculo", "itens vendidos sem vínculo")} com o catálogo: o custo deles não entra na conta.`,
    });
  }

  if (e.pedidosSemFornecedor > 0) {
    frases.push({
      id: "pedidos-sem-fornecedor",
      nivel: "alerta",
      texto: `${plural(e.pedidosSemFornecedor, "pedido sem pedido no fornecedor", "pedidos sem pedido no fornecedor")}: confira se a produção foi pedida.`,
    });
  }

  if (e.cancelamentosSemProducaoConfirmada > 0) {
    frases.push({
      id: "cancelamentos-sem-producao",
      nivel: "alerta",
      texto: `${plural(e.cancelamentosSemProducaoConfirmada, "cancelamento sem confirmação de produção", "cancelamentos sem confirmação de produção")}: confira na Montink.`,
    });
  }

  if ((e.estornosSemData ?? 0) > 0) {
    const n = e.estornosSemData ?? 0;
    frases.push({
      id: "estornos-sem-data",
      nivel: "alerta",
      texto: `${plural(n, "estorno sem data", "estornos sem data")} de cancelamento ou devolução: o prejuízo foi lançado no dia da venda.`,
    });
  }

  if (e.atual.pedidos > 0) {
    const taxa =
      ((e.atual.cancelados + e.atual.devolvidos) / e.atual.pedidos) * 100;
    if (taxa > LIMITE_CANCELAMENTO) {
      frases.push({
        id: "cancelamentos-altos",
        nivel: taxa > LIMITE_CANCELAMENTO_PERIGO ? "perigo" : "alerta",
        texto: `${pct(taxa)}% dos pedidos foram cancelados ou devolvidos depois de produzidos.`,
      });
    }
  }

  const usados = new Map<string, number>();
  for (const produto of e.produtosParados) {
    const base = `produto-parado-${slug(produto.nome)}`;
    const vezes = usados.get(base) ?? 0;
    usados.set(base, vezes + 1);
    frases.push({
      id: vezes === 0 ? base : `${base}-${vezes + 1}`,
      nivel: "info",
      texto: `${produto.nome} vendeu 0 nos últimos ${produto.dias} dias.`,
    });
  }

  if (frases.length === 0) {
    return [{ id: "sem-alertas", nivel: "info", texto: "Sem alertas no período" }];
  }
  // sort é estável: dentro do mesmo nível, a ordem acima é mantida.
  return frases.sort((a, b) => ORDEM_NIVEL[a.nivel] - ORDEM_NIVEL[b.nivel]);
}
