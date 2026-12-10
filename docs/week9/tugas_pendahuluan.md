# Tugas Pendahuluan Modul 9: Konsumsi Layanan dan Pengujian API

**Mata Kuliah:** Praktikum Pengembangan Aplikasi Web (052356) · 1 SKS · Semester 5  
**Dosen Pengampu:** Muhammad Fakhrul Safitra, S.Kom., M.Kom.  
**Program Studi:** Ilmu Komputer, Universitas Pertamina  
**Nama Mahasiswa:** Gionaldo Chandrawansah  
**NIM:** 105224031  
**Produk Terapan:** Stealth Password Vault (`web-password-stealth-vault`)  
**Tautan Repositori:** [https://github.com/GionaldoCandr/web-password-stealth-vault](https://github.com/GionaldoCandr/web-password-stealth-vault)

---

## 1. Tabel Rencana Uji dari Kontrak `docs/api/openapi.yaml` Modul 8

Seluruh rencana uji otomatis diturunkan secara ketat dari kontrak OpenAPI 3.1 pada [`docs/api/openapi.yaml`](../api/openapi.yaml) produk **Stealth Password Vault** (mencakup 7 operasi Route Handlers di bawah `/api/v1` untuk entitas `VaultCredential` dan relasi 1:N `AuditLog`):

| No | Metode | Path (di bawah `/api/v1`) | Skenario Berhasil (*Positive Case*) | Status Berhasil | Skenario Galat (*Negative Case*) | Status Galat |
| :---: | :---: | :--- | :--- | :---: | :--- | :---: |
| 1 | `GET` | `/api/v1/credentials` | Mengambil daftar kredensial berpaginasi valid (`?halaman=1&batas=2` atau filter `?kategori=work`). | **`200 OK`** | Mengirim parameter kueri melebihi batas maksimum server (`?batas=500`, melanggar batas `maximum: 50` di OpenAPI). | **`400 Bad Request`** (`application/problem+json`) |
| 2 | `POST` | `/api/v1/credentials` | Mengirim JSON sah berisi `service`, `category: "work"`, `username`, `encryptedSecret`, `isActive: true`, dan `notes` opsional. | **`201 Created`** (+ header `Location`) | Mengirim JSON valid dengan `category` tidak dikenal (mis. `"transportasi"`) dan `service` kurang dari 3 karakter (`minLength: 3`). *(Atau JSON rusak &rarr; `400`, duplikat `service` &rarr; `409`)* | **`422 Unprocessable Content`** (`application/problem+json`) |
| 3 | `GET` | `/api/v1/credentials/{id}` | Meminta rincian kredensial dengan `id` numerik positif yang terdaftar pada basis data uji. | **`200 OK`** | Meminta `id` numerik valid yang tidak ada di tabel `VaultCredential` (mis. `id=99999`). *(Atau `id` non-digit seperti `abc` &rarr; `400`)* | **`404 Not Found`** (`application/problem+json`) |
| 4 | `PATCH` | `/api/v1/credentials/{id}` | Mengirim pembaruan parsial sah (`{"isActive": false}`) pada `id` kredensial yang tersedia. | **`200 OK`** | Mengirim body JSON kosong `{}` (melanggar batasan `minProperties: 1` pada `CredentialUbah`). *(Atau `id` tidak ada &rarr; `404`, bentrok `service` &rarr; `409`)* | **`422 Unprocessable Content`** (`application/problem+json`) |
| 5 | `DELETE` | `/api/v1/credentials/{id}` | Menghapus kredensial baru yang belum memiliki catatan relasi `AuditLog`. | **`204 No Content`** | Menghapus kredensial induk yang masih memiliki catatan `AuditLog` terikat (`onDelete: Restrict`), atau mengulang `DELETE` pada ID yang sudah terhapus (`404`). | **`409 Conflict`** / **`404 Not Found`** (`application/problem+json`) |
| 6 | `GET` | `/api/v1/credentials/{id}/audit-logs` | Mengambil riwayat `AuditLog[]` urut terbaru milik kredensial dengan `id` yang valid. | **`200 OK`** | Mengakses daftar log audit milik `id` kredensial yang tidak ditemukan di basis data (`id=99999`). *(Atau `id=abc` &rarr; `400`)* | **`404 Not Found`** (`application/problem+json`) |
| 7 | `POST` | `/api/v1/credentials/{id}/audit-logs` | Mencatat log audit perangkat baru yang sah (`deviceId`, `action`, `securityRate: 5`, `details`) pada kredensial yang ada. | **`201 Created`** (+ header `Location`) | Mencatat log audit kedua dengan kombinasi `(credentialId, deviceId)` yang sudah ada (`@@unique` / `P2002`), atau `securityRate: 9` diluar `1..5` (`422`). | **`409 Conflict`** / **`422 Unprocessable Content`** (`application/problem+json`) |

---

## 2. Pemilihan Layanan Eksternal Gratis/Sandbox yang Relevan dengan Produk

Untuk mendukung ekosistem **Stealth Password Vault** sebagai pengelola sandi dan keamanan siber (menampilkan umpan peringatan keamanan terkini (*Security Advisory / CVE Feed*) di dashboard Hub tanpa pernah mengirim data kredensial pengguna keluar server), layanan eksternal yang dipilih adalah **GitHub Global Security Advisories REST API**:

| Aspek Spesifikasi | Rincian Penerapan pada Stealth Password Vault |
| :--- | :--- |
| **Nama Layanan** | **GitHub REST API — Global Security Advisories** *(alternatif kompatibel NVD CVE yang berformat JSON ringan dan cepat)* |
| **URL Dokumentasi Resmi** | `https://docs.github.com/en/rest/security-advisories/global-advisories` |
| **Endpoint yang Dikonsumsi** | `GET https://api.github.com/advisories?type=reviewed&per_page=3` |
| **Data yang Diambil** | Daftar advisory kerentanan terpublikasi berformat JSON terstruktur: `ghsa_id` (ID advisory), `cve_id` (referensi CVE), `summary` (ringkasan kerentanan), `severity` (`low` \| `medium` \| `high` \| `critical`), `published_at` (waktu publikasi), dan `html_url` untuk panel *Threat Advisory Feed* bagi pengguna brankas. |
| **Kebutuhan Kunci API** | **Tidak wajib untuk akses publik/praktikum** (*unauthenticated read-only* pada data *global reviewed advisories*). Namun tersedia dukungan **token opsional** (`Bearer <token>`) untuk menaikkan kuota pemakaian saat trafik meningkat, yang tetap disimpan aman khusus di server (`server-only`) dan tidak pernah masuk ke bundel klien. |
| **Batas Pemakaian (*Rate Limit*)** | - **Tanpa token (publik):** maksimal **60 permintaan per jam per alamat IP**.<br>- **Dengan token pribadi gratis (PAT read-only opsional):** hingga **5.000 permintaan per jam**.<br>Ketentuan layanan mewajibkan header `User-Agent` (mis. `Stealth-Password-Vault/1.0`) serta larangan *polling* berlebih. |
| **Nama *Environment Variable*** | 1. `SECURITY_ADVISORY_API_URL` &rarr; menyimpan URL basis endpoint (`https://api.github.com/advisories` di `.env.local`, dan `https://api.advisory.invalid/advisories` pada `.env.test`).<br>2. `SECURITY_ADVISORY_TOKEN` &rarr; variabel opsional untuk Personal Access Token (dibaca hanya di modul server bertanda `import "server-only"`, **tanpa awalan `NEXT_PUBLIC_`**; nilai kosong/placeholder dicatat pada `.env.example`, sedangkan nilai rahasia hanya pada `.env.local` yang diabaikan Git). |

---

## 3. Pengelompokan Data Produk: Data Bersama vs Data Per Pengguna & Strategi Cache (`cacheComponents`)

Pada arsitektur Next.js 16 dengan **Cache Components** (`cacheComponents: true`), *caching* merupakan keputusan keamanan kritis (*Cache is a security boundary*). Data pada **Stealth Password Vault** diklasifikasikan secara tegas agar data rahasia pengguna tidak pernah tercampur di dalam cache bersama:

### A. Data Bersama (*Shared / Public Data* &rarr; Boleh Menggunakan `"use cache"`)

| No | Jenis Data di Produk | Modul / Sumber | Profil `cacheLife` | Nama `cacheTag` | Alasan Pemilihan Profil & Tag |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | **Katalog Panduan Stealth, Dokumentasi Platform (PC/Android/Extension) & Materi Kurikulum** | `src/data/` (`guides/*`, `curriculumPhase*.ts`) | **`'days'`** *(atau `'weeks'` pada rilis stabil)* | `'stealth-guides'` | Konten edukasi dan dokumentasi keamanan identik bagi seluruh pengunjung situs dan hanya berubah saat rilis materi perkuliahan atau pembaruan dokumentasi produk. |
| 2 | **Daftar Referensi Kategori & Template Layanan Publik (Katalog Layanan Non-Rahasia)** | Query katalog publik layanan yang didukung / daftar metadata layanan demo publik | **`'hours'`** *(stale 5 menit, revalidate 1 jam, expire 1 hari)* | `'vault-catalog'` | Data katalog layanan referensi (tanpa username/ciphertext sensitif) sama untuk semua pengunjung namun dapat ditambah/diubah melalui admin/API sehingga tepat memakai `'hours'` dan dibatalkan dengan `revalidateTag('vault-catalog', 'max')` (atau `{ expire: 0 }` bila harus instan). |
| 3 | **Ringkasan Skenario Lab Publik (`labScenarios`)** | `src/data/labScenarios.ts` & `src/data/labs/*` | **`'days'`** | `'lab-scenarios'` | Definisi skenario latihan terminal TryHackMe-style bersifat tetap dan dibagikan ke seluruh peserta tanpa memuat progres per individu. |

*(Catatan arsitektural terkait data layanan eksternal: Umpan **Security Advisory** pada `/api/v1/security-advisories` dan kartu dashboard secara bawaan **tidak dimasukkan ke cache bersama permanen** / memakai `Cache-Control: no-store` di Route Handler dan dibungkus `<Suspense>` di halaman agar kondisi terbaru selalu diperiksa dan kegagalan layanan eksternal memicu kondisi sebagian dengan cepat. Jika di-cache singkat via tantangan pengayaan `'minutes'`, nilai `null` akibat galat jaringan tidak boleh ikut disimpan di cache.)*

### B. Data Per Pengguna (*Per-User / Sensitive Data* &rarr; Dilarang Masuk Shared Cache `"use cache"`, Dibaca Saat Permintaan dalam `<Suspense>`)

1. **Entitas `VaultCredential` Pribadi Pengguna** (`service`, `username`, `encryptedSecret`, `notes`):
   - **Klasifikasi Keamanan:** Data Pribadi Spesifik / Rahasia Kredensial (UU PDP No. 27 Tahun 2022).
   - **Alasan Larangan Shared Cache:** Setiap pengguna hanya berhak melihat kredensial miliknya (atau terotorisasi sesi). Menandai kueri kredensial rahasia dengan `"use cache"` bersama berisiko menyebabkan *cross-user data leak* antar pengunjung; oleh sebab itu wajib dievaluasi saat permintaan (*request-time*) dan dibungkus batas `<Suspense>`.
2. **Entitas `AuditLog` Riwayat Perangkat Pengguna** (`deviceId`, `action`, `securityRate`, `details`):
   - **Alasan:** Terkait langsung pada aktivitas sinkronisasi perangkat P2P/ekstensi masing-masing pengguna serta membutuhkan status *real-time* terbaru pasca rotasi kunci atau inspeksi keamanan.
3. **State Sesi & Volatile Memory Sandbox Pengguna (`useSandboxStore`: `ramVault`, progres lab per sesi, status Master Key)**:
   - **Alasan:** Bersifat privat per sesi peramban (*client/session-scoped*) dan tunduk pada prinsip *RAM Zeroization* (seketika dihapus ketika sesi ditutup).

---

## 4. Empat Jenis Kegagalan Layanan Eksternal & Tanggapan Aplikasi

Berdasarkan pola ketahanan sisi server (`lib/eksternal/advisory.ts` dengan `server-only`, `AbortSignal.timeout(3000)`, validasi Zod `safeParse`, dan *graceful degradation*), berikut penanganan empat skenario kegagalan pada **Stealth Password Vault**:

| No | Jenis Kegagalan Eksternal | Gejala Teknis di Kode | Tanggapan Lapisan Layanan, Endpoint API, dan Antarmuka UI |
| :---: | :--- | :--- | :--- |
| 1 | **`Timeout`** *(Layanan eksternal lambat / tidak merespons > 3 detik)* | `fetch(url, { signal: AbortSignal.timeout(3000) })` memutus koneksi setelah 3.000 ms dan melempar `DOMException` bernama **`TimeoutError`**. | Blok `catch` mencatat nama galat di log server (`console.error("advisory: gagal", err.name)`) dan mengembalikan `null` (tidak melempar crash ke atas). Endpoint `/api/v1/security-advisories` menjawab **`503 Service Unavailable`** (`Content-Type: application/problem+json`), dan komponen kartu pada halaman Hub menampilkan pesan kondisi sebagian (`role="status"`): *"Feed peringatan keamanan sedang lambat/belum tersedia. Brankas kredensial tetap dapat digunakan."* |
| 2 | **`Status 5xx` (atau `429`)** *(Server pihak ketiga bermasalah / kuota habis)* | Perlu diperhatikan bahwa `fetch()` tetap menuntaskan Promise (*resolve*) untuk respons `4xx`/`5xx`, dengan properti **`res.ok === false`** (misal status `500`, `502`, `503`, atau `429`). | Kode memeriksa eksplisit `if (!res.ok)`, mencatat kode status HTTP di terminal server (`console.error("advisory: status", res.status)`), dan langsung mengembalikan `null` tanpa memanggil `res.json()`. Route Handler mengembalikan `503` Problem Details, sementara antarmuka utama Vault tetap berfungsi penuh. |
| 3 | **`Format respons berubah`** *(Struktur/tipe field JSON penyedia berubah tidak sesuai kontrak)* | Respons HTTP bernilai `200`, namun validasi **Zod** (`SkemaAdvisory.safeParse(await res.json())`) mengembalikan **`hasil.success === false`** (atau `res.json()` gagal parse bila respons berisi HTML galat). | Validasi Zod mencegat payload menyimpang agar properti `undefined` tidak merusak render UI React. Fungsi mencatat pesan galat format di log server, membuang data mentah, dan mengembalikan `null`. Endpoint merespons `503` Problem Details yang aman dan antarmuka merender pesan fallback `role="status"`. |
| 4 | **`Jaringan putus`** *(Tidak ada internet lokal, kegagalan TLS, atau domain gagal resolve seperti `.invalid`)* | Pemanggilan `fetch()` langsung gagal pada lapis transport/DNS dan ditolak (*reject*) dengan melempar eksepsi **`TypeError`**. | Blok `catch` menangkap `TypeError`, mencatat ringkasan kesalahan di log server tanpa membocorkan URL/token rahasia ke klien, dan mengembalikan `null`. Halaman Vault tetap menampilkan fitur pengelolaan kredensial lokal & PostgreSQL tanpa terjatuh ke halaman error global (`error.tsx`). |

---

## 5. Perbedaan `vi.mock` dan `vi.stubGlobal` serta Larangan Memanggil Layanan Eksternal Asli pada Uji Otomatis

### A. Perbedaan `vi.mock` vs `vi.stubGlobal` (Vitest 5)

| Aspek Perbandingan | `vi.mock(modulePath, factory)` | `vi.stubGlobal(globalName, mockValue)` |
| :--- | :--- | :--- |
| **Objek yang Diganti** | Mengganti **seluruh modul impor (ES Module / paket npm)** pada graf modul. | Mengganti **variabel/API global runtime** pada `globalThis` tanpa mengganti modul impor berkas uji. |
| **Mekanisme Eksekusi** | Diangkat (*hoisted*) otomatis oleh Vitest ke awal berkas sebelum pernyataan `import` dieksekusi sehingga modul asli tidak dimuat sama sekali. | Diterapkan saat eksekusi tes untuk menyadap global API (dan otomatis dikembalikan oleh `unstubGlobals: true` sebelum uji berikutnya). |
| **Contoh Penerapan di Produk Stealth Vault** | 1. `vi.mock("next/cache", ...)` untuk meniru `revalidateTag`, `cacheLife`, `cacheTag` yang membutuhkan runtime Next.js dan membuktikan `revalidateTag` dipanggil pasca `POST`/`PATCH`/`DELETE`.<br>2. `vi.mock("server-only", () => ({}))` agar berkas layanan server bisa diuji di Vitest.<br>3. `vi.mock("@/lib/eksternal/advisory")` untuk menguji respons `200`/`503` Route Handler tanpa memanggil kode pemanggil luar. | `vi.stubGlobal("fetch", vi.fn(...))` untuk meniru fungsi global `fetch()` saat menguji unit fungsi `ambilSecurityAdvisory()` secara langsung—sehingga logika pembangunan URL, `AbortSignal.timeout`, pemeriksaan `res.ok`, dan validasi Zod tetap benar-benar tereksekusi terhadap berbagai respons tiruan (`200`, `503`, format berubah, dan `TimeoutError`). |

### B. Alasan Uji Otomatis (`npm run test:run`) Tidak Boleh Memanggil Layanan Eksternal yang Asli
1. **Tidak Deterministik (*Flaky Tests*):** Latensi jaringan yang berfluktuasi, gangguan server pihak ketiga, atau perubahan data aktual di internet dapat membuat pengujian gagal secara acak meskipun kode aplikasi tidak mengandung bug.
2. **Batas Pemakaian (*Rate Limit*) dan Isolasi Lingkungan:** Menjalankan suite pengujian berulang kali setiap kali kode diubah atau pada *CI/CD pipeline* akan cepat menghabiskan kuota API gratis penyedia (mis. 60 req/jam pada API GitHub unauthenticated) hingga IP terblokir (`429 Too Many Requests`). Dalam berkas konfigurasi uji `.env.test`, alamat eksternal bahkan disengaja diarahkan ke domain `.invalid` (RFC 6761) agar uji yang lupa meniru layanan eksternal seketika gagal terdeteksi alih-alih diam-diam memanggil internet.
3. **Kecepatan Eksekusi Lambat:** Panggilan HTTP lintas jaringan jauh lebih lambat dibandingkan simulasi tiruan di memori sehingga menghambat umpan balik cepat pengembangan.
4. **Ketidakmampuan Mereproduksi Skenario Kegagalan Secara Terkontrol:** Server produksi pihak ketiga tidak dapat dipaksa menghasilkan kode `503`, `TimeoutError`, atau perubahan skema JSON tepat saat pengujian dijalankan. Penggunaan tiruan (`vi.stubGlobal` dan `vi.mock`) memastikan seluruh skenario sukses maupun kegagalan teruji secara konsisten, cepat, dan terisolasi.

---

## Catatan Pemanfaatan Kecerdasan Buatan (AI)
- **Alat Bantu:** Antigravity AI (Google Gemini).
- **Bagian yang Dibantu:** Penurunan tabel rencana uji dari 7 endpoint pada spesifikasi `docs/api/openapi.yaml`, analisis pemilihan layanan eksternal yang relevan untuk *Stealth Password Vault* (GitHub Global Security Advisories REST API), perancangan pemisahan *shared cache* (`"use cache"`, `cacheLife`, `cacheTag`) vs *per-user request-time data* (`VaultCredential`, `AuditLog`) dengan pertimbangan UU PDP & keamanan Next.js 16, penyusunan matriks tanggapan 4 jenis kegagalan eksternal, serta komparasi teknis `vi.mock` vs `vi.stubGlobal`.
- **Cara Verifikasi Mandiri:** Membaca langsung kontrak OpenAPI di `docs/api/openapi.yaml`, skema entitas di `prisma/schema.prisma`, aturan skema di `src/lib/skema.ts`, serta mencocokkan definisi mekanisme `AbortSignal.timeout`, Next.js 16 `Cache Components` (`cacheLife`, `cacheTag`, `revalidateTag`), dan Vitest 5 (`vi.mock`, `vi.stubGlobal`) terhadap panduan resmi Modul 9.
