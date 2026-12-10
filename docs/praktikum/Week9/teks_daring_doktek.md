# Teks Daring Pengumpulan Dokumen Teknis Modul 9
## Konsumsi Layanan dan Pengujian API — Stealth Password Vault

---

**Dokumen Teknis Modul 9 — Konsumsi Layanan dan Pengujian API**  
- **Nama Mahasiswa:** Gionaldo Chandrawansah  
- **NIM:** 105224031  
- **Mata Kuliah:** Praktikum Pengembangan Aplikasi Web (052356) · 1 SKS · Semester 5  
- **Dosen Pengampu:** Muhammad Fakhrul Safitra, S.Kom., M.Kom.  
- **Produk:** Stealth Password Vault (`web-password-stealth-vault`)  
- **Tautan Berkas Dokumen Teknis di GitHub:**  
  https://github.com/GionaldoCandr/web-password-stealth-vault/blob/main/docs/praktikum/Week9/modul-09.md  
- **Tautan Kontrak OpenAPI 3.1:**  
  https://github.com/GionaldoCandr/web-password-stealth-vault/blob/main/docs/api/openapi.yaml  
- **Branch Kerja:**  
  `main` di https://github.com/GionaldoCandr/web-password-stealth-vault  

### Ringkasan Capaian & Verifikasi Modul 9
1. **Layanan Eksternal Server-Only (`/api/v1/advisories` & `src/lib/eksternal/advisory.ts`):**
   - Mengonsumsi **GitHub Global Security Advisories API** (`GET https://api.github.com/advisories?type=reviewed&per_page=3`) secara aman dari server (`import "server-only"`, timeout 3 detik via `AbortSignal.timeout(3000)`, cek `res.ok`, validasi Zod `safeParse`, fallback `null` -> `503 application/problem+json`).
   - Parameter `?batas` divalidasi (`1..10`) dengan `400 Bad Request` dan respons `200 OK` menyertakan header `Cache-Control: no-store`.
2. **Cache Components (`next.config.ts`) & Batas Keamanan:**
   - `cacheComponents: true` & `partialPrefetching: true` aktif.
   - Data bersama publik (`daftarLayananPublik()` di `src/lib/layanan/katalog.ts` pada `/katalog`) memproyeksikan hanya field non-rahasia dengan `"use cache"`, `cacheLife("hours")`, `cacheTag("vault-catalog")`, dan dibatalkan oleh `revalidateTag("vault-catalog", "max")` pasca mutasi `POST`/`PATCH`/`DELETE` serta `updateTag("vault-catalog")` di Server Actions.
   - Data per pengguna / sensitif (`VaultCredential` lengkap & `AuditLog` pada `/vault`, `/vault/[id]`) serta `KartuAdvisory` dijalankan pada *request-time* dengan `await connection()` di dalam `<Suspense>`.
3. **Kondisi Antarmuka & Pengujian API Vitest 5 (`produk_test`):**
   - Dilengkapi `loading.tsx`, `error.tsx` (`retry()`), dan kondisi sebagian `role="status"` pada `KartuAdvisory`.
   - **29/29 uji Vitest lulus** di 5 berkas uji (`tests/api/credentials.test.ts`, `tests/api/credentials-id.test.ts`, `tests/api/audit-logs.test.ts`, `tests/api/advisories.test.ts`, `tests/eksternal/advisory.test.ts`) mencakup 8 endpoint OpenAPI, 4 skenario kegagalan fetch tiruan, verifikasi `revalidateTag`, dan uji mutasi `422 -> 400`.
   - `npx @redocly/cli lint docs/api/openapi.yaml`, `npx tsc --noEmit`, `npm run lint`, dan `npm run build` seluruhnya lulus bersih.
