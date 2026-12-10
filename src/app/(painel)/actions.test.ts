import { beforeEach, describe, expect, it, vi } from "vitest";
import { tabelasFalsas } from "@/test/tabelas-falsas";

vi.mock("server-only", () => ({}));

const { exigirMembro, criarClienteServidor, revalidatePath } = vi.hoisted(() => ({
  exigirMembro: vi.fn(),
  criarClienteServidor: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/lib/auth/membro", () => ({ exigirMembro }));
vi.mock("@/lib/supabase/servidor", () => ({ criarClienteServidor }));
vi.mock("next/cache", () => ({ revalidatePath }));

const { vincularItemAction, registrarGastoAnuncios, removerGastoAnuncios } = await import(
  "@/app/(painel)/actions"
);

const UUID = "6f1c3a52-1b6e-4f4a-9a53-0d2f5c9e7b11";
const ENTRADA = { canal: "shopee", chaveExterna: "SKU-1", variacaoId: UUID };

let banco: ReturnType<typeof tabelasFalsas>;

beforeEach(() => {
  banco = tabelasFalsas({
    variacoes: [{ id: UUID, ativo: true }],
    gastos_anuncios: [{ id: UUID }],
  });
  exigirMembro.mockReset().mockResolvedValue({ email: "dono@exemplo.com", nome: "Dono" });
  criarClienteServidor.mockReset().mockResolvedValue(banco.cliente);
  revalidatePath.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

function form(campos: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
}
const GASTO = { canal: "", inicio: "2026-12-01", fim: "2026-12-10", valor: "1.234,56", descricao: "Anúncios" };

describe("segurança: exigirMembro vem antes de tudo", () => {
  it("as três actions param se exigirMembro falha, sem tocar no banco", async () => {
    exigirMembro.mockRejectedValue(new Error("redirect"));
    await expect(vincularItemAction(ENTRADA)).rejects.toThrow("redirect");
    await expect(registrarGastoAnuncios(form(GASTO))).rejects.toThrow("redirect");
    await expect(removerGastoAnuncios(UUID)).rejects.toThrow("redirect");
    expect(criarClienteServidor).not.toHaveBeenCalled();
  });

  it("exigirMembro roda antes de abrir o cliente do banco", async () => {
    const ordem: string[] = [];
    exigirMembro.mockImplementation(async () => void ordem.push("membro"));
    criarClienteServidor.mockImplementation(async () => (ordem.push("cliente"), banco.cliente));
    await vincularItemAction(ENTRADA);
    expect(ordem).toEqual(["membro", "cliente"]);
  });
});

describe("vincularItemAction", () => {
  it("liga o item e devolve quantos itens foram atualizados", async () => {
    banco.responderRpc({ data: 3, error: null });
    expect(await vincularItemAction(ENTRADA)).toEqual({ ok: true, itensAtualizados: 3 });
    expect(banco.chamadasRpc).toEqual([
      { nome: "vincular_item", args: { p_canal: "shopee", p_chave: "SKU-1", p_variacao: UUID } },
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/vendas");
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });

  it("recusa variacaoId que não é UUID, sem chamar o banco", async () => {
    for (const variacaoId of ["", "abc", "1; drop table", "6f1c3a52-1b6e-4f4a-9a53", 42, null, undefined]) {
      const r = await vincularItemAction({ ...ENTRADA, variacaoId });
      expect(r).toEqual({ ok: false, erro: "Escolha uma variação do catálogo." });
    }
    expect(banco.chamadasRpc).toHaveLength(0);
  });

  it("recusa variação inativa ou inexistente, sem chamar a RPC", async () => {
    banco = tabelasFalsas({ variacoes: [{ id: UUID, ativo: false }] });
    criarClienteServidor.mockResolvedValue(banco.cliente);
    expect(await vincularItemAction(ENTRADA)).toEqual({
      ok: false,
      erro: "Essa variação está inativa. Escolha outra variação do catálogo.",
    });
    banco = tabelasFalsas({ variacoes: [] });
    criarClienteServidor.mockResolvedValue(banco.cliente);
    expect(await vincularItemAction(ENTRADA)).toEqual({
      ok: false,
      erro: "Escolha uma variação do catálogo.",
    });
    expect(banco.chamadasRpc).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("recusa canal inventado e chave vazia", async () => {
    expect((await vincularItemAction({ ...ENTRADA, canal: "amazon" })).ok).toBe(false);
    expect((await vincularItemAction({ ...ENTRADA, chaveExterna: "   " })).ok).toBe(false);
    expect((await vincularItemAction("lixo")).ok).toBe(false);
    expect(banco.chamadasRpc).toHaveLength(0);
  });

  it("erro do banco vira mensagem simples; o detalhe só vai para o log", async () => {
    banco.responderRpc({ data: null, error: { message: "violates foreign key secreta", code: "23503" } });
    const r = await vincularItemAction(ENTRADA);
    expect(r).toEqual({ ok: false, erro: "Não foi possível ligar o item. Tente de novo." });
    expect(JSON.stringify(r)).not.toContain("foreign");
    expect(console.error).toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("registrarGastoAnuncios", () => {
  it("grava o gasto em reais, com canal vazio = todos os canais", async () => {
    expect(await registrarGastoAnuncios(form(GASTO))).toEqual({ ok: true });
    expect(banco.inseridas).toEqual([
      {
        tabela: "gastos_anuncios",
        linha: { canal: null, inicio: "2026-12-01", fim: "2026-12-10", valor: 1234.56, descricao: "Anúncios" },
      },
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });

  it("aceita canal válido e descrição vazia", async () => {
    await registrarGastoAnuncios(form({ ...GASTO, canal: "mercado_livre", descricao: " " }));
    expect(banco.inseridas[0].linha).toMatchObject({ canal: "mercado_livre", descricao: null });
  });

  it.each([
    ["valor", { valor: "abc" }, "valor"],
    ["valor zero", { valor: "0" }, "valor"],
    ["valor com ponto errado", { valor: "38.50" }, "valor"],
    ["data inexistente", { inicio: "2026-02-31" }, "inicio"],
    ["data fora do formato", { fim: "10/12/2026" }, "fim"],
    ["fim antes do início", { inicio: "2026-12-10", fim: "2026-12-01" }, "fim"],
    ["canal inventado", { canal: "amazon" }, "canal"],
    ["descrição enorme", { descricao: "x".repeat(201) }, "descricao"],
  ])("recusa %s e indica o campo", async (_nome, mudanca, campo) => {
    const r = await registrarGastoAnuncios(form({ ...GASTO, ...mudanca }));
    expect(r).toMatchObject({ ok: false, campo });
    expect(banco.inseridas).toHaveLength(0);
  });

  it("erro do banco vira mensagem simples", async () => {
    banco.falharEm("gastos_anuncios", { message: "detalhe interno", code: "XX" });
    const r = await registrarGastoAnuncios(form(GASTO));
    expect(r).toEqual({ ok: false, erro: "Não foi possível salvar o gasto. Tente de novo." });
  });
});

describe("removerGastoAnuncios", () => {
  it("remove pelo id", async () => {
    expect(await removerGastoAnuncios(UUID)).toEqual({ ok: true });
    expect(banco.removidas).toEqual([{ tabela: "gastos_anuncios", filtros: { id: UUID } }]);
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });

  it("gasto que não existe (ou já foi removido) não é sucesso", async () => {
    banco = tabelasFalsas({ gastos_anuncios: [] });
    criarClienteServidor.mockResolvedValue(banco.cliente);
    expect(await removerGastoAnuncios(UUID)).toEqual({
      ok: false,
      erro: "Esse gasto não foi encontrado. Atualize a página.",
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("recusa id que não é UUID", async () => {
    for (const id of ["", "1", "x' or true", null, 7]) {
      expect(await removerGastoAnuncios(id)).toEqual({ ok: false, erro: "Gasto não encontrado." });
    }
    expect(banco.removidas).toHaveLength(0);
  });

  it("erro do banco vira mensagem simples", async () => {
    banco.falharEm("gastos_anuncios");
    expect(await removerGastoAnuncios(UUID)).toEqual({
      ok: false,
      erro: "Não foi possível remover o gasto. Tente de novo.",
    });
  });
});
