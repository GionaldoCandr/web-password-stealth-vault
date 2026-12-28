import React, { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import {
  ArrowLeft,
  Clock,
  Database,
  Layers,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { daftarLayananPublik } from "@/lib/layanan/katalog";
import KartuAdvisory from "@/components/KartuAdvisory";

export const metadata: Metadata = {
  title: "Katalog Layanan & Threat Advisory | Stealth Password Vault",
  description:
    "Direktori katalog layanan publik bercache (Cache Components) dan feed Threat Advisory real-time server-only.",
};

const kategoriBadge = (category: string) => {
  switch (category) {
    case "campus":
      return "bg-emerald-500/10 text-emerald-300 border-emerald-500/25";
    case "finance":
      return "bg-amber-500/10 text-amber-300 border-amber-500/25";
    case "work":
      return "bg-blue-500/10 text-blue-300 border-blue-500/25";
    case "social":
      return "bg-purple-500/10 text-purple-300 border-purple-500/25";
    default:
      return "bg-slate-500/10 text-slate-300 border-slate-500/25";
  }
};

async function DaftarLayananCache() {
  await connection();
  const { items, diambilPada } = await daftarLayananPublik();
  const pukul = new Date(diambilPada).toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
  });

  return (
    <>
      <div className="flex justify-end">
        <p className="inline-flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-xl bg-slate-950/90 border border-cyan-500/30 text-cyan-300">
          <Clock className="w-3.5 h-3.5 text-cyan-400" />
          <span>Data diambil pukul {pukul} WIB</span>
        </p>
      </div>

      <section aria-labelledby="judul-katalog" className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <h2 id="judul-katalog" className="text-sm font-bold text-white">
            Daftar Layanan Terdaftar ({items.length})
          </h2>
          <span className="text-[11px] font-mono text-slate-400">
            cacheLife(&quot;hours&quot;) · revalidateTag(&quot;vault-catalog&quot;, &quot;max&quot;)
          </span>
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-8 text-center text-sm text-slate-400">
            Belum ada layanan publik terdaftar pada katalog.
          </div>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl border border-slate-700/60 bg-slate-900/75 p-4 flex flex-col justify-between gap-3 hover:border-cyan-400/50 transition"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${kategoriBadge(
                        item.category
                      )}`}
                    >
                      {item.category}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      #{item.id}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white truncate">
                    {item.service}
                  </h3>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs">
                  {item.isActive ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Aktif
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <AlertCircle className="w-3.5 h-3.5" /> Nonaktif
                    </span>
                  )}
                  <Link
                    href={`/vault/${item.id}`}
                    className="text-cyan-400 hover:text-cyan-300 font-semibold"
                  >
                    Inspeksi Privat &rarr;
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default function HalamanKatalog() {
  return (
    <div className="min-h-screen bg-[#0c1427] text-slate-100 flex flex-col font-sans">
      <header className="border-b border-slate-700/60 bg-slate-900/80 backdrop-blur-md sticky top-0 z-40 px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/60 text-slate-300 hover:text-white hover:border-slate-600 transition flex items-center gap-1.5 text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Beranda</span>
          </Link>
          <div className="h-4 w-px bg-slate-800 hidden sm:block" />
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded-lg">
              <Layers className="w-4 h-4" />
            </span>
            <div>
              <h1 className="text-sm font-bold text-white flex items-center gap-2">
                Katalog Layanan &amp; Threat Advisory
                <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 rounded">
                  Modul 9
                </span>
              </h1>
              <p className="text-[10px] text-slate-400">
                Data Bersama (&quot;use cache&quot; · cacheLife &apos;hours&apos;) + Layanan Eksternal Server-Only
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/masuk"
            className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-semibold transition"
          >
            Masuk
          </Link>
          <Link
            href="/vault"
            className="px-3 py-1.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Kelola Brankas (/vault)</span>
          </Link>
        </div>
      </header>

      <main id="konten" className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        <div className="rounded-2xl border border-slate-700/60 bg-slate-900/75 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-white">
                Direktori Katalog Layanan Publik
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Hanya metadata publik (<code>service</code>, <code>category</code>, <code>isActive</code>) yang disimpan pada shared cache (<code>cacheTag(&quot;vault-catalog&quot;)</code>). Username dan ciphertext kredensial tetap berada di segmen request-time <code>/vault</code>.
              </p>
            </div>
          </div>
        </div>

        {/* Bagian lambat (layanan eksternal live) ditempatkan dalam Suspense agar tidak memblokir katalog */}
        <Suspense
          fallback={
            <div
              role="status"
              className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-4 text-sm text-slate-400 animate-pulse"
            >
              Memuat Threat Advisory terkini dari GitHub Security Advisories...
            </div>
          }
        >
          <KartuAdvisory />
        </Suspense>

        <Suspense
          fallback={
            <div
              role="status"
              className="rounded-2xl border border-slate-700/60 bg-slate-900/60 p-6 text-sm text-slate-400 animate-pulse"
            >
              Memuat katalog layanan publik bercache...
            </div>
          }
        >
          <DaftarLayananCache />
        </Suspense>
      </main>
    </div>
  );
}
