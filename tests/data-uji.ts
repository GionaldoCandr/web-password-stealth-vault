import { prisma } from "@/lib/prisma";
import type { Pengguna } from "@/lib/otorisasi";

export const A: Pengguna = {
  id: "uji-a",
  peran: "PENGGUNA",
  email: "uji-a@contoh.test",
  name: "Operator A",
};

export const B: Pengguna = {
  id: "uji-b",
  peran: "PENGGUNA",
  email: "uji-b@contoh.test",
  name: "Operator B",
};

export const ADMIN: Pengguna = {
  id: "uji-admin",
  peran: "ADMIN",
  email: "uji-admin@contoh.test",
  name: "Admin Sistem",
};

const akun = (p: Pengguna) => ({
  id: p.id,
  name: p.name ?? p.id,
  email: p.email ?? `${p.id}@contoh.test`,
  emailVerified: false,
  role: p.peran,
  createdAt: new Date(),
  updatedAt: new Date(),
});

export async function bersihkanDataUji() {
  await prisma.auditLog.deleteMany();
  await prisma.vaultCredential.deleteMany();
  await prisma.user.deleteMany({
    where: { email: { endsWith: "@contoh.test" } },
  });
  await prisma.user.createMany({ data: [A, B, ADMIN].map(akun) });
}

export async function buatDataUji() {
  await bersihkanDataUji();
  return prisma.vaultCredential.create({
    data: {
      service: "vault-milik-a.contoh.test",
      category: "work",
      username: "operator-a",
      encryptedSecret: "U2FsdGVkX19OwnerACipherText01=",
      isActive: true,
      notes: "Data uji kepemilikan milik Pengguna A.",
      pemilikId: A.id,
    },
  });
}
