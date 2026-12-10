// Período escolhido na URL (?periodo=...). Qualquer valor desconhecido cai em
// 30 dias: a página nunca quebra por causa de um endereço editado à mão.
import { periodoPreset, type Periodo } from "@/lib/lucro/datas";

export const PRESETS_PERIODO = ["7d", "30d", "mes", "mes_anterior"] as const;
export type PresetPeriodo = (typeof PRESETS_PERIODO)[number];

export const PRESET_PADRAO: PresetPeriodo = "30d";

export function resolverPeriodo(
  param: unknown,
  hoje: Date = new Date(),
): { preset: PresetPeriodo; periodo: Periodo } {
  const bruto = Array.isArray(param) ? param[0] : param;
  const preset =
    typeof bruto === "string" &&
    (PRESETS_PERIODO as readonly string[]).includes(bruto)
      ? (bruto as PresetPeriodo)
      : PRESET_PADRAO;
  return { preset, periodo: periodoPreset(preset, hoje) };
}
