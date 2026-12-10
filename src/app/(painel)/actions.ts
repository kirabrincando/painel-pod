"use server";

// Pode ser chamada por POST direto: começa por exigirMembro() e valida tudo
// com Zod. Mensagens ao usuário em português simples; o detalhe técnico só vai
// para o log (código e mensagem do banco, nunca o payload).
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirMembro } from "@/lib/auth/membro";
import { centavosParaReais, parseValorBR } from "@/lib/catalogo/dinheiro";
import { vincularItem } from "@/lib/pedidos/repositorio";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export type ResultadoVinculo =
  | { ok: true; itensAtualizados: number }
  | { ok: false; erro: string };

export type CampoGasto = "canal" | "inicio" | "fim" | "valor" | "descricao";

export type ResultadoGasto =
  | { ok: true }
  | { ok: false; erro: string; campo?: CampoGasto };

export type ResultadoRemocao = { ok: true } | { ok: false; erro: string };

function logarFalha(contexto: string, erro: unknown) {
  const e = erro as { code?: string; message?: string } | null;
  console.error(contexto, e?.code ?? "", e?.message ?? "");
}

// ---------------------------------------------------------------------------
// Ligar um item vendido a uma variação do catálogo
// ---------------------------------------------------------------------------

const esquemaVinculo = z.object({
  canal: z.enum(["mercado_livre", "shopee", "loja"]),
  chaveExterna: z.string().trim().min(1).max(300),
  variacaoId: z.uuid(),
});

/** Liga a chave do item (canal + SKU/anúncio) à variação e atualiza os pedidos já gravados. */
export async function vincularItemAction(
  entrada: unknown,
): Promise<ResultadoVinculo> {
  await exigirMembro();

  const lido = esquemaVinculo.safeParse(entrada);
  if (!lido.success) {
    const naVariacao = lido.error.issues.some((i) => i.path[0] === "variacaoId");
    return {
      ok: false,
      erro: naVariacao
        ? "Escolha uma variação do catálogo."
        : "Item inválido. Atualize a página e tente de novo.",
    };
  }

  try {
    const cliente = await criarClienteServidor();
    const { data: variacao, error: erroVariacao } = await cliente
      .from("variacoes")
      .select("id, ativo")
      .eq("id", lido.data.variacaoId)
      .maybeSingle();
    if (erroVariacao) throw erroVariacao;
    if (!variacao) {
      return { ok: false, erro: "Escolha uma variação do catálogo." };
    }
    if (!variacao.ativo) {
      return {
        ok: false,
        erro: "Essa variação está inativa. Escolha outra variação do catálogo.",
      };
    }
    const itensAtualizados = await vincularItem(cliente, {
      canal: lido.data.canal,
      chaveExterna: lido.data.chaveExterna,
      variacaoId: lido.data.variacaoId,
    });
    revalidatePath("/vendas");
    revalidatePath("/");
    return { ok: true, itensAtualizados };
  } catch (erro) {
    logarFalha("Falha ao ligar o item:", erro);
    return { ok: false, erro: "Não foi possível ligar o item. Tente de novo." };
  }
}

// ---------------------------------------------------------------------------
// Gastos com anúncios (lançamento manual por período)
// ---------------------------------------------------------------------------

/** YYYY-MM-DD de um dia que existe no calendário (2026-02-31 não passa). */
const dia = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
  });

const esquemaGasto = z
  .object({
    canal: z.enum(["", "mercado_livre", "shopee", "loja"]),
    inicio: dia,
    fim: dia,
    descricao: z.string().trim().max(200),
  })
  .refine((g) => g.fim >= g.inicio, { path: ["fim"], message: "fim_antes_do_inicio" });

const MENSAGEM_GASTO: Record<CampoGasto, string> = {
  canal: "Escolha um canal da lista ou deixe em branco.",
  inicio: "Informe a data de início (dia/mês/ano válido).",
  fim: "Informe a data final (dia/mês/ano válido).",
  valor: "Valor inválido. Use o formato 1.234,56 (maior que zero).",
  descricao: "A descrição pode ter no máximo 200 letras.",
};

function texto(form: FormData, campo: string): string {
  const v = form.get(campo);
  return typeof v === "string" ? v : "";
}

/** Grava um gasto com anúncios para o período; sem canal, vale para todos. */
export async function registrarGastoAnuncios(
  form: FormData,
): Promise<ResultadoGasto> {
  await exigirMembro();

  const valor = parseValorBR(texto(form, "valor"));
  if (valor === null || valor <= 0) {
    return { ok: false, erro: MENSAGEM_GASTO.valor, campo: "valor" };
  }

  const lido = esquemaGasto.safeParse({
    canal: texto(form, "canal"),
    inicio: texto(form, "inicio"),
    fim: texto(form, "fim"),
    descricao: texto(form, "descricao"),
  });
  if (!lido.success) {
    const campo = lido.error.issues[0].path[0] as CampoGasto;
    const erro =
      lido.error.issues[0].message === "fim_antes_do_inicio"
        ? "A data final não pode ser antes da data de início."
        : MENSAGEM_GASTO[campo];
    return { ok: false, erro, campo };
  }

  try {
    const cliente = await criarClienteServidor();
    const { error } = await cliente.from("gastos_anuncios").insert({
      canal: lido.data.canal === "" ? null : lido.data.canal,
      inicio: lido.data.inicio,
      fim: lido.data.fim,
      valor: centavosParaReais(valor),
      descricao: lido.data.descricao === "" ? null : lido.data.descricao,
    });
    if (error) throw error;
  } catch (erro) {
    logarFalha("Falha ao salvar o gasto com anúncios:", erro);
    return { ok: false, erro: "Não foi possível salvar o gasto. Tente de novo." };
  }
  revalidatePath("/");
  return { ok: true };
}

/** Remove um gasto lançado por engano. */
export async function removerGastoAnuncios(
  id: unknown,
): Promise<ResultadoRemocao> {
  await exigirMembro();

  const lido = z.uuid().safeParse(id);
  if (!lido.success) return { ok: false, erro: "Gasto não encontrado." };

  try {
    const cliente = await criarClienteServidor();
    const { data, error } = await cliente
      .from("gastos_anuncios")
      .delete()
      .eq("id", lido.data)
      .select("id");
    if (error) throw error;
    if (!data?.length) {
      return {
        ok: false,
        erro: "Esse gasto não foi encontrado. Atualize a página.",
      };
    }
  } catch (erro) {
    logarFalha("Falha ao remover o gasto com anúncios:", erro);
    return { ok: false, erro: "Não foi possível remover o gasto. Tente de novo." };
  }
  revalidatePath("/");
  return { ok: true };
}
