# Tugas Pendahuluan Modul 12: Pengujian Otomatis (Vitest & Playwright)

**Mata Kuliah:** Praktikum Pengembangan Aplikasi Web (052356) · 1 SKS · Semester 5  
**Modul / Pekan:** Modul 12 / Pekan 13  
**Dosen Pengampu:** Muhammad Fakhrul Safitra, S.Kom., M.Kom.  
**Program Studi:** Ilmu Komputer, Universitas Pertamina  
**Nama Mahasiswa:** Gionaldo Chandrawansah  
**NIM:** 105224031  
**Produk Terapan:** Stealth Password Vault (`web-password-stealth-vault`)  
**Tautan Repositori:** [https://github.com/GionaldoCandr/web-password-stealth-vault](https://github.com/GionaldoCandr/web-password-stealth-vault)  

---

## 1. Pemetaan Fitur Inti Produk ke Lapisan Pengujian Otomatis

Mengacu pada piramida pengujian dan struktur arsitektur **Stealth Password Vault** (`src/lib/skema.ts`, `src/lib/otorisasi.ts`, `src/lib/layanan/credential.ts`, `src/app/vault/**`, `src/app/katalog/page.tsx`, serta Route Handler `/api/v1/**`), berikut adalah pemetaan empat fitur inti produk ke lapisan **Unit Test**, **Integration Test**, **End-to-End (E2E) Test**, beserta **Skenario Negatifnya**:

| Fitur Inti Produk | Unit Test (`Vitest`, `node` env + `vi.mock`) | Integration Test (`Vitest` + PostgreSQL uji `produk_uji`) | End-to-End Test (`Playwright` Chromium + `next build/start`) | Skenario Negatif Lintas Lapisan |
| :--- | :--- | :--- | :--- | :--- |
| **1. Autentikasi Sesi & Kontrol Akses RBAC** (`daftar`, `masuk`, `keluar`, `ambilSesi`, `boleh`, `GET /api/v1/pengguna`) | Menguji tabel kasus `boleh(p, izin)` di `src/lib/otorisasi.ts` (`PENGGUNA` vs `ADMIN` untuk 6 izin RBAC), `cakupanCredential(p)`, serta validasi `SkemaDaftar` & `SkemaMasuk` di `src/app/(auth)/actions.ts`. | Menguji pembuatan akun uji melalui `auth.api.signUpEmail` terhadap `produk_uji` (memastikan `User.role` bawaan terkunci `"PENGGUNA"`) serta memverifikasi `GET /api/v1/pengguna` sebagai `ADMIN` mengembalikan DTO minimal (tanpa `Account.password` maupun `Session.token`). | Mengisi formulir `/masuk` (label `"Email"`, `"Kata Sandi"`, tombol `"Masuk ke Brankas"`) hingga masuk ke `/vault`, menyimpan `storageState` (`pengguna1`, `pengguna2`, `admin`), dan mengakses `/admin/pengguna` sebagai `admin`. | - **Unit:** `boleh(PENGGUNA, "pengguna:lihat")` dan `boleh(PENGGUNA, "credential:kelola-semua")` bernilai `false`; sandi `< 8` karakter ditolak Zod.<br>- **Integrasi:** `GET /api/v1/pengguna` tanpa sesi &rarr; `401`; sebagai `PENGGUNA` &rarr; `403`.<br>- **E2E:** Akses `/vault` tanpa cookie dialihkan ke `/masuk`; `PENGGUNA` membuka `/admin/pengguna` melihat `"403 — Akses Ditolak"`. |
| **2. Manajemen Kredensial Brankas (`VaultCredential` CRUD)** (`tambahCredential`, `ubahCredential`, `hapusCredential`, `/api/v1/credentials`, `/api/v1/credentials/{id}`) | Menguji `it.each` skema Zod (`skemaCredentialBaru`, `skemaCredentialUbah`, `skemaVaultCredential`), serta menguji terisolasi Server Actions (`src/app/vault/actions.ts`) dan Route Handler `[id]/route.ts` memakai `vi.mock("@/lib/dal")` & `vi.mock("@/lib/layanan/credential")` agar `pemilikId` selalu berasal dari `sesi.id`, bukan masukan form/JSON. | Menguji fungsi DAL `buatCredentialMilik`, `daftarCredentialVault`, `detailCredentialMilik`, `ubahCredentialMilik`, dan `hapusCredentialApiMilik` di PostgreSQL uji: verifikasi data tersimpan sesuai `pemilikId`, pembaruan mengubah baris pemilik sah, dan `daftarCredentialVault` mengisolasi data antar-pengguna. | Login sebagai `pengguna1`, buka `/vault`, isi `FormTambahCredential` via label (`"Nama Layanan / Domain Web"`, `"Kategori Vault"`, `"Username / Akun Pengguna"`, `"Ciphertext AES-GCM (Secret Terenkripsi)"`), klik `"Simpan Kredensial ke Brankas"`, cek pesan sukses & persistensi setelah `page.reload()`, lalu ubah lewat `/vault/[id]`. | - **Unit:** `service` 2 karakter, hanya spasi `"   "`, kategori di luar enum, dan field tambahan `pemilikId` (*mass assignment*) ditolak Zod; `tambahCredential` tanpa sesi tidak memanggil DAL.<br>- **Integrasi:** `detailCredentialMilik(b, idMilikA)` &rarr; `null`; `ubahCredentialMilik(b, idMilikA, ...)` &rarr; `null`.<br>- **E2E:** `POST /api/v1/credentials` tanpa cookie &rarr; `401` (DB tetap utuh); `pengguna1` memanggil `GET`/`PATCH`/`DELETE /api/v1/credentials/9002` &rarr; `404` tanpa membocorkan data `pengguna2`. |
| **3. Pencarian Terparameter & Relasi 1:N `AuditLog`** (`?q=&kategori=&halaman=&batas=`, `AuditLog` `onDelete: Restrict`, `actions.ts`, `/audit-logs`) | Menguji `skemaKueriCredential` (`halaman >= 1`, `batas 1..50`, `q.max(50)`), `skemaId` (bilangan bulat positif), dan `skemaAuditLogBaru` (`securityRate` integer `1..5`, `deviceId` min 3) serta mocking `POST /api/v1/credentials/{id}/audit-logs`. | Menguji `daftarCredentialPaginasi` di `produk_uji` dengan filter `?kategori=` & `?q=` (hanya `isActive: true` milik pengguna), `buatAuditLogMilik`, `hapusCredentialApiMilik` mengembalikan `"conflict"` bila ada `AuditLog`, serta `hapusCredentialTransaksionalMilik` menghapus anak lalu induk di dalam `$transaction`. | Masuk `/vault/[id]` milik `pengguna1`, tambahkan catatan `AuditLog` lewat `FormTambahAudit`, verifikasi riwayat perangkat tampil setelah reload, dan uji `GET /api/v1/credentials?kategori=work&q=...` via `page.request` mengembalikan hanya item aktif milik sendiri. | - **Unit:** `batas=51`, `halaman=0`, `skemaId("abc")`, dan `securityRate=6` ditolak `400`/`422`.<br>- **Integrasi:** Payload SQL injection `q = "%' OR 1=1 -- "` pada `daftarCredentialPaginasi` mengembalikan `[]` tanpa membocorkan item `isActive: false`; `buatAuditLogMilik` ke induk orang lain &rarr; `null`.<br>- **E2E:** `DELETE /api/v1/credentials/9001` (memiliki log audit) &rarr; `409 Conflict` berformat `application/problem+json`; `GET /api/v1/credentials/9002/audit-logs` oleh `pengguna1` &rarr; `404`. |
| **4. Katalog Publik & Feed Threat Advisory** (`GET /katalog`, `GET /api/v1/advisories`, `daftarLayananPublik`, `ambilSecurityAdvisory`) | Menguji `ambilSecurityAdvisory` (`src/lib/eksternal/advisory.ts`) dan `skemaKueriAdvisory` (`batas 1..10`) menggunakan `vi.stubGlobal("fetch", ...)` untuk memverifikasi *timeout* `AbortController`, parsing JSON tervalidasi Zod, dan normalisasi fallback `null` tanpa menyentuh internet asli. | Menguji `daftarLayananPublik` (`src/lib/layanan/katalog.ts`) terhadap `produk_uji` dan route `GET /api/v1/advisories`: memverifikasi proyeksi DTO katalog publik hanya memuat `service`, `category`, dan `isActive` (tidak pernah menyertakan `username` maupun `encryptedSecret`). | Tamu (tanpa cookie login) mengunjungi `/katalog`, memverifikasi daftar layanan publik serta `KartuAdvisory` tampil di DOM, dan memeriksa `GET /api/v1/advisories?batas=3` mengembalikan `200 OK`. | - **Unit / Integrasi:** Simulasi `fetch` timeout (`AbortError`), status upstream `500`, atau jaringan putus menghasilkan `null` sehingga handler menjawab `503 Service Unavailable` (`application/problem+json`); `?batas=0` ditolak `400`.<br>- **E2E:** HTML `/katalog` tidak mengandung nilai `encryptedSecret`, `pemilikId`, atau email akun pengguna. |

### Alasan Pemilihan Lapisan Uji
1. **Unit Test (`Vitest`)** dipakai untuk logika murni dan fungsi berketergantungan tunggal (`skema.ts`, `otorisasi.ts`, parsing `advisory.ts`, serta Server Action/handler ter-mock) agar eksekusi berjalan dalam hitungan milidetik tanpa koneksi basis data.
2. **Integration Test (`Vitest` + `produk_uji`)** dipakai untuk fungsi Data Access Layer (`src/lib/layanan/credential.ts` dan `katalog.ts`) karena kontrol paling kritis—yakni isolasi kepemilikan `cakupanCredential(p)`, transaksi `$transaction`, dan proteksi SQL injection/relasi `onDelete: Restrict`—baru benar-benar terbukti saat dieksekusi di atas mesin kueri PostgreSQL dan skema Prisma 7 yang sesungguhnya.
3. **End-to-End Test (`Playwright`)** dipakai secara selektif untuk alur pengguna lengkap di peramban nyata dan pembuktian *async* Server Component (`/vault`, `/vault/[id]`, `/admin/pengguna`, `/katalog`)—mengingat Vitest belum mendukung pengujian langsung *async* Server Component—serta memastikan integrasi cookie sesi `better-auth`, redirect `/masuk`, dan status HTTP nyata (`401`, `403`, `404`, `409`) pada tingkat jaringan.

---

## 2. Rancangan Kasus Uji Skema Zod Entitas Utama (`VaultCredential`)

Entitas utama produk adalah **`VaultCredential`**, yang masukan JSON API-nya divalidasi oleh **`skemaCredentialBaru`** (turunan `skemaCredentialDasar` di [`src/lib/skema.ts`](../../../src/lib/skema.ts)) dengan aturan saat ini:
- `service`: `string().trim().min(3).max(100)`
- `category`: `enum(["campus", "finance", "work", "social"])`
- `username`: `string().trim().min(3).max(80)`
- `encryptedSecret`: `string().trim().min(8).max(512)`
- `notes`: `string().trim().max(500).optional()`
- `isActive`: `boolean().default(true)`

> **Catatan Persiapan Bagian 2 Praktikum Modul 12:** Pada kode saat ini (`v0.3`), `skemaCredentialDasar` dan `skemaCredentialBaru` di `src/lib/skema.ts` masih memakai `z.object(...)` yang secara bawaan di Zod 4 menghapus (*strip*) properti asing. Pada sesi praktikum Modul 12, definisi tersebut akan diperketat memakai **`z.strictObject(...)`** agar penyusupan properti tak dikenal seperti `pemilikId` (*mass assignment*) langsung ditolak dengan `success: false` (lihat Kasus 11).

**Objek dasar sah (`sah`) sebagai acuan tabel `it.each`:**
```ts
const sah = {
  service: "gitlab.stealth-defense.internal",
  category: "work" as const,
  username: "devops-engineer",
  encryptedSecret: "U2FsdGVkX19TestCipherKey123=",
  isActive: true,
  notes: "Akses repositori uji sintetis.",
};
```

| No | Jenis Kasus Uji | Masukan yang Diuji | Hasil yang Diharapkan (`skemaCredentialBaru.safeParse`) |
| :---: | :--- | :--- | :--- |
| **1** | **Nilai sah lengkap** | `sah` (seluruh field lengkap & tipe sesuai, termasuk spasi pinggir opsional mis. `service: "  gitlab.uji.local  "`) | **Diterima** (`success: true`); nilai string ter-`trim()` dan `data.service === "gitlab.uji.local"`. |
| **2** | **Nilai sah minimal (default & opsional)** | `{ service: "portal.uji.local", category: "campus", username: "op1", encryptedSecret: "CipherMin8" }` *(tanpa `notes` & tanpa `isActive`)* | **Diterima** (`success: true`); `data.isActive` otomatis terisi nilai bawaan `true` dan `data.notes === undefined`. |
| **3** | **Nilai batas bawah sah** | `{ ...sah, service: "abc", username: "usr", encryptedSecret: "12345678", notes: "" }` *(`service` tepat 3 karakter, `username` 3, `encryptedSecret` 8, `notes` 0)* | **Diterima** (`success: true`); seluruh batas panjang minimum inklusif (`>= 3`, `>= 8`, `>= 0`) lolos validasi. |
| **4** | **Nilai batas atas sah** | `{ ...sah, service: "a".repeat(100), username: "u".repeat(80), encryptedSecret: "x".repeat(512), notes: "n".repeat(500) }` | **Diterima** (`success: true`); seluruh batas panjang maksimum inklusif (`100`, `80`, `512`, `500`) lolos validasi. |
| **5** | **Nilai batas bawah ditolak (`service`)** | `{ ...sah, service: "ab" }` *(`service` 2 karakter, 1 karakter di bawah minimum 3)* | **Ditolak** (`success: false`); `error.issues[0].path` bernilai `["service"]` dengan pesan `"Nama layanan minimal 3 karakter"`. |
| **6** | **String hanya spasi ditolak** | `{ ...sah, service: "   " }` *(panjang mentah 3 karakter, namun menjadi `""` setelah `.trim()`)* | **Ditolak** (`success: false`); `error.issues[0].path` bernilai `["service"]` (membuktikan `.trim()` diproses sebelum `.min(3)`). |
| **7** | **Nilai batas atas terlampaui ditolak** | `{ ...sah, service: "a".repeat(101) }` *(101 karakter, melewati batas 100)* | **Ditolak** (`success: false`); `error.issues[0].path` bernilai `["service"]` dengan pesan `"Nama layanan maksimal 100 karakter"`. |
| **8** | **Enum `category` tidak dikenal ditolak** | `{ ...sah, category: "banking" }` *(di luar `campus`, `finance`, `work`, `social`)* | **Ditolak** (`success: false`); `error.issues[0].path` bernilai `["category"]` dengan pesan `"Kategori tidak dikenal (pilih: campus, finance, work, social)"`. |
| **9** | **Nilai batas bawah ditolak (`encryptedSecret`)** | `{ ...sah, encryptedSecret: "1234567" }` *(7 karakter, 1 di bawah minimum 8)* | **Ditolak** (`success: false`); `error.issues[0].path` bernilai `["encryptedSecret"]` dengan pesan `"Ciphertext minimal 8 karakter"`. |
| **10** | **Tipe field `isActive` tidak valid pada JSON** | `{ ...sah, isActive: "true" as unknown as boolean }` *(string, bukan boolean murni)* | **Ditolak** (`success: false`); `error.issues[0].path` bernilai `["isActive"]` dengan pesan `"Field isActive harus berupa boolean (true/false)"`. |
| **11** | **Field tambahan tak dikenal (*Mass Assignment*)** | `{ ...sah, pemilikId: "u-lain" }` *(menguji penolakan setelah diperketat menjadi `z.strictObject` di Modul 12)* | **Ditolak** (`success: false`); `error.issues[0].code === "unrecognized_keys"` untuk key `"pemilikId"`, mencegah injeksi pemilik objek dari klien. |

---

## 3. Matriks Skenario Akses Tidak Sah (Tanpa Login, Peran Salah, Objek Milik Pengguna Lain)

Sesuai standar **RFC 9110** dan pola pembuktian E2E Playwright pada **Stealth Password Vault** (dibuktikan langsung pada tingkat HTTP dan DOM, bukan sekadar menyembunyikan tombol UI):

| Kategori Kasus | Halaman / Endpoint yang Diuji | Akun / Konteks Sesi | Status HTTP / Perilaku Diharapkan | Asersi Tambahan & Alasan Teknis |
| :--- | :--- | :--- | :---: | :--- |
| **1a. Tanpa Login (Halaman)** | `GET /vault` dan `GET /admin/pengguna` | Tamu / *Unauthenticated* (`storageState: { cookies: [], origins: [] }`) | **Dialihkan (`307`/`302` &rarr; `/masuk`)** | URL akhir peramban cocok `/\/masuk/` dan formulir masuk tampil. `src/proxy.ts` mengalihkan tanpa cookie secara optimistik, lalu `sesiWajib()` di `src/lib/dal.ts` memvalidasi sesi ke DB dan me-`redirect("/masuk")` bila tidak sah agar tidak ada data brankas yang ter-render. |
| **1b. Tanpa Login (API)** | `POST /api/v1/credentials` dan `GET /api/v1/credentials` | Tamu / *Unauthenticated* (tanpa cookie sesi `better-auth`) | **`401 Unauthorized`** (`Content-Type: application/problem+json`) | Jumlah baris tabel `VaultCredential` di DB tidak bertambah. Sesuai RFC 9110, endpoint API menolak permintaan tanpa kredensial autentikasi yang sah melalui `belumMasuk()` setelah `ambilSesi()` bernilai `null` (bukan redirect HTML). |
| **2a. Peran Salah (API Admin)** | `GET /api/v1/pengguna` | **`pengguna1@uji.local`** *(sudah login, peran **`PENGGUNA`**)* | **`403 Forbidden`** (`Content-Type: application/problem+json`) | Respons tidak memuat string `"@uji.local"` atau daftar user. Kredensial sesi valid dan dikenali server, tetapi `boleh(p, "pengguna:lihat")` di `src/lib/otorisasi.ts` bernilai `false` sehingga ditolak dengan `403` (*kontrol positif:* dengan **`admin@uji.local`**, endpoint ini mengembalikan **`200 OK`**). |
| **2b. Peran Salah (Halaman Admin)** | `GET /admin/pengguna` | **`pengguna1@uji.local`** *(sudah login, peran **`PENGGUNA`**)* | **Tampilan status `403` (`role="alert"`: `"403 — Akses Ditolak"`)** | Halaman Server Component mengecek `boleh(p, "pengguna:lihat")` sebelum memanggil `prisma.user.findMany`, sehingga daftar akun seluruh pengguna tidak pernah dikirim ke DOM klien. |
| **3a. Objek Milik Pengguna Lain / IDOR (API)** | `GET /api/v1/credentials/9002`, `PATCH /api/v1/credentials/9002`, `DELETE /api/v1/credentials/9002`, dan `GET /api/v1/credentials/9002/audit-logs` | **`pengguna1@uji.local`** *(pemilik item `#9001`, berperan **`PENGGUNA`**)* mencoba mengakses item `#9002` milik `pengguna2@uji.local` | **`404 Not Found`** (`Content-Type: application/problem+json`) | Body respons tidak memuat layanan `"fin-gateway.uji.local"` milik `pengguna2`, dan baris `#9002` di PostgreSQL tetap utuh. Filter `cakupanCredential(p)` (`where: { id, pemilikId: p.id }`) dijalankan sebelum memeriksa keberadaan atau relasi `AuditLog` (`409`). Sesuai RFC 9110, dipilih **`404`** (bukan `403`) agar server tidak membocorkan informasi keberadaan ID `9002` (*enumeration oracle*). *(Kontrol positif: `pengguna2` / `admin` memperoleh **`200 OK`**).* |
| **3b. Objek Milik Pengguna Lain / IDOR (Halaman)** | `GET /vault/9002` | **`pengguna1@uji.local`** *(peran **`PENGGUNA`**)* | **Halaman `404 Not Found`** (`notFound()` Next.js) | `detailCredentialLengkapMilik(p, 9002)` pada `src/app/vault/[id]/page.tsx` mengembalikan `null`, lalu memanggil `notFound()` sehingga catatan/ciphertext milik `pengguna2` tidak pernah ter-render. |

---

## 4. Alasan Penggunaan Basis Data Uji Terpisah & Risiko Memakai Basis Data Pengembangan

### A. Mengapa *Integration Test* dan *End-to-End Test* Wajib Memakai Basis Data Uji Terpisah (`produk_uji` via `.env.test`)
1. **Sifat Uji yang Destruktif & Berulang:** Baik *integration test* DAL maupun *E2E test* Playwright mengeksekusi transaksi mutasi nyata (`CREATE`, `UPDATE`, `DELETE`), membersihkan seluruh tabel dengan `deleteMany()` sebelum tiap kasus uji (`beforeEach`), serta me-reset skema dan seed melalui perintah `dotenv -e .env.test -- prisma migrate reset --force`. Hal tersebut mustahil dijalankan aman jika menumpang basis data pengembangan.
2. **Menjamin Kondisi Awal Deterministik (*Reproducible State*):** Asersi otomatis yang presisi—misalnya memeriksa jumlah tepat `total === 2` pada paginasi `GET /api/v1/credentials`, menguji ID tetap `9001` (konflik relasi `409`) dan `9002` (uji IDOR `404`), atau membuktikan tabel tetap bersih setelah penolakan `401`—mensyaratkan basis data yang isinya 100% dikendalikan oleh *fixture* & skrip seed uji (`seed-uji.ts`).
3. **Isolasi Konfigurasi & Mekanisme Pengaman (*Guard*):** Dengan menyimpan `DATABASE_URL` uji ke `.env.test` (tidak di-commit, dimuat eksplisit via `loadEnv` di Vitest, `dotenv-cli` di Prisma 7, dan `config({ path: ".env.test" })` di `playwright.config.ts`) serta memasang *guard* wajib berakhiran `_uji`, sistem mencegah kelalaian konfigurasi agar tidak pernah memodifikasi basis data lain.

### B. Risiko Menjalankan *Integration Test* & *E2E Test* pada Basis Data Pengembangan
1. **Kehilangan Data Pengembangan Secara Permanen (*Data Wipe*):** Pemanggilan `bersihkanDb()` (`deleteMany()` pada `AuditLog`, `VaultCredential`, dan `User`) atau `prisma migrate reset --force` akan **menghapus seluruh akun, sesi login aktif, kredensial demo, dan catatan audit** yang dibuat selama pengembangan fitur.
2. **Kegagalan Acak Akibat Sisa Data & Kendala Unik (*Flaky Tests*):** Data manual yang sudah ada di database pengembangan dapat memicu galat `P2002 Unique constraint failed` pada kolom unik (`VaultCredential.service`, `User.email`, atau `@@unique([credentialId, deviceId])` pada `AuditLog`), mengacaukan hitungan paginasi, atau menggeser nomor urut `autoincrement`.
3. **Pencemaran Data Sampah & Konflik Lingkungan Kerja:** Muatan uji negatif (seperti payload XSS `<img onerror=...>`, string uji acak, atau item berkode tinggi `9001`/`9002`) dapat tertinggal di halaman `/vault` atau `/katalog`, serta port/sesi pengembangan dapat bertabrakan apabila *webServer* uji menyentuh basis data dan server pengembangan yang sedang aktif.

---

## 5. Rancangan Data Seed Sintetis Pengujian (`prisma/seed-uji.ts` & `tests/fixture.ts`)

Seluruh data seed pada produk **Stealth Password Vault** memakai domain uji terisolasi **`@uji.local`** / **`.uji.local`**, kata sandi sintetis tunggal yang dibaca dari variabel lingkungan **`SANDI_UJI`** pada `.env.test` (dibuat lewat `auth.api.signUpEmail` agar ter-hash `scrypt` sesuai skema Better Auth, lalu peran admin dinaikkan dengan `prisma.user.update`), serta **ID eksplisit (`9001`–`9003`)** agar skenario uji IDOR dan konflik relasi tidak bergantung pada urutan `autoincrement`.

### A. Daftar Akun Uji Sintetis dan Perannya

| Alias Uji | `User.name` | `User.email` | `User.role` | Cara Pembentukan | Tujuan Pengujian |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **`pengguna1`** | `Pengguna Satu Uji` | `pengguna1@uji.local` | **`PENGGUNA`** | `auth.api.signUpEmail` *(default `PENGGUNA`)* | Pelaku uji alur inti CRUD brankas (`/vault`), pemilik sah item `#9001`, dan penguji penolakan `403` (`/api/v1/pengguna`) serta IDOR `404` terhadap `#9002`. |
| **`pengguna2`** | `Pengguna Dua Uji` | `pengguna2@uji.local` | **`PENGGUNA`** | `auth.api.signUpEmail` *(default `PENGGUNA`)* | Pemilik sah item `#9002` & `#9003`; bertindak sebagai pemilik target untuk membuktikan isolasi data lintas pengguna biasa (`pemilikId`). |
| **`admin`** | `Admin Lab Uji` | `admin@uji.local` | **`ADMIN`** | `auth.api.signUpEmail` + `prisma.user.update({ role: "ADMIN" })` | **Kontrol positif** akses administratif (`GET /api/v1/pengguna` & `/admin/pengguna` mengembalikan `200 OK`) dan akses `cakupanCredential()` lintas pemilik. |

### B. Daftar Item `VaultCredential` dan Relasi `AuditLog` Milik Masing-Masing Akun

| `id` Tetap | Pemilik (`pemilikId`) | `service` (`@unique`) | `category` | `username` | `encryptedSecret` (Ciphertext Fiktif) | `isActive` | Relasi `AuditLog` Terkait | Fungsi Uji dalam Skenario Otomatis |
| :---: | :--- | :--- | :---: | :--- | :--- | :---: | :--- | :--- |
| **`9001`** | `pengguna1` | `gitlab.uji.local` | `work` | `op-satu` | `U2FsdGVkX19SynthCipher9001Work=` | `true` | **1 entri:** `deviceId: "WS-UJI-01"`, `action: "PAIR_INIT"`, `securityRate: 5`, `details: "Inisialisasi perangkat uji sintetis."` | Uji tampilan `/vault`, detail `/vault/9001`, tambah/hapus `AuditLog`, serta uji penolakan **`DELETE /api/v1/credentials/9001` &rarr; `409 Conflict`** karena masih memiliki anak `AuditLog` (`onDelete: Restrict`). |
| **`9002`** | `pengguna2` | `fin-gateway.uji.local` | `finance` | `op-dua` | `U2FsdGVkX19SynthCipher9002Fin=` | `true` | **1 entri:** `deviceId: "ANDROID-UJI-02"`, `action: "SYNC_CHECK"`, `securityRate: 4`, `details: "Pemeriksaan sinkronisasi uji sintetis."` | **Target utama uji IDOR** oleh `pengguna1` (`GET`/`PATCH`/`DELETE /api/v1/credentials/9002`, `/audit-logs`, dan `/vault/9002` wajib menjawab **`404`** tanpa membocorkan `"fin-gateway.uji.local"`). |
| **`9003`** | `pengguna2` | `arsip-nonaktif.uji.local` | `campus` | `op-dua-arsip` | `U2FsdGVkX19SynthCipher9003Arch=` | `false` | **0 entri** *(tidak memiliki log audit)* | Menguji filter pencarian `GET /api/v1/credentials?q=arsip` (`isActive: true` menyaring entri non-aktif & menggagalkan payload SQLi `%' OR 1=1 -- `) serta uji **`DELETE` berhasil `204`** oleh `pengguna2`/`admin` karena tanpa relasi anak. |

### C. Alasan Tidak Memakai Data Nyata dalam Seed Pengujian
1. **Perlindungan Privasi & PII:** Menggunakan nama asli, email pribadi/kampus mahasiswa, atau akun layanan asli di berkas seed maupun laporan pengujian melanggar prinsip minimalisasi data pribadi dan berisiko menyebarkan PII ke repositori Git serta artefak CI (`playwright-report/`, `test-results/`).
2. **Keamanan Kredensial pada Aplikasi *Password Manager*:** Produk ini mengelola data sensitif brankas sandi. Memakai kata sandi pribadi atau rahasia asli sebagai *fixture*—yang dapat terekam dalam log kegagalan, *trace* Playwright, atau skrip uji—menciptakan risiko kompromi keamanan akun sungguhan.
3. **Menghindari Interaksi Tak Disengaja dengan Layanan Eksternal:** Pemakaian domain khusus pengujian (`@uji.local`, `.uji.local`) memastikan tidak ada permintaan otorisasi, tautan email, atau data uji yang mengarah ke domain dan pengguna sebenarnya di internet.
4. **Kemandirian Lingkungan & CI/CD:** Dengan data sintetis terstruktur dan variabel `SANDI_UJI` lokal dari `.env.test`, rangkaian `vitest run` maupun `playwright test` dapat dieksekusi oleh siapa saja (termasuk *runner* GitHub Actions pada Modul 13) secara konsisten tanpa bergantung pada akun pribadi siapa pun.

---

## Catatan Pemanfaatan AI

- **Alat Bantu:** Antigravity AI (Google Gemini).
- **Bagian yang Dibantu:** Penyelarasan pemetaan fitur inti produk `Stealth Password Vault` terhadap struktur lapisan uji Modul 12 (`Vitest` & `Playwright`), perumusan 11 kasus uji skema Zod (`skemaCredentialBaru`), penyusunan matriks skenario akses tidak sah (`401`, `403`, `404`), penyusunan analisis isolasi basis data uji `produk_uji`, serta perancangan tabel data seed sintetis (`pengguna1`, `pengguna2`, `admin`, item `#9001`–`#9003`).
- **Cara Verifikasi Mandiri:** Memeriksa langsung berkas sumber aktual produk di [`src/lib/skema.ts`](../../../src/lib/skema.ts), [`src/lib/otorisasi.ts`](../../../src/lib/otorisasi.ts), [`src/lib/dal.ts`](../../../src/lib/dal.ts), [`src/lib/layanan/credential.ts`](../../../src/lib/layanan/credential.ts), [`src/app/vault/actions.ts`](../../../src/app/vault/actions.ts), [`src/app/vault/page.tsx`](../../../src/app/vault/page.tsx), [`src/app/vault/[id]/page.tsx`](../../../src/app/vault/%5Bid%5D/page.tsx), [`src/app/admin/pengguna/page.tsx`](../../../src/app/admin/pengguna/page.tsx), [`src/app/api/v1/credentials/route.ts`](../../../src/app/api/v1/credentials/route.ts), [`src/app/api/v1/credentials/[id]/route.ts`](../../../src/app/api/v1/credentials/%5Bid%5D/route.ts), [`src/app/api/v1/credentials/[id]/audit-logs/route.ts`](../../../src/app/api/v1/credentials/%5Bid%5D/audit-logs/route.ts), [`src/app/api/v1/pengguna/route.ts`](../../../src/app/api/v1/pengguna/route.ts), dan [`prisma/schema.prisma`](../../../prisma/schema.prisma) untuk memastikan seluruh nama skema, batas validasi, label UI, endpoint, relasi `AuditLog`, serta kode status HTTP yang dituliskan benar-benar sesuai implementasi produk.
