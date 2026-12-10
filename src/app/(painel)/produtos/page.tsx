import type { Metadata } from "next";
import { CabecalhoPagina } from "@/components/cabecalho-pagina";
import { EstadoVazio } from "@/components/estado-vazio";
import { ListaProdutos } from "@/components/produtos/lista-produtos";
import { NovoProduto } from "@/components/produtos/novo-produto";
import { exigirMembro } from "@/lib/auth/membro";
import {
  listarFornecedoresAtivos,
  listarProdutosComVariacoes,
} from "@/lib/catalogo/repositorio";

export const metadata: Metadata = { title: "Produtos · Painel POD" };

export default async function ProdutosPage() {
  await exigirMembro();
  // Falha de leitura lança e cai na tela de erro (com "Tentar de novo")
  const [produtos, fornecedores] = await Promise.all([
    listarProdutosComVariacoes(),
    listarFornecedoresAtivos(),
  ]);
  const nomesFornecedores = Object.fromEntries(
    fornecedores.map((f) => [f.id, f.nome]),
  );

  return (
    <>
      <CabecalhoPagina
        titulo="Produtos"
        descricao="Seus produtos, variações e custos de produção."
      />

      {produtos.length === 0 ? (
        <div className="flex flex-col gap-6">
          <EstadoVazio
            titulo="Nenhum produto cadastrado"
            descricao="Cadastre a estampa e a peça abaixo. Depois, você adiciona as cores, os tamanhos e o custo de cada um."
          />
          <NovoProduto abertoInicialmente />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <div>
            <NovoProduto />
          </div>
          <ListaProdutos
            produtos={produtos}
            nomesFornecedores={nomesFornecedores}
          />
        </div>
      )}
    </>
  );
}
