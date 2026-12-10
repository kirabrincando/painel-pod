import type { Metadata } from "next";
import { CabecalhoPagina } from "@/components/cabecalho-pagina";
import { EstadoVazio } from "@/components/estado-vazio";

export const metadata: Metadata = { title: "Vendas · Painel POD" };

// Ainda não lê dados. Quando ler, comece com `await exigirMembro()`.
export default function VendasPage() {
  return (
    <>
      <CabecalhoPagina
        titulo="Vendas"
        descricao="Pedidos de todos os canais, com o status no fornecedor."
      />
      <EstadoVazio
        titulo="Nenhum pedido por aqui ainda"
        descricao="Conecte o Mercado Livre para ver seus pedidos aqui (em breve)."
      />
    </>
  );
}
