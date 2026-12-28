import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));
vi.mock("@/lib/dal", () => ({
  ambilSesi: vi.fn(),
}));
vi.mock("@/lib/layanan/credential", () => ({
  buatCredentialMilik: vi.fn(),
  ubahCredentialMilik: vi.fn(),
  hapusCredentialTransaksionalMilik: vi.fn(),
  detailCredentialMilik: vi.fn(),
  buatAuditLogMilik: vi.fn(),
  hapusAuditLogMilik: vi.fn(),
}));

import { ambilSesi } from "@/lib/dal";
import {
  buatCredentialMilik,
  hapusCredentialTransaksionalMilik,
  ubahCredentialMilik,
} from "@/lib/layanan/credential";
import {
  hapusCredential,
  tambahCredential,
  ubahCredential,
} from "@/app/vault/actions";
import type { Pengguna } from "@/lib/otorisasi";

const penggunaA: Pengguna = { id: "u-1", peran: "PENGGUNA", email: "pengguna1@uji.local" };

function buatForm(isi: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(isi)) fd.set(k, v);
  return fd;
}

const formSah = {
  service: "gitlab.uji.local",
  category: "work",
  username: "op-satu",
  encryptedSecret: "U2FsdGVkX19UnitMockCipher123=",
  isActive: "true",
  notes: "Uji terisolasi Server Action dengan mock.",
};

describe("Server Action tambahCredential (terisolasi dengan vi.mock)", () => {
  it("tanpa sesi: ditolak dan layanan buatCredentialMilik tidak dipanggil", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);
    const hasil = await tambahCredential({}, buatForm(formSah));
    expect(hasil.sukses).toBe(false);
    expect(hasil.pesan).toBe("Silakan masuk terlebih dahulu.");
    expect(buatCredentialMilik).not.toHaveBeenCalled();
  });

  it("pemilik diambil dari sesi (u-1), bukan dari field pemilikId formulir (u-2)", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(penggunaA);
    vi.mocked(buatCredentialMilik).mockResolvedValue({} as never);

    const hasil = await tambahCredential(
      {},
      buatForm({ ...formSah, pemilikId: "u-2" })
    );
    expect(hasil.sukses).toBe(true);
    expect(buatCredentialMilik).toHaveBeenCalledWith(
      expect.objectContaining({ id: "u-1", peran: "PENGGUNA" }),
      expect.objectContaining({ service: "gitlab.uji.local" })
    );
  });

  it("masukan tidak valid ditolak Zod dan layanan tidak dipanggil", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(penggunaA);
    const hasil = await tambahCredential({}, buatForm({ ...formSah, service: "ab" }));
    expect(hasil.sukses).toBe(false);
    expect(hasil.galat?.service?.[0]).toBe("Nama layanan minimal 3 karakter");
    expect(buatCredentialMilik).not.toHaveBeenCalled();
  });
});

describe("Server Action ubahCredential & hapusCredential (terisolasi dengan vi.mock)", () => {
  it("ubahCredential tanpa sesi ditolak tanpa memanggil DAL", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);
    const hasil = await ubahCredential(10, {}, buatForm(formSah));
    expect(hasil.sukses).toBe(false);
    expect(ubahCredentialMilik).not.toHaveBeenCalled();
  });

  it("hapusCredential menolak ID bukan angka tanpa memanggil DAL", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(penggunaA);
    const hasil = await hapusCredential({}, buatForm({ id: "bukan-angka" }));
    expect(hasil.sukses).toBe(false);
    expect(hasil.pesan).toBe("ID kredensial tidak valid.");
    expect(hapusCredentialTransaksionalMilik).not.toHaveBeenCalled();
  });
});
