# Dokumen Teknis Modul 9 — Konsumsi Layanan dan Pengujian API

**Nama/NIM:** Gionaldo Chandrawansah / 105224031  
**Mata Kuliah:** Praktikum Pengembangan Aplikasi Web (052356) · 1 SKS · Semester 5  
**Dosen Pengampu:** Muhammad Fakhrul Safitra, S.Kom., M.Kom.  
**Repositori:** [https://github.com/GionaldoCandr/web-password-stealth-vault](https://github.com/GionaldoCandr/web-password-stealth-vault)  
**Branch:** `main`  
**Produk Terapan:** Stealth Password Vault (`web-password-stealth-vault`)

---

## 1. Layanan Eksternal

### A. Identitas, Dokumentasi, dan Ketentuan Pemakaian Layanan
Untuk melengkapi **Stealth Password Vault** dengan fitur umpan peringatan kerentanan keamanan global (*Threat Advisory Feed*) pada halaman `/katalog` dan endpoint API `/api/v1/advisories`, layanan eksternal yang dikonsumsi adalah **GitHub REST API — Global Security Advisories**:

| Aspek Spesifikasi | Rincian Penerapan di Produk |
| :--- | :--- |
| **Nama Layanan** | GitHub REST API — Global Security Advisories |
| **URL Dokumentasi Resmi** | [https://docs.github.com/en/rest/security-advisories/global-advisories](https://docs.github.com/en/rest/security-advisories/global-advisories) |
| **Endpoint Konsumsi** | `GET https://api.github.com/advisories?type=reviewed&per_page={batas}` (`batas` bawaan `3`, rentang `1..10`) |
| **Data yang Diambil** | Array objek advisory terpublikasi (`ghsa_id`, `cve_id`, `summary`, `severity`, `published_at`, `html_url`) yang dipetakan oleh server menjadi `{ advisories, sumber, diambilPada }`. |
| **Kebutuhan Kunci API** | Tidak wajib untuk akses publik *read-only*; mendukung token opsional (`Bearer`) khusus di sisi server bila kuota tinggi dibutuhkan. |
| **Batas Pemakaian (*Rate Limit*)** | 60 permintaan/jam per IP tanpa token, atau hingga 5.000 permintaan/jam dengan PAT opsional. Wajib menyertakan header `User-Agent` (`Stealth-Password-Vault/1.0`) dan `Accept: application/vnd.github+json`. |

### B. Environment Variables dan Konfigurasi `.env.example`
Seluruh alamat API dan token opsional dibaca hanya dari `process.env` di modul bertanda `"server-only"` (tanpa awalan `NEXT_PUBLIC_` agar tidak pernah terbawa ke bundel peramban). Berkas `.gitignore` diperbaiki dengan aturan `!.env.example` di bawah pola `.env*` supaya templat variabel ter-commit, sementara `.env`, `.env.local`, dan `.env.test` tetap diabaikan Git.

Isi berkas [`.env.example`](../../../.env.example):
```dotenv
# Environment variables template for PostgreSQL, Prisma ORM 7, and External Services (Modul 9)
# Salin ke .env dan .env.local untuk konfigurasi lokal (jangan pernah commit nilai rahasia):
DATABASE_URL=
SECURITY_ADVISORY_API_URL=
SECURITY_ADVISORY_TOKEN=
```

Ringkasan variabel lingkungan yang dipakai:
- `DATABASE_URL`: String koneksi PostgreSQL (`produk` di `.env`, `produk_test` di `.env.test`).
- `SECURITY_ADVISORY_API_URL`: Basis endpoint layanan eksternal (`https://api.github.com/advisories` di `.env.local`, dan `https://api.advisory.invalid/advisories` sesuai RFC 6761 di `.env.test`).
- `SECURITY_ADVISORY_TOKEN`: Token autentikasi opsional (*Server-only*, dikosongkan pada repo).

### C. Batas Waktu, Validasi, dan Fallback (`server-only`)
Implementasi pemanggilan berada pada [`src/lib/eksternal/advisory.ts`](../../../src/lib/eksternal/advisory.ts) dan diteruskan oleh Route Handler [`src/app/api/v1/advisories/route.ts`](../../../src/app/api/v1/advisories/route.ts) yang tercatat pada [`docs/api/openapi.yaml`](../../api/openapi.yaml):
1. **Proteksi Bundel (`import "server-only"`):** Mencegah modul layanan eksternal diimpor oleh Client Component pada saat kompilasi Next.js.
2. **Batas Waktu (`AbortSignal.timeout(3000)`):** Memutus permintaan jika layanan eksternal lambat lebih dari 3.000 ms dan melempar `TimeoutError`.
3. **Pemeriksaan Status (`res.ok`):** Karena `fetch()` hanya menolak Promise pada galat transport/DNS dan tetap mengembalikan objek `Response` untuk HTTP `4xx`/`5xx`, kode memeriksa `if (!res.ok)` sebelum membaca body JSON.
4. **Validasi Skema Zod (`SkemaDaftarAdvisory.safeParse`):** Memvalidasi struktur setiap entri (`ghsa_id`, `cve_id` *nullable*, `summary`, `severity` enum `low|medium|high|critical`, `published_at`, dan URL `html_url`). Bila struktur respons berubah, data mentah dibuang.
5. **Fallback Aman (`null` -> `503 Problem Details`):** Semua kondisi gagal (*timeout*, status HTTP non-2xx, perubahan skema JSON, atau kegagalan DNS/`TypeError`) dicatat melalui `console.error("advisory: ...")` dan mengembalikan `null`. Handler `GET /api/v1/advisories` mengembalikan `503 Service Unavailable` berformat RFC 9457 (`application/problem+json`), atau `400 Bad Request` bila parameter kueri `?batas` di luar `1..10`, serta menyertakan `Cache-Control: no-store` pada respons `200 OK`.

### D. Keluaran Aktual `curl.exe -i` Endpoint `/api/v1/advisories` (`200`, `400`, dan `503`)

#### 1. Kondisi Normal (`200 OK` dengan `Cache-Control: no-store`)
```http
$ curl.exe -i -sS "http://localhost:3000/api/v1/advisories"
HTTP/1.1 200 OK
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
cache-control: no-store
content-type: application/json
Date: Thu, 10 Dec 2026 15:28:05 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"advisories":[{"ghsaId":"GHSA-c35g-x539-955v","cveId":"CVE-2026-133298","summary":"Microsoft Security Advisory CVE-2026-133298 - ASP.NET Core Denial of Service Vulnerability","severity":"high","publishedAt":"2026-12-10T01:48:27Z","htmlUrl":"https://github.com/advisories/GHSA-c35g-x539-955v"},{"ghsaId":"GHSA-ffhp-5cmr-mj35","cveId":"CVE-2026-133292","summary":"Microsoft Security Advisory CVE-2026-133292 - ASP.NET Core Denial of Service Vulnerability","severity":"high","publishedAt":"2026-12-10T01:46:58Z","htmlUrl":"https://github.com/advisories/GHSA-ffhp-5cmr-mj35"},{"ghsaId":"GHSA-v6gj-8rrw-2vg5","cveId":"CVE-2026-133285","summary":"Microsoft Security Advisory CVE-2026-133285 - .NET Denial of Service Vulnerability","severity":"high","publishedAt":"2026-12-10T01:45:22Z","htmlUrl":"https://github.com/advisories/GHSA-v6gj-8rrw-2vg5"}],"sumber":"GitHub Global Security Advisories","diambilPada":"2026-12-10T15:28:05.955Z"}
```

#### 2. Validasi Parameter Kueri Melanggar OpenAPI (`400 Bad Request`)
```http
$ curl.exe -i -sS "http://localhost:3000/api/v1/advisories?batas=99"
HTTP/1.1 400 Bad Request
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
content-type: application/problem+json
Date: Thu, 10 Dec 2026 15:28:06 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"type":"about:blank","title":"Bad Request","status":400,"detail":"Parameter kueri tidak valid.","errors":{"batas":["Parameter batas maksimal 10"]}}
```

#### 3. Simulasi Layanan Gagal (`SECURITY_ADVISORY_API_URL=https://api.advisory.invalid/advisories` -> `503 Service Unavailable`)
```http
$ curl.exe -i -sS "http://localhost:3000/api/v1/advisories"
HTTP/1.1 503 Service Unavailable
Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding
content-type: application/problem+json
Date: Thu, 10 Dec 2026 15:28:22 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"type":"about:blank","title":"Service Unavailable","status":503,"detail":"Layanan Security Advisory belum dapat dihubungi. Coba lagi beberapa saat."}
```
Log server yang tercatat saat kegagalan DNS domain `.invalid`:
```text
advisory: gagal TypeError
```

---

## 2. Strategi Cache

### A. Konfigurasi `next.config.ts` (`Cache Components`)
Isi berkas [`next.config.ts`](../../../next.config.ts):
```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // @ts-expect-error Next.js agent upgrade flag
    agentUpgrade: "security",
  },
};

export default nextConfig;
```

### B. Klasifikasi Data Bersama vs Data Per Pengguna
Cache diberlakukan secara ketat sebagai batas keamanan (*security boundary*). Hanya data bersama publik non-sensitif yang ditandai `"use cache"`:

| Jenis Data di Produk | Klasifikasi Keamanan | Lokasi Modul / Rute | Strategi / Profil `cacheLife` | `cacheTag` | Pembatalan Cache pasca Mutasi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Direktori Katalog Layanan Publik** (`id`, `service`, `category`, `isActive`, `createdAt` — **tanpa** `username`, `encryptedSecret`, `notes`) | **Data Bersama** (*Shared*) | `daftarLayananPublik()` di [`src/lib/layanan/katalog.ts`](../../../src/lib/layanan/katalog.ts) & `/katalog` | `"use cache"` + `cacheLife("hours")` *(revalidate 1h, expire 1d)* | `"vault-catalog"` | `revalidateTag("vault-catalog", "max")` pada Route Handlers `POST`, `PATCH`, `DELETE`; `updateTag("vault-catalog")` pada Server Actions `/vault`. |
| **Feed Threat Advisory Eksternal** | **Dinamis Eksternal** (*Request-Time*) | `KartuAdvisory` di [`src/components/KartuAdvisory.tsx`](../../../src/components/KartuAdvisory.tsx) & `GET /api/v1/advisories` | Tidak masuk cache bersama; dibungkus `<Suspense>` (`await connection()`), header HTTP `no-store`. | `—` | Tidak berlaku (selalu diperiksa ulang saat permintaan agar status terkini akurat dan fallback `null` tidak tersimpan). |
| **Kredensial Privat Lengkap & `AuditLog`** (`username`, `encryptedSecret`, `notes`, riwayat perangkat) | **Data Per Pengguna / Sensitif** (*Private*) | [`/vault`](../../../src/app/vault/page.tsx) & [`/vault/[id]`](../../../src/app/vault/[id]/page.tsx) | **Dilarang masuk `"use cache"`**; dievaluasi *request-time* (`await connection()`) dalam `<Suspense>`. | `—` | `revalidatePath("/vault")` / `revalidatePath(\`/vault/\${id}\`)` pada mutasi Server Action. |
| **Panduan Dokumentasi & Skenario Lab Publik** | **Data Bersama Statis** | [`/docs/[slug]`](../../../src/app/docs/[slug]/page.tsx) & [`src/data/`](../../../src/data) | Prerender statis saat build (`generateStaticParams` / segmen statis). | `—` | Diperbarui saat rilis build baru. |

### C. Hasil Pengamatan Perilaku Cache (`"Data diambil pukul ... WIB"`) Sebelum dan Sesudah `PATCH`
Pengujian dilakukan langsung terhadap server produksi (`next start`) pada halaman [`http://localhost:3000/katalog`](../../../src/app/katalog/page.tsx) menggunakan entri uji sementara `id=21` (`cache-probe.sentinel.local`) yang kemudian dibersihkan kembali:

| Tahap Pengamatan | Aksi yang Dilakukan | Nilai `"Data diambil pukul ... WIB"` | Isi Katalog Terlihat | Penjelasan Perilaku |
| :---: | :--- | :---: | :--- | :--- |
| **1–3** | Buka `/katalog` dan muat ulang 3 kali berturut-turut (jeda > 1 detik) | **`22.27.15 WIB`** (konstan di Muat #1, #2, #3) | Katalog awal konsisten | Disajikan dari cache bersama (`cacheLife("hours")`) tanpa mengeksekusi kueri ulang ke PostgreSQL. |
| **4** | Setelah `POST` item sementara `id=21` dan sinkronisasi cache awal | **`22.28.11 WIB`** | Menampilkan `cache-probe.sentinel.local` | Cache telah terisi ulang dengan item uji sementara sebelum mutasi `PATCH`. |
| **5** | Eksekusi `PATCH /api/v1/credentials/21` (`{"service":"cache-probe-diperbarui.sentinel.local"}`) | `—` *(HTTP `200 OK`)* | `—` | Route Handler memanggil `revalidateTag("vault-catalog", "max")`. |
| **6** | **Muat ulang pertama** pada `/katalog` setelah `PATCH` | **`22.28.11 WIB`** | Masih menampilkan `cache-probe.sentinel.local` (*stale*) | Sesuai semantik `revalidateTag(..., "max")`: melayani versi lama yang ditandai basi sambil merevalidasi di latar belakang. |
| **7** | **Muat ulang kedua** pada `/katalog` setelah `PATCH` | **`22.28.14 WIB`** | Menampilkan `cache-probe-diperbarui.sentinel.local` | Data dan timestamp baru telah siap dan tersaji dari entri cache segar. |

---

## 3. Kondisi Antarmuka

Segmen `/katalog` serta segmen request-time `/vault` dilengkapi penanganan kondisi antarmuka lengkap berbasis React `<Suspense>` dan konvensi berkas App Router Next.js 16:

1. **Kondisi Memuat (`loading.tsx` & `<Suspense>`):**
   - [`src/app/katalog/loading.tsx`](../../../src/app/katalog/loading.tsx) menyediakan kerangka (*skeleton*) responsif dengan atribut `aria-busy="true"` dan label aksesibel `sr-only`.
   - Selain itu, komponen lambat `<KartuAdvisory />` dibungkus batas `<Suspense fallback={...}>` tersendiri di dalam [`src/app/katalog/page.tsx`](../../../src/app/katalog/page.tsx) agar header dan daftar katalog dari cache langsung merender tanpa menunggu respons API GitHub.
   - [`src/app/vault/loading.tsx`](../../../src/app/vault/loading.tsx) dan [`src/app/vault/[id]/loading.tsx`](../../../src/app/vault/[id]/loading.tsx) juga ditambahkan agar navigasi menuju halaman privat bebas peringatan *blocking-route*.
2. **Kondisi Sebagian (`KartuAdvisory` saat layanan eksternal gagal):**
   - Saat diuji dengan `SECURITY_ADVISORY_API_URL=https://api.advisory.invalid/advisories` terhadap server `next start`, respons HTML `/katalog` tetap merender utuh bagian *"Daftar Layanan Terdaftar"* sambil menampilkan panel fallback ber-atribut `role="status"`: *"Kondisi Sebagian: Feed Security Advisory belum tersedia"*.
3. **Kondisi Galat (`src/app/katalog/error.tsx`):**
   - Client Component [`src/app/katalog/error.tsx`](../../../src/app/katalog/error.tsx) menangkap galat rendering segmen, mencatat `error.digest` di konsol klien, menampilkan UI peringatan `role="alert"` bertajuk *"Katalog gagal dimuat"*, dan menyediakan tombol interaktif **"Coba lagi"** (`onClick={() => retry()}`) sesuai API Next.js 16.3+.

> **Status Tangkapan Layar Visual Browser:** Verifikasi HTML respons server untuk kondisi normal dan kondisi sebagian (`.invalid`) sudah diverifikasi otomatis terhadap server `next start`. Untuk kelengkapan bukti visual antarmuka pada pengumpulan Moodle, tangkap 3 layar dari peramban ke direktori `docs/praktikum/Week9/` (`loading.png`, `sebagian.png`, dan `error.png`) sebelum mengunggah tautan akhir:
> - `![Kondisi Memuat Katalog](loading.png)` — *(simpan di `docs/praktikum/Week9/loading.png`)*
> - `![Kondisi Sebagian Kartu Advisory Gagal](sebagian.png)` — *(simpan di `docs/praktikum/Week9/sebagian.png`)*
> - `![Kondisi Galat Error Boundary](error.png)` — *(simpan di `docs/praktikum/Week9/error.png`)*

---

## 4. Pengujian API

Seluruh pengujian otomatis dijalankan menggunakan **Vitest v5.1.2** (`environment: "node"`, `fileParallelism: false`, `unstubGlobals: true` pada [`vitest.config.mts`](../../../vitest.config.mts)) terhadap basis data uji terisolasi **`produk_test`** (`.env.test`, domain eksternal `.invalid`). Nilai harapan setiap skenario diturunkan langsung dari kontrak [`docs/api/openapi.yaml`](../../api/openapi.yaml).

### A. Matriks Hasil Pengujian Otomatis (29 Kasus Uji di 5 Berkas)

| No | Target Endpoint / Unit | Berkas Uji | Skenario Uji | Status Harapan (OpenAPI) | Hasil Aktual |
| :---: | :--- | :--- | :--- | :---: | :---: |
| 1 | `GET /api/v1/credentials` | `tests/api/credentials.test.ts` | Mengambil daftar terpaginasi (`?halaman=1&batas=10`) & cek metadata | `200` | **LULUS** |
| 2 | `GET /api/v1/credentials` | `tests/api/credentials.test.ts` | Filter kueri `?kategori=work` | `200` | **LULUS** |
| 3 | `GET /api/v1/credentials` | `tests/api/credentials.test.ts` | Menolak kueri `?batas=500` (> `maximum: 50`) | `400` (`problem+json`) | **LULUS** |
| 4 | `POST /api/v1/credentials` | `tests/api/credentials.test.ts` | Membuat item baru sah, header `Location`, memanggil `revalidateTag("vault-catalog", "max")` | `201` + tag cache | **LULUS** |
| 5 | `POST /api/v1/credentials` | `tests/api/credentials.test.ts` | Menolak body JSON rusak (`{rusak`) tanpa membatalkan cache | `400` (`problem+json`) | **LULUS** |
| 6 | `POST /api/v1/credentials` | `tests/api/credentials.test.ts` | Menolak `service: "ab"` (< `minLength: 3`) tanpa membatalkan cache | `422` (`problem+json`) | **LULUS** |
| 7 | `POST /api/v1/credentials` | `tests/api/credentials.test.ts` | Menolak `category: "transportasi"` di luar enum tanpa membatalkan cache | `422` (`problem+json`) | **LULUS** |
| 8 | `POST /api/v1/credentials` | `tests/api/credentials.test.ts` | Menolak duplikasi kolom unik `service` (`P2002`) | `409` (`problem+json`) | **LULUS** |
| 9 | `GET /api/v1/credentials/{id}` | `tests/api/credentials-id.test.ts` | Mengambil rincian item yang tersedia | `200` | **LULUS** |
| 10 | `GET /api/v1/credentials/{id}` | `tests/api/credentials-id.test.ts` | Menolak parameter path `id="abc"` non-numerik | `400` (`problem+json`) | **LULUS** |
| 11 | `GET /api/v1/credentials/{id}` | `tests/api/credentials-id.test.ts` | Menolak `id="999999"` yang tidak tersedia | `404` (`problem+json`) | **LULUS** |
| 12 | `PATCH /api/v1/credentials/{id}` | `tests/api/credentials-id.test.ts` | Pembaruan parsial `isActive: false` dan memanggil `revalidateTag` | `200` + tag cache | **LULUS** |
| 13 | `PATCH /api/v1/credentials/{id}` | `tests/api/credentials-id.test.ts` | Menolak body kosong `{}` (`minProperties: 1`) tanpa membatalkan cache | `422` (`problem+json`) | **LULUS** |
| 14 | `PATCH /api/v1/credentials/{id}` | `tests/api/credentials-id.test.ts` | Menolak pembaruan pada `id="999999"` yang tidak ditemukan | `404` (`problem+json`) | **LULUS** |
| 15 | `DELETE /api/v1/credentials/{id}` | `tests/api/credentials-id.test.ts` | Menolak hapus item yang masih memiliki relasi `AuditLog` (`onDelete: Restrict`) | `409` (`problem+json`) | **LULUS** |
| 16 | `DELETE /api/v1/credentials/{id}` | `tests/api/credentials-id.test.ts` | Menghapus item bebas relasi (`204`), memanggil `revalidateTag`, lalu `GET`/`DELETE` ulang (`404`) | `204` -> `404` | **LULUS** |
| 17 | `GET /api/v1/credentials/{id}/audit-logs` | `tests/api/audit-logs.test.ts` | Mengambil daftar `AuditLog` milik kredensial induk | `200` | **LULUS** |
| 18 | `GET /api/v1/credentials/{id}/audit-logs` | `tests/api/audit-logs.test.ts` | Menolak kredensial induk yang tidak ada (`999999`) | `404` (`problem+json`) | **LULUS** |
| 19 | `POST /api/v1/credentials/{id}/audit-logs` | `tests/api/audit-logs.test.ts` | Mencatat log audit perangkat baru dan mengirim `Location` | `201` | **LULUS** |
| 20 | `POST /api/v1/credentials/{id}/audit-logs` | `tests/api/audit-logs.test.ts` | Menolak duplikat `(credentialId, deviceId)` (`P2002`) | `409` (`problem+json`) | **LULUS** |
| 21 | `POST /api/v1/credentials/{id}/audit-logs` | `tests/api/audit-logs.test.ts` | Menolak `securityRate: 9` di luar rentang `1..5` | `422` (`problem+json`) | **LULUS** |
| 22 | `ambilSecurityAdvisory()` *(unit)* | `tests/eksternal/advisory.test.ts` | Fetch tiruan `200 OK`: parse Zod + verifikasi query `type=reviewed` & `per_page=3` | Objek `HasilAdvisory` | **LULUS** |
| 23 | `ambilSecurityAdvisory()` *(unit)* | `tests/eksternal/advisory.test.ts` | Fetch tiruan status `503 Service Unavailable` | `null` | **LULUS** |
| 24 | `ambilSecurityAdvisory()` *(unit)* | `tests/eksternal/advisory.test.ts` | Fetch tiruan payload JSON tidak sesuai kontrak Zod | `null` | **LULUS** |
| 25 | `ambilSecurityAdvisory()` *(unit)* | `tests/eksternal/advisory.test.ts` | Fetch tiruan gagal dengan `DOMException("TimeoutError")` | `null` | **LULUS** |
| 26 | `ambilSecurityAdvisory()` *(unit)* | `tests/eksternal/advisory.test.ts` | Fetch tiruan gagal jaringan/DNS dengan `TypeError` | `null` | **LULUS** |
| 27 | `GET /api/v1/advisories` | `tests/api/advisories.test.ts` | Modul advisory tiruan berhasil -> JSON + `Cache-Control: no-store` | `200` | **LULUS** |
| 28 | `GET /api/v1/advisories` | `tests/api/advisories.test.ts` | Modul advisory tiruan mengembalikan `null` -> fallback Problem Details | `503` (`problem+json`) | **LULUS** |
| 29 | `GET /api/v1/advisories` | `tests/api/advisories.test.ts` | Parameter `?batas=99` (> `maximum: 10`) ditolak sebelum memanggil layanan | `400` (`problem+json`) | **LULUS** |

*(Cakupan endpoint OpenAPI: **8 / 8 endpoint** memiliki kasus berhasil & galat; seluruh **29 / 29 (100%)** uji otomatis lulus.)*

### B. Keluaran Aktual Pemeriksaan Otomatis, Build, dan Lint OpenAPI

**1. Keluaran Vitest (`npm run test:run` / ringkasan `--silent`):**
```text
 RUN  v5.1.2 C:/GIOIG/Root-Pass-Project/web-password-stealth-vault

 ✓ tests/api/audit-logs.test.ts (5 tests) 695ms
   ✓ /api/v1/credentials/{id}/audit-logs (5)
     ✓ GET 200 mengambil daftar log audit milik kredensial yang ada 477ms
 ✓ tests/api/credentials-id.test.ts (8 tests) 577ms
   ✓ /api/v1/credentials/{id} (8)
     ✓ GET 200 untuk kredensial yang ada 438ms
 ✓ tests/api/credentials.test.ts (8 tests) 600ms
   ✓ GET dan POST /api/v1/credentials (8)
     ✓ GET 200 mengembalikan daftar kredensial dan metadata paginasi 458ms
 ✓ tests/eksternal/advisory.test.ts (5 tests) 63ms
 ✓ tests/api/advisories.test.ts (3 tests) 76ms

 Test Files  5 passed (5)
      Tests  29 passed (29)
   Start at  22:32:42
   Duration  7.20s (import 55%, tests 40%, transform 4%, worker 2%, environment 1%)
```
Verifikasi isolasi basis data pengembangan `produk` pasca seluruh pengujian dijalankan (`check-dev-db`): tetap utuh **6 baris `VaultCredential`** (`id` 13–18) dan **6 baris `AuditLog`**.

**2. Keluaran Pemeriksaan Kontrak OpenAPI (`npx @redocly/cli lint docs/api/openapi.yaml`):**
```text
validating docs\api\openapi.yaml...
docs\api\openapi.yaml: validated in 117ms

Woohoo! Your API description is valid. 🎉
```

**3. Verifikasi TypeScript, ESLint, dan Next.js Build:**
- `npx tsc --noEmit`: Lulus dengan exit code `0` (0 galat tipe di `src/` dan `tests/`).
- `npm run lint`: Lulus dengan exit code `0` (`0 errors`; 42 *unused-vars warnings* bawaan komponen ilustrasi modul awal).
- `npm run build`: Lulus dengan exit code `0` (`- Cache Components enabled`, `- Partial Prefetching enabled`, rute `/katalog` tercatat `Revalidate 1h / Expire 1d`, rute `/vault` & `/vault/[id]` berstatus Partial Prerender `◐`, dan `/api/v1/advisories` berstatus Dynamic `ƒ`).

### C. Tautan Koleksi API (Bruno / Pengganti Postman)
Koleksi request API pada [`docs/api/bruno/`](../../api/bruno/) telah diperbarui dengan skenario [`07-GET-advisories.bru`](../../api/bruno/07-GET-advisories.bru) yang memeriksa status `200`, header `Cache-Control: no-store`, dan properti `advisories`.

### D. Bukti Uji Mutasi (Mutation Testing)
Untuk membuktikan bahwa pengujian benar-benar menegakkan kontrak `422 Unprocessable Content` dan bukan sekadar lulus semu:
1. **Mutasi Sengaja:** Pada `src/app/api/v1/credentials/route.ts` baris 51, panggilan `galatValidasi(hasil.error)` (`422`) diubah sementara menjadi `return problem(400, "Bad Request", { detail: "Mutasi uji sementara." })`.
2. **Keluaran Saat Kode Dirusak (`npm run test:run`):**
```text
 FAIL  tests/api/credentials.test.ts > GET dan POST /api/v1/credentials > POST menolak service terlalu pendek (422)
 FAIL  tests/api/credentials.test.ts > GET dan POST /api/v1/credentials > POST menolak kategori di luar pilihan enum (422)
AssertionError: expected 400 to be 422 // Object.is equality

- Expected
+ Received

- 422
+ 400

 ❯ tests/api/credentials.test.ts:111:24
    109|   ])("POST menolak %s", async (_kasus, body, statusHarapan) => {
    110|     const res = await kirimPost(body);
    111|     expect(res.status).toBe(statusHarapan);

 Test Files  1 failed | 4 passed (5)
      Tests  2 failed | 27 passed (29)
```
3. **Setelah Dikembalikan ke Kode Asli (`npm run test:run` / `npx vitest run --silent`):**
   Seluruh **5 berkas uji (29 kasus uji)** kembali lulus 100% (`Test Files  5 passed (5)`, `Tests  29 passed (29)`).

---

## 5. Keputusan Teknis

1. **Pemisahan Data Bersama vs Per Pengguna (`daftarLayananPublik()` vs `/vault`):**
   - Pada pengelola sandi seperti *Stealth Password Vault*, menyimpan entitas `VaultCredential` utuh (berisi `username`, `encryptedSecret`, dan `notes`) ke dalam cache bersama berisiko menyebabkan *cross-user data leak* saat autentikasi per pengguna diaktifkan pada pekan ke-11.
   - Oleh sebab itu, fungsi `daftarLayananPublik()` di `src/lib/layanan/katalog.ts` secara eksplisit membatasi klausa `select` Prisma pada atribut publik saja (`id`, `service`, `category`, `isActive`, `createdAt`). Sementara pembacaan penuh untuk `/vault` dan `/vault/[id]` dilarang memakai `"use cache"`, dievaluasi *request-time* via `await connection()`, dan dibungkus `<Suspense>`.
2. **Alasan Pemilihan Profil `cacheLife("hours")` vs `no-store`:**
   - Daftar direktori layanan publik jarang berubah sehingga tepat memakai profil `cacheLife("hours")` (*stale* 5 menit, *revalidate* 1 jam, *expire* 1 hari), yang terbukti langsung menekan kueri berulang saat halaman `/katalog` dimuat ulang 3 kali dengan waktu tetap `22.27.15 WIB`.
   - Sebaliknya, umpan *Threat Advisory* dari GitHub dan endpoint `/api/v1/advisories` diberi header `Cache-Control: no-store` dan dievaluasi di dalam `<Suspense>` tanpa `"use cache"` agar peringatan keamanan baru tidak tertahan lama dan kegagalan layanan luar (nilai `null`) tidak terlanjur masuk cache.
3. **Pilihan `revalidateTag("vault-catalog", "max")` pada Route Handlers vs `updateTag("vault-catalog")` pada Server Actions:**
   - Pada Route Handlers API (`POST`, `PATCH`, `DELETE`), fungsi `updateTag` tidak tersedia sehingga digunakan `revalidateTag("vault-catalog", "max")` (menghindari pemanggilan satu argumen yang sudah *deprecated*). Perilakunya teramati nyata saat pengamatan: muat ulang ke-1 pasca-`PATCH` masih menyajikan cache basi (`22.28.11 WIB`) agar latensi respons tetap instan, lalu muat ulang ke-2 sudah memperlihatkan pembaruan (`22.28.14 WIB`).
   - Pada Server Actions [`src/app/vault/actions.ts`](../../../src/app/vault/actions.ts), dipilih `updateTag("vault-catalog")` agar pengguna yang baru menekan tombol simpan/hapus di form antarmuka web melihat konsistensi *read-your-own-writes* secara instan ketika berpindah ke `/katalog`.
4. **Pemilihan Teknik Tiruan (*Mocking*) Vitest 5 (`vi.mock` vs `vi.stubGlobal`):**
   - `vi.stubGlobal("fetch", ...)` dipakai di [`tests/eksternal/advisory.test.ts`](../../../tests/eksternal/advisory.test.ts) supaya fungsi `ambilSecurityAdvisory()` tetap mengeksekusi pembangunan `URL`/`searchParams`, header `User-Agent`, `AbortSignal.timeout(3000)`, pemeriksaan `res.ok`, dan validasi Zod terhadap 5 respons HTTP tiruan tanpa internet.
   - `vi.mock("server-only", () => ({}))` dipakai agar impor modul server tidak melempar pengecualian di runtime Node Vitest.
   - `vi.mock("@/lib/eksternal/advisory")` digunakan di [`tests/api/advisories.test.ts`](../../../tests/api/advisories.test.ts) untuk menguji jalur Route Handler (`200`, `400`, `503`) secara terisolasi.
   - `vi.mock("next/cache")` digunakan untuk mengganti runtime cache Next.js sekaligus menguji bahwa mutasi valid benar-benar memanggil `revalidateTag("vault-catalog", "max")`, sedangkan permintaan invalid (`400`, `409`, `422`) terbukti `not.toHaveBeenCalled()` berkat fitur `clearMocks` bawaan Vitest 5.

---

## 6. Kendala dan Penyelesaian

| No | Kendala yang Ditemui | Penyebab Teknis | Penyelesaian yang Diterapkan |
| :---: | :--- | :--- | :--- |
| 1 | `npm install -D vitest` gagal dengan `ERESOLVE` | Paket `vitest@5.1.2` meminta peer `@types/node@"^22.0.0 \|\| >=24.0.0"`, sedangkan `package.json` sebelumnya mengunci `@types/node@^20`. | Memasang `@types/node@^24` bersamaan dengan `vitest`, `vite`, `vite-tsconfig-paths`, dan `dotenv-cli` selaras runtime Node.js `v24.15.0`. |
| 2 | `npm run build` gagal cek tipe di `.next/types/app/api/v1/advisories/route.ts` | Parameter `GET(request?: Request)` bernilai `Request \| undefined`, tidak sesuai kendala `ParamCheck<Request \| NextRequest>` pada Route Handler Next.js 16. | Mengubah tanda tangan menjadi parameter non-opsional `export async function GET(request: Request)`. |
| 3 | Galat *blocking prerender* `Next.js encountered the unstable value new Date()` pada `/vault` | Setelah `cacheComponents: true` aktif, kueri Prisma (`@prisma/adapter-pg` / logger) yang menggunakan `new Date()` di dalam segmen dinamis memicu galat prerender Next.js 16; selain itu `export const dynamic = "force-dynamic"` tidak kompatibel dengan `cacheComponents`. | Menghapus `export const dynamic = "force-dynamic"`, memindahkan pengambilan data privat ke dalam batas `<Suspense>`, menambahkan `await connection()` dari `"next/server"`, dan melengkapi `loading.tsx`. |
| 4 | Peringatan Redocly CLI `operation-4xx-response` pada `/advisories` | Operasi `GET /advisories` awalnya hanya mendefinisikan kode status `200` dan `503` tanpa skenario galat `4XX`. | Menambahkan dukungan parameter kueri `?batas` (1–10) tervalidasi Zod yang mengembalikan `400 Bad Request` (`application/problem+json`), sehingga Redocly lint lolos dengan 0 peringatan. |
| 5 | Berkas `.env.example` terabaikan oleh Git | Konfigurasi awal `.gitignore` memuat `.env*` dan `.env.example` tanpa operator negasi `!`. | Mengubah baris pengecualian menjadi `!.env.example` di bawah `.env*`. |

---

## 7. Catatan Pemanfaatan AI

- **Alat Bantu:** Antigravity AI (Google Gemini).
- **Perintah Utama (*Prompt*):** Mengimplementasikan Modul 9 (*Konsumsi Layanan dan Pengujian API*) pada produk `web-password-stealth-vault` (layanan eksternal GitHub Security Advisories `server-only`, endpoint `/api/v1/advisories`, `Cache Components` pada `/katalog` beserta penyesuaian `/vault`, pengujian otomatis Vitest 5 terhadap basis data uji `produk_test`, uji mutasi, serta penyusunan `docs/praktikum/Week9/modul-09.md`).
- **Bagian yang Digunakan:**
  1. Penulisan modul [`src/lib/eksternal/advisory.ts`](../../../src/lib/eksternal/advisory.ts), endpoint [`src/app/api/v1/advisories/route.ts`](../../../src/app/api/v1/advisories/route.ts), pembaruan [`docs/api/openapi.yaml`](../../api/openapi.yaml), serta permintaan Bruno [`07-GET-advisories.bru`](../../api/bruno/07-GET-advisories.bru).
  2. Konfigurasi `cacheComponents` & `partialPrefetching` pada [`next.config.ts`](../../../next.config.ts), modul cache publik [`src/lib/layanan/katalog.ts`](../../../src/lib/layanan/katalog.ts), pembatalan tag `revalidateTag("vault-catalog", "max")` / `updateTag("vault-catalog")`, serta halaman/komponen `/katalog` (`page.tsx`, `loading.tsx`, `error.tsx`, `KartuAdvisory.tsx`) dan pembaruan kompatibilitas `<Suspense>` + `await connection()` di `/vault` dan `/vault/[id]`.
  3. Penyiapan [`vitest.config.mts`](../../../vitest.config.mts) dan 5 berkas uji otomatis di [`tests/`](../../../tests) (`29` kasus uji) beserta uji mutasi `422 -> 400`.
- **Cara Verifikasi Mandiri:**
  1. Memeriksa setiap kode status harapan pada `tests/` terhadap spesifikasi [`docs/api/openapi.yaml`](../../api/openapi.yaml) dan menjalankan `npx @redocly/cli lint docs/api/openapi.yaml`.
  2. Menjalankan `npx tsc --noEmit`, `npm run lint`, dan `npm run build` untuk memastikan seluruh rute (`Cache Components`, `server-only`, `<Suspense>`) terkompilasi tanpa galat tipe.
  3. Menjalankan `npm run test:run` dan `npx vitest run --silent` terhadap `produk_test`, memastikan jumlah baris di basis data `produk` tetap 6 kredensial, serta menjalankan uji mutasi `422 -> 400` dan memulihkan kembali.
  4. Menjalankan server `next start` lokal untuk menguji langsung `curl.exe -i` (`200`, `400`, `503` via domain `.invalid`) serta mencatat langsung timestamp `"Data diambil pukul ... WIB"` sebelum dan sesudah mutasi `PATCH`.
