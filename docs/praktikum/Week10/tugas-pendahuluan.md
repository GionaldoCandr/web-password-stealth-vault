# Tugas Pendahuluan Modul 10: Autentikasi dan Otorisasi

**Mata Kuliah:** Praktikum Pengembangan Aplikasi Web (052356) · 1 SKS · Semester 5  
**Dosen Pengampu:** Muhammad Fakhrul Safitra, S.Kom., M.Kom.  
**Program Studi:** Ilmu Komputer, Universitas Pertamina  
**Nama Mahasiswa:** Gionaldo Chandrawansah  
**NIM:** 105224031  
**Produk Terapan:** Stealth Password Vault (`web-password-stealth-vault`)  
**Tautan Repositori:** [https://github.com/GionaldoCandr/web-password-stealth-vault](https://github.com/GionaldoCandr/web-password-stealth-vault)

---

## 1. Matriks Akses Produk (`Stealth Password Vault`)

Produk **Stealth Password Vault** mendefinisikan kontrol akses berbasis peran (**RBAC**) dengan prinsip ***deny by default*** dan ***least privilege***. Izin dinyatakan dalam format `resource:aksi` dengan tiga subjek: **Tamu** (*unauthenticated*), **`PENGGUNA`** (pemilik brankas standar hasil registrasi mandiri), dan **`ADMIN`** (pengelola sistem yang ditetapkan di server):

| No | Izin (`resource:aksi`) | Deskripsi Fitur / Endpoint Terkait | Tamu | `PENGGUNA` | `ADMIN` |
| :---: | :--- | :--- | :---: | :---: | :---: |
| 1 | `katalog:lihat` | Melihat direktori layanan publik `/katalog` & umpan *Threat Advisory* (`GET /api/v1/advisories`). | `Ya` | `Ya` | `Ya` |
| 2 | `credential:lihat-milik` | Melihat daftar & detail kredensial milik sendiri pada `/vault`, `/vault/[id]`, `GET /api/v1/credentials`, dan `GET /api/v1/credentials/{id}`. | `401` | `Ya` | `Ya` |
| 3 | `credential:buat` | Menambah kredensial baru melalui Server Action `tambahCredential` atau `POST /api/v1/credentials` (`pemilikId` diisi dari sesi). | `401` | `Ya` | `Ya` |
| 4 | `credential:ubah-milik` | Mengubah kredensial milik sendiri melalui Server Action `ubahCredential` atau `PATCH /api/v1/credentials/{id}`. | `401` | `Ya` | `Ya` |
| 5 | `credential:hapus-milik` | Menghapus kredensial milik sendiri melalui Server Action `hapusCredential` atau `DELETE /api/v1/credentials/{id}`. | `401` | `Ya` | `Ya` |
| 6 | `credential:kelola-semua` | Membaca, mengubah, atau menghapus kredensial **milik pengguna lain** (atau entri v0.2 tanpa `pemilikId`). | `401` | `404` | `Ya` |
| 7 | `audit-log:lihat-milik` | Melihat histori perangkat pada `GET /api/v1/credentials/{id}/audit-logs` milik sendiri (jika `id` milik orang lain &rarr; `404`). | `401` | `Ya` | `Ya` |
| 8 | `audit-log:buat-milik` | Mencatat `AuditLog` (`tambahAuditLog` / `POST /api/v1/credentials/{id}/audit-logs`) atau menghapus log pada kredensial milik sendiri. | `401` | `Ya` | `Ya` |
| 9 | `audit-log:kelola-semua` | Mengakses atau memutasi `AuditLog` pada kredensial **milik pengguna lain**. | `401` | `404` | `Ya` |
| 10 | `pengguna:lihat` | Melihat daftar seluruh pengguna terdaftar pada `GET /api/v1/pengguna` atau `/admin/pengguna` (DTO minimal tanpa sandi/token). | `401` | `403` | `Ya` |
| 11 | `pengguna:ubah-peran` | Mengubah peran pengguna lain & mencabut sesi terkait melalui aksi administrasi server. | `401` | `403` | `Ya` |

*(Catatan pemetaan akses: setiap izin yang tidak tercantum untuk suatu peran di `lib/otorisasi.ts` otomatis bernilai ditolak / `false`. Penolakan pada objek milik pengguna lain mengembalikan `404` agar tidak membocorkan keberadaan ID milik akun lain.)*

---

## 2. Kepemilikan Data, Nama Kolom Pemilik, dan Pengecualian Peran

1. **Data Produk yang Hanya Boleh Dibaca, Diubah, atau Dihapus Pemiliknya:**
   - **Entitas `VaultCredential` (`prisma/schema.prisma`):** Mencakup seluruh kredensial sensitif milik pengguna (`service`, `category`, `username`, `encryptedSecret`, `isActive`, `notes`, `createdAt`) pada segmen `/vault`, `/vault/[id]`, Server Actions (`tambahCredential`, `ubahCredential`, `hapusCredential`), dan endpoint `GET/POST/PATCH/DELETE /api/v1/credentials/**`.
   - **Entitas Anak `AuditLog` (`prisma/schema.prisma`):** Mencakup rekam jejak keamanan perangkat (`deviceId`, `action`, `securityRate`, `details`, `createdAt`) pada `/vault/[id]`, Server Actions (`tambahAuditLog`, `hapusAuditLog`), serta endpoint bersarang `GET/POST /api/v1/credentials/{id}/audit-logs`. Kepemilikan `AuditLog` ditegakkan secara berantai melalui relasi induk `credential` yang disaring oleh cakupan pemilik sesi.
   - *(Sebaliknya, data umum non-rahasia seperti panduan produk `/docs`, skenario lab `/lab`, katalog referensi publik, dan feed `GET /api/v1/advisories` tidak terikat ke satu pemilik.)*

2. **Nama Kolom Penyimpan Pemilik di Basis Data:**
   - Kolom **`pemilikId`** (`pemilikId String?`) pada model **`VaultCredential`**, terhubung lewat relasi `pemilik User? @relation(fields: [pemilikId], references: [id], onDelete: Cascade)` dan diindeks dengan `@@index([pemilikId])`.
   - Kolom dibuat nullable (`String?`) pada tahap migrasi agar data sintetis awal (v0.2) tetap dapat dimigrasi tanpa gagal; baris yang memiliki `pemilikId = null` otomatis terisolasi dari pengguna biasa karena kueri `PENGGUNA` selalu menyertakan `{ pemilikId: p.id }`.
   - Nilai `pemilikId` saat pembuatan data **wajib diambil dari hasil sesi server terpercaya (`ambilSesi().id`)**, tidak boleh dibaca dari body JSON, `FormData`, `<input type="hidden">`, `searchParams`, maupun `localStorage`.

3. **Peran yang Boleh Melewati Aturan Kepemilikan:**
   - Peran **`ADMIN`**, karena memiliki izin **`credential:kelola-semua`** (serta `audit-log:kelola-semua`) di matriks akses. Pembantu filter kueri `cakupanCredential(p)` mengembalikan objek kosong `{}` bagi `ADMIN`, sementara bagi `PENGGUNA` selalu mengembalikan `{ pemilikId: p.id }`.

---

## 3. Perbedaan Kode Status `401`, `403`, dan `404` beserta Contoh Endpoint Produk

| Kode Status | Makna Semantik (RFC 9110 & RFC 9457) | Kondisi Terjadi di Server | Contoh Konkret pada Produk **Stealth Password Vault** |
| :---: | :--- | :--- | :--- |
| **`401 Unauthorized`** | **Belum Terautentikasi** (*Unauthenticated*). Identitas peminta belum diketahui atau token/cookie sesinya kedaluwarsa/tidak sah/telah dicabut. | Fungsi `ambilSesi()` di Data Access Layer (`lib/dal.ts`) mengembalikan `null`. | Klien **Tamu** (tanpa cookie sesi `better-auth.session_token`) mengirim permintaan `GET /api/v1/credentials` atau `POST /api/v1/credentials`. Server langsung menolak di awal handler dengan **`401 Unauthorized`** (`Content-Type: application/problem+json`). |
| **`403 Forbidden`** | **Sudah Terautentikasi, Tetapi Tidak Berwenang** (*Forbidden*). Server mengenali pengguna dan sesinya valid, namun **peran** yang dimiliki tidak mencakup izin `resource:aksi` tersebut. | `ambilSesi()` mengembalikan objek `Pengguna` sah, tetapi pemeriksaan `boleh(pengguna, izin)` di `lib/otorisasi.ts` bernilai `false`. | Pengguna ber-peran **`PENGGUNA`** (sudah masuk) mencoba mengakses endpoint administrasi `GET /api/v1/pengguna`. Karena izin `pengguna:lihat` hanya dimiliki `ADMIN`, server menolak dengan **`403 Forbidden`** (`application/problem+json`). |
| **`404 Not Found`** | **Tidak Ditemukan dalam Cakupan Pengguna** (*Not Found / Anti-IDOR Disclosure*). Entitas target tidak ada atau merupakan **milik pengguna lain** yang disembunyikan oleh syarat `pemilikId`. | Kueri Prisma menyertakan `{ id, ...cakupanCredential(p) }` (`findFirst` / `updateMany` / `deleteMany`) sehingga menghasilkan `null` atau `count === 0`. | **`PENGGUNA` B** yang sudah login mencoba menghapus kredensial milik **`PENGGUNA` A** lewat `DELETE /api/v1/credentials/13` atau mengintip auditnya di `GET /api/v1/credentials/13/audit-logs`. Server mengembalikan **`404 Not Found`** (*"Kredensial 13 tidak ditemukan."*) agar ID milik A tidak terkonfirmasi ada kepada B. |

---

## 4. Mengapa Pemeriksaan di `proxy.ts` Tidak Cukup Sebagai Pengamanan (`CVE-2025-29927`)

Pada Next.js 16, berkas `middleware.ts` berganti nama menjadi **`proxy.ts`**. Pemeriksaan di `proxy.ts` **tidak boleh dijadikan mekanisme keamanan utama** karena alasan arsitektural dan bukti historis kerentanan berikut:

1. **Sifat Pemeriksaan Optimistik (*Optimistic Check*):**
   - `proxy.ts` umumnya menggunakan helper ringan seperti `getSessionCookie(request)` dari `better-auth/cookies` untuk menjaga kecepatan routing. Fungsi tersebut **hanya memeriksa apakah nama cookie sesi ada di header permintaan**, tanpa memverifikasi tanda tangan kriptografi maupun mengecek keberadaan/masa berlaku baris sesi ke tabel `Session` PostgreSQL. Dokumentasi Better Auth bahkan menandainya eksplisit *"THIS IS NOT SECURE"*: penyerang cukup memasang cookie palsu `better-auth.session_token=palsu` lewat DevTools atau `curl` untuk langsung lolos dari `proxy.ts`.
2. **Pelajaran Kritis dari Kasus `CVE-2025-29927`:**
   - Pada Maret 2025 terungkap kerentanan kritis **`CVE-2025-29927`** (*Next.js Middleware Authorization Bypass*, skor CVSS 9.1) di mana penyerang dapat menyisipkan header HTTP internal **`x-middleware-subrequest`** dengan pola tertentu untuk memaksa router Next.js menganggap eksekusi middleware sudah berjalan, sehingga **seluruh fungsi middleware/proxy dilewati (*bypassed*) sama sekali** sebelum mencapai halaman atau endpoint tujuan.
   - Bila aplikasi hanya mengandalkan `middleware.ts`/`proxy.ts` sebagai satu-satunya "pagar" otorisasi tanpa memeriksa ulang sesi dan izin di Data Access Layer (DAL), Server Component, Server Action, dan Route Handler, maka setiap celah bypass pada lapisan proxy seketika membocorkan seluruh data dan aksi terproteksi.
3. **Alur Akses Langsung Non-Halaman:**
   - Server Action Next.js dieksekusi lewat permintaan HTTP `POST` langsung dan Route Handler (`/api/v1/**`) dapat dipanggil terpisah dari antarmuka browser. Oleh sebab itu, penerapan di **Stealth Password Vault** memakai strategi pertahanan berlapis (*Defense in Depth*): `proxy.ts` hanya bertugas mengalihkan tamu secara optimistik untuk kenyamanan UX, sedangkan penegakan keamanan sebenarnya wajib berada di **`src/lib/dal.ts` (`ambilSesi()`, `sesiWajib()`), setiap Server Action, setiap Route Handler, dan filter `where` berkepemilikan pada kueri Prisma**.

---

## 5. Identifikasi Tiga Risiko Awal Autentikasi & Otorisasi Produk (`OWASP A01:2025` / `A07:2025`) dan Mitigasi

Berdasarkan audit langsung terhadap kondisi basis kode **Stealth Password Vault** saat ini (`v0.2` / Modul 9 sebelum penerapan Modul 10):

| No | Risiko Awal pada Produk | Kategori OWASP 2025 | Penjelasan Kerentanan pada Kondisi Saat Ini | Rencana Mitigasi pada Modul 10 |
| :---: | :--- | :---: | :--- | :--- |
| 1 | **Endpoint API & Server Actions Kredensial Berjalan Tanpa Autentikasi dan Filter Kepemilikan (IDOR)** | **`A01:2025`** *Broken Access Control* | Seluruh 7 endpoint `/api/v1/credentials/**` (`docs/api/openapi.yaml` masih bertanda `security: []`) dan 5 Server Actions pada `src/app/vault/actions.ts` belum memeriksa sesi pengguna. Model `VaultCredential` di `prisma/schema.prisma` belum memiliki kolom pemilik, sehingga siapa pun dapat membaca, mengubah, atau menghapus kredensial & `AuditLog` hanya dengan mengganti `{id}` di URL/form. | Menambahkan kolom `pemilikId` pada `VaultCredential`, membangun `lib/dal.ts` (`ambilSesi()`, `sesiWajib()`) + matriks RBAC `lib/otorisasi.ts`, serta mewajibkan cek `sesi -> izin (403) -> validasi Zod -> kueri berfilter cakupanCredential(p) (404)` di semua Route Handler dan Server Action. |
| 2 | **Kebocoran Metadata Kredensial Lewat *Shared Cache* `/katalog` & Autentikasi Simulasi Tanpa Sesi Server Asli** | **`A01:2025`** *Broken Access Control* & **`A07:2025`** *Authentication Failures* | Fungsi `daftarLayananPublik()` (`/katalog`) masih membaca tabel `VaultCredential` di dalam `"use cache"` bersama. Ketika sistem beralih menjadi multi-pengguna, domain layanan privat milik seorang pengguna tetap berisiko terlihat lintas akun jika ikut masuk cache bersama. Selain itu, autentikasi Master Key pada `/lab` (`useSandboxStore`) baru berupa validasi sisi klien tanpa mekanisme sesi `httpOnly` server, masa kedaluwarsa, maupun pesan galat masuk netral. | Memisahkan data publik statis dari data kredensial pengguna; memastikan seluruh query `VaultCredential` dan `AuditLog` pengguna dievaluasi saat permintaan di dalam `<Suspense>` menggunakan `cakupanCredential(p)` (dilarang `"use cache"`); serta menerapkan **Better Auth 1.x** dengan cookie sesi `httpOnly`/`secure`, hashing **scrypt**, pembatasan sesi DB 7 hari, dan pesan galat netral `"Email atau kata sandi salah."`. |
| 3 | **Risiko *Mass Assignment* / Injeksi Peran (`role=ADMIN`) & Penentuan Kepemilikan dari Masukan Klien** | **`A01:2025`** *Broken Access Control* & **`A07:2025`** *Authentication Failures* | Jika formulir pendaftaran akun atau endpoint pembuatan item tidak memblokir field sensitif dari payload JSON/FormData klien, penyerang dapat mengirim `"role": "ADMIN"` ke endpoint sign-up atau menyisipkan `pemilikId` milik akun lain pada body mutasi untuk eskalasi hak akses maupun menyabotase data orang lain. | Menyetel `additionalFields.role` pada `lib/auth.ts` dengan **`input: false`** dan `defaultValue: "PENGGUNA"`; menyaring payload pendaftaran via Zod agar kunci asing dibuang; melakukan fallback aman di `lib/dal.ts` (selain `"ADMIN"` dipetakan ke `"PENGGUNA"`); mengisi `pemilikId` hanya dari `ambilSesi().id`; membuat akun admin lewat skrip server terpisah (`prisma/jadikan-admin.ts`); serta membuktikannya lewat uji `curl` injeksi peran. |

---

## 6. Pilihan Pustaka Autentikasi (`Better Auth 1.x` vs `Auth.js v5`) dan Alasannya

Untuk produk **Stealth Password Vault**, pustaka autentikasi yang dipilih adalah **Better Auth 1.x** (`better-auth` dengan `prismaAdapter` dan plugin `nextCookies`).

**Dua alasan teknis pemilihan Better Auth 1.x:**
1. **Kematangan Rilis Stabil (`1.x`) dan Konsolidasi Ekosistem Pengembang:**
   Paket **Auth.js v5 (`next-auth@beta`)** masih berstatus beta sehingga berisiko memiliki perubahan API pra-stabil, sementara sejak September 2025 pengelolaan proyek Auth.js telah dialihkan ke tim **Better Auth**. Memilih Better Auth `1.x` memberi jaminan dukungan jangka panjang pada ekosistem Next.js 16 App Router (`better-auth/next-js` dengan `nextCookies()` agar Server Action otomatis menulis cookie sesi).
2. **Dukungan Sesi Basis Data *Stateful* (*Instant Revocation*) via Prisma 7 & Standar Hashing `scrypt` Bawaan:**
   Sebagai produk pengelola keamanan kredensial, kemampuan untuk **mencabut sesi secara instan (*session revocation*)** dengan menghapus baris di tabel `Session` PostgreSQL (bukan menunggu JWT kedaluwarsa) sangat penting apabila perangkat terindikasi disusupi atau peran akun berubah. Better Auth `1.x` mendukung **Prisma ORM 7 + PostgreSQL** melalui `prismaAdapter(prisma, { provider: "postgresql" })`, secara bawaan memakai algoritma hashing lambat **`scrypt` dengan salt unik per pengguna** (memenuhi rekomendasi *OWASP Password Storage Cheat Sheet*), menyimpan token acak di cookie `httpOnly`, dan menyediakan `additionalFields.role` dengan opsi `input: false` untuk menutup celah eskalasi hak akses dari form pendaftaran.

---

## Catatan Pemanfaatan AI

- **Alat Bantu:** Antigravity AI (Google Gemini).
- **Bagian yang Dibantu:** Pemetaan kebutuhan Modul 10 ke arsitektur riil produk `web-password-stealth-vault` (`VaultCredential`, `AuditLog`, `/vault`, `/katalog`, dan `/api/v1/**`), penyusunan matriks akses RBAC 11 izin `resource:aksi`, penjelasan teknis perbedaan `401`/`403`/`404` beserta relasi anti-IDOR, analisis mekanisme optimistik `proxy.ts` dan relevansi `CVE-2025-29927`, identifikasi 3 risiko aktual `OWASP A01:2025` & `A07:2025` terhadap basis kode produk saat ini, serta justifikasi pemilihan **Better Auth 1.x**.
- **Cara Verifikasi Mandiri:** Memeriksa langsung model dan kolom aktual di [`prisma/schema.prisma`](../../../prisma/schema.prisma), kontrak [`docs/api/openapi.yaml`](../../api/openapi.yaml), Server Actions [`src/app/vault/actions.ts`](../../../src/app/vault/actions.ts), serta layanan [`src/lib/layanan/katalog.ts`](../../../src/lib/layanan/katalog.ts), lalu mencocokkan definisi mekanisme `Better Auth 1.x`, `proxy.ts`, DAL, dan kode status `401`/`403`/`404` terhadap panduan resmi **Modul 10 Praktikum PAW**.
