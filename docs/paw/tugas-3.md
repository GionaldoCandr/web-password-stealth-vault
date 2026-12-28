# Tugas 3 — Milestone 3: API Terintegrasi, Autentikasi, Otorisasi, & Keamanan Produk Web (`v0.3`)
**Mata Kuliah:** Pengembangan Aplikasi Web (`052355`)  
**Mahasiswa:** Gionaldo Chandrawansah (`105224031`)  
**Dosen Pengampu:** Muhammad Fakhrul Safitra, S.Kom., M.Kom.  
**Produk:** Stealth Password Vault (`web-password-stealth-vault`)  
**Tag GitHub:** **`v0.3`** (`https://github.com/GionaldoCandr/web-password-stealth-vault/releases/tag/v0.3`)

---

## Ringkasan Pencapaian dari `v0.2` ke `v0.3`

Tugas 3 melanjutkan produk **Stealth Password Vault** dari *Persistent Database Vault (`v0.2`)* menuju platform Web Hub ber-API terstandar dan berpengamanan berlapis (`v0.3`) tanpa menghilangkan fungsi CRUD maupun antarmuka Milestone 1 dan Milestone 2:

---

## BAGIAN A — Pengembangan API dan Integrasi Layanan (50 Poin)

| Kriteria | Implementasi & Keputusan Teknis | Lokasi Bukti |
| :--- | :--- | :--- |
| **A1 · Desain API (15 poin)** | Enam grup endpoint RESTful berorientasi *resource* di bawah `/api/v1` (`/credentials`, `/credentials/{id}`, `/credentials/{id}/audit-logs`, `/advisories`, `/pengguna`, `/kripto/alur`), metode aman & idempoten (`GET`, `PATCH`, `DELETE`, `POST`), dan standar galat seragam **Problem Details RFC 9457** (`application/problem+json`). | [`src/lib/api/problem.ts`](../../src/lib/api/problem.ts), [`docs/kebutuhan.md`](../kebutuhan.md), [`docs/api/openapi.yaml`](../api/openapi.yaml) |
| **A2 · Endpoint & Pengujian (15 poin)** | Minimal 5 (tersedia 6) resource Route Handler tersambung penuh ke lapisan layanan Prisma ORM 7 (`src/lib/layanan/credential.ts`), diuji otomatis memakai **Vitest** untuk kasus sukses (`200`, `201`, `204`) serta galat (`400`, `401`, `403`, `404`, `409`, `422`, `500`). | [`src/app/api/v1/`](../../src/app/api/v1/credentials/route.ts), [`tests/api/`](../../tests/api/credentials.test.ts) |
| **A3 · Integrasi Layanan Eksternal (10 poin)** | Integrasi *server-only* ke **GitHub Global Security Advisories API** (`SECURITY_ADVISORY_API_URL`, opsional `SECURITY_ADVISORY_TOKEN`), batas waktu `AbortSignal.timeout(3000)`, validasi Zod ketat, indikator *loading* [`src/app/katalog/loading.tsx`](../../src/app/katalog/loading.tsx), banner kondisi sebagian [`KartuAdvisory.tsx`](../../src/components/KartuAdvisory.tsx), & `503` terstruktur di API. | [`src/lib/eksternal/advisory.ts`](../../src/lib/eksternal/advisory.ts), [`src/app/katalog/page.tsx`](../../src/app/katalog/page.tsx), [`tests/eksternal/advisory.test.ts`](../../tests/eksternal/advisory.test.ts) |
| **A4 · Dokumentasi API OpenAPI (10 poin)** | Dokumentasi lengkap OpenAPI 3.1 tervalidasi **`npx @redocly/cli lint docs/api/openapi.yaml`** (valid tanpa galat) dan sinkron 100% dengan skema Zod 4 [`src/lib/skema.ts`](../../src/lib/skema.ts), koleksi Bruno (`docs/api/bruno/`), serta laporan pengujian. | [`docs/api/openapi.yaml`](../api/openapi.yaml), [`docs/api/bruno/`](../api/bruno/bruno.json) |

---

## BAGIAN B — Autentikasi, Otorisasi, dan Keamanan Aplikasi (50 Poin)

| Kriteria | Implementasi & Keputusan Teknis | Lokasi Bukti |
| :--- | :--- | :--- |
| **B1 · Autentikasi & Otorisasi (15 poin)** | Autentikasi `better-auth@1.7.30` (sesi DB 7 hari, cookie `httpOnly`, hash `scrypt`, `role` dikunci `input: false`), minimal 2 peran (`PENGGUNA`, `ADMIN`), penegakan di DAL (`src/lib/dal.ts`), RBAC (`src/lib/otorisasi.ts`), seluruh Route Handlers, & seluruh Server Actions (`src/app/vault/actions.ts`), plus filter kepemilikan `pemilikId`. | [`src/lib/auth.ts`](../../src/lib/auth.ts), [`src/lib/dal.ts`](../../src/lib/dal.ts), [`src/lib/otorisasi.ts`](../../src/lib/otorisasi.ts), [`src/app/vault/actions.ts`](../../src/app/vault/actions.ts) |
| **B2 · Risiko OWASP Top 10:2025 & Mitigasi (15 poin)** | Mengidentifikasi dan menguji mitigasi **8 kategori OWASP Top 10:2025** (*A01 IDOR/RBAC*, *A05 SQLi via Prisma & XSS JSX escaping*, *A02 CSP/header hardening & no powered-by*, *A03 npm audit fix & lockfile signatures*, *A07 Rate limit login*, *A09 JSON UTC logging & redaction*, *A10 Fail-closed error handler*) lengkap dengan bukti sebelum–sesudah. | [`docs/keamanan.md`](../keamanan.md), [`docs/bukti/`](../bukti/a01-sesudah.txt) |
| **B3 · Pengujian Keamanan Otomatis (15 poin)** | Pengujian otomatis Vitest untuk akses tanpa sesi (`401`), akses peran tidak sesuai (`403`), IDOR lintas `pemilikId` (`404`), bypassing UI/proxy memanggil Server Actions langsung (`akses-vault-actions.test.ts`), injeksi SQLi `?q=`, dan endpoint kriptografi (`401`/`422`). | [`tests/api/akses-credential.test.ts`](../../tests/api/akses-credential.test.ts), [`tests/api/credential-idor.test.ts`](../../tests/api/credential-idor.test.ts), [`tests/aksi/akses-vault-actions.test.ts`](../../tests/aksi/akses-vault-actions.test.ts) |
| **B4 · Dokumentasi Keamanan & Risiko Residual (5 poin)** | Matriks akses 12 izin, justifikasi keputusan arsitektur autentikasi, konfigurasi aman `.env.example`, keterbatasan implementasi (HSTS localhost, static CSP `'unsafe-inline'`, in-memory rate-limit store, `prisma` CLI `effect` dependency), & rencana perbaikan tercatat jelas. | [`docs/keamanan.md`](../keamanan.md), [`.env.example`](../../.env.example) |

---

## Ringkasan Skenario Pengujian API, Layanan Eksternal, & Keamanan (Terverifikasi Vitest)

| Kelompok Uji | Berkas Uji | Skenario Utama yang Diuji (Positif & Negatif) | Hasil Aktual | Status |
| :--- | :--- | :--- | :--- | :---: |
| **CRUD & Query API `/credentials`** | `tests/api/credentials.test.ts` | `GET 200` paginasi/kategori, `GET 400` (`batas=500`), anti-SQLi `?q=`, `POST 201` (`Location` + `revalidateTag`), `POST 400/422/409` | `9 passed` | **LULUS** |
| **Item & Relasi `{id}`** | `tests/api/credentials-id.test.ts` | `GET 200/400/404`, `PATCH 200/422/404`, `DELETE 409` (`AuditLog` relasi), `DELETE 204 -> 404` | `8 passed` | **LULUS** |
| **Sub-resource AuditLog** | `tests/api/audit-logs.test.ts` | `GET 200/404`, `POST 201`, `POST 422` (`securityRate=9`), `POST 409` (duplikat `deviceId`) | `5 passed` | **LULUS** |
| **Endpoint Layanan Eksternal** | `tests/api/advisories.test.ts` & `tests/eksternal/advisory.test.ts` | `GET 200` (`no-store`), `400`, `503` saat `null`, serta simulasi `fetch` tiruan (`200`, `503`, skema JSON berubah, `TimeoutError`, gagal DNS `TypeError`) | `8 passed` | **LULUS** |
| **Kontrol Akses API & RBAC** | `tests/api/akses-credential.test.ts` | Tamu `401`, IDOR `404` (*GET/PATCH/DELETE/AuditLog*), Pemilik/ADMIN `200/204/201`, `GET /api/v1/pengguna`: Tamu `401`, `PENGGUNA` `403`, `ADMIN` `200` | `17 passed` | **LULUS** |
| **Kontrol Akses Server Actions** | `tests/aksi/akses-vault-actions.test.ts` | Memanggil langsung `hapusCredential`, `ubahCredential`, `tambahCredential`, `tambahAuditLog` tanpa UI/proxy: tolak tamu, tolak IDOR, tolak injeksi `pemilikId` klien | `7 passed` | **LULUS** |
| **Regresi IDOR & Integrasi Lain** | `tests/api/credential-idor.test.ts`, `tests/unit/log-keamanan.test.ts`, `tests/unit/kripto-tugas3.test.ts` | Regresi mock Prisma `pemilikId`, redaksi JSON log UTC, serta `401/422/200` & kriptografi hibrida `/api/v1/kripto/alur` | `10 passed` | **LULUS** |
| **TOTAL SUITE VITEST** | **10 Berkas Uji (`npx vitest run`)** | Seluruh kasus normal, validasi, integrasi eksternal, otorisasi, & keamanan | **`66 passed (0 failed)`** | **100% LULUS** |

---

## Teks Daring Pengumpulan Akhir Tugas 3 Milestone 3 (`v0.3`) di Moodle

```text
Repositori GitHub : https://github.com/GionaldoCandr/web-password-stealth-vault
Penanda Rilis     : v0.3

Penunjuk Berkas Bagian A (API, Layanan Eksternal, OpenAPI):
- Kontrak OpenAPI 3.1 (tervalidasi Redocly) : docs/api/openapi.yaml
- Route Handlers /api/v1/**                 : src/app/api/v1/credentials/route.ts, src/app/api/v1/credentials/[id]/route.ts, src/app/api/v1/credentials/[id]/audit-logs/route.ts, src/app/api/v1/advisories/route.ts, src/app/api/v1/pengguna/route.ts, src/app/api/v1/kripto/alur/route.ts
- Standar Galat RFC 9457 & Skema Zod        : src/lib/api/problem.ts, src/lib/skema.ts
- Integrasi Layanan Eksternal & UI Katalog  : src/lib/eksternal/advisory.ts, src/components/KartuAdvisory.tsx, src/app/katalog/page.tsx, src/app/katalog/loading.tsx, src/app/katalog/error.tsx
- Pengujian Otomatis API & Layanan Eksternal: tests/api/, tests/eksternal/

Penunjuk Berkas Bagian B (Autentikasi, Otorisasi, Keamanan OWASP):
- Dokumentasi Keamanan & Matriks Akses      : docs/keamanan.md
- Konfigurasi Better Auth, DAL, RBAC, Proxy : src/lib/auth.ts, src/lib/dal.ts, src/lib/otorisasi.ts, src/proxy.ts, src/lib/log-keamanan.ts, src/app/vault/actions.ts
- Pengujian Keamanan & IDOR (Vitest)        : tests/api/akses-credential.test.ts, tests/api/credential-idor.test.ts, tests/aksi/akses-vault-actions.test.ts, tests/unit/
- Konfigurasi Environment Aman & Dokumentasi: .env.example, README.md, docs/paw/tugas-3.md
```
