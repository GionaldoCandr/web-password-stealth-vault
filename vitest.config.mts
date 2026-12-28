import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => ({
  plugins: [tsconfigPaths()],
  test: {
    coverage: {
      provider: "v8",
      include: ["src/lib/**/*.ts", "src/app/vault/actions.ts", "src/app/(auth)/actions.ts"],
      exclude: [
        "src/lib/prisma.ts",
        "src/lib/auth.ts",
        "src/lib/crypto-mock.ts",
        "src/lib/utils.ts",
      ],
      reporter: ["text", "html"],
      thresholds: { lines: 70, branches: 60 },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "node",
          include: [
            "tests/unit/**/*.test.ts",
            "tests/eksternal/**/*.test.ts",
            "tests/api/advisories.test.ts",
            "tests/api/credential-idor.test.ts",
          ],
          unstubGlobals: true,
        },
      },
      {
        extends: true,
        test: {
          name: "integrasi",
          environment: "node",
          include: [
            "tests/integrasi/**/*.test.ts",
            "tests/aksi/**/*.test.ts",
            "tests/api/credentials.test.ts",
            "tests/api/credentials-id.test.ts",
            "tests/api/audit-logs.test.ts",
            "tests/api/akses-credential.test.ts",
          ],
          env: loadEnv(mode || "test", process.cwd(), ""),
          setupFiles: ["./tests/setup-integrasi.ts"],
          fileParallelism: false, // satu basis data uji produk_uji dipakai bergantian
        },
      },
    ],
  },
}));
