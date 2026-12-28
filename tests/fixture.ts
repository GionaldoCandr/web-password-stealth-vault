import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "@/lib/prisma";
import type { VaultCategory } from "@/generated/prisma/client";

export async function bersihkanDb() {
  await prisma.auditLog.deleteMany();
  await prisma.vaultCredential.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.user.deleteMany();
}

export async function buatAkunUji(
  nama: string,
  peran: "ADMIN" | "PENGGUNA" = "PENGGUNA"
) {
  const email = `${nama}@uji.local`;
  const password = process.env.SANDI_UJI;
  if (!password || password.length < 8) {
    throw new Error("Variabel SANDI_UJI belum diisi di .env.test (minimal 8 karakter).");
  }

  // Gunakan hasher bawaan Better Auth (scrypt) agar seed berjalan tanpa mengimpor `server-only`
  const userId = randomUUID();
  const passwordHash = await hashPassword(password);

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        id: userId,
        name: nama,
        email,
        emailVerified: false,
        role: peran,
      },
    });

    await tx.account.create({
      data: {
        id: randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: passwordHash,
      },
    });

    return user;
  });
}

export async function buatCredentialUji(
  pemilikId: string,
  service: string,
  category: VaultCategory = "work",
  id?: number,
  options?: { username?: string; notes?: string; denganAuditLog?: boolean }
) {
  return prisma.vaultCredential.create({
    data: {
      ...(id !== undefined ? { id } : {}),
      service,
      category,
      username: options?.username ?? `${service.split(".")[0]}-uji`,
      encryptedSecret: "U2FsdGVkX19SyntheticTestCipher2026=",
      isActive: true,
      notes: options?.notes ?? "Data sintetis untuk pengujian otomatis Modul 12.",
      pemilikId,
      ...(options?.denganAuditLog
        ? {
            auditLogs: {
              create: {
                deviceId: "PC-UJI-9001",
                action: "SEED_AUDIT",
                securityRate: 5,
                details: "Log audit sintetis pengunci relasi onDelete: Restrict.",
              },
            },
          }
        : {}),
    },
  });
}
