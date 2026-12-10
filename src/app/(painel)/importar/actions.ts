"use server";

// Pode ser chamada por POST direto: começa por exigirMembro() e valida tudo.
import { revalidatePath } from "next/cache";
import { exigirMembro } from "@/lib/auth/membro";
import { lerConfiguracoes } from "@/lib/configuracoes/configuracoes";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { gravarPedidoNormalizado } from "@/lib/pedidos/repositorio";
import { criarImportacao, salvarMapeamento } from "@/lib/shopee/importacoes";
import {
  analisar,
  montarResultadoPrevia,
  type ResultadoConfirmacao,
  type ResultadoPrevia,
} from "@/lib/shopee/processar";
import { classificarPedido } from "@/lib/shopee/previa";

export type { ResultadoConfirmacao, ResultadoPrevia };

const ERRO_GERAL = "Não foi possível processar a importação. Tente de novo.";

/** Lê o CSV enviado e mostra o que seria importado. Não grava nada. */
export async function previsualizarImportacao(
  form: FormData,
): Promise<ResultadoPrevia> {
  await exigirMembro();
  try {
    const cliente = await criarClienteServidor();
    const config = await lerConfiguracoes();
    const r = await analisar(form, cliente, config.aliquotasShopee);
    if (!r.ok) return r;
    return await montarResultadoPrevia(r.analise, cliente);
  } catch (erro) {
    console.error("Falha na prévia da importação:", erro instanceof Error ? erro.message : "");
    return { ok: false, erro: ERRO_GERAL };
  }
}

/** Refaz a leitura do mesmo arquivo e grava os pedidos novos e alterados. */
export async function confirmarImportacao(
  form: FormData,
): Promise<ResultadoConfirmacao> {
  const membro = await exigirMembro();
  try {
    const cliente = await criarClienteServidor();
    const config = await lerConfiguracoes();
    const r = await analisar(form, cliente, config.aliquotasShopee);
    if (!r.ok) return r;
    const a = r.analise;

    if (a.faltantes.length) {
      return { ok: false, erro: `Faltam colunas obrigatórias: ${a.faltantes.join(", ")}` };
    }
    if (a.pedidos.length === 0) {
      return { ok: false, erro: "Nenhum pedido válido no arquivo. Confira as colunas." };
    }

    // Linhas que não viraram pedido gravável: com erro e as boas de pedidos descartados
    const ignoradas =
      a.arquivo.csv.linhas.length - a.pedidos.reduce((n, p) => n + p.itens.length, 0);
    const classe = a.pedidos.map((p) => classificarPedido(p, a.existentes));
    const novos = classe.filter((c) => c === "novo").length;
    const atualizados = classe.filter((c) => c === "atualizado").length;
    const iguais = classe.length - novos - atualizados;

    // O registro vem antes dos pedidos (chave estrangeira) e o histórico é
    // só de inserção, então as contagens saem da prévia.
    const importacaoId = await criarImportacao(cliente, {
      nomeArquivo: a.arquivo.nome,
      hash: a.arquivo.hash,
      linhasTotal: a.arquivo.csv.linhas.length,
      novos,
      atualizados,
      ignoradas,
      mapeamento: a.mapeamento,
      criadoPor: membro.email,
    });

    for (let i = 0; i < a.pedidos.length; i++) {
      if (classe[i] === "igual") continue;
      await gravarPedidoNormalizado(cliente, { ...a.pedidos[i], importacaoId });
    }

    await salvarMapeamento(cliente, a.mapeamento);
    revalidatePath("/importar");
    revalidatePath("/vendas");
    return { ok: true, novos, atualizados, ignoradas, iguais };
  } catch (erro) {
    console.error("Falha ao confirmar a importação:", erro instanceof Error ? erro.message : "");
    return { ok: false, erro: ERRO_GERAL };
  }
}
