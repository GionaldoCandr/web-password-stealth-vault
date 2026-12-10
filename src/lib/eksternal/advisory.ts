import "server-only";
import { z } from "zod";

const SkemaItemAdvisory = z.object({
  ghsa_id: z.string().min(1),
  cve_id: z
    .string()
    .nullable()
    .optional()
    .transform((val) => val ?? null),
  summary: z.string().min(1),
  severity: z.enum(["low", "medium", "high", "critical"]),
  published_at: z.string().min(1),
  html_url: z.string().url(),
});

const SkemaDaftarAdvisory = z.array(SkemaItemAdvisory);

export type ItemAdvisory = {
  ghsaId: string;
  cveId: string | null;
  summary: string;
  severity: "low" | "medium" | "high" | "critical";
  publishedAt: string;
  htmlUrl: string;
};

export type HasilAdvisory = {
  advisories: ItemAdvisory[];
  sumber: string;
  diambilPada: string;
};

/**
 * Memanggil layanan eksternal GitHub Global Security Advisories secara aman
 * dari lingkungan server-only dengan timeout 3 detik, validasi Zod, dan fallback null.
 */
export async function ambilSecurityAdvisory(
  limit = 3
): Promise<HasilAdvisory | null> {
  const baseUrl =
    process.env.SECURITY_ADVISORY_API_URL || "https://api.github.com/advisories";
  const token = process.env.SECURITY_ADVISORY_TOKEN?.trim();

  try {
    const url = new URL(baseUrl);
    url.searchParams.set("type", "reviewed");
    url.searchParams.set(
      "per_page",
      String(Math.min(Math.max(Math.trunc(limit), 1), 10))
    );

    const headers: HeadersInit = {
      Accept: "application/vnd.github+json",
      "User-Agent": "Stealth-Password-Vault/1.0",
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(3000),
    });

    if (!res.ok) {
      console.error("advisory: status", res.status);
      return null;
    }

    const hasil = SkemaDaftarAdvisory.safeParse(await res.json());
    if (!hasil.success) {
      console.error("advisory: format respons berubah");
      return null;
    }

    return {
      advisories: hasil.data.map((item) => ({
        ghsaId: item.ghsa_id,
        cveId: item.cve_id,
        summary: item.summary,
        severity: item.severity,
        publishedAt: item.published_at,
        htmlUrl: item.html_url,
      })),
      sumber: "GitHub Global Security Advisories",
      diambilPada: new Date().toISOString(),
    };
  } catch (e) {
    // Menangani TimeoutError (>3 detik), TypeError (jaringan/DNS gagal), atau SyntaxError JSON
    console.error("advisory: gagal", (e as Error).name);
    return null;
  }
}
