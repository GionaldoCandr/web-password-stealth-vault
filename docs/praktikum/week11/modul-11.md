# Dokumen Teknis Modul 11 — Laboratorium Keamanan Aplikasi Web

**Nama/NIM:** Gionaldo Chandrawansah / 105224031  
**Mata Kuliah:** Praktikum Pengembangan Aplikasi Web (052356) · 1 SKS · Semester 5  
**Dosen Pengampu:** Muhammad Fakhrul Safitra, S.Kom., M.Kom.  
**Repositori:** [https://github.com/GionaldoCandr/web-password-stealth-vault](https://github.com/GionaldoCandr/web-password-stealth-vault)  
**Produk Terapan:** Stealth Password Vault (`web-password-stealth-vault`)

---

## 1. Pernyataan Batas Etis dan Lingkungan Uji

### A. Pernyataan Batas Etis Pengujian
Seluruh kegiatan reproduksi kerentanan dan pengujian kontrol keamanan pada **Modul 11** mematuhi batas etis berikut:
1. **Target Terbatas pada Produk Sendiri:** Pengujian IDOR, payload SQL injection, payload Stored XSS, perulangan login gagal (*brute-force rate limit*), serta pemeriksaan HTTP header hanya dijalankan terhadap aplikasi **`Stealth Password Vault` (`web-password-stealth-vault`)** milik sendiri. Tidak ada payload atau pemindaian yang dikirim ke produk teman, infrastruktur kampus Universitas Pertamina, situs pihak lain, ataupun layanan publik (*Pasal 30 UU ITE*).
2. **Lingkungan Pengujian Lokal:** Seluruh pengujian dijalankan di lingkungan lokal yang dikendalikan penuh (**`http://localhost:3000`** / `127.0.0.1` lokal). Seluruh kode rentan sementara bertanda komentar `LAB` hanya dipakai sesaat untuk merekam bukti *sebelum perbaikan* dan telah dihapus seluruhnya sebelum tahap verifikasi akhir. Folder sementara cookie `.lab/` serta berkas `.env`, `.env.local`, dan `.env.test` dikecualikan melalui `.gitignore`.
3. **Data Uji Sintetis:** Pengujian hanya memakai akun rekaan dan item brankas sintetis pada domain cadangan RFC 6761 (`@contoh.test`), tanpa memakai data pribadi, kata sandi asli, maupun kredensial nyata. Nilai cookie sesi dan secret disensor.
4. **Kewajiban *Responsible Disclosure*:** Jika saat membaca repositori rekan ditemukan potensi celah, saya tidak mengujinya dan akan melaporkannya secara pribadi kepada pemilik repositori atau asisten/dosen pengampu.

### B. Spesifikasi Lingkungan & Akun Uji Sintetis
| Komponen Lingkungan | Versi / Nilai Terverifikasi |
| :--- | :--- |
| **Target Lokal** | `http://localhost:3000` (uji Vitest DB memakai PostgreSQL `produk_test` via `.env.test`) |
| **Next.js** | `next@16.4.6` (`>= 16.3.8`, rilis keamanan terpenuhi) |
| **Better Auth** | `better-auth@1.7.30` |
| **Prisma ORM & PostgreSQL** | `@prisma/client@7.10.1` (`prisma@7.10.1`) & PostgreSQL 18 |
| **Validasi & Uji Otomatis** | `zod@^4.6.7`, `vitest@^5.1.2` |
| **Akun & Data Sintetis** | `ani@contoh.test` (*Pemilik A*, kredensial `#22` `lab-ani-aktif.contoh.test` `isActive: true` & `#23` `lab-ani-arsip.contoh.test` `isActive: false`) dan `budi@contoh.test` (*Pengguna B*) |

---

## 2. Matriks Akses dan Uji Akses Tidak Sah (`A01:2025`)

### A. Matriks Akses Terbaru (`PENGGUNA`, `ADMIN`, & Tamu)
Diperbarui dari Modul 10 (sumber otoritatif pada [`src/lib/otorisasi.ts`](../../../src/lib/otorisasi.ts) dan [`docs/keamanan.md`](../../keamanan.md)) beserta pencatatan kejadian penolakan akses (`akses_ditolak`):

| No | Aksi (Izin `resource:aksi`) | Rute / Server Action / Route Handler | Aturan Kepemilikan (`pemilikId`) | Tamu | `PENGGUNA` | `ADMIN` |
| :---: | :--- | :--- | :--- | :---: | :---: | :---: |
| 1 | Melihat katalog publik & advisory (`katalog:lihat`) | `GET /katalog`, `GET /api/v1/advisories` | Publik bersama (*tanpa username/secret*) | `Ya` | `Ya` | `Ya` |
| 2 | Daftar, masuk, keluar (`auth:publik`) | `/daftar`, `/masuk`, `keluar`, `/api/auth/[...all]` | Pendaftar dikunci `PENGGUNA` (`input: false`) | `Ya` | `Ya` | `Ya` |
| 3 | Lihat daftar kredensial (`credential:lihat-milik`) | `GET /vault`, `GET /api/v1/credentials` (`?q=`) | `where: cakupanCredential(p)` (`{ pemilikId: p.id }`) | `401` | `Ya` *(milik sendiri)* | `Ya` *(semua)* |
| 4 | Lihat detail kredensial (`credential:lihat-milik`) | `GET /vault/[id]`, `GET /api/v1/credentials/{id}` | `findFirst({ where: { id, ...cakupanCredential(p) } })` | `401` | `Ya` / `404` *(milik lain)* | `Ya` |
| 5 | Buat kredensial (`credential:buat`) | `tambahCredential`, `POST /api/v1/credentials` | Server memaksa `pemilikId = p.id` | `401` | `Ya` | `Ya` |
| 6 | Ubah kredensial (`credential:ubah-milik`) | `ubahCredential`, `PATCH /api/v1/credentials/{id}` | `updateMany({ where: { id, ...cakupanCredential(p) } })` | `401` | `Ya` / `404` *(milik lain)* | `Ya` |
| 7 | Hapus kredensial (`credential:hapus-milik`) | `hapusCredential`, `DELETE /api/v1/credentials/{id}` | Cek `cakupanCredential(p)` dulu (`404`), lalu cek relasi (`409` di API) | `401` | `Ya` / `404` *(milik lain)* | `Ya` |
| 8 | Lihat/tulis/hapus `AuditLog` (`audit-log:*`) | `GET/POST /api/v1/credentials/{id}/audit-logs`, `actions.ts` | Disaring berantai melalui `credential.pemilikId` | `401` | `Ya` / `404` *(induk lain)* | `Ya` |
| 9 | Daftar pengguna & ubah peran (`pengguna:*`) | `GET /admin/pengguna`, `GET /api/v1/pengguna`, `jadikan-admin.ts` | Khusus admin (`DTO` minimal tanpa sandi/token) | `401` | `403` | `Ya` |

### B. Hasil Uji `PATCH` Budi terhadap Kredensial Ani (Sebelum `200` vs Sesudah `404`)
Untuk menguji kontrol **A01 Broken Access Control (IDOR)** secara nyata pada Route Handler [`PATCH /api/v1/credentials/[id]`](../../../src/app/api/v1/credentials/%5Bid%5D/route.ts), dilakukan reproduksi terkontrol sementara (`ubahCredentialRentanLab` berlabel `LAB`, hanya memeriksa `ambilSesi()` tanpa `pemilikId`), lalu dipulihkan menggunakan `ubahCredentialMilik(p, id, data)` (`updateMany` dengan `cakupanCredential(p)`) dan pelaporan `catatKejadian("akses_ditolak", ...)`:

- **Bukti Sebelum ([`docs/bukti/a01-sebelum.txt`](../../bukti/a01-sebelum.txt)) — Rentan (`200 OK`):**
  ```http
  $ curl.exe -i -b .lab/budi.txt -X PATCH -H "Content-Type: application/json" -d '{"notes":"Diubah oleh Budi (IDOR LAB)"}' http://localhost:3000/api/v1/credentials/22
  HTTP/1.1 200 OK
  content-type: application/json

  {"id":22,"service":"lab-ani-aktif.contoh.test","category":"work","username":"ani-operator","encryptedSecret":"U2FsdGVkX19LabAniAktifCipher01=","isActive":true,"notes":"Diubah oleh Budi (IDOR LAB)","createdAt":"2026-12-21T12:57:36.098Z","pemilikId":"nRlSn5B1xlYYE2UAmRGoOzE2jU8AwwcW"}
  ```
  *(Setelah bukti direkam, catatan milik Ani dikembalikan lewat sesi Ani dan kode rentan segera dihapus.)*

- **Bukti Sesudah ([`docs/bukti/a01-sesudah.txt`](../../bukti/a01-sesudah.txt)) — Aman (`404` bagi Budi, `200` bagi Ani):**
  ```http
  # 1) Budi mencoba PATCH kredensial #22 milik Ani -> wajib 404 Not Found
  $ curl.exe -i -b .lab/budi.txt -X PATCH -H "Content-Type: application/json" -d '{"notes":"Percobaan IDOR Budi setelah mitigasi"}' http://localhost:3000/api/v1/credentials/22
  HTTP/1.1 404 Not Found
  content-type: application/problem+json

  {"type":"about:blank","title":"Not Found","status":404,"detail":"Kredensial 22 tidak ditemukan."}

  # 2) Pemilik sah (Ani) melakukan PATCH ke #22 -> tetap 200 OK
  $ curl.exe -i -b .lab/ani.txt -X PATCH -H "Content-Type: application/json" -d '{"notes":"Catatan terverifikasi aman milik Ani."}' http://localhost:3000/api/v1/credentials/22
  HTTP/1.1 200 OK
  content-type: application/json

  {"id":22,"service":"lab-ani-aktif.contoh.test","category":"work","username":"ani-operator","encryptedSecret":"U2FsdGVkX19LabAniAktifCipher01=","isActive":true,"notes":"Catatan terverifikasi aman milik Ani.","createdAt":"2026-12-21T12:57:36.098Z","pemilikId":"nRlSn5B1xlYYE2UAmRGoOzE2jU8AwwcW"}
  ```

- **Keputusan Desain (`updateMany` + `pemilikId` & Respons `404`):** Prisma `updateMany` menerima filter non-unik (`{ id, ...cakupanCredential(p) }`) sehingga database menjamin baris milik akun lain tidak pernah tersentuh dan mengembalikan `count: 0`. Memilih **`404 Not Found`** (bukan `403 Forbidden`) mencegah *existence disclosure* agar penyerang tidak mengetahui apakah ID numerik target ada di brankas pengguna lain.

### C. Keluaran `npx vitest run` untuk Uji IDOR & Regresi
Dibuat berkas unit test IDOR terisolasi (mock Prisma & DAL tanpa basis data) pada [`tests/api/credential-idor.test.ts`](../../../tests/api/credential-idor.test.ts) melengkapi 7 suite uji terintegrasi PostgreSQL yang sudah ada:

```text
$ npx vitest run tests/api/credential-idor.test.ts
 RUN  v5.1.2 C:/GIOIG/Root-Pass-Project/web-password-stealth-vault

 ✓ tests/api/credential-idor.test.ts (3 tests) 68ms
   ✓ Unit IDOR PATCH /api/v1/credentials/{id} (mocked Prisma) (3)
     ✓ tanpa sesi menghasilkan 401 dan tidak menyentuh updateMany
     ✓ Budi tidak dapat mengubah kredensial milik Ani (IDOR) -> 404 dengan filter pemilikId
     ✓ Ani (pemilik sah) berhasil mengubah kredensial miliknya -> 200

 Test Files  1 passed (1)
      Tests  3 passed (3)
   Duration  2.45s
```

- **Hasil Uji Regresi IDOR (Ketika `cakupanCredential` Dilepas Sementara menjadi `() => ({})`):**
  ```text
  ❯ tests/api/credential-idor.test.ts (3 tests | 2 failed) 148ms
    ✓ tanpa sesi menghasilkan 401 dan tidak menyentuh updateMany 81ms
    × Budi tidak dapat mengubah kredensial milik Ani (IDOR) -> 404 dengan filter pemilikId 48ms
    × Ani (pemilik sah) berhasil mengubah kredensial miliknya -> 200 10ms
  AssertionError: expected "vi.fn()" to be called with arguments: [ ObjectContaining{…} ]
  -       "pemilikId": "u-budi",
  Test Files  1 failed (1) | Tests  2 failed | 1 passed (3)
  ```
- **Hasil Seluruh Suite `npx vitest run --silent` Setelah Pemulihan:** **8 test files passed (8) / 59 tests passed (59)** dalam `22.02s`.

> ![bukti npx vite run test](image.png).

---

## 3. Analisis dan Mitigasi Injection (`A05:2025`)

### A. SQL Injection pada Pencarian `GET /api/v1/credentials?q=`

- **Kode Rentan *(hanya untuk reproduksi lab sementara, sudah dihapus)*:**
  ```ts
  // LAB, RENTAN (sudah dihapus): masukan q disambung langsung ke string SQL mentah
  export function cariCredentialRentanLab(q: string) {
    return prisma.$queryRawUnsafe(
      `SELECT id, service, category, "isActive", "pemilikId" FROM "VaultCredential" WHERE "isActive" = true AND service ILIKE '%${q}%'`
    );
  }
  ```
- **Payload Pengujian:**
  ```bash
  curl.exe -s -b .lab/ani.txt -G --data-urlencode "q=%' OR 1=1 -- " http://localhost:3000/api/v1/credentials
  ```
- **Bukti Sebelum ([`docs/bukti/a05-sql-sebelum.txt`](../../bukti/a05-sql-sebelum.txt)):**
  ```json
  # Pencarian normal: q="lab-ani-aktif"
  HTTP/1.1 200 OK
  {"data":[{"id":22,"service":"lab-ani-aktif.contoh.test","category":"work","isActive":true,"pemilikId":"nRlSn5B1xlYYE2UAmRGoOzE2jU8AwwcW"}],"meta":{"mode":"lab-rentan"}}

  # Payload SQL Injection: q="%' OR 1=1 -- "
  HTTP/1.1 200 OK
  {"data":[{"id":13,"service":"portal.cyber-academy.edu",...},{"id":23,"service":"lab-ani-arsip.contoh.test","category":"finance","isActive":false,"pemilikId":"nRlSn5B1xlYYE2UAmRGoOzE2jU8AwwcW"},{"id":22,"service":"lab-ani-aktif.contoh.test",...}],"meta":{"mode":"lab-rentan"}}
  ```
  Klausa `WHERE` berubah menjadi `"isActive" = true AND service ILIKE '%%' OR 1=1 --%'`, sehingga kredensial non-aktif (`#23`, `isActive: false`) maupun entri lain ikut bocor keluar.

- **Kode Perbaikan Akhir ([`src/lib/skema.ts`](../../../src/lib/skema.ts) & [`src/lib/layanan/credential.ts`](../../../src/lib/layanan/credential.ts)):**
  ```ts
  // src/lib/skema.ts: pembatasan panjang pencarian dengan Zod
  q: z.string().trim().max(50, "Kata kunci pencarian maksimal 50 karakter").optional()

  // src/lib/layanan/credential.ts: Prisma query builder terparameter + filter pemilik
  const scope = cakupanCredential(p);
  const where = {
    ...scope,
    ...(kategori ? { category: kategori } : {}),
    ...(q ? { isActive: true, service: { contains: q, mode: "insensitive" as const } } : {}),
  };
  ```
- **Bukti Sesudah ([`docs/bukti/a05-sql-sesudah.txt`](../../bukti/a05-sql-sesudah.txt)):**
  ```json
  # Pencarian normal: q="lab-ani-aktif"
  HTTP/1.1 200 OK
  {"data":[{"id":22,"service":"lab-ani-aktif.contoh.test","category":"work","username":"ani-operator",...}],"meta":{"halaman":1,"batas":10,"total":1}}

  # Payload SQL Injection: q="%' OR 1=1 -- " (dicari sebagai teks literal)
  HTTP/1.1 200 OK
  {"data":[],"meta":{"halaman":1,"batas":10,"total":0}}
  ```

### B. Stored XSS pada Kolom Catatan (`VaultCredential.notes` di `/vault` & `/vault/[id]`)
- **Mekanisme Celah (Kondisi Lab Rentan):** Bila catatan kredensial dirender memakai `dangerouslySetInnerHTML={{ __html: credential.notes.replaceAll("\n", "<br>") }}`, payload `<img src=x onerror="alert('XSS ' + document.domain)">` menyisipkan elemen DOM `<img>` dan mengeksekusi JavaScript saat halaman detail kredensial dibuka.
- **Mitigasi Diterapkan ([`src/app/vault/page.tsx`](../../../src/app/vault/page.tsx) & [`src/app/vault/[id]/page.tsx`](../../../src/app/vault/%5Bid%5D/page.tsx)):**
  Seluruh catatan `notes` dan `AuditLog.details` dirender melalui ekspresi teks JSX standar (`{credential.notes}`) yang di-escape otomatis oleh React, serta memakai kelas CSS Tailwind `whitespace-pre-line` untuk mempertahankan baris baru tanpa `dangerouslySetInnerHTML` (ditambah proteksi *defense-in-depth* CSP header).
- **Verifikasi Kebersihan Kode (`Select-String` pada `src/`):** Pencarian kata kunci `dangerouslySetInnerHTML`, `queryRaw`, `executeRaw`, `NEXT_PUBLIC_` menghasilkan **0 temuan**.

> ![buktin2](image-1.png).

> ![alt text](image-2.png).

---

## 4. Konfigurasi dan Rantai Pasok (`A02:2025`, `A03:2025`)

### A. Security Headers & Content Security Policy ([`next.config.ts`](../../../next.config.ts) & [`scripts/cek-header.mjs`](../../../scripts/cek-header.mjs))
- **Bukti Sebelum ([`docs/bukti/a02-sebelum.txt`](../../bukti/a02-sebelum.txt)):**
  ```text
  $ node scripts/cek-header.mjs
  HILANG content-security-policy
  HILANG x-content-type-options
  HILANG referrer-policy
  HILANG permissions-policy
  BOCOR x-powered-by: Next.js
  exit code: 1
  ```
- **Bukti Sesudah ([`docs/bukti/a02-sesudah.txt`](../../bukti/a02-sesudah.txt)):**
  ```text
  $ node scripts/cek-header.mjs
  OK   content-security-policy
  OK   x-content-type-options
  OK   referrer-policy
  OK   permissions-policy
  exit code: 0
  ```
  Header aktual dari `http://localhost:3000/`:
  ```http
  content-security-policy: default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
  permissions-policy: camera=(), microphone=(), geolocation=()
  referrer-policy: strict-origin-when-cross-origin
  x-content-type-options: nosniff
  ```
  *(Header `x-powered-by` terhapus oleh `poweredByHeader: false`.)*

- **Keputusan Teknis CSP (Statis vs *Nonce*):** Memilih **CSP statis di `next.config.ts`** (dengan `'unsafe-eval'` bersyarat `isDev` khusus saat `NODE_ENV === "development"`, dihilangkan otomatis di produksi, serta `'unsafe-inline'` agar hidrasi & styling Tailwind berjalan tanpa memaksa *dynamic rendering* berbasis *nonce* di `src/proxy.ts` pada seluruh halaman publik termasuk `/katalog` yang memanfaatkan *Cache Components*). Keterbatasan CSP statis terhadap *inline event handler* dicatat sebagai *open risk* pada Bagian 6.

> ![alt text](image-3.png)![alt text](image-4.png).

### B. Pemeriksaan Secrets & Audit Dependensi (`A03:2025`)
1. **Pemeriksaan Secrets & `.gitignore`:**
   - `git ls-files | Select-String -Pattern "\.env"` hanya menampilkan **`.env.example`** (tanpa `.env`, `.env.local`, `.env.test`, maupun `.lab/`).
   - `git log --all --oneline -- .env .env.local .env.test` **kosong** (tidak ada secret yang pernah masuk riwayat commit Git).
   - Pemindaian `.env`, `.env.local`, `.env.test`, dan `src/` untuk awalan **`NEXT_PUBLIC_`** menghasilkan **0 temuan**.
2. **Audit Dependensi (`npm audit` Sebelum vs Sesudah & Triase):**
   - **Sebelum ([`docs/bukti/a03-sebelum.txt`](../../bukti/a03-sebelum.txt)):**
     `5 vulnerabilities (1 moderate, 3 high, 1 critical)`:
     - `cross-spawn 7.0.0 - 7.1.0` (**critical**) — *Command/argument injection on Windows* (`GHSA-ghv9-86vm-4v8m` dkk.).
     - `semver 7.0.0 - 7.8.5` (**moderate**) — ReDoS (`GHSA-rfgr-cjwv-66j6`).
     - `effect <=3.22.0` (**high**, 3 advisories/paths) via `@prisma/config` (`prisma@7.10.1`) — fix menyarankan `npm audit fix --force` (downgrade breaking ke `prisma@6.12.0`).
   - **Tindakan Mitigasi:** Menjalankan `npm audit fix` **tanpa `--force`** (memperbarui 19 paket, menambah 1 paket), lalu verifikasi `npm audit --omit=dev --audit-level=high`, `npm audit signatures`, dan `npm ls next better-auth @prisma/client --depth=0`.
   - **Sesudah ([`docs/bukti/a03-sesudah.txt`](../../bukti/a03-sesudah.txt)):**
     - Temuan **`cross-spawn` (critical) dan `semver` (moderate) berhasil ditutup sepenuhnya (`0 critical`)**.
     - `npm audit signatures`: **`569 packages have verified registry signatures`**, `183 packages have verified attestations`.
     - **Triase Temuan Tersisa (`effect <=3.22.0` — 3 high):** Berasal secara transitif dari CLI `prisma@7.10.1 -> @prisma/config@7.10.1` (`devDependencies`, hanya dipakai untuk migrasi/generate lokal, bukan *runtime bundle* aplikasi web Next.js). Perintah `--force` sengaja **tidak dijalankan** karena akan menurunkan versi mayor ke `prisma@6.12.0` dan merusak skema/konfigurasi Prisma ORM 7 (`@prisma/adapter-pg`). Tindak lanjut: memantau rilis patch `@prisma/config` / `prisma@7.x` resmi yang memakai `effect >= 3.22.1`.

---

## 5. Autentikasi dan Log (`A07:2025`, `A09:2025`)

### A. Pembatasan Percobaan Login (`A07:2025` Rate Limiting pada [`src/lib/auth.ts`](../../../src/lib/auth.ts))
- **Konfigurasi Diterapkan:** Menambahkan `rateLimit: { enabled: true, window: 60, max: 100, customRules: { "/sign-in/email": { window: 60, max: 5 } } }` sehingga pembatasan tetap aktif pada mode pengembangan dan membatasi endpoint login maksimal **5 percobaan per 60 detik** per alamat IP (lebih ketat daripada aturan default Better Auth *3 per 10 detik*).
- **Kode Status 8 Percobaan Login Salah Beruntun terhadap `budi@contoh.test`:**
  - **Sebelum ([`docs/bukti/a07-sebelum.txt`](../../bukti/a07-sebelum.txt)):**
    `401, 401, 401, 401, 401, 401, 401, 401` (seluruh 8 percobaan lolos ke verifikasi hash tanpa pembatasan; pesan kesalahan `INVALID_EMAIL_OR_PASSWORD` tetap seragam untuk akun ada maupun `tidakada@contoh.test`).
  - **Sesudah ([`docs/bukti/a07-sesudah.txt`](../../bukti/a07-sesudah.txt)):**
    ```text
    401
    401
    401
    401
    401
    429
    429
    429

    # Header retry pada respons 429: x-retry-after: 60
    ```
    Percobaan ke-6 hingga ke-8 seketika ditolak **`429 Too Many Requests`** dengan header **`x-retry-after: 60`** (`{"message":"Too many requests. Please try again later."}`).
- **Keputusan Desain (`rateLimit`):** Dipilih jendela `60s / max 5` untuk memberi ruang kesalahan ketik manusia yang wajar namun menahan skrip brute-force otomatis dalam satu menit; memakai penyimpan bawaan `memory` yang efisien di server tunggal lokal dengan konsekuensi hitungan hilang bila server di-restart dan pada lingkungan lokal tanpa proxy terpercaya seluruh klien berbagi ember IP fallback Better Auth.

### B. Log Keamanan Terstruktur (`A09:2025` pada [`src/lib/log-keamanan.ts`](../../../src/lib/log-keamanan.ts))
- **Contoh Baris Log Aktual ([`docs/bukti/a09-sesudah.txt`](../../bukti/a09-sesudah.txt)):**
  ```json
  {"waktu":"2026-12-21T13:09:36.041Z","jenis":"akses_ditolak","userId":"8aDjyxgG49uj19FaP0DChBOs06aHhUR2","credentialId":22,"rute":"PATCH /api/v1/credentials/[id]","status":404}
  {"waktu":"2026-12-21T13:30:57.285Z","jenis":"login_gagal","email":"b***@contoh.test","rute":"/sign-in/email"}
  ```
- **Kebijakan Isi Log (Data Boleh vs Sengaja Tidak Dicatat):**
  - **Dicatat:** timestamp ISO 8601 (`waktu`), `jenis` kejadian (`akses_ditolak` / `login_gagal`), `userId` non-rahasia, `email` yang sudah disamarkan lewat `samarkanEmail()` (`b***@contoh.test`), `credentialId`, `rute`, dan kode `status`—diformat dengan `JSON.stringify` agar satu baris per kejadian dan karakter newline otomatis di-*escape* (anti-log injection).
  - **Sengaja Tidak Dicatat:** kata sandi mentah maupun hash `scrypt` (`Account.password`), nilai `encryptedSecret`, token sesi / header `Cookie` (`better-auth.session_token`), alamat email penuh, `BETTER_AUTH_SECRET`, dan `DATABASE_URL`. Pengguna di klien hanya menerima pesan umum.

---

## 6. Ringkasan Risiko

Ringkasan lengkap 8 kategori **OWASP Top 10:2025** (`A01`, `A05 SQL`, `A05 XSS`, `A02`, `A03`, `A07`, `A09`, `A10`) beserta kontrol mitigasi dan tautan berkas bukti sebelum–sesudah terdokumentasi di [**`docs/keamanan.md`**](../../keamanan.md#3-verifikasi-risiko-owasp-top-102025--bukti-sebelumsesudah-modul-11).

**Risiko yang Belum Ditutup (*Open Risks*):**
1. **`Strict-Transport-Security` (HSTS):** Belum dipasang pada lingkungan pengembangan HTTP lokal (`localhost:3000`); wajib diaktifkan saat deployment HTTPS pada Pekan 14–16.
2. **CSP Berbasis *Nonce* Dinamis:** Saat ini memakai CSP statis (`'unsafe-inline'`); penguatan ketat tanpa `'unsafe-inline'` pada `script-src` membutuhkan injeksi *nonce* per permintaan di `src/proxy.ts` (berdampak menonaktifkan cache statis halaman).
3. **Penyimpanan *Rate Limit* Terdistribusi:** Penghitung `rateLimit` Better Auth masih berbasis `memory` in-process sehingga perlu dipindahkan ke Redis (`secondaryStorage`) apabila aplikasi dideploy ke lebih dari satu node/kontainer.
4. **Temuan `effect <=3.22.0` (`@prisma/config` di `prisma@7.10.1`):** Merupakan *devDependency* CLI yang membutuhkan *breaking downgrade* bila memakai `--force`; tetap dipantau untuk pembaruan minor aman dari tim Prisma.

---

## 7. Catatan Pemanfaatan AI

- **Alat Bantu:** Antigravity AI (Google Gemini).
- **Perintah Utama (*Prompt*):** Melaksanakan eksperimen laboratorium keamanan OWASP Top 10:2025 Modul 11 pada produk `web-password-stealth-vault` (reproduksi IDOR & SQLi terkontrol, implementasi `log-keamanan.ts`, rate limiting & hooks Better Auth, security headers & CSP di `next.config.ts`, audit dependensi, pembaruan `docs/keamanan.md`, unit test `credential-idor.test.ts`, serta penyusunan Dokumen Teknis [`docs/praktikum/week11/modul-11.md`](modul-11.md)).
- **Bagian yang Digunakan:**
  1. Penambahan modul logging [`src/lib/log-keamanan.ts`](../../../src/lib/log-keamanan.ts) dan pembaruan [`src/lib/auth.ts`](../../../src/lib/auth.ts) (`rateLimit` & `hooks.after`), [`next.config.ts`](../../../next.config.ts), serta [`scripts/cek-header.mjs`](../../../scripts/cek-header.mjs).
  2. Penambahan pencarian aman `?q=` terparameter (`skemaKueriCredential` di [`src/lib/skema.ts`](../../../src/lib/skema.ts), `daftarCredentialPaginasi` di [`src/lib/layanan/credential.ts`](../../../src/lib/layanan/credential.ts), [`docs/api/openapi.yaml`](../../api/openapi.yaml)) serta logging `akses_ditolak` di Route Handlers dan `src/app/vault/actions.ts`.
  3. Penambahan pratinjau catatan JSX `whitespace-pre-line` tanpa `dangerouslySetInnerHTML` pada `/vault` & `/vault/[id]`, unit test [`tests/api/credential-idor.test.ts`](../../../tests/api/credential-idor.test.ts), pembaruan [`docs/keamanan.md`](../../keamanan.md), dan penulisan laporan `modul-11.md`.
- **Cara Verifikasi Mandiri:**
  1. Menangkap dan memverifikasi langsung seluruh berkas bukti sebelum dan sesudah di [`docs/bukti/`](../../bukti/): `a01-sebelum.txt` (`200`) vs `a01-sesudah.txt` (`404` & `200`), `a02-sebelum.txt` (exit `1`) vs `a02-sesudah.txt` (exit `0`), `a03-sebelum.txt` (`1 critical`) vs `a03-sesudah.txt` (`0 critical`, `569` signatures), `a05-sql-sebelum.txt` vs `a05-sql-sesudah.txt`, `a07-sebelum.txt` (`8×401`) vs `a07-sesudah.txt` (`5×401`, `3×429`, `x-retry-after: 60`), dan `a09-sesudah.txt`.
  2. Menjalankan uji regresi IDOR (melepas sementara `cakupanCredential` -> `2 failed`), lalu menjalankan kembali `npx vitest run --silent` (**8 test files passed / 59 tests passed**).
  3. Menjalankan pemeriksaan menyeluruh pasca-suntingan akhir: `npx tsc --noEmit`, `npm run lint`, `npx @redocly/cli lint docs/api/openapi.yaml`, `Select-String` (`dangerouslySetInnerHTML|queryRawUnsafe|executeRawUnsafe` -> 0 temuan), pemeriksaan `git ls-files` & `git log` untuk `.env*`, serta memastikan `.lab/` dan `.env*` tidak terlacak di `git status`.
