import type { Metadata } from "next";
import { CabecalhoPagina } from "@/components/cabecalho-pagina";
import { EstadoVazio } from "@/components/estado-vazio";

export const metadata: Metadata = { title: "Fornecedores · Painel POD" };

// Ainda não lê dados. Quando ler, comece com `await exigirMembro()`.
export default function FornecedoresPage() {
  return (
    <>
      <CabecalhoPagina
        titulo="Fornecedores"
        descricao="Custos de produção por variação e pedidos em produção."
      />
      <EstadoVazio
        titulo="Nada para comparar ainda"
        descricao="Os custos da Montink por variação e os pedidos em produção aparecem aqui (em breve)."
      />
    </>
  );
}
