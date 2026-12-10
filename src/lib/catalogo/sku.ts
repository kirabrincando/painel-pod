/** ESTAMPA-PECA-COR-TAM */
const FORMATO_SKU = /^[A-Z0-9]+(-[A-Z0-9]+){3}$/;

export function normalizarSegmento(texto: string): string {
  // O NFD separa a letra do acento; o filtro final descarta o acento solto.
  return texto
    .normalize("NFD")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function gerarSku(p: {
  estampa: string;
  peca: string;
  cor: string;
  tamanho: string;
}): string {
  return (["estampa", "peca", "cor", "tamanho"] as const)
    .map((nome) => {
      const segmento = normalizarSegmento(p[nome]);
      if (!segmento) {
        throw new Error(`Segmento do SKU vazio: ${nome}`);
      }
      return segmento;
    })
    .join("-");
}

export function validarSku(sku: string): boolean {
  return FORMATO_SKU.test(sku);
}
