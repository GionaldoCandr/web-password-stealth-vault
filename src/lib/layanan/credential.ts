import "server-only";
import { prisma } from "@/lib/prisma";
import { cakupanCredential, type Pengguna } from "@/lib/otorisasi";
import type {
  KueriCredential,
  MasukanAuditLogBaru,
  MasukanCredentialBaru,
  MasukanCredentialUbah,
} from "@/lib/skema";

// =========================================================================
// 1. Kredensial Brankas (VaultCredential) — Selalu disaring cakupanCredential(p)
// =========================================================================

export function daftarCredentialVault(p: Pengguna) {
  return prisma.vaultCredential.findMany({
    where: cakupanCredential(p),
    include: {
      auditLogs: {
        select: {
          id: true,
          deviceId: true,
          action: true,
          securityRate: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function daftarCredentialPaginasi(
  p: Pengguna,
  { halaman, batas, kategori, q }: KueriCredential
) {
  const scope = cakupanCredential(p);
  const where = {
    ...scope,
    ...(kategori ? { category: kategori } : {}),
    ...(q
      ? {
          isActive: true,
          service: { contains: q, mode: "insensitive" as const },
        }
      : {}),
  };

  const [data, total] = await prisma.$transaction([
    prisma.vaultCredential.findMany({
      where,
      orderBy: { id: "asc" },
      skip: (halaman - 1) * batas,
      take: batas,
    }),
    prisma.vaultCredential.count({ where }),
  ]);

  return { data, total };
}

export function detailCredentialMilik(p: Pengguna, id: number) {
  return prisma.vaultCredential.findFirst({
    where: { id, ...cakupanCredential(p) },
  });
}

export function detailCredentialLengkapMilik(p: Pengguna, id: number) {
  return prisma.vaultCredential.findFirst({
    where: { id, ...cakupanCredential(p) },
    include: {
      auditLogs: {
        orderBy: { createdAt: "desc" },
      },
    },
  });
}

export function buatCredentialMilik(p: Pengguna, data: MasukanCredentialBaru) {
  // pemilikId selalu diambil dari sesi terverifikasi di server, bukan dari input pengguna
  return prisma.vaultCredential.create({
    data: {
      ...data,
      pemilikId: p.id,
    },
  });
}

export async function ubahCredentialMilik(
  p: Pengguna,
  id: number,
  data: MasukanCredentialUbah
) {
  const hasil = await prisma.vaultCredential.updateMany({
    where: { id, ...cakupanCredential(p) },
    data,
  });

  if (hasil.count === 0) return null;

  return prisma.vaultCredential.findFirst({
    where: { id, ...cakupanCredential(p) },
  });
}

export type HasilHapusCredentialApi = "deleted" | "not_found" | "conflict";

export async function hapusCredentialApiMilik(
  p: Pengguna,
  id: number
): Promise<HasilHapusCredentialApi> {
  // Cek kepemilikan terlebih dahulu agar ID milik pengguna lain dijawab 404 (tidak membocorkan 409)
  const target = await prisma.vaultCredential.findFirst({
    where: { id, ...cakupanCredential(p) },
    select: {
      id: true,
      _count: { select: { auditLogs: true } },
    },
  });

  if (!target) return "not_found";
  if (target._count.auditLogs > 0) return "conflict";

  const del = await prisma.vaultCredential.deleteMany({
    where: { id, ...cakupanCredential(p) },
  });

  return del.count > 0 ? "deleted" : "not_found";
}

export async function hapusCredentialTransaksionalMilik(
  p: Pengguna,
  id: number
): Promise<boolean> {
  const scope = cakupanCredential(p);
  const target = await prisma.vaultCredential.findFirst({
    where: { id, ...scope },
    select: { id: true },
  });

  if (!target) return false;

  const [, deletedParent] = await prisma.$transaction([
    prisma.auditLog.deleteMany({
      where: { credentialId: id, credential: scope },
    }),
    prisma.vaultCredential.deleteMany({
      where: { id, ...scope },
    }),
  ]);

  return deletedParent.count > 0;
}

// =========================================================================
// 2. Relasi 1:N Log Audit (AuditLog) — Melewati kepemilikan induk
// =========================================================================

export async function daftarAuditLogMilik(p: Pengguna, credentialId: number) {
  const credential = await prisma.vaultCredential.findFirst({
    where: { id: credentialId, ...cakupanCredential(p) },
    select: { auditLogs: { orderBy: { id: "desc" } } },
  });

  return credential ? credential.auditLogs : null;
}

export async function buatAuditLogMilik(
  p: Pengguna,
  credentialId: number,
  data: MasukanAuditLogBaru
) {
  const induk = await prisma.vaultCredential.findFirst({
    where: { id: credentialId, ...cakupanCredential(p) },
    select: { id: true },
  });

  if (!induk) return null;

  return prisma.auditLog.create({
    data: {
      credentialId: induk.id,
      ...data,
    },
  });
}

export async function hapusAuditLogMilik(
  p: Pengguna,
  logId: number,
  credentialId: number
): Promise<boolean> {
  const hasil = await prisma.auditLog.deleteMany({
    where: {
      id: logId,
      credentialId,
      credential: cakupanCredential(p),
    },
  });

  return hasil.count > 0;
}
