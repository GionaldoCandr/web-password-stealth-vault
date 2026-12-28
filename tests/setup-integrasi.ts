import { afterAll, vi } from "vitest";

// Modul DAL mengimpor "server-only"; tiru agar dapat diimpor oleh Vitest
vi.mock("server-only", () => ({}));

// Penjaga keamanan: hentikan seluruh pengujian bila DATABASE_URL tidak mengarah ke basis data uji
const url = process.env.DATABASE_URL ?? "";
if (!url.includes("_uji")) {
  throw new Error(
    `DATABASE_URL bukan basis data uji (wajib memuat "_uji"). Periksa .env.test. Nilai DB saat ini: ${
      url ? new URL(url).pathname : "<kosong>"
    }`
  );
}

import { prisma } from "@/lib/prisma";

afterAll(async () => {
  await prisma.$disconnect();
});
