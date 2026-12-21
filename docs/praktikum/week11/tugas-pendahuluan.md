# Tugas Pendahuluan Modul 11: Laboratorium Keamanan Aplikasi Web

**Mata Kuliah:** Praktikum Pengembangan Aplikasi Web (052356) · 1 SKS · Semester 5  
**Modul / Pekan:** Modul 11 / Pekan 12  
**Dosen Pengampu:** Muhammad Fakhrul Safitra, S.Kom., M.Kom.  
**Program Studi:** Ilmu Komputer, Universitas Pertamina  
**Nama Mahasiswa:** Gionaldo Chandrawansah  
**NIM:** 105224031  
**Produk Terapan:** Stealth Password Vault (`web-password-stealth-vault`)  
**Tautan Repositori:** [https://github.com/GionaldoCandr/web-password-stealth-vault](https://github.com/GionaldoCandr/web-password-stealth-vault)  
**Versi Perangkat Saat Audit:** `next@16.4.6`, `better-auth@1.7.30`, `@prisma/client@7.10.1`, `zod@^4.6.7`, `vitest@^5.1.2`

---

## 1. Matriks Akses Produk (`Stealth Password Vault`)

Produk **Stealth Password Vault** menerapkan kontrol akses berbasis peran (**RBAC**) pada [`src/lib/otorisasi.ts`](../../../src/lib/otorisasi.ts) dengan prinsip ***deny by default*** dan ***least privilege***, yang dipadukan dengan Data Access Layer [`src/lib/dal.ts`](../../../src/lib/dal.ts) serta pembatas kueri kepemilikan `cakupanCredential(p)` pada [`src/lib/layanan/credential.ts`](../../../src/lib/layanan/credential.ts):

| No | Aksi (Izin `resource:aksi`) | Rute / Server Action / Route Handler | Aturan Kepemilikan (`pemilikId` / Cakupan) | Tamu | `PENGGUNA` | `ADMIN` |
| :---: | :--- | :--- | :--- | :---: | :---: | :---: |
| 1 | Melihat katalog layanan & Threat Advisory (`katalog:lihat`) | `GET /katalog` (`src/app/katalog/page.tsx`) & `GET /api/v1/advisories` | Data publik bersama (*non-sensitive*: hanya `service`, `category`, `isActive` tanpa `username`/`encryptedSecret`). Tidak terikat kepemilikan. | `Ya` | `Ya` | `Ya` |
| 2 | Daftar akun & masuk/keluar (`auth:publik`) | `/daftar` (`daftar`), `/masuk` (`masuk`), `keluar`, `GET/POST /api/auth/[...all]` | Pendaftar baru dipaksa ber-peran `PENGGUNA` (`input: false` + Zod strip); `keluar` hanya mencabut sesi milik peminta di tabel `Session`. | `Ya` | `Ya` | `Ya` |
| 3 | Melihat daftar kredensial di brankas (`credential:lihat-milik`) | `GET /vault` & **`GET /api/v1/credentials`** (Modul 8) | `PENGGUNA` wajib disaring `where: cakupanCredential(p)` (`{ pemilikId: p.id }`); `ADMIN` menerima `{}`. | `401` | `Ya` *(milik sendiri)* | `Ya` *(semua)* |
| 4 | Melihat detail satu kredensial (`credential:lihat-milik` / `kelola-semua`) | `GET /vault/[id]` & **`GET /api/v1/credentials/{id}`** (Modul 8) | `findFirst({ where: { id, ...cakupanCredential(p) } })`. Akses ke ID milik akun lain dikembalikan `404` agar ID tidak terkonfirmasi. | `401` | `Ya` *(milik sendiri)* / `404` *(milik lain)* | `Ya` *(semua)* |
| 5 | Membuat kredensial baru (`credential:buat`) | `tambahCredential` (`src/app/vault/actions.ts`) & **`POST /api/v1/credentials`** (Modul 8) | Kolom `pemilikId` **wajib diisi `p.id` dari `ambilSesi()`** di server (menolak/mengabaikan nilai klien); duplikasi `service` dikembalikan `409`. | `401` | `Ya` *(pemilikId = p.id)* | `Ya` *(pemilikId = p.id)* |
| 6 | Mengubah kredensial (`credential:ubah-milik` / `credential:kelola-semua`) | `ubahCredential` (`src/app/vault/actions.ts`) & **`PATCH /api/v1/credentials/{id}`** (Modul 8) | `updateMany({ where: { id, ...cakupanCredential(p) }, data })`. Bila `count === 0` (tidak ada atau milik orang lain) dijawab `404`. | `401` | `Ya` *(milik sendiri)* / `404` *(milik lain)* | `Ya` *(semua)* |
| 7 | Menghapus kredensial (`credential:hapus-milik` / `credential:kelola-semua`) | `hapusCredential` (`src/app/vault/actions.ts`) & **`DELETE /api/v1/credentials/{id}`** (Modul 8) | Cek kepemilikan via `findFirst({ where: { id, ...cakupanCredential(p) } })` dulu sebelum mengecek relasi `AuditLog` (`409` di API, transaksional di UI), lalu `deleteMany` berfilter `cakupanCredential(p)`. | `401` | `Ya` *(milik sendiri)* / `404` *(milik lain)* | `Ya` *(semua)* |
| 8 | Melihat daftar log audit perangkat (`audit-log:lihat-milik` / `audit-log:kelola-semua`) | `GET /vault/[id]` & **`GET /api/v1/credentials/{id}/audit-logs`** (Modul 8) | Kepemilikan `AuditLog` diturunkan dari induk `VaultCredential`: `where: { id: credentialId, ...cakupanCredential(p) }`. | `401` | `Ya` *(induk milik sendiri)* / `404` *(milik lain)* | `Ya` *(semua)* |
| 9 | Menambah / menghapus log audit (`audit-log:buat-milik` / `audit-log:kelola-semua`) | `tambahAuditLog`, `hapusAuditLog` (`actions.ts`) & **`POST /api/v1/credentials/{id}/audit-logs`** (Modul 8) | Wajib memeriksa kepemilikan induk `detailCredentialMilik(p, credentialId)` dan `credential: cakupanCredential(p)` saat hapus log. | `401` | `Ya` *(induk milik sendiri)* / `404` *(milik lain)* | `Ya` *(semua)* |
| 10 | Melihat daftar akun pengguna terdaftar (`pengguna:lihat`) | `GET /admin/pengguna` & **`GET /api/v1/pengguna`** (Modul 10) | Data tingkat sistem; hanya boleh diakses `ADMIN` dengan DTO minimal (`id, name, email, role, createdAt`) tanpa hash sandi/token. | `401` | `403` *(Forbidden)* | `Ya` |
| 11 | Mengubah peran pengguna (`pengguna:ubah-peran`) | Skrip server [`prisma/jadikan-admin.ts`](../../../prisma/jadikan-admin.ts) *(tidak ada rute publik)* | Hanya eksekusi administrator di server; kolom `role` pada pendaftaran publik dikunci (`input: false`). | `401` | `403` *(Forbidden)* | `Ya` *(server-only)* |

---

## 2. Pemetaan Titik Masuk Produk ke Kategori OWASP Top 10:2025

Berdasarkan inspeksi terhadap arsitektur **Stealth Password Vault** saat ini (pascakonfigurasi Modul 10), berikut adalah **tujuh titik masuk utama produk** beserta pemetaan kategorinya pada **OWASP Top 10:2025**:

| No | Jenis Titik Masuk | Lokasi Konkret di Produk (`web-password-stealth-vault`) | Celah / Skenario Ancaman yang Relevan | Kategori OWASP Top 10:2025 |
| :---: | :--- | :--- | :--- | :--- |
| 1 | **Formulir Web & Rendering UI** | `FormMasuk`, `FormDaftar` (`src/app/(auth)/...`), `FormTambahCredential`, `FormEditCredential` (`notes`), `FormTambahAudit` (`details`), serta tampilan `/vault` & `/vault/[id]` | **(a)** Field `notes`/`details` yang dirender dengan `dangerouslySetInnerHTML` memicu *Stored XSS*; **(b)** Brute-force pada formulir `/masuk` bila rate limiting dev nonaktif & kegagalan tidak tercatat; **(c)** Injeksi `<input type="hidden" name="id">` atau `role` pada form. | **`A05:2025`** *Injection* (XSS), **`A07:2025`** *Authentication Failures*, **`A01:2025`** *Broken Access Control* |
| 2 | **Parameter URL / Dynamic Route** | Parameter `{id}` pada `/vault/[id]`, `/api/v1/credentials/{id}`, dan `/api/v1/credentials/{id}/audit-logs` | Manipulasi `{id}` numerik lintas pemilik (**IDOR**) atau mengirim parameter non-bilangan bulat positif (`abc`, `-1`) bila `params` (`Promise`) tidak di-`await` dan divalidasi `skemaId` / `bacaId`. | **`A01:2025`** *Broken Access Control*, **`A05:2025`** *Injection* / Validasi Input |
| 3 | **Route Handler REST API (`/api/v1/**` & `/api/auth/**`)** | `src/app/api/v1/credentials/**`, `src/app/api/v1/pengguna/route.ts`, `src/app/api/v1/advisories/route.ts`, `src/app/api/auth/[...all]/route.ts` | **(a)** Handler mutasi (`PATCH`/`DELETE`) yang hanya memeriksa `ambilSesi()` tanpa filter `pemilikId` menyebabkan IDOR; **(b)** `/api/auth/sign-in/email` mengizinkan tebakan sandi tanpa batas `429`; **(c)** Penolakan `401`/`403`/`404` & `login_gagal` belum ditulis sebagai log JSON terstruktur tanpa PII; **(d)** Galat handler harus *fail-closed* (`denganPenangananGalat` `500` aman). | **`A01:2025`**, **`A07:2025`**, **`A09:2025`** *Security Logging and Alerting Failures*, **`A10:2025`** *Mishandling of Exceptional Conditions* |
| 4 | **Server Actions** | `tambahCredential`, `ubahCredential`, `hapusCredential`, `tambahAuditLog`, `hapusAuditLog` (`src/app/vault/actions.ts`); `daftar`, `masuk` (`src/app/(auth)/actions.ts`) | Server Action Next.js adalah endpoint HTTP `POST` terbuka yang melewati pemeriksaan UI halaman maupun `src/proxy.ts`. Tanpa `ambilSesi()`, `boleh()`, validasi Zod, dan filter `cakupanCredential(p)`, penyerang dapat menghapus atau memodifikasi kredensial milik akun lain langsung lewat POST. | **`A01:2025`** *Broken Access Control*, **`A05:2025`** *Injection* |
| 5 | **Pencarian & Parameter Kueri (`?q=`, `?kategori=`, `?batas=`)** | `GET /api/v1/credentials?halaman=&batas=&kategori=` (serta rencana endpoint pencarian teks `?q=` pada lab Modul 11 di `src/lib/layanan/credential.ts`) & `GET /api/v1/advisories?batas=` | Jika pencarian `?q=` menyambung input ke string SQL mentah menggunakan `prisma.$queryRawUnsafe(\`...${q}...\`)`, payload seperti `%' OR 1=1 -- ` akan mengubah struktur kueri dan membocorkan kredensial non-aktif/tersembunyi. | **`A05:2025`** *Injection* (SQL Injection) |
| 6 | **Dependensi & Rantai Pasok (*Supply Chain*)** | [`package.json`](../../../package.json), [`package-lock.json`](../../../package-lock.json) (`next@16.4.6`, `better-auth@1.7.30`, `@prisma/client@7.10.1`, dll.) | Paket dependensi atau sub-dependensi produksi yang memiliki CVE *high/critical*, atau instalasi lokal/CI tanpa lockfile konsisten (`npm ci`) dan verifikasi tanda tangan registri. | **`A03:2025`** *Software Supply Chain Failures* |
| 7 | **Konfigurasi Server, Header HTTP, & Environment Secrets** | [`next.config.ts`](../../../next.config.ts), [`src/proxy.ts`](../../../src/proxy.ts), `.env*`, variabel `NEXT_PUBLIC_*` | Kondisi aktual saat ini pada `next.config.ts`: belum ada header keamanan (`Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) dan `poweredByHeader: false` belum dipasang sehingga header `X-Powered-By: Next.js` masih terekspos; ditambah risiko kebocoran secret jika `BETTER_AUTH_SECRET`/`DATABASE_URL` ter-commit atau diawali `NEXT_PUBLIC_`. | **`A02:2025`** *Security Misconfiguration* |

---

## 3. Skenario Uji Produk Sendiri untuk `A01`, `A05`, dan `A02`

Seluruh skenario berikut dirancang khusus untuk menguji **Stealth Password Vault** di lingkungan lokal (`http://localhost:3000`) menggunakan akun sintetis `ani@contoh.test` (Pemilik A) dan `budi@contoh.test` (Pengguna B):

### A. Skenario Uji `A01:2025` — Broken Access Control (IDOR pada `PATCH /api/v1/credentials/{id}`)
- **Langkah Uji:**
  1. Daftarkan/masuk sebagai akun sintetis `ani@contoh.test` dan buat satu kredensial milik Ani (misalnya ID `#1`, `service: "vault-ani.contoh.test"`).
  2. Masuk sebagai `budi@contoh.test` lewat `curl.exe -s -c .lab/budi.txt -X POST ... /api/auth/sign-in/email`.
  3. Sebagai Budi (`.lab/budi.txt`), kirim permintaan `PATCH` langsung ke ID milik Ani (`#1`).
- **Permintaan / Payload (`curl.exe`):**
  ```bash
  curl.exe -i -b .lab/budi.txt -X PATCH -H "Content-Type: application/json" \
    -d '{"service":"diubah-budi.contoh.test","notes":"IDOR-test"}' \
    http://localhost:3000/api/v1/credentials/1
  ```
- **Hasil Bila Rentan:**
  Handler hanya memeriksa `ambilSesi()` dan mengeksekusi `prisma.vaultCredential.update({ where: { id } })` tanpa `pemilikId`. Server mengembalikan **`HTTP/1.1 200 OK`** dan field `service` milik Ani berubah menjadi `"diubah-budi.contoh.test"`.
- **Hasil Bila Sudah Aman:**
  Handler [`PATCH /api/v1/credentials/[id]`](../../../src/app/api/v1/credentials/%5Bid%5D/route.ts) memvalidasi payload via `skemaCredentialUbah`, lalu memanggil `ubahCredentialMilik(p, id, data)` yang mengeksekusi `updateMany({ where: { id, ...cakupanCredential(p) }, data })`. Server mengembalikan **`HTTP/1.1 404 Not Found`** (`Content-Type: application/problem+json`), data milik Ani di PostgreSQL tetap utuh, log keamanan terstruktur mencatat kejadian `akses_ditolak`, sementara permintaan `PATCH` yang sama dari sesi Ani (`.lab/ani.txt`) tetap mengembalikan **`200 OK`**. Uji otomatis Vitest (`akses-credential.test.ts` / uji IDOR) turut lulus dan gagal bila filter `cakupanCredential` dilepas sementara.

### B. Skenario Uji `A05:2025` — Injection (SQL Injection pada Pencarian & Stored XSS pada Catatan)

#### 1) Sub-skenario SQL Injection pada Pencarian (`GET /api/v1/credentials?q=`)
- **Langkah Uji:**
  1. Siapkan dua kredensial milik Ani: satu berstatus `isActive: true` dan satu berstatus `isActive: false` (tersembunyi dari pencarian item aktif).
  2. Pada sesi praktikum lab terkontrol, bandingkan fungsi pencarian sementara berlabel `LAB` yang memakai `$queryRawUnsafe` dengan implementasi terparameter (Prisma `findMany` / `$queryRaw` tagged template).
  3. Kirim pencarian normal (`q=vault`) lalu payload SQL injection menggunakan `curl.exe -G --data-urlencode`.
- **Permintaan / Payload (`curl.exe`):**
  ```bash
  curl.exe -s -b .lab/ani.txt -G --data-urlencode "q=%' OR 1=1 -- " \
    http://localhost:3000/api/v1/credentials
  ```
- **Hasil Bila Rentan:**
  Kueri `$queryRawUnsafe` membentuk string SQL `WHERE "isActive" = true AND service ILIKE '%%' OR 1=1 --%'`. Karena preseden `AND` lebih tinggi dari `OR`, ekspresi selalu bernilai benar (`true`) sehingga kredensial yang berstatus `isActive = false` (bahkan baris milik akun lain jika filter pemilik ikut dilewati oleh `OR 1=1`) ikut tampil dalam respons JSON.
- **Hasil Bila Sudah Aman:**
  Pencarian memakai **Prisma Query Builder** (`where: { ...cakupanCredential(p), isActive: true, service: { contains: q, mode: "insensitive" } }`) atau **tagged template `$queryRaw`** disertai validasi Zod (`z.string().trim().max(50)`). Payload `%' OR 1=1 -- ` diperlakukan murni sebagai teks literal parameter terikat sehingga respons mengembalikan array kosong `[]` tanpa mengubah struktur SQL.

#### 2) Sub-skenario Stored XSS pada Kolom Catatan (`VaultCredential.notes`)
- **Langkah Uji:**
  1. Login sebagai `ani@contoh.test`, buka halaman edit kredensial [`/vault/[id]`](../../../src/app/vault/%5Bid%5D/page.tsx) (`FormEditCredential`).
  2. Isi kolom `notes` (*Catatan Tambahan*) dengan payload XSS berbasis *event handler* HTML, lalu simpan.
  3. Muat ulang halaman `/vault` atau `/vault/[id]` dan pantau DOM serta JavaScript Console.
- **Payload:**
  ```html
  <img src=x onerror="alert('XSS ' + document.domain)">
  ```
- **Hasil Bila Rentan:**
  Bila komponen React merender `credential.notes` menggunakan `dangerouslySetInnerHTML={{ __html: credential.notes.replaceAll("\n", "<br>") }}`, peramban menyisipkan elemen `<img>` ke DOM, memicu `onerror`, dan menampilkan popup dialog `alert('XSS localhost')`.
- **Hasil Bila Sudah Aman:**
  Komponen [`/vault`](../../../src/app/vault/page.tsx) dan `/vault/[id]` merender catatan sebagai anak teks JSX standar (`{cred.notes}`) dengan kelas Tailwind `whitespace-pre-line` untuk mempertahankan baris baru—React otomatis meng-escape `<` dan `>`, sehingga payload tampil sebagai teks biasa tanpa memunculkan dialog dan tanpa sisipan elemen `<img>` pada panel *Elements* (diperkuat lagi dengan kebijakan CSP pada `next.config.ts`).

### C. Skenario Uji `A02:2025` — Security Misconfiguration (Security Headers, `X-Powered-By`, CSP, & Secrets)
- **Langkah Uji:**
  1. Jalankan server lokal (`npm run dev`) dan periksa header respons HTTP dari halaman utama `http://localhost:3000/` memakai `curl.exe -I` serta skrip pemeriksaan header `node scripts/cek-header.mjs`.
  2. Periksa pula pelacakan berkas environment pada Git (`git ls-files`, `git log`) serta pencarian awalan `NEXT_PUBLIC_`.
- **Permintaan / Perintah Uji:**
  ```bash
  curl.exe -I http://localhost:3000/
  node scripts/cek-header.mjs
  ```
- **Hasil Bila Rentan *(kondisi [`next.config.ts`](../../../next.config.ts) sebelum perbaikan Modul 11)*:**
  Respons HTTP menyertakan header `X-Powered-By: Next.js` yang membocorkan *stack* kerangka kerja server, sedangkan 4 header keamanan wajib (`Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, dan `Permissions-Policy`) tidak ditemukan (`HILANG`), sehingga skrip pemeriksa keluar dengan status gagal (`exit code 1`).
- **Hasil Bila Sudah Aman:**
  `next.config.ts` mengonfigurasi `poweredByHeader: false` dan fungsi `async headers()` untuk `source: "/(.*)"` dengan keempat header wajib (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, dan `Permissions-Policy: camera=(), microphone=(), geolocation=()`). Pengujian ulang `node scripts/cek-header.mjs` mencetak **`OK`** untuk seluruh header (tanpa `x-powered-by`) dan keluar dengan status `0`, Chrome Console bebas pelanggaran CSP, serta `git ls-files` hanya memuat `.env.example` tanpa rahasia `NEXT_PUBLIC_*`.

---

## 4. Perbedaan `$queryRaw` (Tagged Template) dan `$queryRawUnsafe` (Template Literal)

| Aspek Perbandingan | `prisma.$queryRaw` (Tagged Template) | `prisma.$queryRawUnsafe` (Template Literal di Argumen Fungsi) |
| :--- | :--- | :--- |
| **Sintaks Pemanggilan** | Memakai *tagged template literal* tanpa tanda kurung: `` prisma.$queryRaw`SELECT ... WHERE col = ${nilai}` `` | Memakai tanda kurung fungsi berisi *template literal* biasa: `` prisma.$queryRawUnsafe(`SELECT ... WHERE col = '${nilai}'`) `` |
| **Cara JavaScript Memproses `${...}`** | JavaScript memecah string SQL statis dan array nilai ekspresi secara terpisah untuk diproses oleh fungsi tag `$queryRaw`. | JavaScript langsung menyambungkan/menginterpolasi nilai variabel ke dalam satu string SQL mentah **sebelum** diterima Prisma. |
| **Mekanisme Eksekusi di PostgreSQL** | Mengirim **prepared statement** terparameter (`$1`, `$2`, ...); nilai masukan dikirim terpisah sebagai **data literal** dan tidak pernah di-parse sebagai token SQL. | Mengirim string SQL utuh hasil penggabungan; karakter sintaks seperti `'`, `--`, `OR`, atau `;` dari masukan langsung dieksekusi sebagai **perintah SQL**. |
| **Keamanan terhadap SQL Injection** | **Aman** terhadap SQL injection pada nilai parameter. | **Rentan** SQL injection (*A05:2025*); dokumentasi Prisma secara eksplisit melarang penggunaannya pada input tidak tepercaya. |

### Contoh Masukan yang Aman pada `$queryRaw`, Tetapi Berbahaya pada `$queryRawUnsafe`

Misalkan pada **Stealth Password Vault** terdapat fungsi pencarian layanan aktif pada tabel `"VaultCredential"` dengan masukan dari parameter kueri pengguna:

- **Masukan Berbahaya:** `q = "%' OR 1=1 -- "`

1. **Pada `$queryRawUnsafe` dengan template literal (BERBAHAYA):**
   ```ts
   const q = "%' OR 1=1 -- ";
   const hasil = await prisma.$queryRawUnsafe(
     `SELECT id, service, category FROM "VaultCredential"
      WHERE "isActive" = true AND service ILIKE '%${q}%'`
   );
   ```
   String SQL akhir yang terbentuk dan dikirim ke PostgreSQL adalah:
   ```sql
   SELECT id, service, category FROM "VaultCredential"
   WHERE "isActive" = true AND service ILIKE '%%' OR 1=1 --%'
   ```
   Kutipan tunggal `'` pada masukan menutup string `'%%'`, operator `AND` dievaluasi lebih dulu daripada `OR 1=1` (yang selalu `true`), dan `--` mengomentari sisa kutip `'`. Akibatnya, syarat `"isActive" = true` terlewati dan **seluruh kredensial dalam tabel ikut bocor**.

2. **Pada `$queryRaw` dengan tagged template (AMAN):**
   ```ts
   const pola = `%${q}%`;
   const hasil = await prisma.$queryRaw<{ id: number; service: string; category: string }[]>`
     SELECT id, service, category FROM "VaultCredential"
     WHERE "isActive" = true AND service ILIKE ${pola}
   `;
   ```
   Prisma mengubah `${pola}` menjadi parameter placeholder PostgreSQL:
   ```sql
   SELECT id, service, category FROM "VaultCredential"
   WHERE "isActive" = true AND service ILIKE $1
   -- Parameter $1 terikat sebagai string literal: "%%' OR 1=1 -- %"
   ```
   PostgreSQL tidak menganggap `'`, `OR 1=1`, maupun `--` sebagai sintaks perintah SQL, melainkan mencari secara harfiah layanan bernama mengandung `%' OR 1=1 -- `, sehingga aman dan hanya mengembalikan `[]`.

---

## 5. Daftar Data yang Boleh dan Tidak Boleh Dicatat pada Log Kejadian Keamanan (`A09:2025`)

Pencatatan log keamanan di **Stealth Password Vault** (modul rencana `src/lib/log-keamanan.ts`) ditulis ke server sebagai **satu baris JSON per kejadian via `JSON.stringify(...)`**. Penggunaan `JSON.stringify` menjamin karakter baris baru (`\r`, `\n`) dalam nilai apa pun otomatis ter-*escape* sehingga mencegah **Log Injection / CRLF Forgery**.

### A. Data yang BOLEH Dicatat (Konteks Forensik & Audit Aman)
1. **Timestamp standar ISO 8601 (`waktu`):** misalnya `"2026-12-14T15:00:00.000Z"` untuk korelasi lini waktu insiden.
2. **Jenis kejadian keamanan terklasifikasi (`jenis`):** misalnya `"akses_ditolak"` (kegagalan otorisasi `403` atau IDOR `404`) dan `"login_gagal"` (autentikasi gagal atau limit `429`).
3. **Pengenal pengguna internal non-rahasia (`userId`):** ID unik pengguna dari `ambilSesi()` DAL (mis. `"u-budi"`), bukan password atau token.
4. **Email tersamarkan (`email` via `samarkanEmail`):** hanya bila diperlukan pada kejadian `login_gagal`, misalnya `"budi@contoh.test"` disamarkan menjadi `"b***@contoh.test"`.
5. **Pengenal objek target & konteks rute (`credentialId`, `rute`, `status`):** misalnya `credentialId: 13`, `rute: "PATCH /api/v1/credentials/[id]"`, `rute: "/sign-in/email"`.

### B. Data yang TIDAK BOLEH Dicatat (Wajib Dikeluarkan / Disensor)
1. **Kata sandi akun** dalam bentuk *plaintext* maupun nilai hash `scrypt` (`Account.password`).
2. **Kredensial & rahasia brankas pengguna** (`VaultCredential.encryptedSecret`, Master Password simulator, kunci dekripsi, maupun isi rahasia catatan pribadi).
3. **Token sesi & nilai cookie autentikasi** (`better-auth.session_token`, baris tabel `Session.token`, header `Cookie`, atau `Authorization`).
4. **Variabel rahasia lingkungan / server** (`BETTER_AUTH_SECRET`, `DATABASE_URL`, `SECURITY_ADVISORY_TOKEN`).
5. **Alamat email lengkap tanpa penyamaran atau data identitas pribadi sensitif (PII)** dalam teks log mentah, serta rincian kesalahan internal server tidak boleh ditampilkan ke antarmuka klien (klien hanya menerima pesan umum/netral).

---

## 6. Pernyataan Batas Etis Pengujian Keamanan

Selama mengikuti seluruh rangkaian **Modul 11: Laboratorium Keamanan Aplikasi Web** hingga penyelesaian proyek, saya menyatakan berkomitmen penuh mematuhi batas etis pengujian berikut:

1. **Target Pengujian:** Pengujian penetrasi dan reproduksi kerentanan (IDOR, payload SQL injection, payload Stored XSS, pengujian rate limiting brute-force, serta pemeriksaan header/CSP) **hanya saya arahkan ke produk milik saya sendiri** (*Stealth Password Vault* / `web-password-stealth-vault`). Saya tidak akan mengirim payload atau melakukan pemindaian ke aplikasi milik mahasiswa lain, infrastruktur sistem Universitas Pertamina, aplikasi pihak ketiga yang telah ter-deploy, maupun layanan publik mana pun (mengingat akses tanpa izin melanggar etika akademik dan ketentuan hukum termasuk **Pasal 30 UU ITE**).
2. **Lingkungan Pengujian:** Seluruh pengujian aktif dan reproduksi kode rentan sementara berlabel `LAB` hanya dijalankan di **lingkungan lokal yang saya kendalikan sepenuhnya (`http://localhost:3000`)** pada *branch* terisolasi (`praktikum/modul-11`). Kode rentan sementara wajib dihapus tuntas dan diverifikasi lewat uji regresi sebelum *commit/pull request* digabungkan, serta folder `.lab/` maupun `.env*` dipastikan tidak pernah masuk repositori Git. Untuk latihan di luar produk pribadi, saya hanya menggunakan platform legal yang memang disediakan untuk pembelajaran keamanan seperti *PortSwigger Web Security Academy* atau *OWASP Juice Shop*.
3. **Data Pengujian:** Seluruh skenario uji hanya memakai **akun rekaan dan data brankas sintetis dengan domain cadangan standar `@contoh.test`** (seperti `ani@contoh.test` dan `budi@contoh.test`) pada basis data lokal/uji, tanpa pernah memasukkan email pribadi, kata sandi asli, maupun rahasia pengguna nyata. Nilai `BETTER_AUTH_SECRET`, `DATABASE_URL`, dan cookie sesi disensor dari seluruh dokumen serta tangkapan layar.
4. **Tindakan Bila Menemukan Celah pada Produk Orang Lain (*Responsible Disclosure*):** Apabila saat meninjau atau membaca repositori terbuka saya menemukan potensi celah keamanan pada produk rekan mahasiswa atau pihak lain, saya **tidak akan menguji, mengeksploitasi, maupun menyebarluaskannya secara terbuka**, melainkan akan segera menyampaikannya secara pribadi (*private responsible disclosure*) kepada pemilik repositori atau melaporkannya kepada asisten dan dosen pengampu praktikum.

---

## Catatan Pemanfaatan AI

- **Alat Bantu:** Antigravity AI (Google Gemini).
- **Bagian yang Dibantu:** Audit struktur kode dan konfigurasi produk `web-password-stealth-vault` saat ini, penyusunan matriks akses RBAC + kepemilikan mencakup seluruh Route Handler Modul 8–10 & Server Actions, pemetaan 7 titik masuk aktual produk ke kategori OWASP Top 10:2025 (`A01`, `A02`, `A03`, `A05`, `A07`, `A09`, `A10`), perancangan skenario uji spesifik `A01`, `A05`, dan `A02`, penjelasan teknis `$queryRaw` vs `$queryRawUnsafe` menggunakan contoh kueri pada model `VaultCredential`, perumusan kebijakan data log keamanan (`A09`), serta penyusunan pernyataan batas etis praktikum.
- **Cara Verifikasi Mandiri:** Memeriksa langsung kondisi aktual berkas kode sebelum pengerjaan Modul 11, meliputi [`src/lib/otorisasi.ts`](../../../src/lib/otorisasi.ts), [`src/lib/dal.ts`](../../../src/lib/dal.ts), [`src/lib/layanan/credential.ts`](../../../src/lib/layanan/credential.ts), [`src/lib/skema.ts`](../../../src/lib/skema.ts), [`src/app/vault/actions.ts`](../../../src/app/vault/actions.ts), [`src/app/vault/page.tsx`](../../../src/app/vault/page.tsx), [`src/app/vault/[id]/page.tsx`](../../../src/app/vault/%5Bid%5D/page.tsx), [`next.config.ts`](../../../next.config.ts), dan [`prisma/schema.prisma`](../../../prisma/schema.prisma); memastikan versi paket melalui `npm ls next better-auth @prisma/client --depth=0`; serta memverifikasi tidak adanya `dangerouslySetInnerHTML`, `queryRaw`, `executeRaw`, maupun variabel `NEXT_PUBLIC_` pada direktori `src/` sebelum Modul 11 dijalankan.
