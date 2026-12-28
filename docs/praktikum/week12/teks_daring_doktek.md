# Teks Daring Pengumpulan Dokumen Teknis Modul 12
## Pengujian Otomatis (Vitest & Playwright) — Stealth Password Vault

---

**Dokumen Teknis Modul 12 — Pengujian Otomatis**  
- **Nama Mahasiswa:** Gionaldo Chandrawansah  
- **NIM:** 105224031  
- **Mata Kuliah:** Praktikum Pengembangan Aplikasi Web (052356) · 1 SKS · Semester 5  
- **Dosen Pengampu:** Muhammad Fakhrul Safitra, S.Kom., M.Kom.  
- **Produk:** Stealth Password Vault (`web-password-stealth-vault`)  
- **Tautan Berkas Dokumen Teknis di GitHub:**  
  https://github.com/GionaldoCandr/web-password-stealth-vault/blob/main/docs/praktikum/week12/modul-12.md  
- **Tautan Bukti Audit Dependensi (`docs/bukti/audit-modul-12.txt`):**  
  https://github.com/GionaldoCandr/web-password-stealth-vault/blob/main/docs/bukti/audit-modul-12.txt  
- **Tautan Konfigurasi Dependabot (`.github/dependabot.yml`):**  
  https://github.com/GionaldoCandr/web-password-stealth-vault/blob/main/.github/dependabot.yml  
- **Tautan Kebijakan & Matriks Keamanan (`docs/keamanan.md`):**  
  https://github.com/GionaldoCandr/web-password-stealth-vault/blob/main/docs/keamanan.md  

*(Catatan tautan: sesuaikan segmen branch `main` menjadi `praktikum/modul-12` bila pengumpulan dilakukan sebelum pull request digabungkan ke `main`.)*

### Ringkasan Capaian & Verifikasi Modul 12
1. **Konfigurasi Vitest Dua Project, Isolasi `produk_uji`, & Seed Sintetis:**
   - `vitest.config.mts` memisahkan project `unit` dan `integrasi` (`fileParallelism: false` agar tidak bentrok pada satu basis data uji PostgreSQL `produk_uji`), disertai cakupan `v8` (ambang `lines: 70`, `branches: 60`).
   - Penjaga keamanan `DATABASE_URL` (wajib memuat `_uji`) dipasang pada `tests/setup-integrasi.ts` (dengan mock `server-only`) dan `prisma/seed-uji.ts`.
   - `tests/fixture.ts` dan `prisma/seed-uji.ts` membentuk 3 akun sintetis `@uji.local` (`pengguna1`, `pengguna2`, `admin`) menggunakan `hashPassword()` dari `better-auth/crypto` (`scrypt`) serta 2 kredensial ID tetap (`#9001` berelasi `AuditLog` untuk uji `409 Conflict`, `#9002` milik `pengguna2` untuk uji anti-IDOR `404`).
   - `skemaCredentialDasar` di `src/lib/skema.ts` diperketat menjadi `z.strictObject` untuk menolak *mass assignment* (`pemilikId`).
2. **Hasil Pengujian Vitest & Uji Mutasi Kontrol Sengaja:**
   - `npm run test:unit`: **8 test files / 53 tests lulus** (`3.76s`), mencakup skema Zod, 12 baris matriks RBAC `otorisasi.ts`, redaksi log, Server Actions ter-mock, layanan eksternal `advisory.ts` (4 skenario gagal), dan vektor kripto `v0.3`.
   - `npm run test:integrasi`: **6 test files / 54 tests lulus** (`18.76s`) terhadap `produk_uji`, mencakup DAL `credential.ts`/`katalog.ts`, SQL injection `?q=`, Route Handler API, dan Server Actions.
   - `npm run test:cakupan`: **14 test files / 107 tests lulus** — `Stmts 80% | Branch 63.5% | Funcs 91.66% | Lines 82.37%` (melampaui ambang batas).
   - **Bukti mutasi kontrol merah:** merusak `tambahCredential` (`pemilikId` dari form) menggagalkan `tests/unit/aksi-vault.test.ts` (`1 failed | 4 passed`, diff `- "id": "u-1"` / `+ "id": "u-2"`), dan melepas `cakupanCredential(p)` pada `detailCredentialMilik` menggagalkan `tests/integrasi/dal-credential.test.ts` (`1 failed | 5 passed`, mengembalikan `fin-b.uji.local` alih-alih `null`); keduanya dipulihkan bersih dan kembali hijau.
3. **Pengujian End-to-End Playwright (`playwright.config.ts`, port `3100`):**
   - Konfigurasi `setup` → `chromium` dengan `storageState` (`playwright/.auth/`, di-ignore Git) dan `webServer` `npm run build && npx next start -p 3100` (`BETTER_AUTH_URL=http://localhost:3100`).
   - `npx playwright test` (setelah `prisma migrate deploy` & `seed-uji.ts`): **14 passed (`1.7m`)** — 3 `setup`, pengalihan `/vault` & `/admin/pengguna` ke `/masuk`, `POST /api/v1/credentials` tamu `401` (`application/problem+json`), header keamanan `GET /` (CSP, `nosniff`, tanpa `x-powered-by`), `pengguna1` `GET /api/v1/pengguna` `403`, `/admin/pengguna` `403 — Akses Ditolak`, IDOR `#9002` `404` pada `GET/PATCH/DELETE` API & `/vault/9002`, `DELETE /api/v1/credentials/9001` `409 Conflict`, kontrol positif `admin` `200`, serta persistensi tambah kredensial di `/vault` pasca `reload()`.
4. **Audit Dependensi, Dependabot, & Pemeriksaan Akhir:**
   - `npm audit --omit=dev --audit-level=high` (`docs/bukti/audit-modul-12.txt`): `0 critical`, `4 high` transitif pada CLI `prisma@7.10.1` (`effect <=3.22.0` dan `mysql2 <=3.24.6`; perbaikan meminta upgrade *breaking* `prisma@8.0.1`). Dampak runtime rendah (aplikasi memakai PostgreSQL via `@prisma/adapter-pg`), dicatat di `docs/keamanan.md`, dan dipantau mingguan lewat `.github/dependabot.yml`.
   - `npx tsc --noEmit` dan `npm run lint` keduanya keluar dengan kode `0` (`0 errors`).
