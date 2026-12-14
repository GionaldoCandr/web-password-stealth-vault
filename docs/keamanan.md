# Kebijakan Keamanan, Autentikasi, dan Matriks Akses (`docs/keamanan.md`)

**Produk:** Stealth Password Vault (`web-password-stealth-vault`)  
**Pustaka Autentikasi:** `better-auth@1.7.30` (`prismaAdapter` PostgreSQL + plugin `nextCookies`)  
**Basis Kontrol Akses:** `src/lib/otorisasi.ts` & Data Access Layer `src/lib/dal.ts`

---

## 1. Matriks Akses RBAC (*Deny by Default* & *Least Privilege*)

| No | Izin (`resource:aksi`) | Cakupan Endpoint / Server Action | Tamu | `PENGGUNA` | `ADMIN` |
| :---: | :--- | :--- | :---: | :---: | :---: |
| 1 | `katalog:lihat` | `GET /katalog` & `GET /api/v1/advisories` | `Ya` | `Ya` | `Ya` |
| 2 | `credential:lihat-milik` | `/vault`, `/vault/[id]`, `GET /api/v1/credentials`, `GET /api/v1/credentials/{id}` | `401` | `Ya` | `Ya` |
| 3 | `credential:buat` | `tambahCredential`, `POST /api/v1/credentials` (`pemilikId` dari sesi) | `401` | `Ya` | `Ya` |
| 4 | `credential:ubah-milik` | `ubahCredential`, `PATCH /api/v1/credentials/{id}` | `401` | `Ya` | `Ya` |
| 5 | `credential:hapus-milik` | `hapusCredential`, `DELETE /api/v1/credentials/{id}` | `401` | `Ya` | `Ya` |
| 6 | `credential:kelola-semua` | Mengakses atau memutasi kredensial **milik pengguna lain** / entri tanpa pemilik | `401` | `404` | `Ya` |
| 7 | `audit-log:lihat-milik` | `GET /api/v1/credentials/{id}/audit-logs` milik sendiri | `401` | `Ya` | `Ya` |
| 8 | `audit-log:buat-milik` | `tambahAuditLog`, `hapusAuditLog`, `POST /api/v1/credentials/{id}/audit-logs` | `401` | `Ya` | `Ya` |
| 9 | `audit-log:kelola-semua` | Mengakses atau memutasi `AuditLog` pada kredensial **milik pengguna lain** | `401` | `404` | `Ya` |
| 10 | `pengguna:lihat` | `/admin/pengguna` & `GET /api/v1/pengguna` | `401` | `403` | `Ya` |
| 11 | `pengguna:ubah-peran` | Pengubahan peran akun pengguna di server | `401` | `403` | `Ya` |

---

## 2. Lapis Pertahanan Keamanan (*Defense in Depth*)
1. **`src/proxy.ts` (Optimistik):** Mengalihkan permintaan tanpa cookie sesi dari `/vault/:path*` dan `/admin/:path*` ke `/masuk` (hanya UX, bukan pagar keamanan utama).
2. **Data Access Layer (`src/lib/dal.ts`):** Memvalidasi sesi asli ke PostgreSQL melalui `auth.api.getSession({ headers: await headers() })`, memetakan peran tak dikenal secara aman ke `PENGGUNA`, dan mengarahkan halaman privat tanpa sesi via `sesiWajib()`.
3. **Server Actions & Route Handlers:** Setiap pintu masuk memeriksa `ambilSesi()` (`401`), `boleh()` (`403`), skema Zod (`400`/`422`), dan filter kepemilikan `cakupanCredential(p)` (`404` untuk objek milik pengguna lain agar ID tidak terkonfirmasi).
4. **Registrasi & Penyimpanan Sandi:** Kolom `role` pada `User` berstatus `input: false` di `src/lib/auth.ts`; kata sandi di-hash lambat dengan **`scrypt`**; pesan galat login dibuat netral (`"Email atau kata sandi salah."`).
