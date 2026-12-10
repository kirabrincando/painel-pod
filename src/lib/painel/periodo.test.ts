import { describe, expect, it } from "vitest";
import { resolverPeriodo } from "@/lib/painel/periodo";

const HOJE = new Date("2026-12-10T15:00:00Z");

describe("resolverPeriodo", () => {
  it("lê os quatro presets", () => {
    expect(resolverPeriodo("7d", HOJE)).toEqual({
      preset: "7d",
      periodo: { inicio: "2026-12-04", fim: "2026-12-10" },
    });
    expect(resolverPeriodo("mes", HOJE).periodo).toEqual({ inicio: "2026-12-01", fim: "2026-12-10" });
    expect(resolverPeriodo("mes_anterior", HOJE).periodo).toEqual({
      inicio: "2026-11-01",
      fim: "2026-11-30",
    });
  });

  it("período inválido, ausente ou fora do tipo cai em 30d", () => {
    for (const v of ["", "90d", "mes ", "__proto__", undefined, null, 7, ["7d", "mes"]]) {
      const r = resolverPeriodo(v, HOJE);
      expect(r.preset).toBe(v && Array.isArray(v) ? "7d" : "30d");
    }
    expect(resolverPeriodo("lixo", HOJE).periodo).toEqual({ inicio: "2026-11-11", fim: "2026-12-10" });
  });
});
