import { describe, expect, it } from "vitest";
import {
  custoNaData,
  diaBR,
  periodoAnterior,
  periodoPreset,
} from "@/lib/lucro/datas";

describe("diaBR", () => {
  it("usa o dia de São Paulo, não o UTC", () => {
    expect(diaBR("2026-12-02T01:30:00Z")).toBe("2026-12-01");
    expect(diaBR("2026-12-02T03:00:00Z")).toBe("2026-12-02");
    expect(diaBR("2026-12-02T10:00:00-03:00")).toBe("2026-12-02");
  });

  it("recusa data inválida", () => {
    expect(() => diaBR("ontem")).toThrow("Data inválida");
  });
});

describe("periodoAnterior", () => {
  it("tem o mesmo número de dias, imediatamente antes", () => {
    expect(periodoAnterior({ inicio: "2026-12-01", fim: "2026-12-07" })).toEqual(
      { inicio: "2026-11-24", fim: "2026-11-30" },
    );
  });

  it("um dia só", () => {
    expect(periodoAnterior({ inicio: "2026-03-01", fim: "2026-03-01" })).toEqual(
      { inicio: "2026-02-28", fim: "2026-02-28" },
    );
  });
});

describe("periodoPreset", () => {
  // 2026-12-10 12:00 em Brasília
  const hoje = new Date("2026-12-10T15:00:00Z");

  it("7d e 30d incluem hoje", () => {
    expect(periodoPreset("7d", hoje)).toEqual({ inicio: "2026-12-04", fim: "2026-12-10" });
    expect(periodoPreset("30d", hoje)).toEqual({ inicio: "2026-11-11", fim: "2026-12-10" });
  });

  it("mês vai do dia 1 até hoje; mês anterior é o mês fechado", () => {
    expect(periodoPreset("mes", hoje)).toEqual({ inicio: "2026-12-01", fim: "2026-12-10" });
    expect(periodoPreset("mes_anterior", hoje)).toEqual({ inicio: "2026-11-01", fim: "2026-11-30" });
  });

  it("virada de ano e fevereiro", () => {
    expect(periodoPreset("mes_anterior", new Date("2027-01-15T15:00:00Z"))).toEqual({
      inicio: "2026-12-01",
      fim: "2026-12-31",
    });
    expect(periodoPreset("mes_anterior", new Date("2028-03-02T15:00:00Z"))).toEqual({
      inicio: "2028-02-01",
      fim: "2028-02-29",
    });
  });

  it("à 1h UTC ainda é o dia anterior em Brasília", () => {
    expect(periodoPreset("mes", new Date("2026-12-01T01:00:00Z"))).toEqual({
      inicio: "2026-11-01",
      fim: "2026-11-30",
    });
  });
});

describe("custoNaData", () => {
  const A = "forn-a";
  const B = "forn-b";
  const historico = [
    { fornecedorId: A, centavos: 3000, vigenteDesde: "2026-01-01T00:00:00Z" },
    { fornecedorId: A, centavos: 3500, vigenteDesde: "2026-06-01T00:00:00Z" },
    { fornecedorId: A, centavos: 4000, vigenteDesde: "2026-12-01T00:00:00Z" },
    { fornecedorId: B, centavos: 9999, vigenteDesde: "2026-01-01T00:00:00Z" },
  ];

  it("usa o custo vigente na data da venda", () => {
    expect(custoNaData(historico, A, "2026-07-15T12:00:00Z")).toBe(3500);
    expect(custoNaData(historico, A, "2026-12-05T12:00:00Z")).toBe(4000);
  });

  it("ignora custo com vigência posterior à venda", () => {
    expect(custoNaData(historico, A, "2026-05-31T23:59:59Z")).toBe(3000);
  });

  it("null sem histórico, sem custo ainda vigente ou de outro fornecedor", () => {
    expect(custoNaData([], A, "2026-07-15T12:00:00Z")).toBeNull();
    expect(custoNaData(historico, A, "2025-12-31T00:00:00Z")).toBeNull();
    expect(custoNaData(historico, "outro", "2026-07-15T12:00:00Z")).toBeNull();
  });

  it("não depende da ordem do histórico", () => {
    expect(custoNaData([...historico].reverse(), A, "2026-07-15T12:00:00Z")).toBe(3500);
  });
});
