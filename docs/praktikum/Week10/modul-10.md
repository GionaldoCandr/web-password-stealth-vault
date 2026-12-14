# Dokumen Teknis Modul 10 — Autentikasi dan Otorisasi

**Nama/NIM:** Gionaldo Chandrawansah / 105224031  
**Mata Kuliah:** Praktikum Pengembangan Aplikasi Web (052356) · 1 SKS · Semester 5  
**Dosen Pengampu:** Muhammad Fakhrul Safitra, S.Kom., M.Kom.  
**Repositori:** [https://github.com/GionaldoCandr/web-password-stealth-vault](https://github.com/GionaldoCandr/web-password-stealth-vault)  
**Pustaka:** `better-auth@1.7.30`  
**Produk Terapan:** Stealth Password Vault (`web-password-stealth-vault`)

---

## 1. Rancangan Autentikasi

### A. Metode Masuk, Strategi Sesi, Masa Berlaku, dan Atribut Cookie Sesi
Autentikasi produk diimplementasikan melalui [`src/lib/auth.ts`](../../../src/lib/auth.ts) dan Route Handler catch-all [`src/app/api/auth/[...all]/route.ts`](../../../src/app/api/auth/%5B...all%5D/route.ts) yang dipadukan dengan Server Actions pada [`src/app/(auth)/actions.ts`](../../../src/app/(auth)/actions.ts) serta antarmuka [`/masuk`](../../../src/app/(auth)/masuk/page.tsx), [`/daftar`](../../../src/app/(auth)/daftar/page.tsx), dan [`TombolKeluar`](../../../src/components/TombolKeluar.tsx):

- **Metode Masuk:** `emailAndPassword` (*Email* dan *Kata Sandi*). Saat gagal masuk (baik karena validasi Zod maupun kesalahan kredensial di Better Auth), Server Action `masuk()` selalu mengembalikan pesan netral **"Email atau kata sandi salah."** agar penyerang tidak dapat melakukan enumerasi email terdaftar.
- **Strategi Sesi:** Sesi dikelola secara *stateful* di basis data PostgreSQL pada model `Session` (tabel `session`) melalui `prismaAdapter(prisma, { provider: "postgresql" })`, sehingga sesi dapat dicabut seketika dari server dengan menghapus baris sesi. Plugin `nextCookies()` dipasang di posisi terakhir konfigurasi `plugins` agar Server Action `signInEmail`, `signUpEmail`, dan `signOut` dapat menulis serta menghapus cookie sesi Next.js.
- **Masa Berlaku & Atribut Cookie:** Cookie `better-auth.session_token` dikonfigurasi dengan atribut **`HttpOnly`**, **`SameSite=Lax`**, **`Path=/`**, serta **`Max-Age=604800` (7 hari)** (dan atribut `Secure` aktif otomatis di produksi HTTPS). Pengamatan langsung pada respons *sign-up* dan tabel PostgreSQL `session` membuktikan TTL sesi adalah tepat **7 hari**.

> **[TANDA BUKTI SS #1 — MANUAL]:** ![bukti kuki](image.png)

### B. Algoritma Hash Kata Sandi dan Batas Panjang Kata Sandi
- **Algoritma Hash:** Better Auth secara bawaan menggunakan fungsi derivasi kunci/hash lambat **`scrypt` dengan salt acak unik per pengguna** (`<32-char_hex_salt>:<128-char_hex_hash>`, panjang string hash tersimpan **161 karakter** pada tabel `account.password`). Aplikasi tidak menulis algoritma hashing sendiri maupun memakai MD5/SHA-256.
- **Batas Panjang Kata Sandi:** Minimum **8 karakter** dan maksimum **128 karakter**, ditegakkan konsisten di dua lapis: konfigurasi server `emailAndPassword` (`minPasswordLength: 8`, `maxPasswordLength: 128`) pada `src/lib/auth.ts` dan skema Zod `SkemaDaftar` pada `src/app/(auth)/actions.ts`.

### C. Pembuatan Akun `ADMIN` dan Pengamanan Kolom `role`
- **Cara Akun `ADMIN` Dibuat:** Akun `ADMIN` tidak dapat dibuat melalui endpoint atau formulir registrasi publik. Peningkatan hak akses dilakukan secara eksplisit oleh pengelola server melalui skrip CLI [`prisma/jadikan-admin.ts`](../../../prisma/jadikan-admin.ts):
  ```bash
  npx tsx prisma/jadikan-admin.ts <email-admin>
  ```
- **Alasan `role` Tidak Dapat Diisi dari Input:** Pada `src/lib/auth.ts`, `user.additionalFields.role` disetel dengan **`defaultValue: "PENGGUNA"`** dan **`input: false`** sehingga permintaan HTTP langsung ke `POST /api/auth/sign-up/email` yang menyisipkan `"role": "ADMIN"` akan diabaikan/tetap tersimpan sebagai `"PENGGUNA"`. Selain itu, `SkemaDaftar` di `actions.ts` membuang properti asing via Zod dan Data Access Layer (`src/lib/dal.ts`) memetakan nilai peran tak dikenal menjadi `"PENGGUNA"`.

---

## 2. Matriks Akses

Matriks akses RBAC ditulis sebagai konstanta data bertipe ketat pada [`src/lib/otorisasi.ts`](../../../src/lib/otorisasi.ts) dengan prinsip ***deny by default*** dan ***least privilege***, serta disalin juga ke [`docs/keamanan.md`](../../keamanan.md).

### A. Tabel Izin `resource:aksi` &times; Subjek Akses

| No | Izin (`resource:aksi`) | Cakupan Fitur / Endpoint Produk | Tamu | `PENGGUNA` | `ADMIN` |
| :---: | :--- | :--- | :---: | :---: | :---: |
| 1 | `katalog:lihat` | Halaman `/katalog` dan endpoint publik `GET /api/v1/advisories` | `Ya` | `Ya` | `Ya` |
| 2 | `credential:lihat-milik` | Halaman `/vault`, `/vault/[id]`, `GET /api/v1/credentials`, `GET /api/v1/credentials/{id}` | `401` | `Ya` | `Ya` |
| 3 | `credential:buat` | Server Action `tambahCredential` & `POST /api/v1/credentials` (`pemilikId` dari sesi) | `401` | `Ya` | `Ya` |
| 4 | `credential:ubah-milik` | Server Action `ubahCredential` & `PATCH /api/v1/credentials/{id}` | `401` | `Ya` | `Ya` |
| 5 | `credential:hapus-milik` | Server Action `hapusCredential` & `DELETE /api/v1/credentials/{id}` | `401` | `Ya` | `Ya` |
| 6 | `credential:kelola-semua` | Mengakses/memutasi `VaultCredential` milik pengguna lain (atau entri tanpa `pemilikId`) | `401` | `404` | `Ya` |
| 7 | `audit-log:lihat-milik` | `GET /api/v1/credentials/{id}/audit-logs` untuk kredensial milik sendiri | `401` | `Ya` | `Ya` |
| 8 | `audit-log:buat-milik` | `tambahAuditLog`, `hapusAuditLog`, `POST /api/v1/credentials/{id}/audit-logs` | `401` | `Ya` | `Ya` |
| 9 | `audit-log:kelola-semua` | Mengakses/memutasi `AuditLog` pada kredensial milik pengguna lain | `401` | `404` | `Ya` |
| 10 | `pengguna:lihat` | Halaman `/admin/pengguna` & `GET /api/v1/pengguna` (DTO minimal) | `401` | `403` | `Ya` |
| 11 | `pengguna:ubah-peran` | Pengubahan peran akun pengguna di server (`jadikan-admin` / kontrol admin) | `401` | `403` | `Ya` |

### B. Aturan Kepemilikan Objek dan Kode Status Penolakan
- **Kolom Pemilik (`prisma/schema.prisma`):** Model `VaultCredential` memiliki kolom `pemilikId String?` dengan relasi `pemilik User? @relation(fields: [pemilikId], references: [id], onDelete: Cascade)` dan indeks `@@index([pemilikId])`. Data anak `AuditLog` mewarisi aturan kepemilikan melalui relasi `credential`.
- **Pembatas Kueri (`cakupanCredential(p)`):** Pada [`src/lib/otorisasi.ts`](../../../src/lib/otorisasi.ts), peran `PENGGUNA` selalu menerima filter `{ pemilikId: p.id }`, sedangkan `ADMIN` (pemilik izin `credential:kelola-semua`) menerima `{}`.
- **Kode Status Penolakan:**
  - **`401 Unauthorized`:** Belum ada sesi valid (`ambilSesi() === null`).
  - **`403 Forbidden`:** Pengguna terautentikasi, tetapi `boleh(p, izin)` mengembalikan `false` (mis. `PENGGUNA` memanggil `GET /api/v1/pengguna`).
  - **`404 Not Found`:** Objek tidak ditemukan **atau berada di luar cakupan `pemilikId`** (akses oleh pengguna lain ditolak dengan `404` agar keberadaan ID target tidak terkonfirmasi; termasuk pada `DELETE` sebelum mengecek `AuditLog` agar tidak membocorkan `409 Conflict` milik akun lain).

---

## 3. Penegakan di Server

### A. Daftar Pintu Masuk dan Penegakan Keamanan

| Pintu Masuk (Halaman / Action / Endpoint) | Berkas Implementasi | Pemeriksaan Sesi (DAL) | Pemeriksaan Izin (RBAC) | Filter Kepemilikan (`pemilikId`) |
| :--- | :--- | :--- | :--- | :--- |
| Halaman `/vault` & `/vault/[id]` | `src/app/vault/page.tsx`, `src/app/vault/[id]/page.tsx` | `await sesiWajib()` (redirect `/masuk`) | Cakupan per peran via `cakupanCredential(p)` | `daftarCredentialVault(p)` / `detailCredentialLengkapMilik(p, id)` (`notFound()` bila `null`) |
| Halaman `/admin/pengguna` | `src/app/admin/pengguna/page.tsx` | `await sesiWajib()` | `boleh(p, "pengguna:lihat")` (tampil pesan 403) | `ADMIN` melihat DTO ringkas tanpa sandi |
| Server Action `tambahCredential` | `src/app/vault/actions.ts` | `await ambilSesi()` | `boleh(p, "credential:buat")` | Mengisi `pemilikId: p.id` hanya dari sesi |
| Server Action `ubahCredential` | `src/app/vault/actions.ts` | `await ambilSesi()` | `updateMany` + `cakupanCredential(p)` | Hanya memutasi baris milik `p` |
| Server Action `hapusCredential` | `src/app/vault/actions.ts` | `await ambilSesi()` | `hapusCredentialTransaksionalMilik(p, id)` | Transaksi atomik terfilter `cakupanCredential(p)` |
| Server Action `tambahAuditLog` & `hapusAuditLog` | `src/app/vault/actions.ts` | `await ambilSesi()` | `boleh(p, "audit-log:buat-milik")` | Cek `detailCredentialMilik(p, credentialId)` & `credential: cakupanCredential(p)` |
| `GET / POST /api/v1/credentials` | `src/app/api/v1/credentials/route.ts` | `ambilSesi()` &rarr; `401` | `POST`: `boleh(p, "credential:buat")` &rarr; `403` | `daftarCredentialPaginasi(p)` & `buatCredentialMilik(p)` (`pemilikId: p.id`) |
| `GET / PATCH / DELETE /api/v1/credentials/{id}` | `src/app/api/v1/credentials/[id]/route.ts` | `ambilSesi()` &rarr; `401` | Filter peran & cakupan via `cakupanCredential(p)` | `404` bila milik orang lain; `409` hanya bila milik sesi & ada `AuditLog` |
| `GET / POST /api/v1/credentials/{id}/audit-logs` | `src/app/api/v1/credentials/[id]/audit-logs/route.ts` | `ambilSesi()` &rarr; `401` | `POST`: `boleh(p, "audit-log:buat-milik")` &rarr; `403` | Cek induk via `detailCredentialMilik(p, id)` &rarr; `404` |
| `GET /api/v1/pengguna` | `src/app/api/v1/pengguna/route.ts` | `ambilSesi()` &rarr; `401` | `boleh(p, "pengguna:lihat")` &rarr; `403` | DTO `User` minimal (`id, name, email, role, createdAt`) |

### B. Peran `src/proxy.ts` dan Hasil Uji Cookie Palsu
- Karena proyek menggunakan konvensi direktori `src/app/`, Next.js 16 memuat Proxy pada [`src/proxy.ts`](../../../src/proxy.ts) (`ƒ Proxy (Middleware)` pada log build) dengan `matcher: ["/vault/:path*", "/admin/:path*"]` (tidak mencakup `/masuk`, `/daftar`, maupun `/api/auth`).
- **`src/proxy.ts` hanya melakukan pemeriksaan optimistik** dengan `getSessionCookie(request)` untuk pengalihan cepat UX. Mengingat fungsi tersebut hanya memeriksa ada/tidaknya nama cookie (serta pelajaran dari kasus `CVE-2025-29927` di mana header internal dapat mem-bypass middleware), pengamanan sebenarnya ditegakkan di [`src/lib/dal.ts`](../../../src/lib/dal.ts) (`ambilSesi()`, `sesiWajib()`), Server Actions, dan Route Handlers.

**Hasil Verifikasi Cookie Palsu (`next start`):**
```text
GET /vault tanpa cookie -> status: 307 location: /masuk
GET /vault dengan cookie palsu (Cookie: better-auth.session_token=palsu)
  -> status: 200 streamContainsRedirectToMasuk: true leaksVaultData: false
```
*Penjelasan pengamatan:* Tanpa cookie, `proxy.ts` langsung mengembalikan HTTP `307` ke `/masuk`. Saat cookie palsu disisipkan, `proxy.ts` meloloskan permintaan karena cookie ada, namun komponen di balik batas `<Suspense>` tetap memanggil `sesiWajib()` (`auth.api.getSession()` terhadap database), membuang eksekusi sebelum kueri brankas dijalankan (`leaksVaultData: false`), dan menyisipkan payload `NEXT_REDIRECT;/masuk` agar peramban tetap dialihkan ke `/masuk`.

> **[TANDA BUKTI SS #2 — MANUAL]:** T![AKSESTIDAKSAH](image-1.png)*

---

## 4. Bukti Uji Akses Tidak Sah

### A. Tabel Skenario Uji Kontrol Akses & IDOR (Vitest — 26 Kasus Modul 10)

| No | Skenario & Subjek / Peran | Permintaan / Aksi Target | Harapan | Aktual (`npm run test:run`) |
| :---: | :--- | :--- | :---: | :---: |
| 1 | Tamu (`null`) | `DELETE /api/v1/credentials/{id}` | `401` & data utuh | `401` (sisa 1) — **LULUS** |
| 2 | `PENGGUNA` B (IDOR atas milik A) | `DELETE /api/v1/credentials/{id}` | `404` & data utuh | `404` (sisa 1) — **LULUS** |
| 3 | `PENGGUNA` A (Pemilik) | `DELETE /api/v1/credentials/{id}` | `204` (terhapus) | `204` (sisa 0) — **LULUS** |
| 4 | `ADMIN` (Lintas pemilik) | `DELETE /api/v1/credentials/{id}` | `204` (terhapus) | `204` (sisa 0) — **LULUS** |
| 5 | Tamu (`null`) | `GET /api/v1/credentials/{id}` | `401` | `401` — **LULUS** |
| 6 | `PENGGUNA` B (IDOR) | `GET /api/v1/credentials/{id}` | `404` | `404` — **LULUS** |
| 7 | `PENGGUNA` A (Pemilik) | `GET /api/v1/credentials/{id}` | `200` | `200` — **LULUS** |
| 8 | `ADMIN` | `GET /api/v1/credentials/{id}` | `200` | `200` — **LULUS** |
| 9 | Tamu (`null`) | `PATCH /api/v1/credentials/{id}` | `401` (`isActive` tetap `true`) | `401` — **LULUS** |
| 10 | `PENGGUNA` B (IDOR) | `PATCH /api/v1/credentials/{id}` | `404` (`isActive` tetap `true`) | `404` — **LULUS** |
| 11 | `PENGGUNA` A (Pemilik) | `PATCH /api/v1/credentials/{id}` | `200` (`isActive` jadi `false`) | `200` — **LULUS** |
| 12 | `ADMIN` | `PATCH /api/v1/credentials/{id}` | `200` (`isActive` jadi `false`) | `200` — **LULUS** |
| 13 | Tamu (`null`) | `GET /api/v1/credentials/{id}/audit-logs` | `401` | `401` — **LULUS** |
| 14 | `PENGGUNA` B (IDOR) | `GET /api/v1/credentials/{id}/audit-logs` | `404` | `404` — **LULUS** |
| 15 | `PENGGUNA` A (Pemilik) | `GET /api/v1/credentials/{id}/audit-logs` | `200` | `200` — **LULUS** |
| 16 | `PENGGUNA` B (IDOR tulis audit) | `POST /api/v1/credentials/{id}/audit-logs` | `404` & 0 log baru | `404` (0 log) — **LULUS** |
| 17 | Tamu (`null`) | `GET /api/v1/pengguna` | `401` | `401` — **LULUS** |
| 18 | `PENGGUNA` A (Bukan admin) | `GET /api/v1/pengguna` | `403` | `403` — **LULUS** |
| 19 | `ADMIN` | `GET /api/v1/pengguna` | `200` (tanpa field `password`) | `200` — **LULUS** |
| 20 | Tamu (`null`) *(Server Action langsung)* | `hapusCredential({}, fd)` | `"Silakan masuk terlebih dahulu."` (sisa 1) | Sesuai — **LULUS** |
| 21 | `PENGGUNA` B (IDOR) *(Server Action)* | `hapusCredential({}, fd)` | `"Kredensial tidak ditemukan."` (sisa 1) | Sesuai — **LULUS** |
| 22 | `PENGGUNA` A *(Server Action)* | `hapusCredential({}, fd)` | `"Kredensial dihapus."` (sisa 0) | Sesuai — **LULUS** |
| 23 | `ADMIN` *(Server Action)* | `hapusCredential({}, fd)` | `"Kredensial dihapus."` (sisa 0) | Sesuai — **LULUS** |
| 24 | `PENGGUNA` B (IDOR ubah) *(Action)* | `ubahCredential(id, {}, fd)` | `"Kredensial tidak ditemukan."` & `service` utuh | Sesuai — **LULUS** |
| 25 | Tamu & injeksi `pemilikId=uji-b` *(Action)* | `tambahCredential({}, fd)` | Tamu ditolak; `A` memaksa `pemilikId === A.id` | Sesuai — **LULUS** |
| 26 | `PENGGUNA` B (IDOR tulis audit) *(Action)* | `tambahAuditLog(id, {}, fd)` | `"Kredensial induk tidak ditemukan."` (0 log) | Sesuai — **LULUS** |

### B. Keluaran `npx vitest run --silent` (Seluruh 7 Berkas / 55 Uji Lulus)
```text
 RUN  v5.1.2 C:/GIOIG/Root-Pass-Project/web-password-stealth-vault

 ✓ tests/api/akses-credential.test.ts (19 tests) 992ms
   ✓ Kontrol akses DELETE /api/v1/credentials/{id} (4)
     ✓ tanpa sesi menghasilkan 401 588ms
 ✓ tests/api/audit-logs.test.ts (5 tests) 665ms
   ✓ /api/v1/credentials/{id}/audit-logs (5)
     ✓ GET 200 mengambil daftar log audit milik kredensial yang ada 411ms
 ✓ tests/api/credentials-id.test.ts (8 tests) 733ms
   ✓ /api/v1/credentials/{id} (8)
     ✓ GET 200 untuk kredensial yang ada 449ms
 ✓ tests/aksi/akses-vault-actions.test.ts (7 tests) 552ms
   ✓ Server Action hapusCredential dipanggil langsung (bypass UI & proxy) (4)
     ✓ tanpa sesi ditolak dan data utuh 385ms
 ✓ tests/api/credentials.test.ts (8 tests) 623ms
   ✓ GET dan POST /api/v1/credentials (8)
     ✓ GET 200 mengembalikan daftar kredensial dan metadata paginasi 438ms
 ✓ tests/eksternal/advisory.test.ts (5 tests) 86ms
 ✓ tests/api/advisories.test.ts (3 tests) 56ms

 Test Files  7 passed (7)
      Tests  55 passed (55)
   Start at  16:10:17
   Duration  11.34s (import 50%, tests 44%, transform 4%, worker 2%)
```
*(Seluruh `npx tsc --noEmit`, `npm run lint` [0 errors], `npm run build`, dan `npx @redocly/cli lint docs/api/openapi.yaml` juga lulus bersih setelah suntingan akhir; isi basis data pengembangan `produk` tetap terjaga utuh dengan 6 kredensial demo.)*

### C. Keluaran Uji Regresi IDOR (Saat `cakupanCredential` Dilepas Sementara)
Ketika fungsi `cakupanCredential` pada [`src/lib/otorisasi.ts`](../../../src/lib/otorisasi.ts) diubah sementara menjadi `return {};`, seluruh **8 skenario uji IDOR** pada `akses-credential.test.ts` dan `akses-vault-actions.test.ts` langsung gagal (*fail*):
```text
 ❯ tests/api/akses-credential.test.ts (19 tests | 5 failed) 947ms
     × pengguna lain (IDOR) menghasilkan 404 40ms
     × GET pengguna lain (IDOR) menghasilkan 404 18ms
     × PATCH pengguna lain (IDOR) menghasilkan 404 25ms
     × GET audit-logs pengguna lain (IDOR) menghasilkan 404 27ms
     × POST audit-logs oleh pengguna lain (IDOR) ditolak 404 dan tidak menyimpan log 34ms
 ❯ tests/aksi/akses-vault-actions.test.ts (7 tests | 3 failed) 591ms
     × pengguna lain B (IDOR) ditolak 404 semantik dan data utuh 42ms
     × ubahCredential oleh pengguna lain B (IDOR) ditolak dan field asli A tetap aman 43ms
     × tambahAuditLog oleh pengguna lain B ke kredensial milik A ditolak 32ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 8 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  tests/aksi/akses-vault-actions.test.ts > ... > pengguna lain B (IDOR) ditolak 404 semantik dan data utuh
AssertionError: expected 'Kredensial dihapus.' to be 'Kredensial tidak ditemukan.'

 FAIL  tests/api/akses-credential.test.ts > Kontrol akses DELETE /api/v1/credentials/{id} > pengguna lain (IDOR) menghasilkan 404
AssertionError: expected 204 to be 404 // Object.is equality

 Test Files  2 failed (2)
      Tests  8 failed | 18 passed (26)
```
Setelah `cakupanCredential` dikembalikan ke `boleh(p, "credential:kelola-semua") ? {} : { pemilikId: p.id }`, seluruh **7 test files / 55 tests** kembali lulus 100%.

### D. Keluaran `curl.exe -i` (`401`, `403`, `200`) dan Hasil Uji Injeksi `role=ADMIN`

#### 1. Uji Injeksi Peran (`role="ADMIN"` ke endpoint sign-up)
```http
$ curl.exe -i -sS -X POST "http://localhost:3000/api/auth/sign-up/email" ^
  -H "Content-Type: application/json" -H "Origin: http://localhost:3000" ^
  -d '{"name":"Penyusup","email":"penyusup@contoh.test","password":"rahasia-uji-123","role":"ADMIN"}'
HTTP/1.1 200 OK
content-type: application/json
set-cookie: better-auth.session_token=<nilai-disensor>; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax

{"token":"<token-disensor>","user":{"name":"Penyusup","email":"penyusup@contoh.test","emailVerified":false,"image":null,"createdAt":"2026-12-11T09:10:41.263Z","updatedAt":"2026-12-11T09:10:41.263Z","role":"PENGGUNA","id":"A3Tnt26pwqfgDV97u1g1cNmWwtFQQ6Pb"}}
```
Verifikasi PostgreSQL (`SELECT email, role FROM "user" WHERE email = 'penyusup@contoh.test'`): **`{ email: 'penyusup@contoh.test', role: 'PENGGUNA' }`** (`role=ADMIN` berhasil ditolak oleh `input: false`).

#### 2. Uji `GET /api/v1/pengguna` untuk Tamu (`401`), `PENGGUNA` (`403`), dan `ADMIN` (`200`)
```http
# 1) Tanpa sesi (401 Unauthorized)
$ curl.exe -i -sS "http://localhost:3000/api/v1/pengguna"
HTTP/1.1 401 Unauthorized
content-type: application/problem+json

{"type":"about:blank","title":"Unauthorized","status":401,"detail":"Silakan masuk terlebih dahulu."}

# 2) Sesi PENGGUNA A (403 Forbidden)
$ curl.exe -i -sS "http://localhost:3000/api/v1/pengguna" -H "Cookie: better-auth.session_token=<nilai-disensor>"
HTTP/1.1 403 Forbidden
content-type: application/problem+json

{"type":"about:blank","title":"Forbidden","status":403,"detail":"Peran Anda tidak memiliki izin ini."}

# 3) Sesi ADMIN (200 OK — DTO minimal tanpa kolom sandi maupun token sesi)
$ curl.exe -i -sS "http://localhost:3000/api/v1/pengguna" -H "Cookie: better-auth.session_token=<nilai-disensor>"
HTTP/1.1 200 OK
content-type: application/json

{"data":[{"id":"okgtPt1BIaLCEXqa5WJnpj7Ogh60vGq2","name":"Pengguna A","email":"a@contoh.test","role":"PENGGUNA","createdAt":"2026-12-11T09:10:35.695Z"},{"id":"R5DrTmcO7pykzVNFeBWmDJ8c6UikZ1Ti","name":"Admin Uji","email":"admin@contoh.test","role":"ADMIN","createdAt":"2026-12-11T09:10:35.915Z"},{"id":"A3Tnt26pwqfgDV97u1g1cNmWwtFQQ6Pb","name":"Penyusup","email":"penyusup@contoh.test","role":"PENGGUNA","createdAt":"2026-12-11T09:10:41.263Z"}]}
```
*(Seluruh akun uji `@contoh.test` dan token cookie dibersihkan sesudah verifikasi.)*

> **[TANDA BUKTI SS #3 — MANUAL]:** Jika diperlukan tangkapan layar terminal atau koleksi Bruno/Postman untuk `npx vitest run`, uji regresi IDOR, atau hasil `curl` `401`/`403`/`200`, simpan gambar ke `docs/praktikum/Week10/ss-uji-otorisasi.png` dan ubah baris ini menjadi `![Bukti Pengujian Otorisasi](ss-uji-otorisasi.png)`.

---

## 5. Keputusan Teknis

1. **Pilihan `better-auth@1.7.30` vs Auth.js v5 (`next-auth@beta`) & Konsekuensinya bagi Produk:**
   - Memilih **Better Auth `1.7.30`** sesuai kematangan rilis stabil `1.x` dan konsolidasi ekosistem Auth.js di bawah tim Better Auth sejak September 2025.
   - Konsekuensi arsitektural bagi **Stealth Password Vault**: skema PostgreSQL bertambah 4 tabel inti (`user` dengan kolom `role`, `session`, `account`, `verification`) plus relasi opsional `VaultCredential.pemilikId` (`onDelete: Cascade`). Penggunaan sesi *stateful* di tabel `session` menjamin pencabutan akses instan bila perangkat klien disusupi atau peran diturunkan, sementara hash **`scrypt`** bawaan mengamankan kredensial akun tanpa implementasi kriptografi ad-hoc.
2. **Pemilihan `404 Not Found` vs `403 Forbidden` untuk Objek Milik Pengguna Lain:**
   - Pada endpoint berbasis objek (`/api/v1/credentials/{id}` dan `/api/v1/credentials/{id}/audit-logs`), permintaan dari pengguna terautentikasi terhadap objek milik pengguna lain dijawab **`404 Not Found`** (bukan `403`, maupun `409` pada `DELETE` sebelum mengecek kepemilikan).
   - Alasannya: mengembalikan `403` atau `409` akan memberi tahu penyerang bahwa `id` numerik tersebut memang ada di dalam brankas pengguna lain (*existence disclosure / oracle enumeration*), yang bertentangan dengan OWASP Top 10:2025 A01 (*Broken Access Control*). Sebaliknya, `403 Forbidden` hanya dikembalikan untuk penolakan berbasis peran pada endpoint tingkat fungsi/sistem seperti `GET /api/v1/pengguna`.
3. **Pemisahan `src/proxy.ts` Optimistik dan Data Access Layer (`src/lib/dal.ts`):**
   - Next.js 16 dengan struktur `src/app/` mewajibkan konvensi `src/proxy.ts`. Karena `getSessionCookie()` hanya memeriksa keberadaan nama cookie dan lapisan proxy historisnya berisiko dilewati (`CVE-2025-29927`), pemeriksaan sejati dikunci di server (`src/lib/dal.ts`, setiap Server Action, setiap Route Handler, dan filter `where` Prisma).

---

## 6. Kendala dan Penyelesaian

| No | Kendala yang Ditemui | Penyebab Teknis | Penyelesaian |
| :---: | :--- | :--- | :--- |
| 1 | `prisma migrate dev` mendeteksi *drift* pada database `produk` | Tabel v0.2 pada `produk` sebelumnya dibuat tanpa menandai riwayat migrasi `20261016140000_init` pada tabel `_prisma_migrations`. | Menjalankan `npx prisma migrate resolve --applied 20261016140000_init`, lalu mengeksekusi `npx prisma migrate dev --name auth-dan-pemilik`, `npx prisma generate`, dan `npm run db:test` secara non-destruktif. |
| 2 | `denganPenangananGalat` mencetak `[API 500]` saat `next build` pada `/api/v1/pengguna` | Saat `cacheComponents: true` aktif, probe prerender melempar sinyal internal `digest: "HANGING_PROMISE_REJECTION"` dari `headers()`, dan blok `catch` pada pembungkus sempat menelannya. | Menambahkan pengecekan eksplisit pada `src/lib/api/problem.ts` untuk meneruskan ulang galat ber-`digest === "HANGING_PROMISE_REJECTION"`, sehingga build bersih tanpa log palsu `500`. |
| 3 | Penempatan berkas `proxy.ts` di proyek berstruktur `src/` | Next.js 16 mencari konvensi Proxy di direktori induk `appDir`, yaitu `src/proxy.ts`, bukan root proyek. | Menempatkan berkas pada `src/proxy.ts`, dan memverifikasi baris `ƒ Proxy (Middleware)` muncul pada hasil `npm run build`. |
| 4 | Uji cookie palsu pada `/vault` mengembalikan HTTP header `200` sebelum redirect | Karena konten terproteksi `<VaultCredentialsContent />` berada di dalam batas `<Suspense>` (`Cache Components`), `redirect("/masuk")` dari `sesiWajib()` mengalir melalui *React stream* (`NEXT_REDIRECT;/masuk`). | Memverifikasi isi stream HTML hasil probe: `NEXT_REDIRECT` ke `/masuk` terkirim otomatis dan data privat (`Daftar Akun Kredensial`) sama sekali tidak bocor (`leaksVaultData: false`). |

---

## 7. Catatan Pemanfaatan AI

- **Alat Bantu:** Antigravity AI (Google Gemini).
- **Perintah Utama (*Prompt*):** Menerapkan Modul 10 (*Autentikasi dan Otorisasi*) menggunakan Better Auth `1.x`, matriks RBAC, DAL, `proxy.ts`, proteksi Server Actions & Route Handlers, serta menyusun pengujian Vitest + IDOR regression dan Dokumen Teknis [`docs/praktikum/Week10/modul-10.md`](modul-10.md).
- **Bagian yang Digunakan:**
  1. Konfigurasi Better Auth [`src/lib/auth.ts`](../../../src/lib/auth.ts), endpoint [`src/app/api/auth/[...all]/route.ts`](../../../src/app/api/auth/%5B...all%5D/route.ts), skrip admin [`prisma/jadikan-admin.ts`](../../../prisma/jadikan-admin.ts), dan pembaruan relasi [`prisma/schema.prisma`](../../../prisma/schema.prisma).
  2. Pembentukan matriks izin [`src/lib/otorisasi.ts`](../../../src/lib/otorisasi.ts), DAL [`src/lib/dal.ts`](../../../src/lib/dal.ts), layanan berkepemilikan [`src/lib/layanan/credential.ts`](../../../src/lib/layanan/credential.ts), dan [`src/proxy.ts`](../../../src/proxy.ts).
  3. Pembaruan antarmuka autentikasi (`/masuk`, `/daftar`, `TombolKeluar`, `FormHapusCredential`, `/admin/pengguna`) serta proteksi Server Actions, Route Handlers `/api/v1/**`, dan [`docs/api/openapi.yaml`](../../api/openapi.yaml).
  4. Penulisan suite uji kontrol akses & IDOR pada [`tests/api/akses-credential.test.ts`](../../../tests/api/akses-credential.test.ts) dan [`tests/aksi/akses-vault-actions.test.ts`](../../../tests/aksi/akses-vault-actions.test.ts) serta uji regresi.
- **Cara Verifikasi Mandiri:**
  1. Menjalankan `npx prisma migrate dev`, `npx prisma generate`, dan `npm run db:test` serta memverifikasi struktur kolom `role`, `account.password` (`scrypt`), `session` (TTL 7 hari), dan `VaultCredential.pemilikId`.
  2. Menjalankan `npx vitest run --silent` (**7 files / 55 tests lulus**), melakukan uji regresi IDOR dengan melepas `cakupanCredential` sementara (**8/8 skenario IDOR gagal** lalu kembali lulus setelah dipulihkan), serta mengecek dev DB `produk` tetap utuh.
  3. Menjalankan `npx tsc --noEmit`, `npm run lint`, `npx @redocly/cli lint docs/api/openapi.yaml`, dan `npm run build` setelah perubahan kode terakhir.
  4. Menjalankan probe langsung ke server `next start` untuk mengamati `GET /api/auth/get-session`, injeksi `role="ADMIN"`, `curl.exe -i` (`401`/`403`/`200`) pada `GET /api/v1/pengguna`, dan uji cookie palsu `better-auth.session_token=palsu` pada `/vault`.
