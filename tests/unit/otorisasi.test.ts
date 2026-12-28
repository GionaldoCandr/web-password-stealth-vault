import { describe, expect, it } from "vitest";
import { boleh, cakupanCredential, type Izin, type Pengguna } from "@/lib/otorisasi";

const pengguna: Pengguna = { id: "u-pengguna-1", peran: "PENGGUNA" };
const admin: Pengguna = { id: "u-admin-1", peran: "ADMIN" };

describe("matriks akses RBAC boleh(p, izin) — deny by default", () => {
  it.each<{ peranLabel: string; p: Pengguna; izin: Izin; hasil: boolean }>([
    { peranLabel: "PENGGUNA", p: pengguna, izin: "credential:buat", hasil: true },
    { peranLabel: "PENGGUNA", p: pengguna, izin: "credential:kelola-semua", hasil: false },
    { peranLabel: "PENGGUNA", p: pengguna, izin: "audit-log:buat-milik", hasil: true },
    { peranLabel: "PENGGUNA", p: pengguna, izin: "audit-log:kelola-semua", hasil: false },
    { peranLabel: "PENGGUNA", p: pengguna, izin: "pengguna:lihat", hasil: false },
    { peranLabel: "PENGGUNA", p: pengguna, izin: "pengguna:ubah-peran", hasil: false },
    { peranLabel: "ADMIN", p: admin, izin: "credential:buat", hasil: true },
    { peranLabel: "ADMIN", p: admin, izin: "credential:kelola-semua", hasil: true },
    { peranLabel: "ADMIN", p: admin, izin: "audit-log:buat-milik", hasil: true },
    { peranLabel: "ADMIN", p: admin, izin: "audit-log:kelola-semua", hasil: true },
    { peranLabel: "ADMIN", p: admin, izin: "pengguna:lihat", hasil: true },
    { peranLabel: "ADMIN", p: admin, izin: "pengguna:ubah-peran", hasil: true },
  ])("$peranLabel, izin $izin: $hasil", ({ p, izin, hasil }) => {
    expect(boleh(p, izin)).toBe(hasil);
  });
});

describe("cakupanCredential(p)", () => {
  it("membatasi PENGGUNA ke pemilikId sendiri", () => {
    expect(cakupanCredential(pengguna)).toEqual({ pemilikId: "u-pengguna-1" });
  });

  it("memberikan cakupan penuh {} kepada ADMIN", () => {
    expect(cakupanCredential(admin)).toEqual({});
  });
});
