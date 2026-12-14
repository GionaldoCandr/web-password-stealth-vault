import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/dal", () => ({
  ambilSesi: vi.fn(),
}));

import { ambilSesi } from "@/lib/dal";
import { GET, POST } from "@/app/api/v1/credentials/[id]/audit-logs/route";
import { prisma } from "@/lib/prisma";
import { A, bersihkanDataUji } from "../data-uji";

const buatReq = (id: string, init?: RequestInit) =>
  new Request(`http://localhost/api/v1/credentials/${id}/audit-logs`, init);

const buatCtx = (id: string) => ({ params: Promise.resolve({ id }) });

const postJson = (id: string, payload: unknown) =>
  POST(
    buatReq(id, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
    buatCtx(id)
  );

let parentId = "";

beforeEach(async () => {
  vi.mocked(ambilSesi).mockResolvedValue(A);
  await bersihkanDataUji();

  const parent = await prisma.vaultCredential.create({
    data: {
      service: "aws.test-defense.io",
      category: "work",
      username: "cloud-test",
      encryptedSecret: "U2FsdGVkX19AuditParentCipher=",
      isActive: true,
      pemilikId: A.id,
      auditLogs: {
        create: {
          deviceId: "PC-TEST-01",
          action: "PROVISION_SEED",
          securityRate: 5,
          details: "Log audit awal sintetis pada basis data uji.",
        },
      },
    },
  });
  parentId = String(parent.id);
});

describe("/api/v1/credentials/{id}/audit-logs", () => {
  it("GET 200 mengambil daftar log audit milik kredensial yang ada", async () => {
    const res = await GET(buatReq(parentId), buatCtx(parentId));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data).toHaveLength(1);
    expect(json.data[0].deviceId).toBe("PC-TEST-01");
  });

  it("GET 404 menolak kredensial induk yang tidak ada", async () => {
    const res = await GET(buatReq("999999"), buatCtx("999999"));
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
  });

  it("POST 201 mencatat log audit perangkat baru beserta header Location", async () => {
    const res = await postJson(parentId, {
      deviceId: "ANDROID-TEST-02",
      action: "P2P_PAIRING_OK",
      securityRate: 5,
      details: "Verifikasi sinkronisasi perangkat Android pada uji otomatis.",
    });
    expect(res.status).toBe(201);
    expect(res.headers.get("Location")).toBe(
      `/api/v1/credentials/${parentId}/audit-logs`
    );
  });

  it("POST 409 menolak duplikat deviceId pada kredensial yang sama", async () => {
    const res = await postJson(parentId, {
      deviceId: "PC-TEST-01",
      action: "DUPLICATE_CHECK",
      securityRate: 4,
      details: "Percobaan duplikasi pasangan unik (credentialId, deviceId).",
    });
    expect(res.status).toBe(409);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
  });

  it("POST 422 menolak securityRate di luar rentang 1..5", async () => {
    const res = await postJson(parentId, {
      deviceId: "ANDROID-TEST-99",
      action: "RATE_OUT_OF_RANGE",
      securityRate: 9,
      details: "Uji batas maksimal skor keamanan pada OpenAPI & Zod.",
    });
    expect(res.status).toBe(422);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
  });
});
