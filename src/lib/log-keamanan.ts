import "server-only";

export type JenisKejadianKeamanan = "akses_ditolak" | "login_gagal";
export type NilaiLogKeamanan = string | number | boolean;

/**
 * Mencatat kejadian keamanan dalam satu baris JSON terstruktur.
 * Jangan pernah meneruskan kata sandi, hash, token, cookie, secret, atau email utuh.
 */
export function catatKejadian(
  jenis: JenisKejadianKeamanan,
  data: Record<string, NilaiLogKeamanan>
) {
  console.warn(
    JSON.stringify({
      waktu: new Date().toISOString(),
      jenis,
      ...data,
    })
  );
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
