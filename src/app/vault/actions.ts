"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { ambilSesi } from "@/lib/dal";
import { catatKejadian } from "@/lib/log-keamanan";
import { boleh } from "@/lib/otorisasi";
import {
  buatAuditLogMilik,
  buatCredentialMilik,
  detailCredentialMilik,
  hapusAuditLogMilik,
  hapusCredentialTransaksionalMilik,
  ubahCredentialMilik,
} from "@/lib/layanan/credential";
import { skemaAuditLog, skemaId, skemaVaultCredential } from "@/lib/skema";

export type StatusAksi = {
  sukses?: boolean;
  pesan?: string;
  galat?: Record<string, string[]>;
};

// =========================================================================
// 1. CREATE: Tambah Kredensial Baru (sesi -> izin -> validasi -> pemilikId dari sesi)
// =========================================================================
export async function tambahCredential(
  _prevState: StatusAksi,
  formData: FormData
): Promise<StatusAksi> {
  const p = await ambilSesi();
  if (!p) {
    catatKejadian("akses_ditolak", { rute: "ACTION tambahCredential", status: 401 });
    return { sukses: false, pesan: "Silakan masuk terlebih dahulu." };
  }
  if (!boleh(p, "credential:buat")) {
    catatKejadian("akses_ditolak", {
      userId: p.id,
      rute: "ACTION tambahCredential",
      status: 403,
    });
    return { sukses: false, pesan: "Akses ditolak." };
  }

  const dataMentah = {
    service: formData.get("service"),
    category: formData.get("category"),
    username: formData.get("username"),
    encryptedSecret: formData.get("encryptedSecret"),
    isActive: formData.get("isActive"),
    notes: formData.get("notes") || undefined,
  };

  const validasi = skemaVaultCredential.safeParse(dataMentah);
  if (!validasi.success) {
    return {
      sukses: false,
      pesan: "Gagal memvalidasi masukan kredensial.",
      galat: validasi.error.flatten().fieldErrors,
    };
  }

  try {
    await buatCredentialMilik(p, validasi.data);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return {
        sukses: false,
        pesan: "Nama layanan sudah terdaftar dalam brankas.",
        galat: {
          service: ["Nama layanan (service) ini sudah digunakan. Gunakan domain yang berbeda."],
        },
      };
    }
    console.error("Galat tak terduga saat menambah kredensial:", error);
    return {
      sukses: false,
      pesan: "Terjadi kesalahan internal pada basis data.",
    };
  }

  updateTag("vault-catalog");
  revalidatePath("/vault");
  return {
    sukses: true,
    pesan: "Kredensial baru berhasil disimpan secara persisten ke PostgreSQL.",
  };
}

// =========================================================================
// 2. UPDATE: Ubah Kredensial (sesi -> validasi -> mutasi berfilter pemilik)
// =========================================================================
export async function ubahCredential(
  id: number,
  _prevState: StatusAksi,
  formData: FormData
): Promise<StatusAksi> {
  const p = await ambilSesi();
  if (!p) {
    catatKejadian("akses_ditolak", { rute: "ACTION ubahCredential", status: 401 });
    return { sukses: false, pesan: "Silakan masuk terlebih dahulu." };
  }

  const validId = skemaId.safeParse(id);
  if (!validId.success) {
    return { sukses: false, pesan: "ID kredensial tidak valid." };
  }

  const dataMentah = {
    service: formData.get("service"),
    category: formData.get("category"),
    username: formData.get("username"),
    encryptedSecret: formData.get("encryptedSecret"),
    isActive: formData.get("isActive"),
    notes: formData.get("notes") || undefined,
  };

  const validasi = skemaVaultCredential.safeParse(dataMentah);
  if (!validasi.success) {
    return {
      sukses: false,
      pesan: "Gagal memvalidasi pembaruan kredensial.",
      galat: validasi.error.flatten().fieldErrors,
    };
  }

  try {
    const diperbarui = await ubahCredentialMilik(p, validId.data, validasi.data);
    if (!diperbarui) {
      catatKejadian("akses_ditolak", {
        userId: p.id,
        credentialId: validId.data,
        rute: "ACTION ubahCredential",
        status: 404,
      });
      return {
        sukses: false,
        pesan: "Kredensial tidak ditemukan.",
      };
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return {
        sukses: false,
        pesan: "Nama layanan sudah digunakan oleh kredensial lain.",
        galat: {
          service: ["Nama layanan (service) ini bentrok dengan akun lain."],
        },
      };
    }
    console.error("Galat tak terduga saat memperbarui kredensial:", error);
    throw error;
  }

  updateTag("vault-catalog");
  revalidatePath("/vault");
  revalidatePath(`/vault/${validId.data}`);
  return {
    sukses: true,
    pesan: "Perubahan kredensial berhasil disimpan.",
  };
}

// =========================================================================
// 3. DELETE: Hapus Kredensial & Relasi AuditLog (sesi -> validasi -> kepemilikan)
// =========================================================================
export async function hapusCredential(
  _prevState: StatusAksi,
  formData: FormData
): Promise<StatusAksi> {
  const p = await ambilSesi();
  if (!p) {
    catatKejadian("akses_ditolak", { rute: "ACTION hapusCredential", status: 401 });
    return { sukses: false, pesan: "Silakan masuk terlebih dahulu." };
  }

  const validId = skemaId.safeParse(formData.get("id"));
  if (!validId.success) {
    return { sukses: false, pesan: "ID kredensial tidak valid." };
  }

  const terhapus = await hapusCredentialTransaksionalMilik(p, validId.data);
  if (!terhapus) {
    catatKejadian("akses_ditolak", {
      userId: p.id,
      credentialId: validId.data,
      rute: "ACTION hapusCredential",
      status: 404,
    });
    return { sukses: false, pesan: "Kredensial tidak ditemukan." };
  }

  updateTag("vault-catalog");
  revalidatePath("/vault");

  const redirectTo = formData.get("redirectTo");
  if (typeof redirectTo === "string" && redirectTo === "/vault") {
    redirect("/vault");
  }

  return { sukses: true, pesan: "Kredensial dihapus." };
}

// =========================================================================
// 4. CREATE: Tambah Rekam Jejak Audit (AuditLog) — Wajib Pemilik Induk
// =========================================================================
export async function tambahAuditLog(
  credentialId: number,
  _prevState: StatusAksi,
  formData: FormData
): Promise<StatusAksi> {
  const p = await ambilSesi();
  if (!p) {
    return { sukses: false, pesan: "Silakan masuk terlebih dahulu." };
  }
  if (!boleh(p, "audit-log:buat-milik")) {
    return { sukses: false, pesan: "Akses ditolak." };
  }

  const validId = skemaId.safeParse(credentialId);
  if (!validId.success) {
    return { sukses: false, pesan: "ID kredensial tidak valid." };
  }

  const dataMentah = {
    deviceId: formData.get("deviceId"),
    action: formData.get("action"),
    securityRate: formData.get("securityRate"),
    details: formData.get("details"),
  };

  const validasi = skemaAuditLog.safeParse(dataMentah);
  if (!validasi.success) {
    return {
      sukses: false,
      pesan: "Gagal memvalidasi masukan log audit.",
      galat: validasi.error.flatten().fieldErrors,
    };
  }

  const induk = await detailCredentialMilik(p, validId.data);
  if (!induk) {
    catatKejadian("akses_ditolak", {
      userId: p.id,
      credentialId: validId.data,
      rute: "ACTION tambahAuditLog",
      status: 404,
    });
    return {
      sukses: false,
      pesan: "Kredensial induk tidak ditemukan.",
    };
  }

  try {
    await buatAuditLogMilik(p, validId.data, validasi.data);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return {
        sukses: false,
        pesan: "Perangkat ini sudah mencatat log audit pada kredensial ini.",
        galat: {
          deviceId: ["Perangkat ini sudah memiliki catatan status audit aktif."],
        },
      };
    }
    console.error("Galat tak terduga saat menambah log audit:", error);
    return {
      sukses: false,
      pesan: "Terjadi kesalahan sistem saat menyimpan log audit.",
    };
  }

  revalidatePath(`/vault/${validId.data}`);
  return {
    sukses: true,
    pesan: "Rekam jejak audit baru berhasil dicatat ke PostgreSQL.",
  };
}

// =========================================================================
// 5. DELETE: Hapus Log Audit Spesifik (AuditLog) — Wajib Pemilik Induk
// =========================================================================
const skemaHapusAudit = z.object({
  id: skemaId,
  credentialId: skemaId,
});

export async function hapusAuditLog(id: number, credentialId: number) {
  const p = await ambilSesi();
  if (!p) {
    return;
  }

  const parsed = skemaHapusAudit.safeParse({ id, credentialId });
  if (!parsed.success) {
    return;
  }

  await hapusAuditLogMilik(p, parsed.data.id, parsed.data.credentialId);
  revalidatePath(`/vault/${parsed.data.credentialId}`);
}
