import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // bcrypt maliyeti 12 (T1); giriş akışı testleri birkaç saniye sürebilir.
    testTimeout: 20_000,
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "lcov"],
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/index.ts", "src/types/**"],
      thresholds: {
        // Backend satır kapsamı ≥ %70; DIR modülünde dal kapsamı %100 (kalite hedefleri).
        lines: 70,
        "src/dir.ts": { branches: 100 },
      },
    },
  },
});
