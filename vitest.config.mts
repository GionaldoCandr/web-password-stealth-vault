import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => ({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    env: loadEnv(mode, process.cwd(), ""), // mode = "test" -> memuat .env.test
    fileParallelism: false, // satu basis data uji produk_test dipakai bergantian
    unstubGlobals: true, // fetch asli dikembalikan sebelum setiap uji
  },
}));
