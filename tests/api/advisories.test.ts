import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/eksternal/advisory", () => ({
  ambilSecurityAdvisory: vi.fn(),
}));

import { ambilSecurityAdvisory } from "@/lib/eksternal/advisory";
import { GET } from "@/app/api/v1/advisories/route";

describe("GET /api/v1/advisories", () => {
  it("mengembalikan 200 OK dengan Cache-Control: no-store bila layanan tersedia", async () => {
    const contoh = {
      advisories: [
        {
          ghsaId: "GHSA-c35g-x539-955v",
          cveId: "CVE-2026-133298",
          summary: "Denial of Service Vulnerability in Example Engine",
          severity: "high" as const,
          publishedAt: "2026-12-10T01:48:27Z",
          htmlUrl: "https://github.com/advisories/GHSA-c35g-x539-955v",
        },
      ],
      sumber: "GitHub Global Security Advisories",
      diambilPada: "2026-12-10T15:00:00.000Z",
    };

    vi.mocked(ambilSecurityAdvisory).mockResolvedValue(contoh);

    const res = await GET(new Request("http://localhost/api/v1/advisories"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual(contoh);
  });

  it("mengembalikan 503 application/problem+json bila layanan eksternal gagal", async () => {
    vi.mocked(ambilSecurityAdvisory).mockResolvedValue(null);

    const res = await GET(new Request("http://localhost/api/v1/advisories"));
    expect(res.status).toBe(503);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
  });

  it("mengembalikan 400 application/problem+json bila parameter ?batas melebihi 10", async () => {
    const res = await GET(
      new Request("http://localhost/api/v1/advisories?batas=99")
    );
    expect(res.status).toBe(400);
    expect(res.headers.get("Content-Type")).toContain("application/problem+json");
    expect(ambilSecurityAdvisory).not.toHaveBeenCalled();
  });
});
