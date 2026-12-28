import crypto from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";

const ambilSesiMock = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("@/lib/dal", () => ({
  ambilSesi: () => ambilSesiMock(),
}));

import {
  GENESIS_TAG,
  auditArsipKiriman,
  bangkitkanPasanganKunciPerangkat,
  bentukAadPaket,
  bukaDekDariKek,
  bukaHibrida,
  bungkusHibrida,
  cabutKunciDiRegistri,
  daftarKunciDiRegistri,
  dekripsiSandiEntri,
  enkripsiSandiEntri,
  hitungSidikJariSha256,
  inisialisasiKekDek,
  kanonisJson,
  rotasiKekBrankas,
  tandatanganiRantai,
  verifikasiRantai,
  type CatatanBrankas,
  type RegistriPerangkat,
} from "@/lib/kripto-tugas3";
import { POST as kriptoAlurPost } from "@/app/api/v1/kripto/alur/route";

describe("Kriptografi Tugas 3 v0.3 — Kunci Publik, Hibrida, & Siklus Hidup Kunci", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("Bagian A (Positif): alur hibrida X25519 + HKDF + AES-GCM + Ed25519 roundtrip penuh", () => {
    const pengirim = bangkitkanPasanganKunciPerangkat();
    const penerima = bangkitkanPasanganKunciPerangkat();
    const dek = crypto.randomBytes(32);

    const catatan: CatatanBrankas[] = [
      {
        item_id: "w-1",
        timestamp: 1798000100,
        action: "CREATE",
        service: "portal.uji.local",
        username: "ani.uji@uji.local",
        encrypted_password: enkripsiSandiEntri(
          dek,
          "portal.uji.local",
          "ani.uji@uji.local",
          "SandiSintetis#Web01"
        ),
        aad_context: "portal.uji.local:ani.uji@uji.local",
        algorithm: "AES-256-GCM",
        kdf: "HKDF-SHA256",
      },
    ];

    const ttd = tandatanganiRantai(pengirim.ed25519PrivatHex, catatan, GENESIS_TAG);
    const payload = Buffer.from(
      kanonisJson({
        versi: "v0.3",
        pengirim: "laptop-01",
        penerima: "web-hub",
        kid: 1,
        awal: GENESIS_TAG,
        catatan,
        ttd,
      }),
      "utf-8"
    );
    const aad = bentukAadPaket("laptop-01", "web-hub", 1);
    const paket = bungkusHibrida(penerima.x25519PublikHex, payload, aad);

    expect(paket.toString("utf-8")).not.toContain("SandiSintetis#Web01");
    expect(hitungSidikJariSha256(pengirim.ed25519PublikHex, pengirim.x25519PublikHex)).toMatch(
      /^[0-9A-F]{4}(:[0-9A-F]{4}){15}$/
    );

    const terbuka = bukaHibrida(penerima.x25519PrivatHex, penerima.x25519PublikHex, paket, aad);
    const parsed = JSON.parse(terbuka.toString("utf-8")) as {
      catatan: CatatanBrankas[];
      ttd: string[];
      awal: string;
    };

    expect(verifikasiRantai(pengirim.ed25519PublikHex, parsed.catatan, parsed.ttd, parsed.awal)).toBeNull();
    expect(
      dekripsiSandiEntri(
        dek,
        parsed.catatan[0].service,
        parsed.catatan[0].username,
        parsed.catatan[0].encrypted_password
      )
    ).toBe("SandiSintetis#Web01");
  });

  it("Bagian A (Vektor RFC 7748 §6.1): kesepakatan kunci X25519 cocok bit-per-bit", () => {
    const alicePriv = crypto.createPrivateKey({
      key: Buffer.concat([
        Buffer.from("302e020100300506032b656e04220420", "hex"),
        Buffer.from("77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a", "hex"),
      ]),
      format: "der",
      type: "pkcs8",
    });
    const bobPub = crypto.createPublicKey({
      key: Buffer.concat([
        Buffer.from("302a300506032b656e032100", "hex"),
        Buffer.from("de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f", "hex"),
      ]),
      format: "der",
      type: "spki",
    });

    const shared = crypto.diffieHellman({ privateKey: alicePriv, publicKey: bobPub });
    expect(shared.toString("hex")).toBe(
      "4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742"
    );
  });

  it("Bagian A (Negatif): menolak tamper byte, kunci asing meski enkripsi sah, AAD salah, dan epk nol", () => {
    const pengirim = bangkitkanPasanganKunciPerangkat();
    const penyerang = bangkitkanPasanganKunciPerangkat();
    const penerima = bangkitkanPasanganKunciPerangkat();
    const dek = crypto.randomBytes(32);

    const catatan: CatatanBrankas[] = [
      {
        item_id: "n-1",
        timestamp: 1798000101,
        action: "CREATE",
        service: "bank.uji.local",
        username: "ani",
        encrypted_password: enkripsiSandiEntri(dek, "bank.uji.local", "ani", "RahasiaBank#01"),
        aad_context: "bank.uji.local:ani",
        algorithm: "AES-256-GCM",
        kdf: "HKDF-SHA256",
      },
    ];

    const aad = bentukAadPaket("laptop-01", "web-hub", 1);
    const ttdPalsu = tandatanganiRantai(penyerang.ed25519PrivatHex, catatan, GENESIS_TAG);
    const paketPalsu = bungkusHibrida(
      penerima.x25519PublikHex,
      Buffer.from(kanonisJson({ versi: "v0.3", catatan, ttd: ttdPalsu, awal: GENESIS_TAG }), "utf-8"),
      aad
    );

    // 1. Tamper byte -> gagal dekripsi gagal tertutup
    const paketRusak = Buffer.from(paketPalsu);
    paketRusak[paketRusak.length - 5] ^= 0xff;
    expect(() =>
      bukaHibrida(penerima.x25519PrivatHex, penerima.x25519PublikHex, paketRusak, aad)
    ).toThrow();

    // 2. Salah AAD -> gagal dekripsi
    expect(() =>
      bukaHibrida(
        penerima.x25519PrivatHex,
        penerima.x25519PublikHex,
        paketPalsu,
        bentukAadPaket("laptop-01", "web-palsu", 1)
      )
    ).toThrow();

    // 3. EPK nol RFC 7748 -> ditolak sebelum AES-GCM
    const epkNol = Buffer.concat([Buffer.alloc(32, 0), paketPalsu.subarray(32)]);
    expect(() =>
      bukaHibrida(penerima.x25519PrivatHex, penerima.x25519PublikHex, epkNol, aad)
    ).toThrow(/bernilai nol|titik nol/i);

    // 4. Penyerang membungkus ke pk penerima menggunakan tanda tangan Ed25519 palsu -> ditolak di indeks 0
    const terbuka = bukaHibrida(penerima.x25519PrivatHex, penerima.x25519PublikHex, paketPalsu, aad);
    const isi = JSON.parse(terbuka.toString("utf-8")) as {
      catatan: CatatanBrankas[];
      ttd: string[];
      awal: string;
    };
    expect(verifikasiRantai(pengirim.ed25519PublikHex, isi.catatan, isi.ttd, isi.awal)).toBe(0);
  });

  it("Bagian B (Siklus Hidup Kunci): rotasi KEK menjaga entri lama & menolak sandi lama; cabut menandai MENCURIGAKAN", () => {
    const { metadata, dek } = inisialisasiKekDek("MasterLama!#2026", 10_000);
    const terenkripsi = enkripsiSandiEntri(dek, "vpn.uji.test", "ani", "PinVpn#8899");

    const metaBaru = rotasiKekBrankas(metadata, "MasterLama!#2026", "MasterBaru!#2027");
    expect(metaBaru.kekKid).toBe(2);
    expect(() => bukaDekDariKek(metaBaru, "MasterLama!#2026")).toThrow();

    const dekBaru = bukaDekDariKek(metaBaru, "MasterBaru!#2027");
    expect(dekripsiSandiEntri(dekBaru, "vpn.uji.test", "ani", terenkripsi)).toBe("PinVpn#8899");

    const k1 = bangkitkanPasanganKunciPerangkat();
    const k2 = bangkitkanPasanganKunciPerangkat();
    const reg: RegistriPerangkat = {};
    daftarKunciDiRegistri(reg, "hp-01", k1, "2026-12-01T00:00:00Z");
    const c1: CatatanBrankas[] = [
      {
        item_id: "a1",
        timestamp: 1796100000,
        action: "CREATE",
        service: "mail.uji",
        username: "ani",
        encrypted_password: terenkripsi,
        aad_context: "vpn.uji.test:ani",
        algorithm: "AES-256-GCM",
        kdf: "HKDF-SHA256",
      },
    ];
    const ttd1 = tandatanganiRantai(k1.ed25519PrivatHex, c1, GENESIS_TAG);

    daftarKunciDiRegistri(reg, "hp-01", k2, "2026-12-02T00:00:00Z");
    const c2: CatatanBrankas[] = [{ ...c1[0], item_id: "a2", timestamp: 1577836800 }];
    const ttd2 = tandatanganiRantai(k2.ed25519PrivatHex, c2, ttd1[0]);

    cabutKunciDiRegistri(reg, "hp-01", 2, "2026-12-03T00:00:00Z");

    const audit = auditArsipKiriman(reg, [
      {
        pengirim: "hp-01",
        penerima: "web-hub",
        kid: 1,
        awal: GENESIS_TAG,
        diterimaUtc: "2026-12-01T07:05:00Z",
        catatan: c1,
        ttd: ttd1,
      },
      {
        pengirim: "hp-01",
        penerima: "web-hub",
        kid: 2,
        awal: ttd1[0],
        diterimaUtc: "2026-12-04T07:05:00Z",
        catatan: c2,
        ttd: ttd2,
      },
    ]);
    expect(audit.map((x) => x.status)).toEqual(["SAH", "MENCURIGAKAN"]);
  });

  it("Route Handler POST /api/v1/kripto/alur menegakkan autentikasi 401, validasi 422, & alur Bagian A+B", async () => {
    ambilSesiMock.mockResolvedValueOnce(null);
    const res401 = await kriptoAlurPost(
      new Request("http://localhost/api/v1/kripto/alur", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi: "alur-hibrida" }),
      })
    );
    expect(res401.status).toBe(401);

    ambilSesiMock.mockResolvedValue({
      id: "user-ani",
      peran: "PENGGUNA",
      email: "ani@contoh.test",
      name: "Ani",
    });

    const res422 = await kriptoAlurPost(
      new Request("http://localhost/api/v1/kripto/alur", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi: "aksi-tidak-sah" }),
      })
    );
    expect(res422.status).toBe(422);

    const resOk = await kriptoAlurPost(
      new Request("http://localhost/api/v1/kripto/alur", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi: "alur-hibrida", mutasiNegatif: "none" }),
      })
    );
    expect(resOk.status).toBe(200);
    const jsonOk = (await resOk.json()) as { status: string; verifikasiRoundtripCocok: boolean };
    expect(jsonOk.status).toBe("DITERIMA");
    expect(jsonOk.verifikasiRoundtripCocok).toBe(true);

    const resTamper = await kriptoAlurPost(
      new Request("http://localhost/api/v1/kripto/alur", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi: "alur-hibrida", mutasiNegatif: "tamper-byte" }),
      })
    );
    expect(((await resTamper.json()) as { status: string }).status).toBe("DITOLAK");

    const resKek = await kriptoAlurPost(
      new Request("http://localhost/api/v1/kripto/alur", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi: "rotasi-kek" }),
      })
    );
    const jsonKek = (await resKek.json()) as {
      status: string;
      sandiLamaDitolak: boolean;
      entriLamaTetapTerbuka: boolean;
    };
    expect(jsonKek.status).toBe("ROTASI_BERHASIL");
    expect(jsonKek.sandiLamaDitolak).toBe(true);
    expect(jsonKek.entriLamaTetapTerbuka).toBe(true);
  });
});
