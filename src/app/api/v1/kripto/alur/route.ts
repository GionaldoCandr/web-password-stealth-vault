import crypto from "node:crypto";
import { ambilSesi } from "@/lib/dal";
import { catatKejadian } from "@/lib/log-keamanan";
import {
  bacaJson,
  belumMasuk,
  denganPenangananGalat,
  galatValidasi,
} from "@/lib/api/problem";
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
  inisialisasiKekDek,
  kanonisJson,
  rotasiKekBrankas,
  tandatanganiRantai,
  verifikasiRantai,
  type CatatanBrankas,
  type RegistriPerangkat,
} from "@/lib/kripto-tugas3";
import { skemaKriptoAlur } from "@/lib/skema";

// POST /api/v1/kripto/alur — Eksekusi Nyata Kriptografi Kunci Publik & Manajemen Kunci (v0.3)
export const POST = denganPenangananGalat(async (request: Request) => {
  const p = await ambilSesi();
  if (!p) {
    catatKejadian("akses_ditolak", { rute: "POST /api/v1/kripto/alur", status: 401 });
    return belumMasuk();
  }

  const body = await bacaJson(request);
  if (!body.ok) return body.res;

  const parsed = skemaKriptoAlur.safeParse(body.data);
  if (!parsed.success) return galatValidasi(parsed.error);

  const input = parsed.data;

  if (input.aksi === "alur-hibrida") {
    const pengirim = bangkitkanPasanganKunciPerangkat();
    const penerima = bangkitkanPasanganKunciPerangkat();
    const penyerang = bangkitkanPasanganKunciPerangkat();
    const dek = crypto.randomBytes(32);

    const registri: RegistriPerangkat = {};
    daftarKunciDiRegistri(registri, "device-pengirim-01", pengirim);
    daftarKunciDiRegistri(registri, "web-hub-server", penerima);

    const catatan: CatatanBrankas[] = [
      {
        item_id: "sync-01",
        timestamp: 1798000100,
        action: "CREATE",
        service: input.service,
        username: input.username,
        encrypted_password: enkripsiSandiEntri(dek, input.service, input.username, input.secret),
        aad_context: `${input.service}:${input.username}`,
        algorithm: "AES-256-GCM",
        kdf: "HKDF-SHA256",
      },
    ];

    const kunciPenandatangan =
      input.mutasiNegatif === "kunci-asing"
        ? penyerang.ed25519PrivatHex
        : pengirim.ed25519PrivatHex;
    const ttd = tandatanganiRantai(kunciPenandatangan, catatan, GENESIS_TAG);
    const payload = Buffer.from(
      kanonisJson({
        versi: "v0.3",
        pengirim: "device-pengirim-01",
        penerima: "web-hub-server",
        kid: 1,
        awal: GENESIS_TAG,
        catatan,
        ttd,
      }),
      "utf-8"
    );

    const aadBungkus = bentukAadPaket("device-pengirim-01", "web-hub-server", 1);
    let paket = bungkusHibrida(penerima.x25519PublikHex, payload, aadBungkus);

    if (input.mutasiNegatif === "tamper-byte") {
      paket = Buffer.from(paket);
      paket[paket.length - 8] ^= 0xff;
    } else if (input.mutasiNegatif === "epk-nol") {
      paket = Buffer.concat([Buffer.alloc(32, 0), paket.subarray(32)]);
    }

    const aadBuka =
      input.mutasiNegatif === "aad-salah"
        ? bentukAadPaket("device-pengirim-01", "server-palsu", 1)
        : aadBungkus;

    try {
      const terbuka = bukaHibrida(
        penerima.x25519PrivatHex,
        penerima.x25519PublikHex,
        paket,
        aadBuka
      );
      const isi = JSON.parse(terbuka.toString("utf-8")) as {
        catatan: CatatanBrankas[];
        ttd: string[];
        awal: string;
      };
      const idxRusak = verifikasiRantai(
        pengirim.ed25519PublikHex,
        isi.catatan,
        isi.ttd,
        isi.awal
      );
      if (idxRusak !== null) {
        return Response.json({
          status: "DITOLAK",
          alasan: `Verifikasi tanda tangan Ed25519 gagal pada catatan indeks ${idxRusak} (enkripsi tanpa pengirim sah).`,
          fingerprintPengirim: pengirim.fingerprintSha256,
          ukuranPaketBytes: paket.length,
        });
      }

      const pulih = dekripsiSandiEntri(
        dek,
        isi.catatan[0].service,
        isi.catatan[0].username,
        isi.catatan[0].encrypted_password
      );
      return Response.json({
        status: "DITERIMA",
        alasan: "Amplop hibrida X25519+HKDF+AES-GCM terbuka & tanda tangan Ed25519 sah.",
        fingerprintPengirim: pengirim.fingerprintSha256,
        fingerprintPenerima: penerima.fingerprintSha256,
        ukuranPaketBytes: paket.length,
        ciphertextPreview: isi.catatan[0].encrypted_password,
        verifikasiRoundtripCocok: pulih === input.secret,
      });
    } catch (err) {
      return Response.json({
        status: "DITOLAK",
        alasan: `Gagal tertutup pada dekripsi AEAD/X25519: ${
          err instanceof Error ? err.message : "InvalidTag"
        }`,
        fingerprintPengirim: pengirim.fingerprintSha256,
        ukuranPaketBytes: paket.length,
      });
    }
  }

  if (input.aksi === "rotasi-kek") {
    const { metadata, dek } = inisialisasiKekDek(input.passwordLama, 10_000);
    const wrappedCipher = enkripsiSandiEntri(dek, input.service, input.username, input.secret);
    const metaBaru = rotasiKekBrankas(metadata, input.passwordLama, input.passwordBaru);

    let sandiLamaDitolak = false;
    try {
      bukaDekDariKek(metaBaru, input.passwordLama);
    } catch {
      sandiLamaDitolak = true;
    }

    const dekBaru = bukaDekDariKek(metaBaru, input.passwordBaru);
    const pulih = dekripsiSandiEntri(dekBaru, input.service, input.username, wrappedCipher);

    return Response.json({
      status: sandiLamaDitolak && pulih === input.secret ? "ROTASI_BERHASIL" : "GALAT",
      kekKidLama: metadata.kekKid,
      kekKidBaru: metaBaru.kekKid,
      sandiLamaDitolak,
      entriLamaTetapTerbuka: pulih === input.secret,
      penjelasan:
        "DEK yang sama dibungkus ulang memakai KEK baru; entri terenkripsi lama tidak perlu dienkripsi ulang dan KEK lama gagal membuka.",
    });
  }

  // aksi === "siklus-registri"
  const kunci1 = bangkitkanPasanganKunciPerangkat();
  const kunci2 = bangkitkanPasanganKunciPerangkat();
  const reg: RegistriPerangkat = {};
  daftarKunciDiRegistri(reg, "mobile-02", kunci1, "2026-12-01T00:00:00Z");

  const c1: CatatanBrankas[] = [
    {
      item_id: "c1",
      timestamp: 1796195100,
      action: "CREATE",
      service: input.service,
      username: input.username,
      encrypted_password: enkripsiSandiEntri(crypto.randomBytes(32), input.service, input.username, input.secret),
      aad_context: `${input.service}:${input.username}`,
      algorithm: "AES-256-GCM",
      kdf: "HKDF-SHA256",
    },
  ];
  const ttd1 = tandatanganiRantai(kunci1.ed25519PrivatHex, c1, GENESIS_TAG);

  daftarKunciDiRegistri(reg, "mobile-02", kunci2, "2026-12-02T00:00:00Z");
  const c2: CatatanBrankas[] = [{ ...c1[0], item_id: "c2", timestamp: 1577836800 }];
  const ttd2 = tandatanganiRantai(kunci2.ed25519PrivatHex, c2, ttd1[0]);

  cabutKunciDiRegistri(reg, "mobile-02", 2, "2026-12-03T00:00:00Z");

  const laporan = auditArsipKiriman(reg, [
    {
      pengirim: "mobile-02",
      penerima: "web-hub",
      kid: 1,
      awal: GENESIS_TAG,
      diterimaUtc: "2026-12-01T08:00:00Z",
      catatan: c1,
      ttd: ttd1,
    },
    {
      pengirim: "mobile-02",
      penerima: "web-hub",
      kid: 2,
      awal: ttd1[0],
      diterimaUtc: "2026-12-04T07:05:00Z",
      catatan: c2,
      ttd: ttd2,
    },
  ]);

  return Response.json({
    status: "AUDIT_SELESAI",
    registri: reg["mobile-02"].map((x) => ({
      kid: x.kid,
      status: x.status,
      fingerprintSha256: x.fingerprintSha256,
      sejak: x.sejak,
    })),
    laporanAudit: laporan,
  });
});
