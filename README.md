# STEALTH PASSWORD VAULT — WEB HUB (`v0.3`)
## Portal Interaktif, RESTful API ter-OpenAPI, Better Auth RBAC, & Kriptografi Hibrida

[![Next.js](https://img.shields.io/badge/Next.js-16.4.6-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.0-blue?style=flat-square&logo=react)](https://react.dev/)
[![Prisma ORM](https://img.shields.io/badge/Prisma-7.10.1-2D3748?style=flat-square&logo=prisma)](https://www.prisma.io/)
[![Better Auth](https://img.shields.io/badge/Auth-Better_Auth_1.7-10B981?style=flat-square)](https://www.better-auth.com/)
[![OpenAPI](https://img.shields.io/badge/OpenAPI-3.1.0-6BA539?style=flat-square)](docs/api/openapi.yaml)
[![Milestone](https://img.shields.io/badge/Milestone-v0.3-cyan?style=flat-square)](https://github.com/GionaldoCandr/web-password-stealth-vault)

Web Hub resmi dari ekosistem terintegrasi **Stealth Password Vault** ([`web-password-stealth-vault`](https://github.com/GionaldoCandr/web-password-stealth-vault) + komponen desktop/CLI [`password-manager-stealth`](https://github.com/GionaldoCandr/password-manager-stealth)) yang dikembangkan melintasi **Milestone 1 (`v0.1`)**, **Milestone 2 (`v0.2`)**, dan **Milestone 3 (`v0.3`)**.

---

## Perkembangan Fitur (`v0.1` $\rightarrow$ `v0.2` $\rightarrow$ `v0.3`)

| Lapisan | Milestone 1 (`v0.1`) | Milestone 2 (`v0.2`) | Milestone 3 (`v0.3`) |
| :--- | :--- | :--- | :--- |
| **Antarmuka & Guide** | Beranda, Guidebook multi-platform, Interactive Lab | Rute brankas `/vault`, `/vault/[id]`, form `useActionState` | `/katalog` (Cache Components + Advisory), `/masuk`, `/daftar`, `/admin/pengguna`, Lab Kriptografi `v0.3` |
| **Penyimpanan Data** | Memori volatil sisi peramban (Zustand) | PostgreSQL 18 + Prisma ORM 7 (`VaultCredential` & `AuditLog`) | Ditambah tabel sesi & pengguna (`User`, `Session`, `Account`, `Verification`), `pemilikId` pada brankas |
| **API & Layanan** | Tidak ada API backend | Server Actions CRUD dengan validasi Zod 4 | **6 grup Route Handlers `/api/v1/**`**, standar galat **RFC 9457**, OpenAPI 3.1 tervalidasi, & feed eksternal **GitHub Security Advisories** |
| **Keamanan & Akses** | Konsep sandbox lokal | Validasi skema server & transaksi atomik | **`better-auth@1.7.30` (`scrypt`)**, **RBAC (`PENGGUNA`/`ADMIN`)**, DAL + kepemilikan `pemilikId` (`404` anti-IDOR), mitigasi **8 kategori OWASP Top 10:2025**, & JSON audit log UTC |
| **Kriptografi & Infra** | Simulasi AES-GCM | Konteks terstruktur | **`src/lib/kripto-tugas3.ts`** (X25519+Ed25519+HKDF+KEK-DEK kompatibel CLI Python), `Dockerfile` non-root + `/run/secrets/*` |

---

## Arsitektur RESTful API & Integrasi Layanan (`Bagian A`)

Seluruh endpoint berada di bawah prefix `/api/v1`, mengembalikan JSON standar serta galat **Problem Details (RFC 9457)** (`Content-Type: application/problem+json`) melalui [`src/lib/api/problem.ts`](src/lib/api/problem.ts), dan terdokumentasi di [**`docs/api/openapi.yaml`**](docs/api/openapi.yaml).

| Endpoint (`/api/v1`) | Metode | Deskripsi | Hak Akses |
| :--- | :---: | :--- | :--- |
| `/credentials` | `GET`, `POST` | Daftar paginasi (`?halaman=&batas=&kategori=&q=`) & pembuatan kredensial | Terautentikasi (`pemilikId`) |
| `/credentials/{id}` | `GET`, `PATCH`, `DELETE` | Detail, ubah sebagian (`minProperties: 1`), & hapus (`409` bila berelasi `AuditLog`) | Pemilik atau `ADMIN` |
| `/credentials/{id}/audit-logs` | `GET`, `POST` | Riwayat & pencatatan audit perangkat (unik per `credentialId, deviceId`) | Pemilik atau `ADMIN` |
| `/advisories` | `GET` | Feed *GitHub Global Security Advisories* (`server-only`, timeout `3s`, fallback `503`) | Publik (`katalog:lihat`) |
| `/pengguna` | `GET` | Daftar akun DTO minimal tanpa sandi atau token sesi | Khusus **`ADMIN`** (`403` untuk `PENGGUNA`) |
| `/kripto/alur` | `POST` | Simulasi alur `Sign-then-Encrypt` (X25519+Ed25519+HKDF) & siklus kunci KEK-DEK | Terautentikasi (`kripto:simulasi`) |

> Endpoint utilitas tambahan di luar `/api/v1`: `GET /api/health` (probe kesehatan container) dan `/api/auth/[...all]` (endpoint Better Auth dengan pembatasan rate limit `/sign-in/email`).

### Integrasi Layanan Eksternal & Cache Components (`/katalog`)
- [`src/lib/eksternal/advisory.ts`](src/lib/eksternal/advisory.ts) memanggil `SECURITY_ADVISORY_API_URL` (`https://api.github.com/advisories`) khusus dari server (`import "server-only"`) dengan **`AbortSignal.timeout(3000)`**, validasi **Zod**, dan opsional `SECURITY_ADVISORY_TOKEN`.
- Halaman [`/katalog`](src/app/katalog/page.tsx) memisahkan **data publik bersama** (`daftarLayananPublik` memakai `"use cache"` `cacheLife("hours")` + `cacheTag("vault-catalog")` yang dibatalkan otomatis dengan `revalidateTag("vault-catalog", "max")` saat mutasi) dari **feed dinamis eksternal** (`KartuAdvisory` di dalam `<Suspense>` + [`loading.tsx`](src/app/katalog/loading.tsx) + tampilan kondisi sebagian saat gagal).

---

## Autentikasi, Otorisasi, dan Keamanan OWASP (`Bagian B`)

Ringkasan lengkap tersedia pada [**`docs/keamanan.md`**](docs/keamanan.md):
- **Autentikasi (`better-auth@1.7.30`):** Sesi *stateful* di PostgreSQL (masa berlaku 7 hari), cookie `httpOnly`, hash sandi lambat `scrypt`, penguncian kolom `role` (`input: false`), serta *rate limiting* `5 req / 60s` pada login.
- **Matriks Peran & Penegakan Server:** Dua peran (`PENGGUNA`, `ADMIN`) dan `Tamu`. Penegakan berlapis di [`src/lib/dal.ts`](src/lib/dal.ts) (`ambilSesi`, `sesiWajib`), [`src/lib/otorisasi.ts`](src/lib/otorisasi.ts) (`boleh`, `cakupanCredential`, `cakupanAuditLog`), seluruh Route Handlers, dan seluruh Server Actions ([`src/app/vault/actions.ts`](src/app/vault/actions.ts)). Objek milik pengguna lain dijawab **`404 Not Found`** semantik (anti-IDOR).
- **Mitigasi OWASP Top 10:2025:** Mencakup **`A01`**, **`A05` (SQLi & XSS)**, **`A02`**, **`A03`**, **`A07`**, **`A09`**, dan **`A10`**, lengkap dengan bukti sebelum–sesudah pada `docs/bukti/`, header keamanan di `next.config.ts`, dan pelaporan keterbatasan/risiko residual.

---

## Konfigurasi, Menjalankan Aplikasi, dan Pengujian

### 1. Variabel Lingkungan (Tanpa Nilai Rahasia di Repo)
Salin [`.env.example`](.env.example) menjadi `.env` (dan `.env.test` dengan basis data uji terpisah):
```env
DATABASE_URL="postgresql://<user>:<password>@localhost:5432/produk?schema=public"
BETTER_AUTH_SECRET="<acak-csprng-minimal-32-karakter>"
BETTER_AUTH_URL="http://localhost:3000"
SECURITY_ADVISORY_API_URL="https://api.github.com/advisories"
SECURITY_ADVISORY_TOKEN=""
```

### 2. Instalasi, Migrasi, & Seeding Sintetis
```bash
npm install
npx prisma migrate deploy
npx prisma generate
npx tsx prisma/seed.ts
npm run dev
```

### 3. Pengujian Otomatis, Validasi OpenAPI, Lint, & Build
```bash
# 1. Validasi OpenAPI 3.1 (memastikan sinkron dengan API & RFC 9457)
npx @redocly/cli lint docs/api/openapi.yaml

# 2. Pengujian otomatis Vitest (API, layanan eksternal, autentikasi, IDOR, Server Actions, Kriptografi)
npx vitest run

# 3. Pemeriksaan tipe TypeScript, ESLint, dan build produksi
npx tsc --noEmit
npm run lint
npm run build
```

---

## Struktur Direktori Utama (`v0.3`)
```text
web-password-stealth-vault/
├── .env.example                 # Templat environment variables tanpa kredensial rahasia
├── docs/
│   ├── api/openapi.yaml         # Spesifikasi OpenAPI 3.1 tervalidasi Redocly + bruno/
│   ├── keamanan.md              # Matriks akses, OWASP Top 10:2025, & risiko residual
│   ├── kebutuhan.md             # Keterlacakan kebutuhan produk K-01 s.d. K-10
│   ├── bukti/                   # Cuplikan bukti verifikasi sebelum–sesudah A01..A09
│   └── paw/                     # Dokumen Checkpoint 3A, Prototipe 3A, 3B, & Tugas 3 v0.3
├── prisma/                      # schema.prisma, migrations/, & seed data sintetis
├── src/
│   ├── proxy.ts                 # Redirect UX optimistik sebelum DAL server
│   ├── app/api/v1/              # 6 grup Route Handlers RESTful v1 + /api/health & /api/auth
│   ├── app/(auth)/              # Halaman /masuk & /daftar Better Auth
│   ├── app/vault/ & admin/      # Brankas persisten berpemilik & manajemen pengguna ADMIN
│   ├── app/katalog/             # Direktori layanan publik (Cache Components) & Advisory
│   └── lib/                     # auth.ts, dal.ts, otorisasi.ts, skema.ts, problem.ts, advisory.ts, kripto-tugas3.ts, log-keamanan.ts
└── tests/                       # Suite Vitest api/, aksi/, eksternal/, & unit/ (10 file / 66 uji)
```
