import type { Metadata } from "next";
import { CabecalhoPagina } from "@/components/cabecalho-pagina";
import { ComoExportar } from "@/components/importar/como-exportar";
import { HistoricoImportacoes } from "@/components/importar/historico-importacoes";
import { Importador } from "@/components/importar/importador";
import { exigirMembro } from "@/lib/auth/membro";
import { listarImportacoesRecentes } from "@/lib/shopee/importacoes";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export const metadata: Metadata = { title: "Importar · Painel POD" };

export default async function ImportarPage() {
  await exigirMembro();
  // Falha de leitura lança e cai na tela de erro (com "Tentar de novo")
  const historico = await listarImportacoesRecentes(await criarClienteServidor());

  return (
    <>
      <CabecalhoPagina
        titulo="Importar"
        descricao="Traga para o painel os pedidos da Shopee, pelo arquivo CSV."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <Importador />
        <div className="flex flex-col gap-6">
          <ComoExportar abertoInicialmente={historico.length === 0} />
          <HistoricoImportacoes itens={historico} />
        </div>
      </div>
    </>
  );
}
