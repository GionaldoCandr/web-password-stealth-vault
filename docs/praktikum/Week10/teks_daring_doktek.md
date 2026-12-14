# Teks Daring Pengumpulan Dokumen Teknis Modul 10
## Autentikasi dan Otorisasi — Stealth Password Vault

---

**Dokumen Teknis Modul 10 — Autentikasi dan Otorisasi**  
- **Nama Mahasiswa:** Gionaldo Chandrawansah  
- **NIM:** 105224031  
- **Mata Kuliah:** Praktikum Pengembangan Aplikasi Web (052356) · 1 SKS · Semester 5  
- **Dosen Pengampu:** Muhammad Fakhrul Safitra, S.Kom., M.Kom.  
- **Produk:** Stealth Password Vault (`web-password-stealth-vault`)  
- **Pustaka Autentikasi:** `better-auth@1.7.30`  
- **Tautan Berkas Dokumen Teknis di GitHub:**  
  https://github.com/GionaldoCandr/web-password-stealth-vault/blob/main/docs/praktikum/Week10/modul-10.md  
- **Tautan Kebijakan & Matriks Keamanan (`docs/keamanan.md`):**  
  https://github.com/GionaldoCandr/web-password-stealth-vault/blob/main/docs/keamanan.md  

### Ringkasan Capaian & Verifikasi Modul 10
1. **Autentikasi Better Auth (`better-auth@1.7.30`):**
   - Konfigurasi `src/lib/auth.ts` (`emailAndPassword` 8–128 karakter, hash `scrypt` bawaan, sesi PostgreSQL TTL 7 hari, cookie `HttpOnly` + `SameSite=Lax`, `nextCookies()` plugin terakhir) serta kolom `role` bertanda `input: false` dengan `defaultValue: "PENGGUNA"`.
   - Halaman `/masuk`, `/daftar`, Server Actions auth dengan pesan galat masuk netral (`"Email atau kata sandi salah."`), tombol `Keluar`, dan skrip server `prisma/jadikan-admin.ts`.
2. **RBAC, DAL, Kepemilikan (`pemilikId`), dan `src/proxy.ts`:**
   - Matriks akses 11 izin pada `src/lib/otorisasi.ts` (`PENGGUNA` & `ADMIN`, prinsip *deny by default*, disalin ke `docs/keamanan.md`).
   - Data Access Layer `src/lib/dal.ts` (`ambilSesi()`, `sesiWajib()`) + `src/proxy.ts` optimistik (`/vault/:path*`, `/admin/:path*`).
   - Semua halaman privat (`/vault`, `/vault/[id]`, `/admin/pengguna`), Server Actions CRUD + audit (`src/app/vault/actions.ts`), dan Route Handlers `/api/v1/**` (termasuk `GET /api/v1/pengguna`) menegakkan sesi, izin RBAC, dan filter `cakupanCredential(p)`.
3. **Pengujian Otomatis Vitest, Regresi IDOR, & Verifikasi Live (`curl`):**
   - **7 test files / 55 tests Vitest lulus 100%** (termasuk 26 uji kontrol akses/RBAC/IDOR pada API & Server Action langsung).
   - **Uji regresi IDOR:** Melepas sementara `cakupanCredential()` menggagalkan tepat 8 skenario uji IDOR (`AssertionError`), lalu pulih 55/55 setelah dikembalikan.
   - Uji `curl` `401`/`403`/`200` pada `/api/v1/pengguna`, injeksi `role=ADMIN` terabaikan (`PENGGUNA`), dan cookie palsu ditolak di DAL.
   - `npx tsc --noEmit`, `npm run lint`, `npx @redocly/cli lint docs/api/openapi.yaml`, dan `npm run build` seluruhnya lulus bersih.
