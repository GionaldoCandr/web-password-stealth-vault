import { NextRequest } from "next/server";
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
import { GET, POST } from "@/app/api/v1/credentials/route";
import { prisma } from "@/lib/prisma";
import { A, bersihkanDataUji } from "../data-uji";

const BASE_URL = "http://localhost/api/v1/credentials";
const buatReqGet = (query = "") => new NextRequest(`${BASE_URL}${query}`);
const kirimPost = (body: string) =>
  POST(
    new Request(BASE_URL, {
      method: "POST",
      body,
      headers: { "Content-Type": "application/json" },
    })
  );

const kredensialBaru = {
  service: "vault-ci-runner.sentinel.local",
  category: "work" as const,
  username: "ci-bot",
  encryptedSecret: "U2FsdGVkX19CiRunnerSecretKey999=",
  isActive: true,
  notes: "Kredensial uji otomatis Vitest",
};

beforeEach(async () => {
  vi.mocked(ambilSesi).mockResolvedValue(A);
  await bersihkanDataUji();
  await prisma.vaultCredential.createMany({
    data: [
      {
        service: "gitlab.test-vault.local",
        category: "work",
        username: "sec-tester-1",
        encryptedSecret: "U2FsdGVkX19SeedWorkCipher123=",
        isActive: true,
        notes: "Data uji sintetis kategori work",
        pemilikId: A.id,
      },
      {
        service: "portal.campus-test.edu",
        category: "campus",
        username: "student-tester-2",
        encryptedSecret: "U2FsdGVkX19SeedCampusCipher456=",
        isActive: true,
        notes: "Data uji sintetis kategori campus",
        pemilikId: A.id,
      },
    ],
  });
});

describe("GET dan POST /api/v1/credentials", () => {
  it("GET 200 mengembalikan daftar kredensial dan metadata paginasi", async () => {
    const res = await GET(buatReqGet("?halaman=1&batas=10"));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data).toHaveLength(2);
    expect(json.meta).toEqual({ halaman: 1, batas: 10, total: 2 });
  });

  it("GET 200 menyaring daftar kredensial berdasarkan ?kategori=work", async () => {
    const res = await GET(buatReqGet("?kategori=work"));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data).toHaveLength(1);
    expect(json.data[0].category).toBe("work");
  });

  it("GET 400 menolak parameter batas melebihi 50 sesuai OpenAPI", async () => {
    const res = await GET(buatReqGet("?batas=500"));
    expect(res.status).toBe(400);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
  });

  it("GET ?q= melakukan pencarian terparameter yang aman terhadap payload SQL injection", async () => {
    const resNormal = await GET(buatReqGet("?q=gitlab"));
    expect(resNormal.status).toBe(200);
    expect((await resNormal.json()).data).toHaveLength(1);

    const payload = encodeURIComponent("%' OR 1=1 -- ");
    const resSqli = await GET(buatReqGet(`?q=${payload}`));
    expect(resSqli.status).toBe(200);
    expect((await resSqli.json()).data).toHaveLength(0);
  });

  it("POST 201 membuat kredensial baru, mengirim Location, dan memanggil revalidateTag", async () => {
    const res = await kirimPost(JSON.stringify(kredensialBaru));
    expect(res.status).toBe(201);
    expect(res.headers.get("Location")).toMatch(
      /^\/api\/v1\/credentials\/\d+$/
    );
    expect(revalidateTag).toHaveBeenCalledWith("vault-catalog", "max");
  });

  it.each([
    ["JSON rusak (400)", "{rusak", 400],
    [
      "service terlalu pendek (422)",
      JSON.stringify({ ...kredensialBaru, service: "ab" }),
      422,
    ],
    [
      "kategori di luar pilihan enum (422)",
      JSON.stringify({ ...kredensialBaru, category: "transportasi" }),
      422,
    ],
    [
      "duplikat service unik (409)",
      JSON.stringify({ ...kredensialBaru, service: "gitlab.test-vault.local" }),
      409,
    ],
  ])("POST menolak %s", async (_kasus, body, statusHarapan) => {
    const res = await kirimPost(body);
    expect(res.status).toBe(statusHarapan);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
