// Selos (pílulas) da importação. Sempre com texto: a cor só reforça.

const BASE =
  "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap";

/** Valor calculado pela porcentagem de Configurações, não lido do arquivo. */
export function SeloEstimado() {
  return (
    <span className={`${BASE} border-alerta text-alerta`}>
      <span aria-hidden="true">≈</span>
      estimado
    </span>
  );
}

export function SeloObrigatorio() {
  return <span className={`${BASE} border-borda-campo text-texto-suave`}>obrigatório</span>;
}
