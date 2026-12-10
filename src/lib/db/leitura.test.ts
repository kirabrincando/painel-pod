import { describe, expect, it } from "vitest";
import { lerPorLotes } from "@/lib/db/leitura";

describe("lerPorLotes", () => {
  it("limita as consultas simultâneas e mantém todos os resultados", async () => {
    const ids = Array.from({ length: 1000 }, (_, i) => String(i)); // 10 lotes
    let ativas = 0;
    let maximo = 0;
    const lidos = await lerPorLotes<string>(
      ids,
      (lote, de) =>
        (async () => {
          ativas += 1;
          maximo = Math.max(maximo, ativas);
          await new Promise((r) => setTimeout(r, 5));
          ativas -= 1;
          return { data: de === 0 ? lote : [], error: null };
        })(),
      "erro",
    );
    expect(lidos).toHaveLength(1000);
    expect(maximo).toBeLessThanOrEqual(4);
  });
});
