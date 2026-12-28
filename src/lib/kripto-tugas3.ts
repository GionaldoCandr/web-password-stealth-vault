import crypto from "node:crypto";

/**
 * Mesin Kriptografi Kunci Publik, Enkripsi Hibrida, & Siklus Hidup Kunci (Tugas 3 v0.3)
 * Kompatibel kawat bit-per-bit dengan paket Python `stealth_vault_crypto`:
 * - Ed25519 (RFC 8032 / FIPS 186-5)
 * - X25519 sementara + HKDF-SHA256 (RFC 7748 + RFC 5869)
 * - AES-256-GCM (NIST SP 800-38D): header epk (32B) || nonce (12B) || ciphertext || tag (16B)
 * - Hierarki KEK -> DEK & Registri Berversi (aktif | nonaktif | dicabut)
 */

export const INFO_HIBRIDA = Buffer.from("stealth-vault-v0.3-hibrida", "utf-8");
export const GENESIS_TAG = "0".repeat(64);
const UKURAN_KUNCI = 32;
const UKURAN_NONCE = 12;
const UKURAN_TAG = 16;

// Awalan ASN.1 DER resmi untuk membungkus/membuka kunci mentah 32 byte X25519 & Ed25519
const PREFIX_X25519_SPKI = Buffer.from("302a300506032b656e032100", "hex");
const PREFIX_X25519_PKCS8 = Buffer.from("302e020100300506032b656e04220420", "hex");
const PREFIX_ED25519_SPKI = Buffer.from("302a300506032b6570032100", "hex");
const PREFIX_ED25519_PKCS8 = Buffer.from("302e020100300506032b657004220420", "hex");

export type StatusKunciPerangkat = "aktif" | "nonaktif" | "dicabut";

export interface EntriRegistriKunci {
  kid: number;
  status: StatusKunciPerangkat;
  ed25519PublikHex: string;
  x25519PublikHex: string;
  fingerprintSha256: string;
  dibuatUtc: string;
  sejak: string | null;
}

export type RegistriPerangkat = Record<string, EntriRegistriKunci[]>;

export interface PasanganKunciPerangkat {
  ed25519PrivatHex: string;
  ed25519PublikHex: string;
  x25519PrivatHex: string;
  x25519PublikHex: string;
  fingerprintSha256: string;
}

export interface CatatanBrankas {
  item_id: string;
  timestamp: number;
  action: "CREATE" | "UPDATE" | "UPSERT" | "DELETE";
  service: string;
  username: string;
  encrypted_password: string;
  aad_context: string;
  algorithm: "AES-256-GCM";
  kdf: "HKDF-SHA256";
}

export interface ArsipKiriman {
  pengirim: string;
  penerima: string;
  kid: number;
  awal: string;
  diterimaUtc: string;
  catatan: CatatanBrankas[];
  ttd: string[];
}

export interface MetadataKekDek {
  versi: "v0.3";
  status: "aktif" | "dihancurkan";
  kekKid: number;
  iterasiPbkdf2: number;
  kekSaltHex: string;
  wrappedDekB64: string;
}

function semuaNol(buf: Buffer): boolean {
  return buf.every((b) => b === 0);
}

function x25519PubDariRaw(rawHex: string): crypto.KeyObject {
  const bersih = rawHex.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(bersih)) {
    throw new Error("Kunci publik X25519 harus berupa 64 karakter hex (32 byte).");
  }
  const raw = Buffer.from(bersih, "hex");
  if (semuaNol(raw)) {
    throw new Error("Kunci publik X25519 titik nol ditolak (RFC 7748).");
  }
  return crypto.createPublicKey({
    key: Buffer.concat([PREFIX_X25519_SPKI, raw]),
    format: "der",
    type: "spki",
  });
}

function x25519PrivDariRaw(rawHex: string): crypto.KeyObject {
  const bersih = rawHex.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(bersih)) {
    throw new Error("Kunci privat X25519 harus berupa 64 karakter hex (32 byte).");
  }
  return crypto.createPrivateKey({
    key: Buffer.concat([PREFIX_X25519_PKCS8, Buffer.from(bersih, "hex")]),
    format: "der",
    type: "pkcs8",
  });
}

function ed25519PubDariRaw(rawHex: string): crypto.KeyObject {
  const bersih = rawHex.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(bersih)) {
    throw new Error("Kunci publik Ed25519 harus berupa 64 karakter hex (32 byte).");
  }
  return crypto.createPublicKey({
    key: Buffer.concat([PREFIX_ED25519_SPKI, Buffer.from(bersih, "hex")]),
    format: "der",
    type: "spki",
  });
}

function ed25519PrivDariRaw(rawHex: string): crypto.KeyObject {
  const bersih = rawHex.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(bersih)) {
    throw new Error("Kunci privat Ed25519 harus berupa 64 karakter hex (32 byte).");
  }
  return crypto.createPrivateKey({
    key: Buffer.concat([PREFIX_ED25519_PKCS8, Buffer.from(bersih, "hex")]),
    format: "der",
    type: "pkcs8",
  });
}

/**
 * Serialisasi JSON kanonis identik dengan `json.dumps(obj, sort_keys=True, separators=(',', ':'))`
 */
export function kanonisJson(nilai: unknown): string {
  if (nilai === null || typeof nilai !== "object") {
    return JSON.stringify(nilai);
  }
  if (Array.isArray(nilai)) {
    return `[${nilai.map((el) => kanonisJson(el)).join(",")}]`;
  }
  const obj = nilai as Record<string, unknown>;
  const kunciTerurut = Object.keys(obj).sort();
  const bagian = kunciTerurut
    .filter((k) => obj[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${kanonisJson(obj[k])}`);
  return `{${bagian.join(",")}}`;
}

export function hitungSidikJariSha256(edPubHex: string, xPubHex: string): string {
  const ed = Buffer.from(edPubHex.trim(), "hex");
  const x = Buffer.from(xPubHex.trim(), "hex");
  if (ed.length !== 32 || x.length !== 32) {
    throw new Error("Kunci publik Ed25519 & X25519 masing-masing harus 32 byte.");
  }
  const digest = crypto.createHash("sha256").update(ed).update(x).digest("hex").toUpperCase();
  return digest.match(/.{1,4}/g)!.join(":");
}

export function bangkitkanPasanganKunciPerangkat(): PasanganKunciPerangkat {
  const ed = crypto.generateKeyPairSync("ed25519");
  const x = crypto.generateKeyPairSync("x25519");

  const edPubDer = ed.publicKey.export({ format: "der", type: "spki" });
  const edPrivDer = ed.privateKey.export({ format: "der", type: "pkcs8" });
  const xPubDer = x.publicKey.export({ format: "der", type: "spki" });
  const xPrivDer = x.privateKey.export({ format: "der", type: "pkcs8" });

  const ed25519PublikHex = edPubDer.subarray(-32).toString("hex");
  const ed25519PrivatHex = edPrivDer.subarray(-32).toString("hex");
  const x25519PublikHex = xPubDer.subarray(-32).toString("hex");
  const x25519PrivatHex = xPrivDer.subarray(-32).toString("hex");

  return {
    ed25519PrivatHex,
    ed25519PublikHex,
    x25519PrivatHex,
    x25519PublikHex,
    fingerprintSha256: hitungSidikJariSha256(ed25519PublikHex, x25519PublikHex),
  };
}

export function bentukAadPaket(
  pengirim: string,
  penerima: string,
  kid: number,
  versi = "v0.3"
): Buffer {
  if (!pengirim || !penerima || kid < 1) {
    throw new Error("Pengirim, penerima, dan kid >= 1 wajib sah.");
  }
  return Buffer.from(`stealth-vault-${versi}|${pengirim}|${penerima}|kid:${kid}`, "utf-8");
}

function kunciAesHibrida(rahasia: Buffer, epkRaw: Buffer, pkPenerimaRaw: Buffer): Buffer {
  if (rahasia.length !== 32 || semuaNol(rahasia)) {
    throw new Error("Rahasia bersama X25519 titik nol ditolak (RFC 7748).");
  }
  const info = Buffer.concat([INFO_HIBRIDA, epkRaw, pkPenerimaRaw]);
  const derived = crypto.hkdfSync("sha256", rahasia, Buffer.alloc(0), info, 32);
  return Buffer.from(derived);
}

export function bungkusHibrida(pkPenerimaXHex: string, data: Buffer, aad: Buffer): Buffer {
  if (data.length === 0) throw new Error("Data payload hibrida tidak boleh kosong.");
  const pkPenerima = x25519PubDariRaw(pkPenerimaXHex);
  const pkRaw = Buffer.from(pkPenerimaXHex.trim(), "hex");

  const sementara = crypto.generateKeyPairSync("x25519");
  const epkRaw = sementara.publicKey.export({ format: "der", type: "spki" }).subarray(-32);
  const rahasia = crypto.diffieHellman({
    privateKey: sementara.privateKey,
    publicKey: pkPenerima,
  });

  const kunciSesi = kunciAesHibrida(rahasia, epkRaw, pkRaw);
  const nonce = crypto.randomBytes(UKURAN_NONCE);
  const cipher = crypto.createCipheriv("aes-256-gcm", kunciSesi, nonce);
  cipher.setAAD(aad);
  const ct = Buffer.concat([cipher.update(data), cipher.final()]);
  const tag = cipher.getAuthTag();

  return Buffer.concat([epkRaw, nonce, ct, tag]);
}

export function bukaHibrida(
  skPenerimaXHex: string,
  pkPenerimaXHex: string,
  paket: Buffer,
  aad: Buffer
): Buffer {
  if (paket.length <= UKURAN_KUNCI + UKURAN_NONCE + UKURAN_TAG) {
    throw new Error(`Paket hibrida terlalu pendek (${paket.length} byte).`);
  }
  const epkRaw = paket.subarray(0, UKURAN_KUNCI);
  if (semuaNol(epkRaw)) {
    throw new Error("Kunci sementara epk bernilai nol ditolak (RFC 7748).");
  }
  const nonce = paket.subarray(UKURAN_KUNCI, UKURAN_KUNCI + UKURAN_NONCE);
  const tag = paket.subarray(paket.length - UKURAN_TAG);
  const ciphertext = paket.subarray(UKURAN_KUNCI + UKURAN_NONCE, paket.length - UKURAN_TAG);

  const epkKey = x25519PubDariRaw(epkRaw.toString("hex"));
  const skKey = x25519PrivDariRaw(skPenerimaXHex);
  const pkRaw = Buffer.from(pkPenerimaXHex.trim(), "hex");

  const rahasia = crypto.diffieHellman({ privateKey: skKey, publicKey: epkKey });
  const kunciSesi = kunciAesHibrida(rahasia, epkRaw, pkRaw);

  const decipher = crypto.createDecipheriv("aes-256-gcm", kunciSesi, nonce);
  decipher.setAAD(aad);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function tandatanganiRantai(
  edPrivHex: string,
  catatan: CatatanBrankas[],
  ttdAwal: string = GENESIS_TAG
): string[] {
  const priv = ed25519PrivDariRaw(edPrivHex);
  const hasil: string[] = [];
  let tPrev = ttdAwal;
  for (const item of catatan) {
    const pesan = Buffer.concat([
      Buffer.from(tPrev, "hex"),
      Buffer.from(kanonisJson(item), "utf-8"),
    ]);
    const sig = crypto.sign(null, pesan, priv).toString("hex");
    hasil.push(sig);
    tPrev = sig;
  }
  return hasil;
}

export function verifikasiRantai(
  edPubHex: string,
  catatan: CatatanBrankas[],
  rantaiTtd: string[],
  ttdAwal: string = GENESIS_TAG
): number | null {
  if (catatan.length !== rantaiTtd.length) {
    return Math.min(catatan.length, rantaiTtd.length);
  }
  const pub = ed25519PubDariRaw(edPubHex);
  let tPrev = ttdAwal;
  for (let i = 0; i < catatan.length; i += 1) {
    try {
      const pesan = Buffer.concat([
        Buffer.from(tPrev, "hex"),
        Buffer.from(kanonisJson(catatan[i]), "utf-8"),
      ]);
      const ok = crypto.verify(null, pesan, pub, Buffer.from(rantaiTtd[i], "hex"));
      if (!ok) return i;
    } catch {
      return i;
    }
    tPrev = rantaiTtd[i];
  }
  return null;
}

export function enkripsiSandiEntri(
  dekBytes: Buffer,
  service: string,
  username: string,
  plaintextPassword: string
): CatatanBrankas["encrypted_password"] {
  if (dekBytes.length !== 32) throw new Error("DEK harus tepat 32 byte.");
  if (!plaintextPassword) throw new Error("Kata sandi tidak boleh kosong.");
  const encKey = Buffer.from(
    crypto.hkdfSync(
      "sha256",
      dekBytes,
      Buffer.alloc(32, 0),
      Buffer.from("stealth-vault-encryption-key-v1", "utf-8"),
      32
    )
  );
  const nonce = crypto.randomBytes(12);
  const aad = Buffer.from(`${service.trim()}:${username.trim()}`, "utf-8");
  const cipher = crypto.createCipheriv("aes-256-gcm", encKey, nonce);
  cipher.setAAD(aad);
  const ct = Buffer.concat([cipher.update(plaintextPassword, "utf-8"), cipher.final()]);
  return Buffer.concat([nonce, ct, cipher.getAuthTag()]).toString("base64");
}

export function dekripsiSandiEntri(
  dekBytes: Buffer,
  service: string,
  username: string,
  payloadB64: string
): string {
  const raw = Buffer.from(payloadB64, "base64");
  if (raw.length <= 28) throw new Error("Payload terenkripsi terlalu pendek.");
  const encKey = Buffer.from(
    crypto.hkdfSync(
      "sha256",
      dekBytes,
      Buffer.alloc(32, 0),
      Buffer.from("stealth-vault-encryption-key-v1", "utf-8"),
      32
    )
  );
  const nonce = raw.subarray(0, 12);
  const tag = raw.subarray(raw.length - 16);
  const ct = raw.subarray(12, raw.length - 16);
  const decipher = crypto.createDecipheriv("aes-256-gcm", encKey, nonce);
  decipher.setAAD(Buffer.from(`${service.trim()}:${username.trim()}`, "utf-8"));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf-8");
}

// =========================================================================
// BAGIAN B: Hierarki KEK -> DEK & Registri Perangkat Berversi
// =========================================================================

function turunkanKek(masterPassword: string, salt: Buffer, iterasi: number): Buffer {
  const masterKey = crypto.pbkdf2Sync(masterPassword, salt, iterasi, 32, "sha256");
  return Buffer.from(
    crypto.hkdfSync(
      "sha256",
      masterKey,
      salt,
      Buffer.from("stealth-vault-v0.3-kek-wrap", "utf-8"),
      32
    )
  );
}

function bungkusDek(kek: Buffer, dek: Buffer, kekKid: number): string {
  const nonce = crypto.randomBytes(12);
  const aad = Buffer.from(`stealth-vault-v0.3|kek-wrap|kid:${kekKid}`, "utf-8");
  const cipher = crypto.createCipheriv("aes-256-gcm", kek, nonce);
  cipher.setAAD(aad);
  const ct = Buffer.concat([cipher.update(dek), cipher.final()]);
  return Buffer.concat([nonce, ct, cipher.getAuthTag()]).toString("base64");
}

function bukaDekDenganKek(kek: Buffer, wrappedB64: string, kekKid: number): Buffer {
  const raw = Buffer.from(wrappedB64, "base64");
  if (raw.length !== 12 + 32 + 16) throw new Error("Payload bungkus DEK tidak valid.");
  const nonce = raw.subarray(0, 12);
  const ct = raw.subarray(12, 44);
  const tag = raw.subarray(44);
  const decipher = crypto.createDecipheriv("aes-256-gcm", kek, nonce);
  decipher.setAAD(Buffer.from(`stealth-vault-v0.3|kek-wrap|kid:${kekKid}`, "utf-8"));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]);
}

export function inisialisasiKekDek(
  masterPassword: string,
  iterasiPbkdf2 = 600_000
): { metadata: MetadataKekDek; dek: Buffer } {
  if (masterPassword.length < 8) throw new Error("Master password minimal 8 karakter.");
  const dek = crypto.randomBytes(32);
  const salt = crypto.randomBytes(16);
  const kek = turunkanKek(masterPassword, salt, iterasiPbkdf2);
  return {
    dek,
    metadata: {
      versi: "v0.3",
      status: "aktif",
      kekKid: 1,
      iterasiPbkdf2,
      kekSaltHex: salt.toString("hex"),
      wrappedDekB64: bungkusDek(kek, dek, 1),
    },
  };
}

export function bukaDekDariKek(metadata: MetadataKekDek, masterPassword: string): Buffer {
  if (metadata.status !== "aktif") {
    throw new Error(`Kunci brankas berstatus '${metadata.status}'.`);
  }
  const salt = Buffer.from(metadata.kekSaltHex, "hex");
  const kek = turunkanKek(masterPassword, salt, metadata.iterasiPbkdf2);
  return bukaDekDenganKek(kek, metadata.wrappedDekB64, metadata.kekKid);
}

export function rotasiKekBrankas(
  metadata: MetadataKekDek,
  passwordLama: string,
  passwordBaru: string
): MetadataKekDek {
  if (passwordBaru.length < 8) throw new Error("Password baru minimal 8 karakter.");
  if (passwordLama === passwordBaru) throw new Error("Password baru harus berbeda.");
  const dek = bukaDekDariKek(metadata, passwordLama);
  const saltBaru = crypto.randomBytes(16);
  const kidBaru = metadata.kekKid + 1;
  const kekBaru = turunkanKek(passwordBaru, saltBaru, metadata.iterasiPbkdf2);
  return {
    ...metadata,
    kekKid: kidBaru,
    kekSaltHex: saltBaru.toString("hex"),
    wrappedDekB64: bungkusDek(kekBaru, dek, kidBaru),
  };
}

export function daftarKunciDiRegistri(
  registri: RegistriPerangkat,
  deviceId: string,
  kunciPublik: { ed25519PublikHex: string; x25519PublikHex: string },
  dibuatUtc = new Date().toISOString()
): EntriRegistriKunci {
  const daftar = registri[deviceId] ?? [];
  for (const item of daftar) {
    if (item.status === "aktif") item.status = "nonaktif";
  }
  const kidBaru = daftar.reduce((mx, e) => Math.max(mx, e.kid), 0) + 1;
  const entriBaru: EntriRegistriKunci = {
    kid: kidBaru,
    status: "aktif",
    ed25519PublikHex: kunciPublik.ed25519PublikHex.toLowerCase(),
    x25519PublikHex: kunciPublik.x25519PublikHex.toLowerCase(),
    fingerprintSha256: hitungSidikJariSha256(
      kunciPublik.ed25519PublikHex,
      kunciPublik.x25519PublikHex
    ),
    dibuatUtc,
    sejak: null,
  };
  registri[deviceId] = [...daftar, entriBaru];
  return entriBaru;
}

export function cabutKunciDiRegistri(
  registri: RegistriPerangkat,
  deviceId: string,
  kid: number,
  sejakUtc: string
): EntriRegistriKunci {
  const daftar = registri[deviceId];
  const target = daftar?.find((k) => k.kid === kid);
  if (!target) throw new Error(`Perangkat '${deviceId}' kid=${kid} tidak terdaftar.`);
  target.status = "dicabut";
  target.sejak = sejakUtc;
  return target;
}

export function auditArsipKiriman(registri: RegistriPerangkat, kiriman: ArsipKiriman[]) {
  const ujung: Record<string, string> = {};
  return kiriman.map((b, idx) => {
    const awalSesuai = b.awal === (ujung[b.pengirim] ?? GENESIS_TAG);
    const k = registri[b.pengirim]?.find((x) => x.kid === b.kid);
    let status = "SAH";
    let keterangan = `${b.catatan.length} entri terverifikasi`;

    if (!awalSesuai) {
      status = "CELAH";
      keterangan = "rantai terputus: ada kiriman dihapus atau urutan diubah";
    } else if (!k) {
      status = "TIDAK_DIKENAL";
      keterangan = "kunci pengirim tidak ada di registri";
    } else if (verifikasiRantai(k.ed25519PublikHex, b.catatan, b.ttd, b.awal) !== null) {
      status = "RUSAK";
      keterangan = "tanda tangan digital atau payload arsip dimanipulasi";
    } else if (
      k.status === "dicabut" &&
      k.sejak &&
      Date.parse(b.diterimaUtc) >= Date.parse(k.sejak)
    ) {
      status = "MENCURIGAKAN";
      keterangan = `diterima (${b.diterimaUtc}) setelah kid=${k.kid} dicabut sejak ${k.sejak}`;
    }

    if (b.ttd.length > 0) {
      ujung[b.pengirim] = b.ttd[b.ttd.length - 1];
    }
    return { nomor: idx + 1, pengirim: b.pengirim, kid: b.kid, status, keterangan };
  });
}
