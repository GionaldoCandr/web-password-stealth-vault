import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));

import {
  daftarCredentialPaginasi,
  daftarCredentialVault,
  detailCredentialMilik,
  hapusCredentialApiMilik,
  ubahCredentialMilik,
} from "@/lib/layanan/credential";
import { daftarLayananPublik } from "@/lib/layanan/katalog";
import type { Pengguna } from "@/lib/otorisasi";
import { prisma } from "@/lib/prisma";
import { bersihkanDb, buatAkunUji, buatCredentialUji } from "../fixture";

let pA: Pengguna;
let pB: Pengguna;
let pAdmin: Pengguna;
let idMilikA: number;
let idMilikB: number;

beforeEach(async () => {
  await bersihkanDb();
  const uA = await buatAkunUji("pengguna1", "PENGGUNA");
  const uB = await buatAkunUji("pengguna2", "PENGGUNA");
  const uAdm = await buatAkunUji("admin", "ADMIN");
  pA = { id: uA.id, peran: "PENGGUNA", email: uA.email };
  pB = { id: uB.id, peran: "PENGGUNA", email: uB.email };
  pAdmin = { id: uAdm.id, peran: "ADMIN", email: uAdm.email };

  idMilikA = (
    await buatCredentialUji(pA.id, "portal-a.uji.local", "campus", undefined, {
      denganAuditLog: true,
    })
  ).id;
  idMilikB = (
    await buatCredentialUji(pB.id, "fin-b.uji.local", "finance")
  ).id;
});

describe("DAL Credential & Katalog dengan PostgreSQL produk_uji", () => {
  it("daftarCredentialVault hanya mengembalikan kredensial milik pemanggil (kecuali ADMIN)", async () => {
    const milikA = await daftarCredentialVault(pA);
    expect(milikA.map((x) => x.service)).toEqual(["portal-a.uji.local"]);

    const semuaAdmin = await daftarCredentialVault(pAdmin);
    expect(semuaAdmin).toHaveLength(2);
  });

  it("detailCredentialMilik mengembalikan null saat pengguna lain membaca objek orang lain (anti-IDOR)", async () => {
    expect(await detailCredentialMilik(pA, idMilikB)).toBeNull();
    expect((await detailCredentialMilik(pB, idMilikB))?.service).toBe("fin-b.uji.local");
  });

  it("ubahCredentialMilik menolak mutasi lintas pemilik dan menjaga data asli utuh", async () => {
    const res = await ubahCredentialMilik(pA, idMilikB, { service: "diubah-a.uji.local" });
    expect(res).toBeNull();
    const row = await prisma.vaultCredential.findUnique({ where: { id: idMilikB } });
    expect(row?.service).toBe("fin-b.uji.local");
  });

  it("hapusCredentialApiMilik mengembalikan not_found lintas pemilik, conflict bila ada AuditLog, dan deleted bila aman", async () => {
    expect(await hapusCredentialApiMilik(pA, idMilikB)).toBe("not_found");
    expect(await prisma.vaultCredential.count({ where: { id: idMilikB } })).toBe(1);

    expect(await hapusCredentialApiMilik(pA, idMilikA)).toBe("conflict");
    expect(await hapusCredentialApiMilik(pB, idMilikB)).toBe("deleted");
    expect(await prisma.vaultCredential.count({ where: { id: idMilikB } })).toBe(0);
  });

  it("daftarCredentialPaginasi kebal terhadap payload SQL injection pada parameter q", async () => {
    const hasil = await daftarCredentialPaginasi(pA, {
      halaman: 1,
      batas: 10,
      q: "%' OR 1=1 -- ",
    });
    expect(hasil.data).toEqual([]);
    expect(hasil.total).toBe(0);
  });

  it("daftarLayananPublik hanya memproyeksikan metadata publik tanpa username/encryptedSecret", async () => {
    const { items } = await daftarLayananPublik();
    expect(items.length).toBeGreaterThanOrEqual(2);
    expect(items[0]).not.toHaveProperty("encryptedSecret");
    expect(items[0]).not.toHaveProperty("username");
    expect(items[0]).not.toHaveProperty("pemilikId");
  });
});
