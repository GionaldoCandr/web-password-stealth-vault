import { describe, expect, it } from "vitest";
import {
  skemaAuditLogBaru,
  skemaCredentialBaru,
  skemaCredentialUbah,
  skemaId,
  skemaKueriCredential,
} from "@/lib/skema";

const sah = {
  service: "gitlab.stealth-defense.internal",
  category: "work" as const,
  username: "devops-engineer",
  encryptedSecret: "U2FsdGVkX19TestCipherKey123=",
  isActive: true,
  notes: "Akses repositori uji sintetis.",
};

describe("skemaCredentialBaru (Zod 4 strictObject)", () => {
  it.each([
    ["data lengkap", sah],
    ["service dengan spasi pinggir di-trim", { ...sah, service: "  gitlab.uji.local  " }],
    [
      "data minimal tanpa notes & isActive (default true)",
      {
        service: "portal.uji.local",
        category: "campus" as const,
        username: "op1",
        encryptedSecret: "CipherMin8",
      },
    ],
    [
      "batas bawah sah (service 3, username 3, encryptedSecret 8, notes kosong)",
      { ...sah, service: "abc", username: "usr", encryptedSecret: "12345678", notes: "" },
    ],
    [
      "batas atas sah (service 100, username 80, encryptedSecret 512, notes 500)",
      {
        ...sah,
        service: "a".repeat(100),
        username: "u".repeat(80),
        encryptedSecret: "x".repeat(512),
        notes: "n".repeat(500),
      },
    ],
  ])("menerima %s", (_label, data) => {
    const hasil = skemaCredentialBaru.safeParse(data);
    expect(hasil.success).toBe(true);
    if (hasil.success && data === sah) {
      expect(hasil.data.service).toBe(sah.service);
    }
  });

  it("melakukan trim() dan default isActive=true pada data sah", () => {
    const hasil = skemaCredentialBaru.safeParse({
      service: "  portal.uji.local  ",
      category: "campus",
      username: "op1",
      encryptedSecret: "CipherMin8",
    });
    expect(hasil.success).toBe(true);
    if (hasil.success) {
      expect(hasil.data.service).toBe("portal.uji.local");
      expect(hasil.data.isActive).toBe(true);
      expect(hasil.data.notes).toBeUndefined();
    }
  });

  it.each([
    ["service 2 karakter (batas bawah ditolak)", { ...sah, service: "ab" }, "service"],
    ["service hanya spasi", { ...sah, service: "   " }, "service"],
    ["service 101 karakter (batas atas terlampaui)", { ...sah, service: "a".repeat(101) }, "service"],
    ["kategori di luar enum", { ...sah, category: "banking" }, "category"],
    ["encryptedSecret 7 karakter", { ...sah, encryptedSecret: "1234567" }, "encryptedSecret"],
    ["isActive bertipe string bukan boolean", { ...sah, isActive: "true" }, "isActive"],
  ])("menolak %s pada field %s", (_label, data, field) => {
    const hasil = skemaCredentialBaru.safeParse(data);
    expect(hasil.success).toBe(false);
    expect(hasil.error?.issues[0]?.path).toEqual([field]);
  });

  it("menolak field tambahan pemilikId (kontrol mass assignment via strictObject)", () => {
    const hasil = skemaCredentialBaru.safeParse({ ...sah, pemilikId: "u-lain" });
    expect(hasil.success).toBe(false);
    expect(hasil.error?.issues[0]?.code).toBe("unrecognized_keys");
  });
});

describe("skema pendukung API (skemaCredentialUbah, skemaKueriCredential, skemaAuditLogBaru, skemaId)", () => {
  it("menolak PATCH body kosong {}", () => {
    const hasil = skemaCredentialUbah.safeParse({});
    expect(hasil.success).toBe(false);
  });

  it("menolak parameter batas > 50, halaman 0, dan id bukan bilangan bulat positif", () => {
    expect(skemaKueriCredential.safeParse({ batas: 51 }).success).toBe(false);
    expect(skemaKueriCredential.safeParse({ halaman: 0 }).success).toBe(false);
    expect(skemaId.safeParse("abc").success).toBe(false);
    expect(skemaId.safeParse(0).success).toBe(false);
    expect(skemaId.safeParse(42).success).toBe(true);
  });

  it("memvalidasi rentang securityRate 1..5 pada AuditLog", () => {
    const valid = {
      deviceId: "PC-UJI-01",
      action: "CHECK",
      details: "Audit sintetis valid.",
    };
    expect(skemaAuditLogBaru.safeParse({ ...valid, securityRate: 1 }).success).toBe(true);
    expect(skemaAuditLogBaru.safeParse({ ...valid, securityRate: 5 }).success).toBe(true);
    expect(skemaAuditLogBaru.safeParse({ ...valid, securityRate: 6 }).success).toBe(false);
  });
});
