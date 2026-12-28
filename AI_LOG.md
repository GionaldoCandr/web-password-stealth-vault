# LOG PENGGUNAAN KECERDASAN BUATAN (AI_LOG.md)
## Stealth Password Vault Ecosystem v1.0.0
**Mata Kuliah:** Kriptografi (052357), Keamanan Komputasi dan Siber (052353), Pengembangan Aplikasi Web (052355/052356)  
**Mahasiswa:** Gionaldo Chandrawansah (NIM: 105224031)  
**Dosen Pengampu:** Muhammad Fakhrul Safitra, S.Kom., M.Kom.  
**Program Studi:** Ilmu Komputer, Universitas Pertamina  

---

### Pernyataan Kejujuran Akademik
Dokumen ini disusun sebagai wujud transparansi, akuntabilitas, dan integritas akademik dalam pemanfaatan alat bantu Kecerdasan Buatan (AI) selama pengerjaan Final Project terintegrasi. Mahasiswa memahami sepenuhnya seluruh arsitektur, basis kode, mekanisme kriptografi, dan kontrol keamanan yang diimplementasikan, serta bertanggung jawab penuh atas setiap baris kode pada demonstrasi individual.

---

### Catatan Penggunaan AI per Tahapan Pengembangan

| No | Tanggal & Sesi | Alat AI | Peran & Prompt Permintaan | Saran / Kode yang Dihasilkan AI | Verifikasi & Keputusan Mahasiswa |
| :---: | :---: | :---: | :--- | :--- | :--- |
| 1 | Pekan 03–04 | Antigravity AI / Claude 3.5 | Merancang skema Zod 4 dan Server Actions pada Next.js | Menyarankan struktur validasi sintaks form dan pemanggilan `cookies()` HttpOnly | **Diverifikasi & Disesuaikan:** Mahasiswa memisahkan validasi semantik (pengecekan hash) ke dalam Server Action terpisah agar tidak membocorkan logika ke client bundle. |
| 2 | Pekan 06–08 | Antigravity AI | Merancang algoritma sinkronisasi P2P multi-device | Menyarankan penggunaan model CRDT (Conflict-free Replicated Data Type) Last-Write-Wins | **Diverifikasi & Diuji:** Mahasiswa menuliskan fungsi `merge_crdt_items` di Rust dan menambahkan penanganan timestamp millisecond UTC agar tahan jeda clock skew. |
| 3 | Pekan 11–12 | Antigravity AI | Pemetaan register risiko ke taktik MITRE ATT&CK | Mengidentifikasi teknik T1056.001 (Keylogging), T1005 (Data from Local System), dan T1070.004 (File Deletion) | **Diverifikasi:** Mahasiswa mencocokkan teknik dengan arsitektur memori in-memory volatile store dan launcher `Win + R`. |
| 4 | Pekan 14–15 | Antigravity AI | Penandatanganan biner APK Android dan Zipalign | Menyusun draft skrip PowerShell untuk memanggil `apksigner` dan `zipalign` Android Build-Tools | **Diverifikasi:** Mahasiswa memvalidasi path SDK lokal, membuat keystore debug resmi, dan menguji instalasi langsung pada perangkat smartphone fisik. |
| 5 | Pekan 16 | Antigravity AI | Pemecahan masalah error `localhost:1420` WebView2 pada PC | Mengidentifikasi bahwa biner ter-compile via raw `cargo build` bukan `tauri build` | **Diverifikasi & Diperbaiki:** Mahasiswa menjalankan kompilasi ulang dengan `tauri build --no-bundle` sehingga seluruh frontend assets ter-bundle offline di dalam binary `.exe`. |
| 6 | Pekan 16 | Antigravity AI | Penyusunan test suite otomatis di Rust (`cargo test`) | Menyarankan 8 skenario pengujian unit & integrasi untuk `lib.rs` | **Diverifikasi:** Mahasiswa memastikan terdapat 3 uji negatif bermakna dan 1 uji kritis integritas data (`test_persistent_state_roundtrip_integrity`) yang lulus 100%. |
| 7 | Pekan 09–12 | Antigravity AI | Kontainerisasi produksi `Dockerfile`, entrypoint pembaca Docker Secrets `/run/secrets/*`, healthcheck `/api/health`, serta log JSON terstruktur UTC untuk integrasi Loki/Grafana (Tugas 3 KKS) | Menyusun multi-stage non-root `node:24-alpine` (`1001:1001`), `.dockerignore` bebas `.env`, pembaruan `src/lib/log-keamanan.ts` & `src/lib/auth.ts` dengan *redaction* | **Diverifikasi & Diuji:** Mahasiswa menguji `tests/unit/log-keamanan.test.ts` (Vitest 61/61 lulus terhadap PostgreSQL lokal), `tsc --noEmit`, `eslint`, `npm run build` (21/21 halaman), serta simulasi 21 baris log JSON ke server `next start`. |
| 8 | Pekan 10–13 | Antigravity AI | Penyelarasan Kriptografi Tugas 3 (`v0.3`) pada Web Hub (`src/lib/kripto-tugas3.ts`, `POST /api/v1/kripto/alur`, & `LabKriptoHibridaPanel.tsx`) | Mengimplementasikan `node:crypto` X25519 + Ed25519 + HKDF-SHA256 + AES-256-GCM + `KEK->DEK` + registri kunci berversi kompatibel dengan `stealth_vault_crypto` Python, dilindungi sesi `ambilSesi()` & Zod | **Diverifikasi & Diuji:** Mahasiswa menjalankan `tests/unit/kripto-tugas3.test.ts` (menguji vektor RFC 7748 §6.1, uji negatif tamper/AAD/kunci asing/`epk` nol, autentikasi `401`, rotasi KEK-DEK, dan audit kompromi `MENCURIGAKAN`), `tsc --noEmit`, serta build Next.js 16. |
| 9 | Pekan 9–13 (PAW) | Antigravity AI | Pemutakhiran OpenAPI (`docs/api/openapi.yaml`), penyusunan rekap Checkpoint 3A, Prototipe 3A, 3B (`checkpoint-3b`), Tugas 3 PAW (`v0.3`), dan pembaruan `README.md` + `docs/keamanan.md` | Menambahkan kontrak `/kripto/alur` ke `openapi.yaml`, melengkapi matriks akses 12 izin, justifikasi Better Auth vs Auth.js, tabel 8 kontrol OWASP Top 10:2025, serta laporan pengujian API & keamanan | **Diverifikasi & Diuji:** Mahasiswa memvalidasi spesifikasi via `@redocly/cli lint docs/api/openapi.yaml`, mengeksekusi seluruh rangkaian `npx vitest run` (normal, galat, layanan eksternal, autentikasi, IDOR), `tsc --noEmit`, `eslint`, dan `next build`. |
| 10 | Pekan 13 (Modul 12) | Antigravity AI | Konfigurasi Vitest dua project (`unit`, `integrasi`), cakupan `v8`, `tests/fixture.ts`, `prisma/seed-uji.ts`, Playwright E2E (`playwright.config.ts`, `e2e/*.ts`), `.github/dependabot.yml`, audit produksi `npm audit`, serta penyusunan `docs/praktikum/modul-12.md` | Memperketat `skemaCredentialDasar` menjadi `z.strictObject`, menambahkan penjaga `DATABASE_URL` (`_uji`), mengganti seed `auth.api.signUpEmail` ke `hashPassword` dari `better-auth/crypto` agar bebas galat `server-only`, menyusun tes unit/integrasi/E2E termasuk akses tidak sah (`401`/`403`/`404`/`409`) dan header keamanan CSP | **Diverifikasi & Diuji:** Mahasiswa memverifikasi uji berubah merah lewat dua mutasi kontrol sengaja (`pemilikId` di `src/app/vault/actions.ts` dan melepas `cakupanCredential(p)` di `src/lib/layanan/credential.ts`), lalu mengembalikan kode bersih; mengeksekusi `npm run test:unit` (`53/53`), `npm run test:integrasi` (`54/54`), `npm run test:cakupan` (`107/107`, `Lines 82.37%`), `npx playwright test` (`14/14`), serta `npm audit --omit=dev --audit-level=high`. |

---

### Bagian Kode yang Ditolak atau Diubah dari Saran AI
1. **Penyimpanan Kunci Kriptografi di LocalStorage Browser:** AI sempat menyarankan penyimpanan token sinkronisasi pada LocalStorage extension; mahasiswa menolaknya dan menggantinya dengan in-memory session variable untuk mencegah pencurian token oleh ekstensi lain (*Cross-Extension Scripting*).
2. **Penggunaan Cloud WebSocket Relay:** AI awalnya menyarankan penggunaan WebSocket server pihak ketiga untuk sinkronisasi HP-PC; mahasiswa menolak skema cloud tersebut dan mempertahankan protokol murni P2P Wi-Fi Socket (*Zero-Knowledge, Zero-Cloud*) demi kedaulatan privasi data pengguna.

