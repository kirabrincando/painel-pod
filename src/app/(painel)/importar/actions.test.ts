// ATENÇÃO: as colunas reais do CSV da Shopee NÃO foram confirmadas. Os arquivos
// em src/lib/shopee/__fixtures__ e os cabeçalhos aqui são INVENTADOS (sem dados
// de compradores). O banco é um cliente falso em memória.
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { bancoFalso } from "@/test/banco-falso";

vi.mock("server-only", () => ({}));

const { exigirMembro, criarClienteServidor, lerConfiguracoes, revalidatePath } =
  vi.hoisted(() => ({
    exigirMembro: vi.fn(),
    criarClienteServidor: vi.fn(),
    lerConfiguracoes: vi.fn(),
    revalidatePath: vi.fn(),
  }));
vi.mock("@/lib/auth/membro", () => ({ exigirMembro }));
vi.mock("@/lib/supabase/servidor", () => ({ criarClienteServidor }));
vi.mock("@/lib/configuracoes/configuracoes", () => ({ lerConfiguracoes }));
vi.mock("next/cache", () => ({ revalidatePath }));

const { previsualizarImportacao, confirmarImportacao } = await import(
  "@/app/(painel)/importar/actions"
);

const FIXTURES = new URL("../../../lib/shopee/__fixtures__/", import.meta.url);
const bytes = (nome: string) => readFileSync(new URL(nome, FIXTURES));

function form(arquivo: Uint8Array | string, nome = "pedidos.csv", mapeamento?: unknown) {
  const f = new FormData();
  f.set("arquivo", new File([arquivo as BlobPart], nome, { type: "text/csv" }));
  if (mapeamento !== undefined) f.set("mapeamento", JSON.stringify(mapeamento));
  return f;
}

let banco: ReturnType<typeof bancoFalso>;

beforeEach(() => {
  banco = bancoFalso();
  exigirMembro.mockReset().mockResolvedValue({ email: "dono@exemplo.com", nome: "Dono" });
  criarClienteServidor.mockReset().mockResolvedValue(banco.cliente);
  lerConfiguracoes.mockReset().mockResolvedValue({
    aliquotasShopee: { comissao: 14, servico: 2, transacao: 0 },
  });
  revalidatePath.mockReset();
});

describe("segurança", () => {
  it("as duas actions chamam exigirMembro primeiro e param se ele falha", async () => {
    exigirMembro.mockRejectedValue(new Error("redirect"));
    await expect(previsualizarImportacao(form("a,b\n1,2"))).rejects.toThrow("redirect");
    await expect(confirmarImportacao(form("a,b\n1,2"))).rejects.toThrow("redirect");
    expect(criarClienteServidor).not.toHaveBeenCalled();
  });
});

describe("validação do arquivo", () => {
  it("arquivo de 6 MB", async () => {
    const r = await previsualizarImportacao(form(new Uint8Array(6 * 1024 * 1024)));
    expect(r).toEqual({ ok: false, erro: "Arquivo maior que 5 MB" });
  });

  it(".xlsx", async () => {
    const r = await previsualizarImportacao(form("x", "pedidos.xlsx"));
    expect(r).toEqual({
      ok: false,
      erro: "Salve a planilha como CSV (Arquivo → Salvar como → CSV) e envie de novo",
    });
  });

  it("sem arquivo", async () => {
    const r = await previsualizarImportacao(new FormData());
    expect(r.ok).toBe(false);
  });

  it("mapeamento com JSON inválido", async () => {
    const f = form(bytes("pedidos-virgula.csv"));
    f.set("mapeamento", "{nao e json");
    expect((await previsualizarImportacao(f)).ok).toBe(false);
    f.set("mapeamento", JSON.stringify({ campo_inventado: "x" }));
    expect((await previsualizarImportacao(f)).ok).toBe(false);
  });
});

describe("fixture pedidos-virgula.csv", () => {
  it("prévia: 2 pedidos novos, sem erros, colunas reconhecidas", async () => {
    const r = await previsualizarImportacao(form(bytes("pedidos-virgula.csv")));
    if (!r.ok) throw new Error(r.erro);
    expect(r.faltantes).toEqual([]);
    expect(r.erros).toEqual([]);
    expect(r.totalLinhas).toBe(3);
    expect(r.previa).toMatchObject({ novos: 2, atualizados: 0, iguais: 0 });
    expect(r.exemplos.id_pedido).toBe("2612010001");
    expect(r.estimados).toEqual({ taxa: 0, frete: 0 });
    expect(r.avisos).toEqual([]);
    expect(banco.gravacoes).toHaveLength(0); // prévia não grava
  });

  it("confirmar grava receita bruta e desconto separado, e salva o mapeamento", async () => {
    const r = await confirmarImportacao(form(bytes("pedidos-virgula.csv")));
    expect(r).toEqual({ ok: true, novos: 2, atualizados: 0, ignoradas: 0, iguais: 0 });
    const p = banco.pedidos.get("2612010001")!;
    // 3 unidades x 64,95 = 194,85 bruto; desconto 5,00 fica à parte
    expect(p.receita).toBe(194.85);
    expect(p.desconto).toBe(5);
    expect(p.taxa_canal).toBe(20.6);
    expect(p.taxa_estimada).toBe(false);
    expect(p.frete_vendedor).toBe(7.5);
    expect(p.importacao_id).toBe("imp-1");
    expect(p.itens).toHaveLength(2);
    const c = banco.pedidos.get("2612010002")!;
    expect(c.status).toBe("cancelado");
    expect(c.cancelado_em).toBe("2026-12-02T18:45:00.000Z");
    expect(banco.tabelas.importacoes[0]).toMatchObject({
      canal: "shopee",
      nome_arquivo: "pedidos.csv",
      linhas_total: 3,
      pedidos_novos: 2,
      criado_por: "dono@exemplo.com",
    });
    expect(banco.tabelas.configuracoes[0]).toMatchObject({ chave: "mapeamento_shopee" });
    expect(JSON.stringify(banco.gravacoes)).not.toMatch(/comprador|cpf/i);
  });

  it("o mesmo arquivo 2 vezes: na 2ª tudo igual, nada regravado, com aviso", async () => {
    await confirmarImportacao(form(bytes("pedidos-virgula.csv")));
    const antes = banco.gravacoes.length;

    const r = await previsualizarImportacao(form(bytes("pedidos-virgula.csv")));
    if (!r.ok) throw new Error(r.erro);
    expect(r.previa).toMatchObject({ novos: 0, atualizados: 0, iguais: 2 });
    expect(r.avisos[0]).toMatch(/^Este arquivo já foi importado em /);
    expect(r.jaImportadoEm).not.toBeNull();

    const c = await confirmarImportacao(form(bytes("pedidos-virgula.csv")));
    expect(c).toMatchObject({ ok: true, novos: 0, atualizados: 0, iguais: 2 });
    expect(banco.gravacoes).toHaveLength(antes);
  });

  it("status que mudou conta como atualizado", async () => {
    await confirmarImportacao(form(bytes("pedidos-virgula.csv")));
    const alterado = Buffer.from(bytes("pedidos-virgula.csv").toString("utf8").replace(/Concluído/g, "Cancelado"));
    const r = await previsualizarImportacao(form(alterado));
    if (!r.ok) throw new Error(r.erro);
    expect(r.previa).toMatchObject({ novos: 0, atualizados: 1, iguais: 1 });
    expect(r.avisos.join(" ")).not.toMatch(/já foi importado/); // arquivo diferente
    const c = await confirmarImportacao(form(alterado));
    expect(c).toMatchObject({ ok: true, novos: 0, atualizados: 1 });
    expect(banco.pedidos.get("2612010001")!.status).toBe("cancelado");
  });

  it("sem coluna obrigatória: não grava e lista as faltantes", async () => {
    const sem = "ID do pedido,Nome do Produto,Quantidade\nA1,Camisa,1\n";
    const r = await previsualizarImportacao(form(sem));
    if (!r.ok) throw new Error(r.erro);
    expect(r.faltantes).toEqual(["status", "data_pedido", "preco_unitario"]);
    expect(r.previa).toBeNull();
    const c = await confirmarImportacao(form(sem));
    expect(c.ok).toBe(false);
    expect(banco.gravacoes).toHaveLength(0);
    expect(banco.tabelas.importacoes).toHaveLength(0);
  });

  it("mapeamento enviado pela tela vence a sugestão", async () => {
    const csv = "Pedido,Situação,Quando,Qtd,Valor\nZ9,Pago,05/12/2026 08:00,2,\"10,00\"\n";
    const r = await previsualizarImportacao(
      form(csv, "x.csv", {
        id_pedido: "Pedido", status: "Situação", data_pedido: "Quando",
        quantidade: "Qtd", preco_unitario: "Valor", titulo: "Coluna que não existe",
      }),
    );
    if (!r.ok) throw new Error(r.erro);
    expect(r.faltantes).toEqual([]);
    expect(r.mapeamento.titulo).toBeUndefined();
    expect(r.previa?.novos).toBe(0);
    // sem SKU nem título o item é erro de linha (linha 2), pedido não entra
    expect(r.erros[0].linha).toBe(2);
  });
});

describe("fixture pedidos-ponto-e-virgula-bom.csv", () => {
  it("BOM, ; e valores em R$", async () => {
    const r = await confirmarImportacao(form(bytes("pedidos-ponto-e-virgula-bom.csv")));
    expect(r).toMatchObject({ ok: true, novos: 2, ignoradas: 0 });
    const p = banco.pedidos.get("2612020001")!;
    expect(p.receita).toBe(1234.56);
    expect(p.taxa_canal).toBe(172.84 + 24.69);
    expect(p.status).toBe("pago");
    expect(p.data_venda).toBe("2026-12-02T11:15:00.000+00:00");
    expect(banco.pedidos.get("2612020002")!.receita).toBe(179.7);
  });
});

describe("fixture pedidos-sem-taxas.csv", () => {
  it("estima taxa e frete, avisa status estranho e conta itens sem vínculo", async () => {
    banco.tabelas.variacoes.push({ sku: "CAM-ONCA-PRE-M" });
    const r = await previsualizarImportacao(form(bytes("pedidos-sem-taxas.csv")));
    if (!r.ok) throw new Error(r.erro);
    expect(r.estimados).toEqual({ taxa: 3, frete: 3 });
    expect(r.avisos.join(" ")).toContain("Aguardando algo estranho");
    // só o pedido 1 tem SKU cadastrado; Caneca (sem SKU) e CAM-ONCA-PRE-G não
    expect(r.previa).toMatchObject({ novos: 3, semVinculo: 2 });
    await confirmarImportacao(form(bytes("pedidos-sem-taxas.csv")));
    const p = banco.pedidos.get("2612030001")!;
    expect(p.taxa_canal).toBe(16); // 14% + 2% de 100,00
    expect(p.taxa_estimada).toBe(true);
    expect(banco.pedidos.get("2612030002")!.status).toBe("devolvido");
    expect((banco.pedidos.get("2612030002")!.itens as { chave_externa: string }[])[0].chave_externa).toBe("titulo:caneca lobo");
  });
});

describe("reimportação com linha estragada", () => {
  it("o pedido não vira atualizado e nada é apagado", async () => {
    await confirmarImportacao(form(bytes("pedidos-virgula.csv")));
    const estragado = bytes("pedidos-virgula.csv")
      .toString("utf8")
      .replace("CAM-ONCA-BRA-G,\"Camiseta Onça, branca\",1,", "CAM-ONCA-BRA-G,\"Camiseta Onça, branca\",,");
    const r = await previsualizarImportacao(form(Buffer.from(estragado)));
    if (!r.ok) throw new Error(r.erro);
    expect(r.erros).toHaveLength(1);
    expect(r.previa).toMatchObject({ novos: 0, atualizados: 0, iguais: 1 });
    const c = await confirmarImportacao(form(Buffer.from(estragado)));
    // a linha ruim + a linha boa do mesmo pedido descartado
    expect(c).toMatchObject({ ok: true, atualizados: 0, ignoradas: 2 });
    expect(banco.tabelas.importacoes.at(-1)).toMatchObject({ linhas_ignoradas: 2 });
    expect((banco.pedidos.get("2612010001")!.itens as unknown[]).length).toBe(2);
  });
});

describe("erros inesperados", () => {
  it("mostra mensagem amigável e não o detalhe técnico", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    banco.cliente.rpc = async () => {
      throw new TypeError("Cannot read properties of undefined (reading 'x')");
    };
    const r = await confirmarImportacao(form(bytes("pedidos-virgula.csv")));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro).not.toMatch(/TypeError|Cannot read/);
    log.mockRestore();
  });
});
