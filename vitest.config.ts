import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Mesmo alias do tsconfig.json
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    // Só o código do app: pod-analise/ e .superpowers/ ficam de fora
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
