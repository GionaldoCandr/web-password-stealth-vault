import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));
vi.mock("@/lib/dal", () => ({
  ambilSesi: vi.fn(),
}));

import { ambilSesi } from "@/lib/dal";
import {
  hapusCredential,
  tambahAuditLog,
  tambahCredential,
  ubahCredential,
} from "@/app/vault/actions";
import type { Pengguna } from "@/lib/otorisasi";
import { prisma } from "@/lib/prisma";
import { A, ADMIN, B, buatDataUji } from "../data-uji";

const sebagai = (p: Pengguna | null) => vi.mocked(ambilSesi).mockResolvedValue(p);

let id = 0;

const kirimHapus = () => {
  const fd = new FormData();
  fd.set("id", String(id));
  return hapusCredential({}, fd);
};

const kirimUbah = () => {
  const fd = new FormData();
  fd.set("service", "hijacked-by-b.contoh.test");
  fd.set("category", "work");
  fd.set("username", "operator-a");
  fd.set("encryptedSecret", "U2FsdGVkX19UpdatedCipherValue01=");
  fd.set("isActive", "false");
  return ubahCredential(id, {}, fd);
};

const sisa = () => prisma.vaultCredential.count({ where: { id } });

beforeEach(async () => {
  id = (await buatDataUji()).id;
});

describe("Server Action hapusCredential dipanggil langsung (bypass UI & proxy)", () => {
  it.each<[string, Pengguna | null, string, number]>([
    ["tanpa sesi ditolak dan data utuh", null, "Silakan masuk terlebih dahulu.", 1],
    ["pengguna lain B (IDOR) ditolak 404 semantik dan data utuh", B, "Kredensial tidak ditemukan.", 1],
    ["pemilik A berhasil menghapus", A, "Kredensial dihapus.", 0],
    ["ADMIN berhasil menghapus lintas pemilik", ADMIN, "Kredensial dihapus.", 0],
  ])("%s", async (_nama, p, pesanHarapan, jumlahSisa) => {
    sebagai(p);
    const hasil = await kirimHapus();
    expect(hasil.pesan).toBe(pesanHarapan);
    expect(await sisa()).toBe(jumlahSisa);
  });
});

describe("Server Action ubahCredential & tambahCredential dipanggil langsung", () => {
  it("ubahCredential oleh pengguna lain B (IDOR) ditolak dan field asli A tetap aman", async () => {
    sebagai(B);
    const hasil = await kirimUbah();
    expect(hasil.pesan).toBe("Kredensial tidak ditemukan.");

    const dbRow = await prisma.vaultCredential.findUnique({ where: { id } });
    expect(dbRow?.service).toBe("vault-milik-a.contoh.test");
  });

  it("tambahCredential menolak tamu tanpa sesi dan mencegah injeksi pemilikId klien", async () => {
    sebagai(null);
    const fdTamu = new FormData();
    fdTamu.set("service", "illegal-tamu.contoh.test");
    fdTamu.set("category", "work");
    fdTamu.set("username", "anon");
    fdTamu.set("encryptedSecret", "U2FsdGVkX19IllegalTamu123=");
    const resTamu = await tambahCredential({}, fdTamu);
    expect(resTamu.pesan).toBe("Silakan masuk terlebih dahulu.");
    expect(await prisma.vaultCredential.count()).toBe(1);

    // Pengguna A mencoba menyisipkan pemilikId=uji-b ke FormData -> wajib terabaikan, pemilikId harus A.id
    sebagai(A);
    const fdInjeksi = new FormData();
    fdInjeksi.set("service", "valid-milik-a.contoh.test");
    fdInjeksi.set("category", "campus");
    fdInjeksi.set("username", "user-a");
    fdInjeksi.set("encryptedSecret", "U2FsdGVkX19ValidCipherKey123=");
    fdInjeksi.set("isActive", "true");
    fdInjeksi.set("pemilikId", B.id);

    const resA = await tambahCredential({}, fdInjeksi);
    expect(resA.sukses).toBe(true);

    const tersimpan = await prisma.vaultCredential.findUnique({
      where: { service: "valid-milik-a.contoh.test" },
    });
    expect(tersimpan?.pemilikId).toBe(A.id);
  });

  it("tambahAuditLog oleh pengguna lain B ke kredensial milik A ditolak", async () => {
    sebagai(B);
    const fdAudit = new FormData();
    fdAudit.set("deviceId", "SPOOF-PC-B");
    fdAudit.set("action", "ILLEGAL_AUDIT");
    fdAudit.set("securityRate", "1");
    fdAudit.set("details", "Mencoba menambah log audit ke objek A.");

    const res = await tambahAuditLog(id, {}, fdAudit);
    expect(res.pesan).toBe("Kredensial induk tidak ditemukan.");
    expect(await prisma.auditLog.count({ where: { credentialId: id } })).toBe(0);
  });
});
