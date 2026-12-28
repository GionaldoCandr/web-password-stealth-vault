# Checkpoint Prototipe 3A — Endpoint dan Uji API (Pekan 10)
**Mata Kuliah:** Pengembangan Aplikasi Web (`052355`)  
**Mahasiswa:** Gionaldo Chandrawansah (`105224031`)  
**Produk:** Stealth Password Vault (`web-password-stealth-vault`)  
**Repositori:** `https://github.com/GionaldoCandr/web-password-stealth-vault`

---

## 1. Implementasi Endpoint & Layanan Berjalan ($\ge 5$ Endpoint)

1. `GET /api/v1/credentials` & `POST /api/v1/credentials` (`src/app/api/v1/credentials/route.ts`) — daftar terpaginasi, penyaringan `?kategori=` dan `?q=`, pembuatan entri + `Location` + `revalidateTag("vault-catalog", "max")`.
2. `GET /api/v1/credentials/{id}`, `PATCH`, & `DELETE` (`src/app/api/v1/credentials/[id]/route.ts`) — pemeriksaan kepemilikan `pemilikId`, validasi `minProperties: 1`, dan proteksi integritas `409 Conflict`.
3. `GET /api/v1/credentials/{id}/audit-logs` & `POST` (`src/app/api/v1/credentials/[id]/audit-logs/route.ts`) — relasi 1:N `AuditLog` (`409` bila `deviceId` ganda pada kredensial sama).
4. `GET /api/v1/advisories` (`src/app/api/v1/advisories/route.ts`) — integrasi layanan eksternal GitHub Security Advisories (`Cache-Control: no-store`, `503` saat layanan eksternal gagal).
5. `GET /api/v1/pengguna` (`src/app/api/v1/pengguna/route.ts`) — daftar pengguna DTO minimal khusus `ADMIN`.
6. `POST /api/v1/kripto/alur` (`src/app/api/v1/kripto/alur/route.ts`) — eksekusi kriptografi kunci publik & siklus kunci `v0.3`.

---

## 2. Penanganan Layanan Eksternal (Loading, Timeout, & Fallback)

- **Timeout & Validasi Ketat ([`src/lib/eksternal/advisory.ts`](../../src/lib/eksternal/advisory.ts)):** Memakai `AbortSignal.timeout(3000)` dan skema Zod `SkemaDaftarAdvisory`. Kegagalan HTTP (`5xx`), perubahan skema JSON, *timeout*, maupun gagal DNS/jaringan ditangkap aman dan mengembalikan `null` (bukan crash 500).
- **Antarmuka Pengguna (`/katalog`):**
  - **Loading State:** [`src/app/katalog/loading.tsx`](../../src/app/katalog/loading.tsx) + pembatas `<Suspense>` di [`src/app/katalog/page.tsx`](../../src/app/katalog/page.tsx) merender skeleton `aria-busy="true"` sebelum stream feed tiba.
  - **Kondisi Sebagian / Fallback:** [`src/components/KartuAdvisory.tsx`](../../src/components/KartuAdvisory.tsx) merender kotak status `role="status"` ramah pengguna saat layanan eksternal mengembalikan `null` tanpa menjatuhkan katalog layanan utama.
  - **API Fallback:** `GET /api/v1/advisories` mengembalikan `503 Service Unavailable` berformat RFC 9457 `application/problem+json`.

---

## 3. Hasil Pengujian Otomatis Vitest (`npx vitest run`)

Seluruh rangkaian pengujian endpoint & layanan eksternal mencakup kasus berhasil maupun galat:
- [`tests/api/credentials.test.ts`](../../tests/api/credentials.test.ts): `200` daftar & filter kategori, `400` `?batas=500`, `200` anti-SQLi `?q=`, `201` pembuatan + `Location` + `revalidateTag`, `400` JSON rusak, `422` validasi Zod, `409` duplikat layanan.
- [`tests/api/credentials-id.test.ts`](../../tests/api/credentials-id.test.ts): `200`, `400`, `404`, `PATCH 200/422/404`, `DELETE 409` (ada `AuditLog` anak) dan `204 -> 404`.
- [`tests/api/audit-logs.test.ts`](../../tests/api/audit-logs.test.ts): `200`, `404`, `201`, `422` (`securityRate` di luar `1..5`), `409` (`deviceId` duplikat).
- [`tests/api/advisories.test.ts`](../../tests/api/advisories.test.ts) & [`tests/eksternal/advisory.test.ts`](../../tests/eksternal/advisory.test.ts): `200`, `503`, `400`, serta 4 simulasi kegagalan `vi.stubGlobal("fetch")` (`503`, format JSON berubah, `TimeoutError`, gagal jaringan `TypeError`).

---

## 4. Teks Daring Pengumpulan Checkpoint Prototipe 3A (Siap Salin LMS)

```text
Repository : https://github.com/GionaldoCandr/web-password-stealth-vault
Berkas     : src/app/api/v1/, src/lib/eksternal/advisory.ts, src/app/katalog/loading.tsx, src/components/KartuAdvisory.tsx, tests/api/, tests/eksternal/

Ringkasan Checkpoint Prototipe 3A:
- Enam endpoint RESTful (/api/v1/credentials, /credentials/{id}, /credentials/{id}/audit-logs, /advisories, /pengguna, /kripto/alur) berjalan penuh terhubung ke PostgreSQL 18 / Prisma 7 dan teruji dengan Vitest.
- Penanganan layanan eksternal GitHub Security Advisories memakai server-only fetch + AbortSignal.timeout(3000) + validasi Zod; kondisi gagal memunculkan banner kondisi sebagian pada /katalog, skeleton loading di loading.tsx, dan respons 503 RFC 9457 pada API.
- Keluaran pengujian otomatis Vitest lulus 100% (10 file / 66 kasus uji mencakup kasus normal, validasi Zod 400/422, konflik 409, otorisasi, serta 4 skenario kegagalan layanan eksternal dengan vi.stubGlobal).
```
