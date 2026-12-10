import Form from "next/form";
import Link from "next/link";
import {
  CLASSE_BOTAO_SECUNDARIO,
  CLASSE_BOTAO_TEXTO,
  CLASSE_CAMPO,
} from "@/components/formulario";
import { CANAIS, NOME_CANAL, NOME_STATUS } from "@/components/visao-geral/formato";
import type { PresetPeriodo } from "@/lib/painel/periodo";
import type { Canal, StatusPedido } from "@/lib/pedidos/tipos";

const STATUS: StatusPedido[] = [
  "pendente",
  "pago",
  "enviado",
  "entregue",
  "cancelado",
  "devolvido",
  "em_reclamacao",
];

type Props = { canal?: Canal; status?: StatusPedido; preset: PresetPeriodo };

/**
 * Canal e status. É um formulário GET: os filtros ficam na URL (dá para
 * guardar o link) e funcionam sem JavaScript. Ao filtrar, volta à página 1.
 */
export function FiltrosVendas({ canal, status, preset }: Props) {
  const temFiltro = Boolean(canal || status);
  return (
    <Form
      action="/vendas"
      scroll={false}
      className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end"
    >
      <input type="hidden" name="periodo" value={preset} />
      <div className="flex min-w-0 flex-col gap-2 sm:w-52">
        <label htmlFor="filtro-canal" className="text-sm font-medium text-texto-suave">
          Canal
        </label>
        <select
          id="filtro-canal"
          name="canal"
          defaultValue={canal ?? ""}
          className={CLASSE_CAMPO}
        >
          <option value="">Todos</option>
          {CANAIS.map((c) => (
            <option key={c} value={c}>
              {NOME_CANAL[c]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex min-w-0 flex-col gap-2 sm:w-56">
        <label htmlFor="filtro-status" className="text-sm font-medium text-texto-suave">
          Status do pedido
        </label>
        <select
          id="filtro-status"
          name="status"
          defaultValue={status ?? ""}
          className={CLASSE_CAMPO}
        >
          <option value="">Todos</option>
          {STATUS.map((s) => (
            <option key={s} value={s}>
              {NOME_STATUS[s]}
            </option>
          ))}
        </select>
      </div>
      <div className="col-span-2 flex items-center gap-3">
        <button type="submit" className={`${CLASSE_BOTAO_SECUNDARIO} flex-1 sm:flex-none`}>
          Filtrar
        </button>
        {temFiltro && (
          <Link href={`/vendas?periodo=${preset}`} scroll={false} className={CLASSE_BOTAO_TEXTO}>
            Limpar filtros
          </Link>
        )}
      </div>
    </Form>
  );
}
