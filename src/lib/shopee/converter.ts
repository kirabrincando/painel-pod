// Converte as linhas do CSV da Shopee em PedidoNormalizado.
// ATENÇÃO: o formato real do CSV não foi confirmado. Suposições (a validar com
// um arquivo real): taxas, desconto e frete são valores do PEDIDO, repetidos em
// cada linha dele (usa-se o primeiro valor preenchido); preço é por unidade.
// Só lê as colunas do mapeamento: dados do comprador nunca entram.
import type { PedidoNormalizado, StatusPedido } from "@/lib/pedidos/tipos";
import {
  CAMPOS_OBRIGATORIOS,
  normalizarNome,
  type CampoShopee,
  type Mapeamento,
} from "@/lib/shopee/mapeamento";

export type Aliquotas = {
  comissao: number | null;
  servico: number | null;
  transacao: number | null;
};

export type ErroLinha = { linha: number; motivo: string };

export type EntradaConversao = {
  cabecalhos: string[];
  linhas: string[][];
  mapeamento: Mapeamento;
  aliquotas: Aliquotas;
  importacaoId: string | null;
};

export type SaidaConversao = {
  pedidos: PedidoNormalizado[];
  erros: ErroLinha[];
  avisos: string[];
};

/** "R$ 1.234,56", "1234,56", "1234.56" -> centavos; null se não for dinheiro. */
export function lerValorDinheiro(texto: string): number | null {
  const t = texto.replace(/R\$/gi, "").replace(/\s/g, "");
  let reais: string;
  let decimais = "";
  let m: RegExpExecArray | null;
  if ((m = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(t))) {
    // padrão brasileiro: ponto é milhar, vírgula é decimal
    reais = m[1].replace(/\./g, "");
    decimais = m[2] ?? "";
  } else if ((m = /^(\d+)\.(\d{1,2})$/.exec(t))) {
    reais = m[1];
    decimais = m[2];
  } else {
    return null;
  }
  const centavos = Number(reais) * 100 + Number(decimais.padEnd(2, "0"));
  return Number.isSafeInteger(centavos) ? centavos : null;
}

const SP_EM_HORAS = 3; // UTC-3 o ano todo (sem horário de verão desde 2019)

function montarData(
  ano: number, mes: number, dia: number, h: number, mi: number, s: number,
): string | null {
  const d = new Date(Date.UTC(ano, mes - 1, dia, h, mi, s));
  const confere =
    d.getUTCFullYear() === ano &&
    d.getUTCMonth() === mes - 1 &&
    d.getUTCDate() === dia &&
    h < 24 && mi < 60 && s < 60;
  if (!confere) return null;
  return new Date(d.getTime() + SP_EM_HORAS * 3_600_000).toISOString();
}

/** dd/mm/aaaa [hh:mm[:ss]] ou ISO; sem fuso = horário de São Paulo. */
export function lerDataShopee(texto: string): string | null {
  const t = texto.trim();
  let m = /^(\d{2})\/(\d{2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(t);
  if (m) {
    return montarData(+m[3], +m[2], +m[1], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0));
  }
  m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/.exec(t);
  if (m) {
    if (m[7]) {
      const d = new Date(t.replace(" ", "T").replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
      return Number.isNaN(d.getTime()) ? null : d.toISOString();
    }
    return montarData(+m[1], +m[2], +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0));
  }
  return null;
}

function lerStatus(texto: string): StatusPedido | null {
  const t = normalizarNome(texto);
  if (t.includes("cancel")) return "cancelado";
  if (t.includes("devolu") || t.includes("devolv") || t.includes("reembolso")) return "devolvido";
  if (t.includes("conclu") || t.includes("entregue")) return "entregue";
  // Antes de "pago": "não pago" e "aguardando pagamento" ainda não são venda
  if (/\bnao pago\b|aguardando pagamento|pagamento pendente/.test(t)) return "pendente";
  if (t.includes("a enviar")) return "pago";
  if (t.includes("envi")) return "enviado";
  if (/\bpago\b/.test(t)) return "pago";
  return null;
}

function percentualDe(base: number, aliquota: number | null): number {
  return aliquota === null ? 0 : Math.round((base * Math.round(aliquota * 100)) / 10000);
}

type ItemLido = {
  linha: number;
  chaveExterna: string;
  sku: string | null;
  titulo: string;
  quantidade: number;
  preco: number;
};

type Acumulado = {
  id: string;
  statusTexto: string;
  dataVenda: string;
  dataCancelamento: string | null;
  cancInvalida: boolean;
  itens: ItemLido[];
  dinheiro: Partial<Record<CampoShopee, number>>;
};

const DINHEIRO_DO_PEDIDO: CampoShopee[] = [
  "desconto_vendedor", "comissao", "taxa_servico", "taxa_transacao", "frete_vendedor",
];

export function converterLinhas(e: EntradaConversao): SaidaConversao {
  const erros: ErroLinha[] = [];
  const avisos = new Set<string>();
  const faltando = CAMPOS_OBRIGATORIOS.filter(
    (c) => !e.mapeamento[c] || !e.cabecalhos.includes(e.mapeamento[c]!),
  );
  if (faltando.length) {
    return {
      pedidos: [],
      erros: [{ linha: 1, motivo: `Colunas obrigatórias não escolhidas: ${faltando.join(", ")}` }],
      avisos: [],
    };
  }

  const indice = (campo: CampoShopee) => {
    const nome = e.mapeamento[campo];
    const i = nome ? e.cabecalhos.indexOf(nome) : -1;
    return i >= 0 ? i : null;
  };
  const col = Object.fromEntries(
    (["id_pedido","status","data_pedido","sku","titulo","quantidade","preco_unitario",
      "desconto_vendedor","comissao","taxa_servico","taxa_transacao","frete_vendedor",
      "data_cancelamento"] as CampoShopee[]).map((c) => [c, indice(c)]),
  ) as Record<CampoShopee, number | null>;
  const texto = (linha: string[], c: CampoShopee) =>
    col[c] === null ? "" : (linha[col[c]!] ?? "").trim();

  const pedidos = new Map<string, Acumulado>();
  // Pedido com qualquer linha ruim é descartado inteiro: gravar só parte dos
  // itens apagaria itens bons já gravados e deixaria receita e taxa erradas.
  const ruins = new Map<string, number>();

  e.linhas.forEach((linha, n) => {
    const numero = n + 2; // o cabeçalho é a linha 1
    const id = texto(linha, "id_pedido");
    if (!id) {
      erros.push({ linha: numero, motivo: "Linha sem ID do pedido" });
      return;
    }
    const erro = (motivo: string) => {
      erros.push({ linha: numero, motivo });
      if (!ruins.has(id)) ruins.set(id, numero);
    };

    const qtdTexto = texto(linha, "quantidade");
    if (!/^\d+$/.test(qtdTexto) || Number(qtdTexto) < 1) {
      return erro(`Quantidade inválida: "${qtdTexto}"`);
    }
    const preco = lerValorDinheiro(texto(linha, "preco_unitario"));
    if (preco === null) return erro(`Preço inválido: "${texto(linha, "preco_unitario")}"`);
    const data = lerDataShopee(texto(linha, "data_pedido"));
    if (data === null) return erro(`Data do pedido inválida: "${texto(linha, "data_pedido")}"`);

    const sku = texto(linha, "sku").toUpperCase();
    const titulo = texto(linha, "titulo");
    const chaveTitulo = normalizarNome(titulo);
    if (!sku && !chaveTitulo) return erro("Item sem SKU e sem nome do produto");

    const dinheiro: Partial<Record<CampoShopee, number>> = {};
    for (const campo of DINHEIRO_DO_PEDIDO) {
      const bruto = texto(linha, campo);
      if (!bruto) continue;
      const v = lerValorDinheiro(bruto);
      if (v === null) return erro(`Valor inválido em ${campo}: "${bruto}"`);
      dinheiro[campo] = v;
    }

    let canc: string | null = null;
    const cancTexto = texto(linha, "data_cancelamento");
    let cancInvalida = false;
    if (cancTexto) {
      canc = lerDataShopee(cancTexto);
      cancInvalida = canc === null;
    }

    let p = pedidos.get(id);
    if (!p) {
      p = { id, statusTexto: texto(linha, "status"), dataVenda: data, dataCancelamento: canc, cancInvalida: false, itens: [], dinheiro: {} };
      pedidos.set(id, p);
    }
    p.dataCancelamento ??= canc;
    if (cancInvalida) p.cancInvalida = true;
    for (const [campo, v] of Object.entries(dinheiro)) {
      p.dinheiro[campo as CampoShopee] ??= v;
    }
    p.itens.push({
      linha: numero,
      chaveExterna: sku || `titulo:${chaveTitulo}`,
      sku: sku || null,
      titulo,
      quantidade: Number(qtdTexto),
      preco,
    });
  });

  let aliquotaAusente = false;
  let semDataCancelamento = 0;
  const resultado: PedidoNormalizado[] = [];

  for (const p of pedidos.values()) {
    const linhaRuim = ruins.get(p.id);
    if (linhaRuim !== undefined) {
      avisos.add(`Pedido ${p.id} ignorado: corrija a linha ${linhaRuim}`);
      continue;
    }
    let status = lerStatus(p.statusTexto);
    if (status === null) {
      status = "pendente";
      avisos.add(`Status não reconhecido: "${p.statusTexto}" (pedido ${p.id} ficou como pendente)`);
    }

    const receita = p.itens.reduce((s, i) => s + i.preco * i.quantidade, 0);

    // A taxa incide sobre o que o comprador pagou (suposição a confirmar)
    const baseTaxa = Math.max(0, receita - (p.dinheiro.desconto_vendedor ?? 0));
    const componentes: [CampoShopee, number | null][] = [
      ["comissao", e.aliquotas.comissao],
      ["taxa_servico", e.aliquotas.servico],
      ["taxa_transacao", e.aliquotas.transacao],
    ];
    let taxa = 0;
    let taxaEstimada = false;
    for (const [campo, aliquota] of componentes) {
      const real = p.dinheiro[campo];
      if (real !== undefined) taxa += real;
      else {
        taxaEstimada = true;
        if (aliquota === null) aliquotaAusente = true;
        taxa += percentualDe(baseTaxa, aliquota);
      }
    }

    const frete = p.dinheiro.frete_vendedor;

    let canceladoEm: string | null = null;
    let devolvidoEm: string | null = null;
    if (status === "cancelado" || status === "devolvido") {
      if (p.cancInvalida) {
        avisos.add(`Pedido ${p.id}: Data de cancelamento inválida (usada a data da venda)`);
      } else if (!p.dataCancelamento) semDataCancelamento += 1;
      const quando = p.dataCancelamento ?? p.dataVenda;
      if (status === "cancelado") canceladoEm = quando;
      else devolvidoEm = quando;
    }

    const vistas = new Map<string, number>();
    resultado.push({
      canal: "shopee",
      idExterno: p.id,
      status,
      dataVenda: p.dataVenda,
      canceladoEm,
      devolvidoEm,
      receitaCentavos: receita, // bruta: o desconto é subtraído só no cálculo de lucro
      descontoCentavos: p.dinheiro.desconto_vendedor ?? 0,
      taxaCanalCentavos: taxa,
      freteVendedorCentavos: frete ?? 0,
      taxaEstimada,
      freteEstimado: frete === undefined,
      envioIdExterno: null,
      packId: null,
      atualizadoExternoEm: null,
      importacaoId: e.importacaoId,
      itens: p.itens.map((i) => {
        const ordem = vistas.get(i.chaveExterna) ?? 0;
        vistas.set(i.chaveExterna, ordem + 1);
        return {
          chaveItem: `${i.chaveExterna}:${ordem}`,
          chaveExterna: i.chaveExterna,
          skuExterno: i.sku,
          anuncioIdExterno: null,
          titulo: i.titulo,
          quantidade: i.quantidade,
          precoUnitarioCentavos: i.preco,
        };
      }),
    });
  }

  if (aliquotaAusente) {
    avisos.add("Alíquota da Shopee não configurada: taxa estimada como 0% onde faltou (veja Configurações)");
  }
  if (semDataCancelamento) {
    avisos.add(`${semDataCancelamento} pedido(s) cancelado(s) ou devolvido(s) sem data própria: usada a data da venda`);
  }

  return { pedidos: resultado, erros, avisos: [...avisos] };
}
