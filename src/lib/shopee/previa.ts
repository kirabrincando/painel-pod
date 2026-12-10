// Prévia da importação: compara os pedidos do arquivo com os já gravados.
// O "hash" de um pedido cobre só o que o banco devolve igual ao que recebeu
// (sem título nem importacao_id), para o mesmo arquivo dar "iguais".
import { createHash } from "node:crypto";
import type { PedidoNormalizado } from "@/lib/pedidos/tipos";

export type Previa = {
  novos: number;
  atualizados: number;
  iguais: number;
  /** Pedidos com pelo menos um item sem ligação ao catálogo. */
  semVinculo: number;
  amostra: PedidoNormalizado[];
};

export const TAMANHO_AMOSTRA = 10;

export function hashPedido(p: PedidoNormalizado): string {
  const instante = (v: string | null) => (v === null ? null : new Date(v).toISOString());
  const base = {
    s: p.status,
    d: instante(p.dataVenda),
    c: instante(p.canceladoEm),
    v: instante(p.devolvidoEm),
    r: p.receitaCentavos,
    de: p.descontoCentavos,
    t: p.taxaCanalCentavos,
    f: p.freteVendedorCentavos,
    te: p.taxaEstimada,
    fe: p.freteEstimado,
    i: [...p.itens]
      .map((i) => [i.chaveItem, i.chaveExterna, i.quantidade, i.precoUnitarioCentavos])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  };
  return createHash("sha256").update(JSON.stringify(base)).digest("hex");
}

export function classificarPedido(
  p: PedidoNormalizado,
  existentes: Map<string, string>,
): "novo" | "atualizado" | "igual" {
  const gravado = existentes.get(p.idExterno);
  if (gravado === undefined) return "novo";
  return gravado === hashPedido(p) ? "igual" : "atualizado";
}

/** `existentes`: id_externo -> hashPedido do que já está gravado. */
export function montarPrevia(
  pedidos: PedidoNormalizado[],
  existentes: Map<string, string>,
  vinculadas: Set<string> | null = null,
): Previa {
  const r: Previa = { novos: 0, atualizados: 0, iguais: 0, semVinculo: 0, amostra: [] };
  for (const p of pedidos) {
    const c = classificarPedido(p, existentes);
    if (c === "novo") r.novos += 1;
    else if (c === "atualizado") r.atualizados += 1;
    else r.iguais += 1;
    if (vinculadas && p.itens.some((i) => !vinculadas.has(i.chaveExterna))) {
      r.semVinculo += 1;
    }
  }
  r.amostra = pedidos.slice(0, TAMANHO_AMOSTRA);
  return r;
}
