export type Peran = "PENGGUNA" | "ADMIN";

export type Pengguna = {
  id: string;
  peran: Peran;
  email?: string;
  name?: string;
};

// Matriks akses RBAC: izin yang tidak tercantum berarti ditolak (deny by default)
const IZIN = {
  "credential:buat": ["PENGGUNA", "ADMIN"],
  "credential:kelola-semua": ["ADMIN"],
  "audit-log:buat-milik": ["PENGGUNA", "ADMIN"],
  "audit-log:kelola-semua": ["ADMIN"],
  "pengguna:lihat": ["ADMIN"],
  "pengguna:ubah-peran": ["ADMIN"],
} as const satisfies Record<string, readonly Peran[]>;

export type Izin = keyof typeof IZIN;

export function boleh(p: Pengguna, izin: Izin): boolean {
  return (IZIN[izin] as readonly Peran[]).includes(p.peran);
}

// Pembatas cakupan kepemilikan objek: selain ADMIN, hanya mengakses milik sendiri
export function cakupanCredential(p: Pengguna) {
  return boleh(p, "credential:kelola-semua") ? {} : { pemilikId: p.id };
}
