import "dotenv/config";
import { prisma } from "@/lib/prisma";
import { bersihkanDb, buatAkunUji, buatCredentialUji } from "../tests/fixture";

async function main() {
  const url = process.env.DATABASE_URL ?? "";
  if (!url.includes("_uji")) {
    throw new Error("seed-uji.ts hanya boleh dijalankan pada basis data uji (*_uji).");
  }

  await bersihkanDb();

  const p1 = await buatAkunUji("pengguna1", "PENGGUNA");
  const p2 = await buatAkunUji("pengguna2", "PENGGUNA");
  await buatAkunUji("admin", "ADMIN");

  // ID tetap 9001 (memiliki AuditLog -> uji 409 Conflict) & 9002 (milik pengguna2 -> uji IDOR 404)
  await buatCredentialUji(p1.id, "portal-kampus.uji.local", "campus", 9001, {
    username: "mhs.satu@uji.local",
    notes: "Item milik pengguna1 dengan relasi log audit aktif.",
    denganAuditLog: true,
  });
  await buatCredentialUji(p2.id, "fin-gateway.uji.local", "finance", 9002, {
    username: "operator.dua@uji.local",
    notes: "Item rahasia milik pengguna2 untuk verifikasi anti-IDOR.",
  });

  console.log("Seed uji selesai: 3 akun dan 2 item sintetis.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
