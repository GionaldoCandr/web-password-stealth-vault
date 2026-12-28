import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { catatKejadian, hashIdentitas, samarkanEmail } from "@/lib/log-keamanan";

describe("log-keamanan.ts (Structured Security Logging & Redaction)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("mencatat JSON satu baris dengan time UTC, event auth.login_failed, dan menyensor secret/password", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    catatKejadian("login_gagal", {
      email: samarkanEmail("budi@uji.local"),
      account: hashIdentitas("budi@uji.local"),
      ip: "127.0.0.1",
      rute: "/sign-in/email",
      password: "RahasiaSangatPribadi123!",
      token: "tok-rahasia",
      cookie: "sesi-cookie",
      status: 401,
    });

    expect(warnSpy).toHaveBeenCalledTimes(1);
    const line = String(warnSpy.mock.calls[0]?.[0] ?? "");
    expect(line).not.toContain("\n");
    expect(line).not.toContain("RahasiaSangatPribadi123!");
    expect(line).not.toContain("tok-rahasia");
    expect(line).not.toContain("sesi-cookie");

    const parsed = JSON.parse(line) as Record<string, unknown>;
    expect(parsed.event).toBe("auth.login_failed");
    expect(parsed.jenis).toBe("login_gagal");
    expect(parsed.level).toBe("warn");
    expect(parsed.email).toBe("b***@uji.local");
    expect(parsed.password).toBe("[REDACTED]");
    expect(parsed.token).toBe("[REDACTED]");
    expect(parsed.cookie).toBe("[REDACTED]");
    expect(typeof parsed.time).toBe("string");
    expect(String(parsed.time)).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/);
  });

  it("mencatat event authz.denied dan auth.login_success dengan pemetaan konsisten", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});

    catatKejadian("akses_ditolak", { route: "/api/v1/pengguna", status: 403 });
    catatKejadian("login_berhasil", { userId: "u-1", status: 200 });

    const denied = JSON.parse(String(warnSpy.mock.calls[0]?.[0])) as Record<string, unknown>;
    const ok = JSON.parse(String(infoSpy.mock.calls[0]?.[0])) as Record<string, unknown>;

    expect(denied.event).toBe("authz.denied");
    expect(denied.level).toBe("warn");
    expect(ok.event).toBe("auth.login_success");
    expect(ok.level).toBe("info");
  });
});
