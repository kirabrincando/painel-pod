"use server";

// Pode ser chamada por POST direto: começa por exigirMembro() e valida tudo.
import { revalidatePath } from "next/cache";
import { exigirMembro } from "@/lib/auth/membro";
import {
  lerFormularioConfiguracoes,
  type ResultadoConfiguracoes,
} from "@/lib/configuracoes/configuracoes";
import { criarClienteServidor } from "@/lib/supabase/servidor";

/**
 * Grava imposto, custo fixo, alíquotas da Shopee e metas num upsert só (tudo
 * ou nada). Não grava `modo_producao_mercado_livre`: ele é travado no banco.
 */
export async function salvarConfiguracoes(
  form: FormData,
): Promise<ResultadoConfiguracoes> {
  await exigirMembro();
  const lido = lerFormularioConfiguracoes(form);
  if (!lido.ok) return lido;

  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("configuracoes").upsert(
    [
      { chave: "imposto_percentual", valor: lido.dados.imposto_percentual },
      { chave: "custo_fixo_mensal", valor: lido.dados.custo_fixo_mensal },
      { chave: "aliquotas_shopee", valor: lido.dados.aliquotas_shopee },
      { chave: "metas", valor: lido.dados.metas },
    ],
    { onConflict: "chave" },
  );

  if (error) {
    console.error("Falha ao salvar as configurações:", error);
    return { ok: false, erro: "Não foi possível salvar. Tente de novo." };
  }
  revalidatePath("/configuracoes");
  return { ok: true };
}
