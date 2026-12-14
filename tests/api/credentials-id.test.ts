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

import { revalidateTag } from "next/cache";
import { ambilSesi } from "@/lib/dal";
import { DELETE, GET, PATCH } from "@/app/api/v1/credentials/[id]/route";
import { prisma } from "@/lib/prisma";
import { A, bersihkanDataUji } from "../data-uji";

const buatReq = (id: string, init?: RequestInit) =>
  new Request(`http://localhost/api/v1/credentials/${id}`, init);

const buatCtx = (id: string) => ({ params: Promise.resolve({ id }) });

const bodyPatch = (payload: unknown): RequestInit => ({
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(payload),
});

let idBebas = "";
let idBerelasi = "";

beforeEach(async () => {
  vi.mocked(ambilSesi).mockResolvedValue(A);
  await bersihkanDataUji();

  const tanpaAudit = await prisma.vaultCredential.create({
    data: {
      service: "vault-clean-item.local",
      category: "work",
      username: "ops-clean",
      encryptedSecret: "U2FsdGVkX19CleanItemCipher01=",
      isActive: true,
      pemilikId: A.id,
    },
  });
  idBebas = String(tanpaAudit.id);

  const denganAudit = await prisma.vaultCredential.create({
    data: {
      service: "vault-protected-item.local",
      category: "finance",
      username: "ops-treasury",
      encryptedSecret: "U2FsdGVkX19ProtectedCipher02=",
      isActive: true,
      pemilikId: A.id,
      auditLogs: {
        create: {
          deviceId: "PC-TEST-LOCK-01",
          action: "KEY_VERIFIED",
          securityRate: 5,
          details: "Relasi audit aktif untuk uji onDelete Restrict.",
        },
      },
    },
  });
  idBerelasi = String(denganAudit.id);
});

describe("/api/v1/credentials/{id}", () => {
  it("GET 200 untuk kredensial yang ada", async () => {
    const res = await GET(buatReq(idBebas), buatCtx(idBebas));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.service).toBe("vault-clean-item.local");
  });

  it("GET 400 untuk id bukan bilangan bulat positif", async () => {
    const res = await GET(buatReq("abc"), buatCtx("abc"));
    expect(res.status).toBe(400);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
  });

  it("GET 404 untuk kredensial yang tidak ada", async () => {
    const res = await GET(buatReq("999999"), buatCtx("999999"));
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
  });

  it("PATCH 200 memperbarui status isActive dan menandai cache basi", async () => {
    const res = await PATCH(
      buatReq(idBebas, bodyPatch({ isActive: false })),
      buatCtx(idBebas)
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.isActive).toBe(false);
    expect(revalidateTag).toHaveBeenCalledWith("vault-catalog", "max");
  });

  it("PATCH 422 menolak body kosong {} sesuai minProperties 1", async () => {
    const res = await PATCH(buatReq(idBebas, bodyPatch({})), buatCtx(idBebas));
    expect(res.status).toBe(422);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("PATCH 404 untuk id yang tidak ada di basis data", async () => {
    const res = await PATCH(
      buatReq("999999", bodyPatch({ isActive: false })),
      buatCtx("999999")
    );
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
  });

  it("DELETE 409 menolak penghapusan item yang masih memiliki relasi AuditLog", async () => {
    const res = await DELETE(
      buatReq(idBerelasi, { method: "DELETE" }),
      buatCtx(idBerelasi)
    );
    expect(res.status).toBe(409);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("DELETE 204 membatalkan cache, lalu GET 404 dan DELETE ulang 404", async () => {
    const del1 = await DELETE(
      buatReq(idBebas, { method: "DELETE" }),
      buatCtx(idBebas)
    );
    expect(del1.status).toBe(204);
    expect(revalidateTag).toHaveBeenCalledWith("vault-catalog", "max");

    const cekSetelahHapus = await GET(buatReq(idBebas), buatCtx(idBebas));
    expect(cekSetelahHapus.status).toBe(404);

    const del2 = await DELETE(
      buatReq(idBebas, { method: "DELETE" }),
      buatCtx(idBebas)
    );
    expect(del2.status).toBe(404);
  });
});
