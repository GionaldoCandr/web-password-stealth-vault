import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { ambilSecurityAdvisory } from "@/lib/eksternal/advisory";

const balas = (fn: () => Promise<Response>) =>
  vi.stubGlobal("fetch", vi.fn(fn));

describe("ambilSecurityAdvisory dengan fetch tiruan", () => {
  it("mengembalikan data advisory valid dari respons HTTP 200", async () => {
    balas(async () =>
      Response.json([
        {
          ghsa_id: "GHSA-c35g-x539-955v",
          cve_id: "CVE-2026-133298",
          summary: "Denial of Service Vulnerability in Example Engine",
          severity: "high",
          published_at: "2026-12-10T01:48:27Z",
          html_url: "https://github.com/advisories/GHSA-c35g-x539-955v",
        },
      ])
    );

    const hasil = await ambilSecurityAdvisory(3);
    expect(hasil).not.toBeNull();
    expect(hasil?.sumber).toBe("GitHub Global Security Advisories");
    expect(hasil?.advisories).toEqual([
      {
        ghsaId: "GHSA-c35g-x539-955v",
        cveId: "CVE-2026-133298",
        summary: "Denial of Service Vulnerability in Example Engine",
        severity: "high",
        publishedAt: "2026-12-10T01:48:27Z",
        htmlUrl: "https://github.com/advisories/GHSA-c35g-x539-955v",
      },
    ]);

    const dipanggilUrl = String(vi.mocked(fetch).mock.calls[0][0]);
    expect(dipanggilUrl).toContain("type=reviewed");
    expect(dipanggilUrl).toContain("per_page=3");
  });

  it("mengembalikan null bila layanan membalas status 503", async () => {
    balas(async () => new Response("Service Unavailable", { status: 503 }));
    expect(await ambilSecurityAdvisory()).toBeNull();
  });

  it("mengembalikan null bila format respons JSON berubah tidak sesuai skema Zod", async () => {
    balas(async () => Response.json({ invalidShape: true }));
    expect(await ambilSecurityAdvisory()).toBeNull();
  });

  it("mengembalikan null bila waktu tunggu habis (TimeoutError)", async () => {
    balas(async () => {
      throw new DOMException("Request timed out after 3000ms", "TimeoutError");
    });
    expect(await ambilSecurityAdvisory()).toBeNull();
  });

  it("mengembalikan null bila jaringan atau DNS gagal (TypeError)", async () => {
    balas(async () => {
      throw new TypeError("fetch failed: ENOTFOUND api.advisory.invalid");
    });
    expect(await ambilSecurityAdvisory()).toBeNull();
  });
});
