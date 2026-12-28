import "server-only";
import { createHash } from "node:crypto";

export type JenisKejadianKeamanan =
  | "akses_ditolak"
  | "login_gagal"
  | "login_berhasil"
  | "perubahan_peran"
  | "sync_ditolak";

export type NilaiLogKeamanan = string | number | boolean;

const PETA_EVENT: Record<JenisKejadianKeamanan, string> = {
  login_gagal: "auth.login_failed",
  login_berhasil: "auth.login_success",
  akses_ditolak: "authz.denied",
  perubahan_peran: "admin.role_changed",
  sync_ditolak: "sync.auth_failed",
};

const KUNCI_TERLARANG = new Set([
  "password",
  "sandi",
  "token",
  "cookie",
  "secret",
  "encryptedsecret",
  "authorization",
  "masterpassword",
]);

/**
 * Mencatat kejadian keamanan dalam satu baris JSON UTC terstruktur (kompatibel Modul 11 + Loki LogQL).
 * Secara otomatis menyensor field sensitif (password, token, cookie, secret).
 */
export function catatKejadian(
  jenis: JenisKejadianKeamanan,
  data: Record<string, NilaiLogKeamanan>
) {
  const aman: Record<string, NilaiLogKeamanan> = {};
  for (const [k, v] of Object.entries(data)) {
    if (KUNCI_TERLARANG.has(k.toLowerCase())) {
      aman[k] = "[REDACTED]";
    } else {
      aman[k] = v;
    }
  }

  const now = new Date().toISOString();
  const level = jenis === "login_berhasil" ? "info" : "warn";
  const event = typeof aman.event === "string" ? aman.event : PETA_EVENT[jenis];

  const payload = {
    time: now,
    waktu: now,
    level,
    event,
    jenis,
    ...aman,
  };

  if (level === "info") {
    console.info(JSON.stringify(payload));
  } else {
    console.warn(JSON.stringify(payload));
  }
}

/**
 * Menyamarkan alamat email sebelum dicatat ke log keamanan:
 * mis. "budi@contoh.test" -> "b***@contoh.test".
 */
export const samarkanEmail = (email: string): string => {
  const trimmed = email.trim();
  if (!trimmed.includes("@")) return "***";
  return trimmed.replace(/^(.).*@/, "$1***@");
};

/**
 * Menghasilkan pengenal akun non-PII (awalan hash SHA-256 12-hex) untuk korelasi log di SIEM/Loki.
 */
export const hashIdentitas = (nilai: string): string => {
  const norm = nilai.trim().toLowerCase();
  if (!norm) return "anon";
  return createHash("sha256").update(norm).digest("hex").slice(0, 12);
};

/**
 * Mengekstrak IP klien dari header proxy secara aman (mengembalikan "127.0.0.1" bila tidak tersedia).
 */
export const ekstrakIp = (headers?: Headers | null): string => {
  if (!headers) return "127.0.0.1";
  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "127.0.0.1";
};
