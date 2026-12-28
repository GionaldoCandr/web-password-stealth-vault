# Dokumen Teknis Modul 12 — Pengujian Otomatis

**Nama/NIM :** Gionaldo Chandrawansah / 105224031  
**Repositori :** https://github.com/GionaldoCandr/web-password-stealth-vault  
**Mata Kuliah :** Praktikum Pengembangan Aplikasi Web (052356) · Semester 5  
**Produk Terapan :** Stealth Password Vault (`web-password-stealth-vault`)  
**Tautan Tugas Pendahuluan :** [`docs/praktikum/week12/tugas-pendahuluan.md`](week12/tugas-pendahuluan.md)  

---

## 1. Strategi Pengujian

### A. Tabel Fitur Inti dan Pemetaan Lapisan Uji

| Fitur Inti Produk | Unit Test (`Vitest`, `node` + `vi.mock`) | Integration Test (`Vitest` + PostgreSQL `produk_uji`) | End-to-End Test (`Playwright` Chromium + `next build/start`) | Skenario Negatif Lintas Lapisan |
| :--- | :--- | :--- | :--- | :--- |
| **1. Autentikasi Sesi & RBAC** (`ambilSesi`, `boleh`, `cakupanCredential`, `/admin/pengguna`, `/api/v1/pengguna`) | Tabel `it.each` seluruh 12 baris matriks `boleh(p, izin)` (`PENGGUNA` vs `ADMIN`) & `cakupanCredential(p)` ([`tests/unit/otorisasi.test.ts`](../../tests/unit/otorisasi.test.ts)); redaksi log ([`tests/unit/log-keamanan.test.ts`](../../tests/unit/log-keamanan.test.ts)). | Pembuatan 3 akun sintetis `@uji.local` dengan hash `scrypt` (`better-auth/crypto`) di `produk_uji` ([`tests/fixture.ts`](../../tests/fixture.ts)); verifikasi `GET /api/v1/credentials` menolak tanpa sesi. | `setup` login formulir `/masuk` untuk `pengguna1`, `pengguna2`, `admin` & simpan `storageState` ([`e2e/auth.setup.ts`](../../e2e/auth.setup.ts)); kontrol positif `admin` mengakses `GET /api/v1/pengguna` (`200`, 3 akun). | Tanpa login: `/vault` & `/admin/pengguna` dialihkan ke `/masuk`; `POST /api/v1/credentials` &rarr; `401`. Peran salah (`pengguna1`): `GET /api/v1/pengguna` &rarr; `403` tanpa membocorkan `@uji.local`; `/admin/pengguna` menampilkan `"403 — Akses Ditolak"`. |
| **2. CRUD Kredensial Brankas (`VaultCredential`)** (`skema.ts`, `actions.ts`, `layanan/credential.ts`, `/api/v1/credentials/**`) | Validasi `it.each` nilai sah, batas bawah/atas, trim spasi, dan enum pada `skemaCredentialBaru` (`z.strictObject`), `skemaCredentialUbah`, `skemaId` ([`tests/unit/skema.test.ts`](../../tests/unit/skema.test.ts)); isolasi `tambahCredential`, `ubahCredential`, `hapusCredential` ([`tests/unit/aksi-vault.test.ts`](../../tests/unit/aksi-vault.test.ts)); unit IDOR ter-mock ([`tests/api/credential-idor.test.ts`](../../tests/api/credential-idor.test.ts)). | Uji langsung ke `produk_uji`: `daftarCredentialVault`, `detailCredentialMilik`, `ubahCredentialMilik`, `hapusCredentialApiMilik` ([`tests/integrasi/dal-credential.test.ts`](../../tests/integrasi/dal-credential.test.ts)); uji penuh Route Handler [`credentials.test.ts`](../../tests/api/credentials.test.ts), [`credentials-id.test.ts`](../../tests/api/credentials-id.test.ts), [`akses-credential.test.ts`](../../tests/api/akses-credential.test.ts), dan [`akses-vault-actions.test.ts`](../../tests/aksi/akses-vault-actions.test.ts). | Login sebagai `pengguna1`, buka `/vault`, isi `FormTambahCredential` melalui label UI, klik `"Simpan Kredensial ke Brankas"`, pastikan pesan sukses tampil, lakukan `page.reload()`, dan pastikan heading `e2e-portal.uji.local` tetap persisten ([`e2e/vault.spec.ts`](../../e2e/vault.spec.ts)). | Unit: field asing `pemilikId` ditolak `unrecognized_keys`; `service` 2 karakter/spasi ditolak; `tambahCredential` tanpa sesi tidak memanggil DAL. Integrasi & E2E: `pengguna1` mengakses `#9002` milik `pengguna2` pada `GET/PATCH/DELETE /api/v1/credentials/9002` & `/vault/9002` &rarr; `404` tanpa membocorkan `"fin-gateway.uji.local"`. |
| **3. Pencarian Terparameter & Relasi 1:N `AuditLog`** (`?q=&kategori=&halaman=&batas=`, `onDelete: Restrict`, `/audit-logs`) | Validasi rentang `batas` (`1..50`), `halaman` (`>=1`), `skemaId` positif, serta `securityRate` (`1..5`) pada `skemaAuditLogBaru` ([`tests/unit/skema.test.ts`](../../tests/unit/skema.test.ts)). | `daftarCredentialPaginasi` terhadap payload SQL injection `%' OR 1=1 -- ` di `produk_uji` mengembalikan `[]` ([`tests/integrasi/dal-credential.test.ts`](../../tests/integrasi/dal-credential.test.ts)); uji API `audit-logs.test.ts` (`200`, `201`, `409` duplikat `deviceId`, `422`). | `pengguna1` mengirim `DELETE /api/v1/credentials/9001` (memiliki `AuditLog` seed `PC-UJI-9001`) melalui `page.request` ([`e2e/akses.spec.ts`](../../e2e/akses.spec.ts)). | Payload SQL injection menghasilkan `total: 0` tanpa membocorkan item lain; `DELETE /api/v1/credentials/9001` ditolak `409 Conflict` berformat `application/problem+json`. |
| **4. Layanan Eksternal, Katalog Publik, Kripto Hibrida, & Header Keamanan** (`advisory.ts`, `katalog.ts`, `kripto-tugas3.ts`, `next.config.ts`) | `ambilSecurityAdvisory` dengan `vi.stubGlobal("fetch", ...)` untuk 4 kondisi gagal: `503`, skema JSON berubah, `TimeoutError`, dan `TypeError` jaringan ([`tests/eksternal/advisory.test.ts`](../../tests/eksternal/advisory.test.ts)); [`advisories.test.ts`](../../tests/api/advisories.test.ts); vektor RFC 7748 & uji negatif kripto ([`tests/unit/kripto-tugas3.test.ts`](../../tests/unit/kripto-tugas3.test.ts)). | `daftarLayananPublik` terhadap `produk_uji` dengan mock `next/cache` membuktikan DTO katalog hanya memproyeksikan metadata publik tanpa `encryptedSecret`, `username`, maupun `pemilikId`. | `GET /` memverifikasi header keamanan `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, dan ketiadaan `X-Powered-By` ([`e2e/akses.spec.ts`](../../e2e/akses.spec.ts)). | Endpoint `POST /api/v1/kripto/alur` tanpa sesi &rarr; `401`; mutasi ciphertext/AAD/kunci asing/`epk` nol gagal tertutup; proyeksi katalog tidak mengandung kolom rahasia. |

### B. Alasan Pemilihan Lapisan untuk Setiap Fitur
1. **Unit Test (`Vitest`, tanpa DB):** Digunakan untuk aturan murni dan batas validasi (`skema.ts`, `otorisasi.ts`, `log-keamanan.ts`, `kripto-tugas3.ts`), pemrosesan layanan eksternal (`advisory.ts`), serta pengujian terisolasi Server Actions (`vi.mock`) agar umpan balik cepat (~3,76 detik untuk 53 tes) dan tidak pernah menyentuh jaringan eksternal maupun basis data.
2. **Integration Test (`Vitest` + PostgreSQL `produk_uji`):** Digunakan pada fungsi Data Access Layer (`src/lib/layanan/credential.ts`, `katalog.ts`) dan Route Handler API (`/api/v1/credentials/**`) karena kontrol paling kritis—seperti isolasi `cakupanCredential(p)`, transaksi `$transaction`, kendala unik `P2002`, relasi `onDelete: Restrict`, dan imunitas SQL injection Prisma—hanya terbukti secara akurat saat dijalankan langsung di atas PostgreSQL dan skema Prisma ORM 7.
3. **End-to-End Test (`Playwright` Chromium + `next build && next start`):** Digunakan secara selektif untuk alur pengguna lengkap melintasi peramban nyata, *async* Server Component (`/vault`, `/vault/9002`, `/admin/pengguna`) yang belum didukung langsung oleh Vitest, cookie sesi asli Better Auth (`storageState`), pengalihan `307` dari `proxy.ts`/`sesiWajib()`, status HTTP nyata (`401`, `403`, `404`, `409`), serta header keamanan HTTP produksi di `next.config.ts`.

---

## 2. Konfigurasi dan Data Uji

### A. Project Vitest (`vitest.config.mts`) dan Alasan `fileParallelism: false`
Konfigurasi [`vitest.config.mts`](../../vitest.config.mts) memisahkan pengujian ke dalam **dua project**:
- **`unit`:** `environment: "node"`, `unstubGlobals: true`, mencakup `tests/unit/**/*.test.ts`, `tests/eksternal/**/*.test.ts`, `tests/api/advisories.test.ts`, dan `tests/api/credential-idor.test.ts`.
- **`integrasi`:** `environment: "node"`, memuat `.env.test` melalui `loadEnv(mode || "test", process.cwd(), "")`, mendaftarkan `setupFiles: ["./tests/setup-integrasi.ts"]`, dan menyetel **`fileParallelism: false`**, mencakup `tests/integrasi/**/*.test.ts`, `tests/aksi/**/*.test.ts`, `tests/api/credentials.test.ts`, `tests/api/credentials-id.test.ts`, `tests/api/audit-logs.test.ts`, dan `tests/api/akses-credential.test.ts`.
- **Cakupan `v8`:** `include: ["src/lib/**/*.ts", "src/app/vault/actions.ts", "src/app/(auth)/actions.ts"]`, `exclude: ["src/lib/prisma.ts", "src/lib/auth.ts", "src/lib/crypto-mock.ts", "src/lib/utils.ts"]`, `reporter: ["text", "html"]`, dengan ambang **`thresholds: { lines: 70, branches: 60 }`**.

**Alasan `fileParallelism: false`:** Seluruh berkas pada project `integrasi` berbagi satu basis data uji PostgreSQL (`produk_uji`) dan memanggil `bersihkanDb()` / `bersihkanDataUji()` (`deleteMany()` pada `AuditLog`, `VaultCredential`, `user`). Jika dijalankan paralel antarberkas, satu berkas dapat menghapus data yang sedang diuji oleh berkas lain atau memicu bentrokan kendala unik (`P2002`) pada kolom `VaultCredential.service` dan `User.email`, menghasilkan kegagalan acak (*flaky tests*).

### B. Basis Data Uji, Penjaga `DATABASE_URL`, Fixture, dan Seed Sintetis
- **Basis Data Terpisah:** PostgreSQL 18 lokal dengan basis data khusus **`produk_uji`** (terpisah dari database pengembangan), dikonfigurasi melalui `.env.test` (di-ignore Git) dan templat ter-commit [`.env.test.example`](../../.env.test.example). Dua migrasi Prisma (`20261016140000_init` dan `20261211085600_auth_dan_pemilik`) diterapkan ke `produk_uji`.
- **Penjaga Keamanan (`tests/setup-integrasi.ts` & `prisma/seed-uji.ts`):** Kedua berkas memeriksa `process.env.DATABASE_URL`:
  ```ts
  const url = process.env.DATABASE_URL ?? "";
  if (!url.includes("_uji")) {
    throw new Error(
      `DATABASE_URL bukan basis data uji (wajib memuat "_uji"). Periksa .env.test...`
    );
  }
  ```
  `tests/setup-integrasi.ts` juga menambahkan `vi.mock("server-only", () => ({}))` agar modul DAL dapat diimpor oleh Vitest, dan menutup koneksi `prisma.$disconnect()` di `afterAll`.
- **Fixture & Seed Sintetis ([`tests/fixture.ts`](../../tests/fixture.ts), [`prisma/seed-uji.ts`](../../prisma/seed-uji.ts)):**
  - Memakai domain uji terisolasi **`@uji.local`** / **`.uji.local`** dan kata sandi sintetis dari env **`SANDI_UJI`**.
  - `buatAkunUji()` memakai `hashPassword()` dari `better-auth/crypto` (algoritma `scrypt`) untuk mengisi tabel `user` dan `account` dalam transaksi Prisma—tanpa mengimpor `src/lib/auth.ts` agar skrip `tsx prisma/seed-uji.ts` bebas galat `server-only` di semua OS.
  - Seed membentuk **3 akun** (`pengguna1@uji.local` `PENGGUNA`, `pengguna2@uji.local` `PENGGUNA`, `admin@uji.local` `ADMIN`) serta **2 kredensial ID tetap**:
    - **`#9001`** (`portal-kampus.uji.local`, milik `pengguna1`, disertai 1 `AuditLog` `PC-UJI-9001` untuk menguji **`409 Conflict`**).
    - **`#9002`** (`fin-gateway.uji.local`, milik `pengguna2`, target utama uji anti-IDOR **`404 Not Found`**).

### C. Konfigurasi Playwright (`playwright.config.ts`)
[`playwright.config.ts`](../../playwright.config.ts) memuat `.env.test` melalui `config({ path: ".env.test" })`, menetapkan `PORT = 3100` (berbeda dari `next dev` di port `3000`), `workers: 1`, `fullyParallel: false`, `forbidOnly: !!process.env.CI`, `retries: process.env.CI ? 2 : 0`, dan reporter `[["list"], ["html", { open: "never" }]]`:
- **`setup` project:** Menjalankan `e2e/auth.setup.ts` untuk login melalui UI `/masuk` dan menyimpan sesi terpisah ke `playwright/.auth/{pengguna1,pengguna2,admin}.json` (di-ignore Git di `.gitignore`).
- **`chromium` project:** Menggunakan `devices["Desktop Chrome"]` dengan `dependencies: ["setup"]` sehingga seluruh berkas `storageState` selalu segar sebelum E2E berjalan.
- **`webServer`:** `command: "npm run build && npx next start -p 3100"`, `url: "http://localhost:3100"`, `reuseExistingServer: !process.env.CI`, `timeout: 180_000`, dan meneruskan `BETTER_AUTH_URL: "http://localhost:3100"` agar validasi origin Better Auth cocok dengan server uji.

### D. Perketatan Skema (`src/lib/skema.ts`)
`skemaCredentialDasar` diubah dari `z.object(...)` menjadi **`z.strictObject(...)`** agar penyusupan properti asing seperti `pemilikId` (*mass assignment*) langsung ditolak Zod (`code: "unrecognized_keys"`), bukan diam-diam diabaikan.

---

## 3. Hasil Vitest

### A. Keluaran `npm run test:unit` (Lulus 100%)
```text
> web-password-stealth-vault@0.1.0 test:unit
> vitest run --project unit

 RUN  v5.1.2 C:/GIOIG/Root-Pass-Project/web-password-stealth-vault

 ✓  unit  tests/unit/log-keamanan.test.ts (2 tests) 29ms
 ✓  unit  tests/unit/skema.test.ts (16 tests) 44ms
 ✓  unit  tests/unit/otorisasi.test.ts (14 tests) 15ms
 ✓  unit  tests/eksternal/advisory.test.ts (5 tests) 155ms
 ✓  unit  tests/api/advisories.test.ts (3 tests) 122ms
 ✓  unit  tests/unit/kripto-tugas3.test.ts (5 tests) 224ms
 ✓  unit  tests/api/credential-idor.test.ts (3 tests) 89ms
 ✓  unit  tests/unit/aksi-vault.test.ts (5 tests) 78ms

 Test Files  8 passed (8)
      Tests  53 passed (53)
   Start at  20:01:47
   Duration  3.76s (import 65%, transform 27%, tests 6%, worker 2%)
```

### B. Keluaran `npm run test:integrasi` (Lulus 100%)
Pengujian integrasi berjalan berurutan (`fileParallelism: false`) terhadap PostgreSQL uji **`produk_uji`** mencakup 6 berkas (`dal-credential.test.ts`, `akses-vault-actions.test.ts`, `credentials.test.ts`, `credentials-id.test.ts`, `audit-logs.test.ts`, dan `akses-credential.test.ts`):
```text
> web-password-stealth-vault@0.1.0 test:integrasi
> vitest run --project integrasi

 RUN  v5.1.2 C:/GIOIG/Root-Pass-Project/web-password-stealth-vault

 ... (6 berkas integrasi terhadap produk_uji) ...

 Test Files  6 passed (6)
      Tests  54 passed (54)
   Start at  20:03:39
   Duration  18.76s (tests 54%, import 25%, setup 15%, transform 4%, worker 1%)
```
**Ringkasan Gabungan (`npm run test:cakupan`):** `Test Files 14 passed (14)`, `Tests 107 passed (107)`, `0 failed`.

### C. Bukti Uji Berubah Merah Ketika Kontrol Dirusak dengan Sengaja

1. **Mutasi Kontrol Unit (`src/app/vault/actions.ts`):** Fungsi `tambahCredential` dirusak sementara agar mempercayai `formData.get("pemilikId")` klien alih-alih `p.id` dari sesi. Keluaran `npx vitest run --project unit tests/unit/aksi-vault.test.ts`:
   ```text
    ❯  unit  tests/unit/aksi-vault.test.ts (5 tests | 1 failed) 103ms
      × pemilik diambil dari sesi (u-1), bukan dari field pemilikId formulir (u-2) 27ms

    FAIL   unit  tests/unit/aksi-vault.test.ts > Server Action tambahCredential (terisolasi dengan vi.mock) > pemilik diambil dari sesi (u-1), bukan dari field pemilikId formulir (u-2)
   AssertionError: expected "vi.fn()" to be called with arguments: [ ObjectContaining{…}, …(1) ]

   @@ -1,9 +1,9 @@
     [
       {
         "email": "pengguna1@uji.local",
   -     "id": "u-1",
   +     "id": "u-2",
         "peran": "PENGGUNA",
       },

    Test Files  1 failed (1)
         Tests  1 failed | 4 passed (5)
   ```

2. **Mutasi Kontrol Integrasi (`src/lib/layanan/credential.ts`):** Filter kepemilikan `...cakupanCredential(p)` pada `detailCredentialMilik` dilepas sementara (`where: { id }`). Keluaran `npx vitest run --project integrasi tests/integrasi/dal-credential.test.ts`:
   ```text
    ❯  integrasi  tests/integrasi/dal-credential.test.ts (6 tests | 1 failed) 3711ms
      × detailCredentialMilik mengembalikan null saat pengguna lain membaca objek orang lain (anti-IDOR) 542ms

    FAIL   integrasi  tests/integrasi/dal-credential.test.ts > DAL Credential & Katalog dengan PostgreSQL produk_uji > detailCredentialMilik mengembalikan null saat pengguna lain membaca objek orang lain (anti-IDOR)
   AssertionError: expected { id: 244, …(8) } to be null

   - Expected:
   null

   + Received:
   {
     "category": "finance",
     "id": 244,
     "pemilikId": "422103db-a84f-4b5b-9b1b-d62877018bc7",
     "service": "fin-b.uji.local",
     "username": "fin-b-uji",
   }

    Test Files  1 failed (1)
         Tests  1 failed | 5 passed (6)
   ```

3. **Pemulihan:** Kedua mutasi segera dikembalikan bersih (`git diff src/app/vault/actions.ts src/lib/layanan/credential.ts` kosong) dan verifikasi ulang menghasilkan `tests/unit/aksi-vault.test.ts` **`5 passed (5)`** serta `tests/integrasi/dal-credential.test.ts` **`6 passed (6)`**.

---

## 4. Hasil Playwright

### A. Keluaran Pengujian E2E (`14 passed`)
> **Catatan perintah eksekusi:** Di lingkungan agent Antigravity, Prisma 7 memblokir perintah destruktif `prisma migrate reset --force` (bagian dari skrip `npm run db:uji` / `npm run e2e`) dengan penjaga agen otomatis. Oleh karena itu, eksekusi dilakukan dengan menerapkan migrasi non-destruktif `npx dotenv -e .env.test -- prisma migrate deploy`, dilanjutkan `npx dotenv -e .env.test -- tsx prisma/seed-uji.ts` (`Seed uji selesai: 3 akun dan 2 item sintetis.`), lalu `npx playwright test` (menjalankan `npm run build && npx next start -p 3100`). Di terminal lokal mahasiswa sendiri dan di CI GitHub Actions, skrip `npm run e2e` (`npm run db:uji && playwright test`) berjalan langsung.

```text
◇ injected env (5) from .env.test

Running 14 tests using 1 worker

◇ injected env (0) from .env.test
  ok  1 [setup] › e2e\auth.setup.ts:6:3 › masuk sebagai pengguna1 (5.8s)
  ok  2 [setup] › e2e\auth.setup.ts:6:3 › masuk sebagai pengguna2 (2.7s)
  ok  3 [setup] › e2e\auth.setup.ts:6:3 › masuk sebagai admin (2.6s)
◇ injected env (0) from .env.test
  ok  4 [chromium] › e2e\akses.spec.ts:6:3 › tanpa login › halaman /vault dialihkan ke /masuk (532ms)
  ok  5 [chromium] › e2e\akses.spec.ts:11:3 › tanpa login › halaman /admin/pengguna dialihkan ke /masuk (507ms)
  ok  6 [chromium] › e2e\akses.spec.ts:16:3 › tanpa login › POST /api/v1/credentials ditolak 401 RFC 9457 tanpa menambah data (163ms)
  ok  7 [chromium] › e2e\akses.spec.ts:32:3 › tanpa login › GET / memuat header keamanan CSP dan X-Content-Type-Options: nosniff (162ms)
  ok  8 [chromium] › e2e\akses.spec.ts:46:3 › sebagai pengguna1 (PENGGUNA) › peran salah: GET /api/v1/pengguna ditolak 403 tanpa daftar email (214ms)
  ok  9 [chromium] › e2e\akses.spec.ts:54:3 › sebagai pengguna1 (PENGGUNA) › peran salah: halaman /admin/pengguna menampilkan 403 — Akses Ditolak (666ms)
  ok 10 [chromium] › e2e\akses.spec.ts:61:3 › sebagai pengguna1 (PENGGUNA) › IDOR: objek milik pengguna2 (#9002) menghasilkan 404 tanpa membocorkan data (237ms)
  ok 11 [chromium] › e2e\akses.spec.ts:77:3 › sebagai pengguna1 (PENGGUNA) › IDOR halaman: GET /vault/9002 menampilkan Kredensial Tidak Ditemukan tanpa data pengguna2 (701ms)
  ok 12 [chromium] › e2e\akses.spec.ts:85:3 › sebagai pengguna1 (PENGGUNA) › relasi AuditLog: DELETE /api/v1/credentials/9001 ditolak 409 Conflict (155ms)
  ok 13 [chromium] › e2e\akses.spec.ts:97:3 › sebagai admin (kontrol positif) › GET /api/v1/pengguna mengembalikan 200 OK berisi akun sintetis (181ms)
  ok 14 [chromium] › e2e\vault.spec.ts:5:1 › alur inti: pengguna menambah kredensial dan melihatnya tetap tersimpan setelah reload (3.0s)

  14 passed (1.7m)
```
Seluruh penolakan akses (`401`, `403`, `404`) juga tercatat otomatis sebagai log JSON terstruktur `event: "authz.denied"` di keluaran `[WebServer]` (lihat bukti server log `POST /api/v1/credentials` `401`, `GET /api/v1/pengguna` `403`, `/admin/pengguna` `403`, dan `GET/PATCH/DELETE /api/v1/credentials/[id]` `#9002` `404`).

### B. Tabel Skenario Akses Tidak Sah (dan Kontrol Positif)

| No | Kategori Kasus | Permintaan / Halaman | Akun / Konteks Sesi | Status Diharapkan | Status Aktual | Asersi Isi Respons & Alasan |
| :---: | :--- | :--- | :--- | :---: | :---: | :--- |
| 1 | Tanpa login (halaman) | `GET /vault` | Tamu (`cookies: []`) | Redirect `/masuk` | Redirect `/masuk` (`ok`, 532ms) | Dialihkan oleh `proxy.ts` dan diperkuat `sesiWajib()`. |
| 2 | Tanpa login (halaman) | `GET /admin/pengguna` | Tamu (`cookies: []`) | Redirect `/masuk` | Redirect `/masuk` (`ok`, 507ms) | Tidak merender tabel akun pengguna. |
| 3 | Tanpa login (API) | `POST /api/v1/credentials` | Tamu (`cookies: []`) | `401 Unauthorized` | `401` (`ok`, 163ms) | `Content-Type: application/problem+json`; data DB tetap utuh. |
| 4 | Header keamanan (A02) | `GET /` | Tamu | `200` + header keamanan | `200` (`ok`, 162ms) | `Content-Security-Policy` ada, `X-Content-Type-Options: nosniff`, `X-Powered-By` tidak ada. |
| 5 | Peran salah (API) | `GET /api/v1/pengguna` | `pengguna1@uji.local` (`PENGGUNA`) | `403 Forbidden` | `403` (`ok`, 214ms) | Respons tidak memuat `@uji.local`; `boleh(p, "pengguna:lihat") === false`. |
| 6 | Peran salah (halaman) | `GET /admin/pengguna` | `pengguna1@uji.local` (`PENGGUNA`) | Tampilan `403 — Akses Ditolak` | Heading `403 — Akses Ditolak` (`ok`, 666ms) | Dicek di Server Component sebelum query `prisma.user.findMany`. |
| 7 | IDOR lintas pemilik (API) | `GET / PATCH / DELETE /api/v1/credentials/9002` | `pengguna1@uji.local` (`PENGGUNA`) | `404 Not Found` | `404` untuk ketiga metode (`ok`, 237ms) | Respons tidak memuat `"fin-gateway.uji.local"`; `404` mencegah *enumeration oracle*. |
| 8 | IDOR lintas pemilik (halaman) | `GET /vault/9002` | `pengguna1@uji.local` (`PENGGUNA`) | `notFound()` (`404`) | Heading `Kredensial Tidak Ditemukan` (`ok`, 701ms) | HTML tidak memuat `"fin-gateway.uji.local"`. |
| 9 | Relasi `onDelete: Restrict` | `DELETE /api/v1/credentials/9001` | `pengguna1@uji.local` (`PENGGUNA`) | `409 Conflict` | `409` (`ok`, 155ms) | `application/problem+json` karena item `#9001` memiliki `AuditLog`. |
| 10 | Kontrol positif (API Admin) | `GET /api/v1/pengguna` | `admin@uji.local` (`ADMIN`) | `200 OK` | `200` (`ok`, 181ms) | Array `data` berisi tepat `3` akun sintetis tanpa `password`/`token`. |

### C. Panduan Tangkapan Layar Laporan HTML Playwright

> ![ss01](image.png)

> ![ss021](image-1.png)  
> ![ss022](image-2.png)
---

## 5. Cakupan Kode dan Audit Dependensi

### A. Ringkasan Laporan Cakupan (`npm run test:cakupan`, `v8`)
```text
 % Coverage report from v8
-------------------|---------|----------|---------|---------|-----------------------------------------------------------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s                                                     
-------------------|---------|----------|---------|---------|-----------------------------------------------------------------------
All files          |      80 |     63.5 |   91.66 |   82.37 |                                                                       
 app/vault         |   61.05 |       50 |      80 |   61.05 |                                                                       
  actions.ts       |   61.05 |       50 |      80 |   61.05 | 39-44,68-78,108,122,144-160,200,216,219,224,236,257-277,292-303       
 lib               |    84.5 |    66.07 |   93.18 |   88.88 |                                                                       
  dal.ts           |       0 |        0 |       0 |       0 | 8-25                                                                  
  kripto-tugas3.ts |   87.67 |    69.13 |     100 |   91.08 | 84,88,100,112,124,155,191,198,234,284,297,416,492-493,495-496,498-499 
  log-keamanan.ts  |   81.81 |       65 |     100 |    93.1 | 95-96                                                                 
  otorisasi.ts     |     100 |      100 |     100 |     100 |                                                                       
  skema.ts         |      90 |      100 |   66.66 |      90 | 27-35                                                                 
 lib/api           |   70.83 |       50 |     100 |   70.83 |                                                                       
  problem.ts       |   70.83 |       50 |     100 |   70.83 | 92-108                                                                
 lib/eksternal     |   95.83 |    81.81 |     100 |   95.83 |                                                                       
  advisory.ts      |   95.83 |    81.81 |     100 |   95.83 | 58                                                                    
 lib/layanan       |   89.47 |    88.88 |   83.33 |    90.9 |                                                                       
  credential.ts    |   87.87 |    88.88 |   81.81 |   89.28 | 68,192-200                                                            
  katalog.ts       |     100 |      100 |     100 |     100 |                                                                       
-------------------|---------|----------|---------|---------|-----------------------------------------------------------------------
```
Ambang batas tercapai (`Lines 82.37% >= 70%`, `Branches 63.5% >= 60%`, kode keluar **`0`**).

**Analisis Baris yang Belum Tercakup:**
- **`src/lib/dal.ts` (0%, baris 8–25):** Memanggil `headers()` dari `next/headers` dan `auth.api.getSession()` yang terikat penuh pada konteks permintaan Next.js; cakupan alur aslinya diverifikasi lewat **Playwright E2E** (14 tes lulus, termasuk pengalihan `/vault` & `/admin/pengguna`).
- **`src/app/(auth)/actions.ts` (tidak muncul di tabel v8):** Belum diimpor oleh tes Vitest karena alur `daftar`/`masuk`/`keluar` memakai `auth.api.signInEmail` + `redirect()` + `cookies()`, sehingga diuji langsung melalui `e2e/auth.setup.ts` di Playwright.
- **`src/app/vault/actions.ts` (61.05%):** Baris belum tersentuh merupakan cabang sekunder `P2002` duplikat service/deviceId, penolakan `403`, validasi ID tidak valid di `ubahCredential`/`tambahAuditLog`, cabang `redirect("/vault")`, serta fungsi `hapusAuditLog` (baris 292–303).
- **`src/lib/layanan/credential.ts` (89.28%):** Hanya baris `68` (`detailCredentialLengkapMilik`, diuji di E2E `/vault/9002`) dan `192-200` (`hapusAuditLogMilik`).
- **`src/lib/api/problem.ts` (70.83%):** Baris `92-108` adalah blok fallback `catch` `500` pada `denganPenangananGalat` ketika terjadi eksepsi tak terduga di server.
- **`src/lib/skema.ts` (90%):** Baris `27-35` adalah fungsi `.refine()` milik `skemaCommandRun` (simulator CLI klien Modul 5, bukan endpoint API).
- **`src/lib/kripto-tugas3.ts` (91.08%):** Baris belum tercakup adalah cabang galat format/validasi defensif tambahan; seluruh vektor kripto utama dan 4 mutasi negatif sudah teruji.

> ![ss03](image-3.png)

### B. Keluaran `npm audit` Produksi (`docs/bukti/audit-modul-12.txt`) dan Tindak Lanjutnya
Perintah: `npm audit --omit=dev --audit-level=high > docs/bukti/audit-modul-12.txt` (kode keluar: **`1`**).  
Berkas lengkap: [`docs/bukti/audit-modul-12.txt`](../bukti/audit-modul-12.txt).

```text
# npm audit report

effect  <=3.22.0
Severity: high
Effect: ReDoS in Schema.TemplateLiteral compiled regex - https://github.com/advisories/GHSA-7589-6fvf-x4pw
fix available via `npm audit fix --force`
Will install prisma@8.0.1, which is a breaking change
node_modules/effect
  @prisma/config  >=6.13.0-dev.1
  Depends on vulnerable versions of effect
  node_modules/@prisma/config
    prisma  6.13.0-dev.1 - 7.11.0-dev.18 || >=8.1.0-dev.1
    Depends on vulnerable versions of @prisma/config
    Depends on vulnerable versions of mysql2
    node_modules/prisma

mysql2  <=3.24.6
Severity: high
mysql2: SQL injection under the server's NO_BACKSLASH_ESCAPES SQL mode - https://github.com/advisories/GHSA-f763-mv98-7rv9
fix available via `npm audit fix --force`
Will install prisma@8.0.1, which is a breaking change
node_modules/mysql2

4 high severity vulnerabilities
```

**Triase & Tindak Lanjut (tanpa `npm audit fix --force`):**
- **Jumlah temuan:** `0 critical`, `4 high` (keduanya transitif di bawah CLI **`prisma@7.10.1`**).
- **Alasan tidak menjalankan `npm audit fix --force`:** npm menyarankan pembaruan mayor *breaking* ke `prisma@8.0.1` yang berisiko merusak konfigurasi Prisma ORM 7 (`prisma.config.ts`, `@prisma/adapter-pg`, dan generated client).
- **Penilaian dampak aktual:**
  1. `effect <=3.22.0` (`GHSA-7589-6fvf-x4pw`, ReDoS): hanya dipakai oleh `@prisma/config` saat menjalankan CLI build/migrasi, bukan saat menangani input HTTP pengguna produksi.
  2. `mysql2 <=3.24.6` (`GHSA-f763-mv98-7rv9`, SQLi mode `NO_BACKSLASH_ESCAPES` MySQL): tidak dapat dieksploitasi di aplikasi ini karena seluruh koneksi runtime menggunakan **PostgreSQL** lewat `@prisma/adapter-pg`.
- **Tindak lanjut:** Keduanya didokumentasikan pada [`docs/keamanan.md`](../keamanan.md) (Bagian *Risiko yang Belum Ditutup*) dan dipantau pembaruan amannya tiap minggu lewat Dependabot.

### C. Konfigurasi `.github/dependabot.yml`
Isi lengkap [`.github/dependabot.yml`](../../.github/dependabot.yml):
```yaml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 5
```

---

## 6. Kendala dan Penyelesaian

| No | Kendala yang Ditemui | Penyebab | Penyelesaian yang Diterapkan |
| :---: | :--- | :--- | :--- |
| 1 | `npx dotenv -e .env.test -- tsx prisma/seed-uji.ts` gagal dengan `Error: This module cannot be imported from a Client Component module` | `tests/fixture.ts` awalnya mengimpor `auth` dari `src/lib/auth.ts`, yang mengimpor `src/lib/log-keamanan.ts` (`import "server-only"`) | Mengganti pembuatan akun di `tests/fixture.ts` agar memakai `hashPassword()` bawaan `better-auth/crypto` (`scrypt`) dan transaksi Prisma langsung ke tabel `user` + `account` (`providerId: "credential"`). Seed berhasil lintas OS (`3 akun dan 2 item sintetis`). |
| 2 | `npm run test:integrasi` gagal `1/54`: `Error: cacheLife() is only available with the cacheComponents config.` | `daftarLayananPublik` di `src/lib/layanan/katalog.ts` memakai direktif `"use cache"`, `cacheLife("hours")`, dan `cacheTag("vault-catalog")` di luar runtime Next.js | Menambahkan `vi.mock("next/cache", ...)` pada `tests/integrasi/dal-credential.test.ts` sehingga kueri proyeksi Prisma asli tetap diuji terhadap `produk_uji` tanpa melempar galat runtime cache Next.js. |
| 3 | `prisma migrate reset --force` (dalam skrip `db:uji`) ditolak oleh penjaga keamanan Prisma 7 saat dijalankan oleh agent AI | Prisma ORM 7 mendeteksi lingkungan agen dan memblokir perintah reset destruktif tanpa izin manusia eksplisit | Tidak mengakali penjaga Prisma; untuk DB kosong `produk_uji` digunakan perintah non-destruktif `npx dotenv -e .env.test -- prisma migrate deploy` (berhasil menerapkan 2 migrasi) + `prisma/seed-uji.ts`. Skrip `db:uji` tetap dipertahankan di `package.json` untuk eksekusi manual mahasiswa dan CI. |
| 4 | `npx playwright test` gagal `net::ERR_CONNECTION_REFUSED at http://localhost:3100/masuk` di dalam sandbox terminal | Isolasi jaringan lokal Windows sandbox memutus koneksi Chromium ke `next start` pada port `3100` | Menjalankan `npx playwright test` dengan akses penuh di luar sandbox; seluruh `14/14` pengujian (`3` setup + `11` chromium) lulus tanpa mengubah `playwright.config.ts`. |
| 5 | `npm audit --omit=dev --audit-level=high` keluar kode `1` (`4 high`) | Dependensi transitif `effect` dan `mysql2` berada di bawah `prisma@7.10.1` dan perbaikannya membutuhkan upgrade mayor *breaking* `prisma@8.0.1` | Tidak menjalankan `--force`; dilakukan triase dampak aktual (keduanya tidak aktif di jalur permintaan HTTP PostgreSQL), dicatat di `docs/keamanan.md`, serta dipasang `.github/dependabot.yml`. |
| 6 | Properti asing `pemilikId` pada JSON `POST /api/v1/credentials` berpotensi diabaikan secara diam-diam (*strip*) | `z.object(...)` bawaan Zod 4 menghapus field tak dikenal tanpa mengembalikan galat | Memperketat `skemaCredentialDasar` di `src/lib/skema.ts` menjadi `z.strictObject(...)` dan mengujinya di `tests/unit/skema.test.ts` (`code: "unrecognized_keys"`). |

---

## 7. Catatan Pemanfaatan AI

- **Alat:** Antigravity AI (Google Gemini).
- **Perintah Utama:**
  - Merancang & mengimplementasikan konfigurasi Vitest dua project (`unit`, `integrasi`), cakupan `v8`, penjaga `DATABASE_URL` (`_uji`), `tests/fixture.ts`, `prisma/seed-uji.ts`, `playwright.config.ts`, `e2e/auth.setup.ts`, `e2e/vault.spec.ts`, `e2e/akses.spec.ts`, `.github/dependabot.yml`, dan `docs/praktikum/modul-12.md`.
  - Memperketat `skemaCredentialDasar` ke `z.strictObject` dan menjalankan audit dependensi produksi `npm audit --omit=dev --audit-level=high`.
- **Bagian yang Digunakan:**
  - Berkas konfigurasi: [`vitest.config.mts`](../../vitest.config.mts), [`playwright.config.ts`](../../playwright.config.ts), [`.github/dependabot.yml`](../../.github/dependabot.yml), [`.env.test.example`](../../.env.test.example), [`.gitignore`](../../.gitignore), [`package.json`](../../package.json).
  - Berkas pengujian: [`tests/setup-integrasi.ts`](../../tests/setup-integrasi.ts), [`tests/fixture.ts`](../../tests/fixture.ts), [`prisma/seed-uji.ts`](../../prisma/seed-uji.ts), [`tests/unit/skema.test.ts`](../../tests/unit/skema.test.ts), [`tests/unit/otorisasi.test.ts`](../../tests/unit/otorisasi.test.ts), [`tests/unit/aksi-vault.test.ts`](../../tests/unit/aksi-vault.test.ts), [`tests/integrasi/dal-credential.test.ts`](../../tests/integrasi/dal-credential.test.ts), [`e2e/auth.setup.ts`](../../e2e/auth.setup.ts), [`e2e/vault.spec.ts`](../../e2e/vault.spec.ts), [`e2e/akses.spec.ts`](../../e2e/akses.spec.ts).
  - Dokumentasi & bukti: [`docs/bukti/audit-modul-12.txt`](../bukti/audit-modul-12.txt), pembaruan [`docs/keamanan.md`](../keamanan.md) & [`AI_LOG.md`](../../AI_LOG.md), serta draf [`docs/praktikum/modul-12.md`](modul-12.md).
- **Cara Memverifikasi:**
  1. **Uji Mutasi Kontrol Sengaja (Unit & Integrasi):** Mengubah `tambahCredential` agar memakai `pemilikId` form (`tests/unit/aksi-vault.test.ts` merah dengan diff `- "id": "u-1"` / `+ "id": "u-2"`) dan melepas `cakupanCredential(p)` pada `detailCredentialMilik` (`tests/integrasi/dal-credential.test.ts` merah mengembalikan objek `fin-b.uji.local` alih-alih `null`), kemudian mengembalikan kode asli dan memverifikasi keduanya kembali hijau.
  2. **Eksekusi Nyata Seluruh Lapisan Uji:** Menjalankan `npm run test:unit` (`53/53`), `npm run test:integrasi` (`54/54`), `npm run test:cakupan` (`107/107`, `Lines 82.37%`, `Branches 63.5%`), `npx playwright test` (`14/14` terhadap `produk_uji` dan server `next start` port `3100`), serta meninjau laporan `docs/bukti/audit-modul-12.txt` secara manual.
  3. **Pemeriksaan Integritas Repositori:** Memastikan `.env.test`, `playwright/.auth/`, `coverage/`, dan `playwright-report/` tidak ter-commit (`git status -s`), serta seluruh tautan dan nama bukti sesuai berkas aktual di repositori.
