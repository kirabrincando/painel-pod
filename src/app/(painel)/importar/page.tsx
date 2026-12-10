import type { Metadata } from "next";
import { CabecalhoPagina } from "@/components/cabecalho-pagina";
import { EstadoVazio } from "@/components/estado-vazio";

export const metadata: Metadata = { title: "Importar · Painel POD" };

// Ainda não lê dados. Quando ler, comece com `await exigirMembro()`.
export default function ImportarPage() {
  return (
    <>
      <CabecalhoPagina
        titulo="Importar"
        descricao="Traga para o painel as vendas que não chegam sozinhas."
      />
      <EstadoVazio
        titulo="Importação ainda não disponível"
        descricao="Aqui você vai enviar o arquivo CSV de pedidos da Shopee e conferir uma prévia antes de confirmar (em breve)."
      />
    </>
  );
}
