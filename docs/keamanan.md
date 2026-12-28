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
| 12 | `kripto:simulasi` | `POST /api/v1/kripto/alur` (Hibrida & KEK-DEK `v0.3`) | `401` | `Ya` | `Ya` |

---

## 2. Lapis Pertahanan Keamanan (*Defense in Depth*)
1. **`src/proxy.ts` (Optimistik):** Mengalihkan permintaan tanpa cookie sesi dari `/vault/:path*` dan `/admin/:path*` ke `/masuk` (hanya UX, bukan pagar keamanan utama).
2. **Data Access Layer (`src/lib/dal.ts`):** Memvalidasi sesi asli ke PostgreSQL melalui `auth.api.getSession({ headers: await headers() })`, memetakan peran tak dikenal secara aman ke `PENGGUNA`, dan mengarahkan halaman privat tanpa sesi via `sesiWajib()`.
3. **Server Actions & Route Handlers:** Setiap pintu masuk memeriksa `ambilSesi()` (`401`), `boleh()` (`403`), skema Zod (`400`/`422`), dan filter kepemilikan `cakupanCredential(p)` (`404` untuk objek milik pengguna lain agar ID tidak terkonfirmasi).
4. **Registrasi & Penyimpanan Sandi:** Kolom `role` pada `User` berstatus `input: false` di `src/lib/auth.ts`; kata sandi di-hash lambat dengan **`scrypt`**; pesan galat login dibuat netral (`"Email atau kata sandi salah."`).
5. **Alasan Pemilihan `better-auth@1.7.30` (dibandingkan Auth.js v5):**
   - Mendukung penuh adaptor **Prisma ORM 7 + PostgreSQL** untuk penyimpanan sesi *stateful* di database (memudahkan pencabutan sesi instan di server saat akun dibekukan atau terjadi insiden keamanan).
   - Memiliki mekanisme bawaan **`additionalFields` dengan `role: { input: false }`** untuk memblokir privilege escalation saat pendaftaran serta **rate limiter internal** pada `/sign-in/email` (`5 req / 60s`), ditambah sinkronisasi cookie otomatis lewat plugin `nextCookies()` di Server Actions.

---

## 3. Matriks Hasil Pengujian Keamanan Otomatis (Vitest)

| Skenario Uji Keamanan | Endpoint / Aksi yang Diuji | Hasil Diharapkan | Hasil Aktual | Status |
| :--- | :--- | :---: | :---: | :---: |
| Akses tanpa login (Tamu) ke endpoint brankas | `GET/POST /api/v1/credentials`, `PATCH/DELETE /api/v1/credentials/{id}`, `POST /api/v1/kripto/alur` | **`401 Unauthorized`** (`problem+json`) & data DB tetap utuh | `401`, DB tidak berubah | **LULUS** |
| Akses peran salah (`PENGGUNA` ke rute admin) | `GET /api/v1/pengguna` | **`403 Forbidden`** + log `authz.denied` | `403`, log JSON tercatat | **LULUS** |
| Akses lintas pemilik (*IDOR* Budi $\rightarrow$ kredensial Ani) | `GET/PATCH/DELETE /api/v1/credentials/{id}`, `GET/POST audit-logs` | **`404 Not Found`** (semantik tanpa membocorkan ID) | `404`, data Ani utuh | **LULUS** |
| Bypass UI & `proxy.ts` memanggil Server Actions langsung | `tambahCredential`, `ubahCredential`, `hapusCredential`, `tambahAuditLog` | Menolak tamu (`auth`), menolak IDOR (`pemilikId`), mengabaikan injeksi `pemilikId` klien | Terpenuhi 100% (`tests/aksi/akses-vault-actions.test.ts`) | **LULUS** |
| Uji regresi IDOR dengan prisma mock | `PATCH /api/v1/credentials/{id}` | `updateMany` tetap memfilter `pemilikId` | `3/3` lulus (`tests/api/credential-idor.test.ts`) | **LULUS** |

---

## 3. Verifikasi Risiko OWASP Top 10:2025 & Bukti Sebelum–Sesudah (Modul 11)

| Kategori OWASP 2025 | Ancaman pada Produk (`Stealth Password Vault`) | Kontrol & Mitigasi yang Diterapkan | Bukti Sebelum | Bukti Sesudah |
| :---: | :--- | :--- | :--- | :--- |
| **`A01`** *Broken Access Control* | Pengguna B (*`budi@contoh.test`*) mengubah `VaultCredential` milik Pengguna A (*`ani@contoh.test`*) lewat `PATCH /api/v1/credentials/{id}` | Filter `cakupanCredential(p)` (`where: { id, pemilikId: p.id }`) pada `ubahCredentialMilik`, `updateMany`, respons semantik `404`, serta log `akses_ditolak` | [`docs/bukti/a01-sebelum.txt`](bukti/a01-sebelum.txt) (`200 OK`, catatan Ani berubah) | [`docs/bukti/a01-sesudah.txt`](bukti/a01-sesudah.txt) (`404 Not Found` bagi Budi; `200 OK` bagi Ani) & [`tests/api/credential-idor.test.ts`](../tests/api/credential-idor.test.ts) |
| **`A05`** *Injection (SQL)* | Parameter pencarian `GET /api/v1/credentials?q=` disambung ke `$queryRawUnsafe` sehingga `%' OR 1=1 -- ` membocorkan kredensial non-aktif (`isActive: false`) & lintas pemilik | Prisma Query Builder berparameter (`findMany` dengan `{ ...cakupanCredential(p), isActive: true, service: { contains: q, mode: "insensitive" } }`) & validasi Zod `q.max(50)` | [`docs/bukti/a05-sql-sebelum.txt`](bukti/a05-sql-sebelum.txt) (entri `isActive: false` & baris tanpa pemilik bocor) | [`docs/bukti/a05-sql-sesudah.txt`](bukti/a05-sql-sesudah.txt) (larik kosong `[]` tanpa membocorkan data) & `tests/api/credentials.test.ts` |
| **`A05`** *Injection (XSS)* | Kolom `VaultCredential.notes` & `AuditLog.details` dirender ke HTML mentah (`dangerouslySetInnerHTML`) sehingga `<img src=x onerror=...>` mengeksekusi JS | JSX text escaping standar (`{cred.notes}`, `{credential.notes}`) dengan kelas Tailwind `whitespace-pre-line`, nihil `dangerouslySetInnerHTML`, ditambah header CSP | Simulasi lab `<img onerror>` memicu dialog XSS *(lihat [`modul-11.md`](praktikum/week11/modul-11.md))* | Payload tampil sebagai teks literal aman & `Select-String` `dangerouslySetInnerHTML` kosong |
| **`A02`** *Security Misconfiguration* | Respons `/` kehilangan CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` serta membocorkan `X-Powered-By: Next.js` | `poweredByHeader: false` + `headers()` pada [`next.config.ts`](../next.config.ts) & kontrol `.env*` (`.gitignore` mengecualikan `.env*` kecuali `.env.example`) | [`docs/bukti/a02-sebelum.txt`](bukti/a02-sebelum.txt) (4 `HILANG` + `BOCOR x-powered-by`, exit 1) | [`docs/bukti/a02-sesudah.txt`](bukti/a02-sesudah.txt) (4 header `OK`, bebas `x-powered-by`, exit 0) |
| **`A03`** *Software Supply Chain* | Dependensi mengandung temuan CVE *critical/moderate* (`cross-spawn@7.0.6`, `semver@7.8.5`) dan belum terdokumentasi verifikasi lockfile/tanda tangan | Lockfile `package-lock.json` ter-commit, `npm audit fix` (tanpa `--force`), verifikasi `npm audit signatures` (`569` paket terverifikasi) | [`docs/bukti/a03-sebelum.txt`](bukti/a03-sebelum.txt) (`5 vulnerabilities`: `1 moderate`, `3 high`, `1 critical`) | [`docs/bukti/a03-sesudah.txt`](bukti/a03-sesudah.txt) (`0 critical/moderate`; triase 3 `high` pada `effect` milik CLI `prisma@7.10.1`) |
| **`A07`** *Authentication Failures* | Percobaan tebakan kata sandi beruntun pada `/api/auth/sign-in/email` di mode pengembangan lolos tanpa pembatasan | Konfigurasi `rateLimit` aktif di [`src/lib/auth.ts`](../src/lib/auth.ts) (`enabled: true`, `/sign-in/email`: `max 5 / 60s`) dengan respons `429` & `X-Retry-After` | [`docs/bukti/a07-sebelum.txt`](bukti/a07-sebelum.txt) (`8 × 401`, tanpa pembatasan) | [`docs/bukti/a07-sesudah.txt`](bukti/a07-sesudah.txt) (`5 × 401`, lalu `3 × 429` dengan `x-retry-after: 60`) |
| **`A09`** *Security Logging Failures* | Penolakan otorisasi/IDOR dan login gagal belum meninggalkan log JSON terstruktur di server | Modul [`src/lib/log-keamanan.ts`](../src/lib/log-keamanan.ts) (`catatKejadian` JSON satu baris, `samarkanEmail`) terpasang pada `auth.ts`, API, & Server Actions | Tidak ada baris JSON keamanan di log server | [`docs/bukti/a09-sesudah.txt`](bukti/a09-sesudah.txt) (event `login_gagal` & `akses_ditolak` tanpa sandi/token/cookie) |
| **`A10`** *Exceptional Conditions* | Pengecualian tak terduga di handler API/otorisasi tidak boleh *fail-open* atau membocorkan *stack trace* | Pembungkus `denganPenangananGalat` ([`src/lib/api/problem.ts`](../src/lib/api/problem.ts)) & pemetaan peran *fail-safe* ke `PENGGUNA` di DAL | Potensi stack trace bila catch tidak seragam | Respons aman RFC 9457 `500` (*fail-closed*), tanpa *stack trace* ke klien |

### Risiko yang Belum Ditutup (*Open Risks* & Rencana Tindak Lanjut)
1. **Header `Strict-Transport-Security` (HSTS):** Belum dipasang di localhost HTTP dan dijadwalkan aktif setelah deployment HTTPS pada Pekan 14–16.
2. **CSP Berbasis *Nonce* Dinamis:** Saat ini `next.config.ts` memakai CSP statis dengan `'unsafe-inline'` agar kompatibel dengan pola hidrasi/style klien; migrasi ke *nonce* di `src/proxy.ts` menjadi peningkatan opsional lanjutan.
3. **Penyimpanan *Rate Limit* Terdistribusi:** Penghitung *rate limit* Better Auth saat ini menggunakan *in-memory store* per proses Node.js (reset bila server di-restart dan belum dibagi antar instance); perlu Redis/*secondaryStorage* untuk skala multi-node produksi.
4. **Temuan `effect <=3.22.0` & `mysql2 <=3.24.6` pada `prisma@7.10.1` (`4 high`, `0 critical` — [`docs/bukti/audit-modul-12.txt`](bukti/audit-modul-12.txt)):** Tidak dieksekusi `npm audit fix --force` karena npm mewajibkan upgrade mayor *breaking* ke `prisma@8.0.1`. Risiko runtime rendah: `effect` berada pada CLI `@prisma/config` (build/migrasi) dan `mysql2` hanya relevan untuk mode SQL MySQL `NO_BACKSLASH_ESCAPES`, sedangkan produk memakai **PostgreSQL** via `@prisma/adapter-pg`. Mitigasi berkelanjutan dipantau mingguan melalui `.github/dependabot.yml`.
5. **Verifikasi Otomatis Modul 12 (Vitest & Playwright):** Rangkaian `npm run test:cakupan` (`14` berkas / `107` tes, `Lines 82.37%`, `Branches 63.5%`) dan `npx playwright test` (`14/14` lulus: `3` setup + `10` uji akses/header/IDOR/409/kontrol positif admin + `1` alur inti persistensi `/vault`) telah lulus terhadap basis data uji terisolasi `produk_uji`.
