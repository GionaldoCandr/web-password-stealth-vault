import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  updateTag: vi.fn(),
}));
vi.mock("@/lib/dal", () => ({
  ambilSesi: vi.fn(),
}));

import { ambilSesi } from "@/lib/dal";
import { DELETE, GET, PATCH } from "@/app/api/v1/credentials/[id]/route";
import {
  GET as GET_AUDIT,
  POST as POST_AUDIT,
} from "@/app/api/v1/credentials/[id]/audit-logs/route";
import { GET as daftarPengguna } from "@/app/api/v1/pengguna/route";
import type { Pengguna } from "@/lib/otorisasi";
import { prisma } from "@/lib/prisma";
import { A, ADMIN, B, buatDataUji } from "../data-uji";

const sebagai = (p: Pengguna | null) => vi.mocked(ambilSesi).mockResolvedValue(p);

let id = "";

const buatReq = (path: string, init?: RequestInit) =>
  new Request(`http://localhost${path}`, init);

const hapus = () =>
  DELETE(buatReq(`/api/v1/credentials/${id}`, { method: "DELETE" }), {
    params: Promise.resolve({ id }),
  });

const ambilDetail = () =>
  GET(buatReq(`/api/v1/credentials/${id}`), {
    params: Promise.resolve({ id }),
  });

const ubah = () =>
  PATCH(
    buatReq(`/api/v1/credentials/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: false }),
    }),
    { params: Promise.resolve({ id }) }
  );

beforeEach(async () => {
  id = String((await buatDataUji()).id);
});

describe("Kontrol akses DELETE /api/v1/credentials/{id}", () => {
  it.each<[string, Pengguna | null, number, number]>([
    ["tanpa sesi menghasilkan 401", null, 401, 1],
    ["pengguna lain (IDOR) menghasilkan 404", B, 404, 1],
    ["pemilik menghasilkan 204", A, 204, 0],
    ["admin menghasilkan 204", ADMIN, 204, 0],
  ])("%s", async (_nama, p, statusHarapan, sisaHarapan) => {
    sebagai(p);
    const res = await hapus();
    expect(res.status).toBe(statusHarapan);
    const sisa = await prisma.vaultCredential.count({
      where: { id: Number(id) },
    });
    expect(sisa).toBe(sisaHarapan);
  });
});

describe("Kontrol akses GET & PATCH /api/v1/credentials/{id}", () => {
  it.each<[string, Pengguna | null, number]>([
    ["GET tanpa sesi menghasilkan 401", null, 401],
    ["GET pengguna lain (IDOR) menghasilkan 404", B, 404],
    ["GET pemilik menghasilkan 200", A, 200],
    ["GET admin menghasilkan 200", ADMIN, 200],
  ])("%s", async (_nama, p, statusHarapan) => {
    sebagai(p);
    expect((await ambilDetail()).status).toBe(statusHarapan);
  });

  it.each<[string, Pengguna | null, number, boolean]>([
    ["PATCH tanpa sesi menghasilkan 401", null, 401, true],
    ["PATCH pengguna lain (IDOR) menghasilkan 404", B, 404, true],
    ["PATCH pemilik menghasilkan 200", A, 200, false],
    ["PATCH admin menghasilkan 200", ADMIN, 200, false],
  ])("%s", async (_nama, p, statusHarapan, isActiveSesudah) => {
    sebagai(p);
    const res = await ubah();
    expect(res.status).toBe(statusHarapan);
    const dbRow = await prisma.vaultCredential.findUnique({
      where: { id: Number(id) },
    });
    expect(dbRow?.isActive).toBe(isActiveSesudah);
  });
});

describe("Kontrol akses AuditLog bersarang lintas pemilik", () => {
  it.each<[string, Pengguna | null, number]>([
    ["GET audit-logs tanpa sesi menghasilkan 401", null, 401],
    ["GET audit-logs pengguna lain (IDOR) menghasilkan 404", B, 404],
    ["GET audit-logs pemilik menghasilkan 200", A, 200],
  ])("%s", async (_nama, p, statusHarapan) => {
    sebagai(p);
    const res = await GET_AUDIT(
      buatReq(`/api/v1/credentials/${id}/audit-logs`),
      { params: Promise.resolve({ id }) }
    );
    expect(res.status).toBe(statusHarapan);
  });

  it("POST audit-logs oleh pengguna lain (IDOR) ditolak 404 dan tidak menyimpan log", async () => {
    sebagai(B);
    const res = await POST_AUDIT(
      buatReq(`/api/v1/credentials/${id}/audit-logs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId: "INTRUDER-DEV-01",
          action: "TAMPER_TRY",
          securityRate: 1,
          details: "Percobaan injeksi audit ke kredensial milik A.",
        }),
      }),
      { params: Promise.resolve({ id }) }
    );
    expect(res.status).toBe(404);
    const jumlahAudit = await prisma.auditLog.count({
      where: { credentialId: Number(id) },
    });
    expect(jumlahAudit).toBe(0);
  });
});

describe("Kontrol akses RBAC GET /api/v1/pengguna", () => {
  it.each<[string, Pengguna | null, number]>([
    ["tamu tanpa sesi menghasilkan 401", null, 401],
    ["PENGGUNA A menghasilkan 403", A, 403],
    ["ADMIN menghasilkan 200", ADMIN, 200],
  ])("%s", async (_nama, p, statusHarapan) => {
    sebagai(p);
    const res = await daftarPengguna(buatReq("/api/v1/pengguna"));
    expect(res.status).toBe(statusHarapan);
    if (statusHarapan === 200) {
      const json = await res.json();
      expect(json.data.length).toBeGreaterThanOrEqual(3);
      // Pastikan DTO aman tidak mengandung kolom sensitif
      expect(json.data[0]).not.toHaveProperty("password");
    }
  });
});
