# Checkpoint 3B — Matriks Akses dan Rancangan Autentikasi (Pekan 11)
**Mata Kuliah:** Pengembangan Aplikasi Web (`052355`)  
**Mahasiswa:** Gionaldo Chandrawansah (`105224031`)  
**Produk:** Stealth Password Vault (`web-password-stealth-vault`)  
**Cabang Checkpoint 3B:** `checkpoint-3b` (`https://github.com/GionaldoCandr/web-password-stealth-vault/tree/checkpoint-3b`)

---

## 1. Pilihan Pustaka Autentikasi & Alasannya

- **Pustaka Dipilih:** **`better-auth@1.7.30`** (`prismaAdapter` PostgreSQL + plugin `nextCookies`), bukan `Auth.js v5`.
- **Alasan Teknis:**
  1. **Sesi *Stateful* Terkelola di PostgreSQL (`Session`):** Memungkinkan pencabutan sesi instan dari basis data bila akun dicabut atau terindikasi kompromi (krusial untuk aplikasi brankas sandi, dibanding JWT statis yang sulit dicabut sebelum kedaluwarsa).
  2. **Proteksi *Mass Assignment* Bawaan (`role: { input: false }`):** Kolom `role` pada tabel `User` dikunci server di [`src/lib/auth.ts`](../../src/lib/auth.ts) agar pendaftar publik tidak bisa menyuntikkan peran `ADMIN`.
  3. **Integrasi Next.js Server Actions (`nextCookies()`) & Rate Limiter Internal:** Mengaktifkan cookie `httpOnly`, `sameSite=lax`, hash lambat **`scrypt`**, dan pembatasan tebak kata sandi `/sign-in/email` (`5 req / 60s` -> `429`).

---

## 2. Matriks Akses Produk ($\ge 2$ Peran: `PENGGUNA` & `ADMIN`)

| Izin (`resource:aksi`) | Rute / Endpoint / Action | Tamu | `PENGGUNA` | `ADMIN` |
| :--- | :--- | :---: | :---: | :---: |
| `katalog:lihat` | `GET /katalog`, `GET /api/v1/advisories` | `Ya` | `Ya` | `Ya` |
| `credential:lihat-milik` | `/vault`, `/vault/[id]`, `GET /api/v1/credentials`, `GET /credentials/{id}` | `401` | `Ya` | `Ya` |
| `credential:buat` | `tambahCredential`, `POST /api/v1/credentials` (`pemilikId` dari sesi) | `401` | `Ya` | `Ya` |
| `credential:ubah-milik` | `ubahCredential`, `PATCH /api/v1/credentials/{id}` | `401` | `Ya` | `Ya` |
| `credential:hapus-milik` | `hapusCredential`, `DELETE /api/v1/credentials/{id}` | `401` | `Ya` | `Ya` |
| `credential:kelola-semua` | Akses/mutasi kredensial milik pengguna lain | `401` | `404` | `Ya` |
| `audit-log:kelola-milik` | `tambahAuditLog`, `hapusAuditLog`, `GET/POST audit-logs` milik sendiri | `401` | `Ya` | `Ya` |
| `audit-log:kelola-semua` | Akses/mutasi log audit kredensial milik pengguna lain | `401` | `404` | `Ya` |
| `pengguna:lihat` | `/admin/pengguna`, `GET /api/v1/pengguna` | `401` | `403` | `Ya` |
| `kripto:simulasi` | `POST /api/v1/kripto/alur` | `401` | `Ya` | `Ya` |

---

## 3. Lapis Pemeriksaan Sesi, Izin, & Kepemilikan

1. **`src/proxy.ts` (Penahan Awal Optimistik):** Memeriksa keberadaan cookie sesi hanya untuk pengalihan UX `/vault/:path*` dan `/admin/:path*`; tidak dijadikan pengaman tunggal (mengantisipasi bypass ala *CVE-2025-29927*).
2. **Data Access Layer ([`src/lib/dal.ts`](../../src/lib/dal.ts) & [`src/lib/otorisasi.ts`](../../src/lib/otorisasi.ts)):**
   - `ambilSesi()` memvalidasi sesi asli di database memakai `React cache()`. Peran selain `ADMIN` selalu dipetakan *fail-safe* menjadi `PENGGUNA`.
   - `cakupanCredential(p)` dan `cakupanAuditLog(p)` memfilter kueri Prisma (`{ pemilikId: p.id }` untuk `PENGGUNA`; `{}` untuk `ADMIN`).
3. **Server Actions ([`src/app/vault/actions.ts`](../../src/app/vault/actions.ts)):** Memeriksa `ambilSesi()`, `boleh()`, dan `cakupanCredential(p)` di server meskipun dipanggil langsung tanpa UI/proxy.
4. **Route Handlers (`/api/v1/**`):** Setiap handler memeriksa `ambilSesi()` (`401`), `boleh()` (`403`), skema Zod (`400`/`422`), dan filter kepemilikan (`404` untuk ID milik pengguna lain agar tidak membocorkan informasi).

---

## 4. Teks Daring Pengumpulan Checkpoint 3B (Siap Salin LMS)

```text
Repository : https://github.com/GionaldoCandr/web-password-stealth-vault
Cabang     : https://github.com/GionaldoCandr/web-password-stealth-vault/tree/checkpoint-3b
Berkas     : docs/keamanan.md, docs/paw/checkpoint-3b.md, src/lib/auth.ts, src/lib/dal.ts, src/lib/otorisasi.ts, src/proxy.ts

Ringkasan Checkpoint 3B:
- Pustaka dipilih: better-auth 1.7.30 dengan Prisma PostgreSQL adapter untuk sesi stateful (dapat dicabut server), hash scrypt, Proteksi role input:false (anti privilege escalation saat daftar), dan rate limiter bawaan.
- Matriks akses disusun untuk Tamu, PENGGUNA, dan ADMIN mencakup 12 izin pada /katalog, /vault, /vault/[id], /admin/pengguna, seluruh Route Handlers /api/v1/**, serta Server Actions.
- Pemeriksaan sesi, RBAC boleh(), dan kepemilikan pemilikId ditegakkan secara berlapis di DAL (src/lib/dal.ts), seluruh Server Actions, dan seluruh Route Handlers (/api/v1/**), sedangkan src/proxy.ts hanya bertindak sebagai redirect UX optimistik.
```
