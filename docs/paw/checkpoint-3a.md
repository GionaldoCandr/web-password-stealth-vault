# Checkpoint 3A — Rancangan API dan OpenAPI (Pekan 9)
**Mata Kuliah:** Pengembangan Aplikasi Web (`052355`)  
**Mahasiswa:** Gionaldo Chandrawansah (`105224031`)  
**Produk:** Stealth Password Vault (`web-password-stealth-vault`)  
**Repositori:** `https://github.com/GionaldoCandr/web-password-stealth-vault`

---

## 1. Penurunan Daftar Endpoint dari Kebutuhan Produk (`docs/kebutuhan.md`)

Seluruh endpoint ditempatkan di bawah versi path `/api/v1`, berorientasi kata benda (*resource-oriented*), memakai metode & kode status HTTP semantik, serta membungkus seluruh kesalahan dengan **Problem Details RFC 9457** (`application/problem+json` via [`src/lib/api/problem.ts`](../../src/lib/api/problem.ts)):

| ID Kebutuhan | Metode & Path (`/api/v1`) | Tujuan Operasi | Kode Status | Alasan Desain |
| :--- | :--- | :--- | :---: | :--- |
| **`K-01`, `K-06`, `K-09`** | `GET /credentials` | Daftar kredensial tersaring (`?halaman=&batas=&kategori=&q=`) + metadata paginasi | `200`, `400`, `401`, `500` | Aman & idempoten; `batas` dibatasi `1..50`, kueri disaring dengan `cakupanCredential(p)` & Prisma terparameter (`A05`). |
| **`K-01`, `K-02`, `K-06`** | `POST /credentials` | Menambah entri kredensial terenkripsi baru ke PostgreSQL | `201` (`Location`), `400`, `401`, `403`, `409`, `422`, `500` | Membedakan JSON cacat (`400`), gagal skema Zod (`422`), dan duplikat layanan unik PostgreSQL `P2002` (`409`). |
| **`K-01`, `K-06`, `K-07`** | `GET / PATCH / DELETE /credentials/{id}` | Ambil detail, ubah sebagian (`minProperties: 1`), dan hapus entri tanpa log audit | `200`/`204`, `400`, `401`, `404`, `409`, `422`, `500` | `params` di-`await` (Next.js 16), kepemilikan beda mengembalikan `404` (bukan `403`) agar tidak membocorkan eksistensi ID, relasi `onDelete: Restrict` dikembalikan sebagai `409`. |
| **`K-05`, `K-07`** | `GET / POST /credentials/{id}/audit-logs` | Daftar & catat riwayat audit perangkat (`securityRate` `1..5`) per kredensial | `200`/`201`, `400`, `401`, `403`, `404`, `409`, `422`, `500` | Menjamin jejak audit per pasangan `(credentialId, deviceId)` tetap terlacak dan terisolasi per pemilik. |
| **`K-07`, `K-09`** | `GET /advisories` | Mengambil feed kerentanan keamanan global dari layanan eksternal via server | `200` (`no-store`), `400`, `503` | Bersifat *server-only* agar opsional `SECURITY_ADVISORY_TOKEN` tidak bocor ke klien; batas `1..10`, mengembalikan `503` jika layanan eksternal gagal. |
| **`K-01`–`K-10`** | `GET /pengguna` | Mengambil DTO ringkas seluruh pengguna (khusus peran `ADMIN`) | `200`, `401`, `403`, `500` | Least privilege: hanya mengekspor `{id, name, email, role, createdAt}` tanpa kata sandi atau token sesi. |
| **Integrasi Kripto `v0.3`** | `POST /kripto/alur` | Simulasi langsung alur hibrida `X25519 + Ed25519 + HKDF` & siklus kunci `KEK-DEK` | `200`, `400`, `401`, `422`, `500` | Menyambungkan alur Web Hub dengan komponen Kriptografi `v0.3` secara terautentikasi. |

---

## 2. Draf & Spesifikasi OpenAPI 3.1

Spesifikasi lengkap tersimpan dan lolos validasi `@redocly/cli lint` di [`docs/api/openapi.yaml`](../api/openapi.yaml) (mencakup seluruh path di atas, `securitySchemes: cookieAuth`, skema DTO, `minProperties: 1` pada `CredentialUbah`, dan komponen `#/components/responses/Problem`).

---

## 3. Layanan Eksternal Pilihan & Alasannya

- **Layanan Pilihan:** **GitHub Global Security Advisories REST API** (`https://api.github.com/advisories?type=reviewed`).
- **Alasan Pemilihan:**
  1. **Relevan langsung dengan keamanan pengelola kata sandi:** Memberikan peringatan CVE/GHSA terkini secara gratis tanpa registrasi wajib untuk pemakaian dasar (*free tier*).
  2. **Keamanan & Ketahanan (`src/lib/eksternal/advisory.ts`):** Dipanggil hanya di server (`import "server-only"`) memakai `AbortSignal.timeout(3000)`, divalidasi skema Zod (`SkemaDaftarAdvisory`), memakai `SECURITY_ADVISORY_TOKEN` opsional dari environment server, dan melakukan *graceful degradation* (`null` -> `503` di API / kartu kondisi sebagian di `/katalog`).

---

## 4. Kontrak Antarmuka Lintas Mata Kuliah (Kriptografi `v0.3` & KKS `sec-0.3`)

1. **Dengan Komponen Kriptografi Python (`password-manager-stealth/stealth_vault_crypto/`):**
   - `web-password-stealth-vault/src/lib/kripto-tugas3.ts` (`node:crypto`) dan `stealth_vault_crypto/hibrida.py` menyepakati kontrak format biner identik (`epk (32B) || nonce (12B) || ciphertext || tag (16B)`), label `HKDF info` (`"stealth-vault-v0.3-hibrida"`), string AAD (`"stealth-vault-v0.3|<pengirim>|<penerima>|kid:<n>"`), dan serialisasi JSON kanonis berurutan kunci (`sort_keys=True`).
2. **Dengan Infrastruktur Keamanan Komputasi & Siber (`sec-0.3`):**
   - Endpoint [`GET /api/health`](../../src/app/api/health/route.ts) menjadi probe kesehatan internal container `web-app` di belakang Caddy TLS, dan [`src/lib/log-keamanan.ts`](../../src/lib/log-keamanan.ts) mengeluarkan event JSON satu baris berstempel waktu UTC (`auth.login_failed`, `authz.denied`) ke Grafana Alloy/Loki sambil menyensor kata sandi, token, dan cookie.

---

## 5. Teks Daring Pengumpulan Checkpoint 3A (Siap Salin LMS)

```text
Repository : https://github.com/GionaldoCandr/web-password-stealth-vault
Berkas     : docs/api/openapi.yaml, docs/kebutuhan.md, docs/paw/checkpoint-3a.md, src/lib/api/problem.ts, src/lib/eksternal/advisory.ts

Ringkasan Checkpoint 3A:
- Enam+ endpoint RESTful di bawah /api/v1 diturunkan dari docs/kebutuhan.md (/credentials, /credentials/{id}, /credentials/{id}/audit-logs, /advisories, /pengguna, dan /kripto/alur), terdokumentasi di docs/api/openapi.yaml (OpenAPI 3.1 valid), dengan standar galat Problem Details RFC 9457 (application/problem+json).
- Layanan eksternal: GitHub Global Security Advisories (gratis, relevan memantau CVE keamanan), diakses server-only dengan timeout 3 detik & validasi Zod.
- Kontrak lintas matkul: format biner hibrida X25519+Ed25519+HKDF+AES-GCM kompatibel dengan modul Python Kriptografi (v0.3), serta healthcheck /api/health & JSON security logging UTC untuk stack monitoring KKS (sec-0.3).
```
