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
vi.mock("@/lib/prisma", () => ({
  prisma: {
    vaultCredential: {
      updateMany: vi.fn(),
      findFirst: vi.fn(),
    },
  },
}));

import { ambilSesi } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { PATCH } from "@/app/api/v1/credentials/[id]/route";

const ubah = (id: string) =>
  PATCH(
    new Request(`http://localhost/api/v1/credentials/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ service: "vault-diubah-budi.contoh.test" }),
    }),
    { params: Promise.resolve({ id }) }
  );

describe("Unit IDOR PATCH /api/v1/credentials/{id} (mocked Prisma)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("tanpa sesi menghasilkan 401 dan tidak menyentuh updateMany", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);
    const res = await ubah("1");
    expect(res.status).toBe(401);
    expect(prisma.vaultCredential.updateMany).not.toHaveBeenCalled();
  });

  it("Budi tidak dapat mengubah kredensial milik Ani (IDOR) -> 404 dengan filter pemilikId", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({
      id: "u-budi",
      peran: "PENGGUNA",
    });
    vi.mocked(prisma.vaultCredential.updateMany).mockResolvedValue({ count: 0 });

    const res = await ubah("1");
    expect(res.status).toBe(404);
    expect(prisma.vaultCredential.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1, pemilikId: "u-budi" },
      })
    );
  });

  it("Ani (pemilik sah) berhasil mengubah kredensial miliknya -> 200", async () => {
    vi.mocked(ambilSesi).mockResolvedValue({
      id: "u-ani",
      peran: "PENGGUNA",
    });
    vi.mocked(prisma.vaultCredential.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.vaultCredential.findFirst).mockResolvedValue({
      id: 1,
      service: "vault-diubah-budi.contoh.test",
      pemilikId: "u-ani",
    } as never);

    const res = await ubah("1");
    expect(res.status).toBe(200);
    expect(prisma.vaultCredential.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1, pemilikId: "u-ani" },
      })
    );
  });
});
