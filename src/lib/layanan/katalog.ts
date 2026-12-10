import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";

// Data bersama: metadata direktori layanan publik Stealth Vault.
// Kebijakan keamanan: kolom sensitif (username, encryptedSecret, notes) dan AuditLog
// tidak pernah dipilih maupun dimasukkan ke shared cache ("use cache").
export async function daftarLayananPublik() {
  "use cache";
  cacheLife("hours");
  cacheTag("vault-catalog");

  const items = await prisma.vaultCredential.findMany({
    select: {
      id: true,
      service: true,
      category: true,
      isActive: true,
      createdAt: true,
    },
    orderBy: { id: "asc" },
  });

  // Timestamp ikut disimpan di cache agar perilaku cacheLife dan revalidateTag teramati
  return { items, diambilPada: new Date().toISOString() };
}
