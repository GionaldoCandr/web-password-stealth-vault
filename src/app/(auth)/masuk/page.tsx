import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Shield } from "lucide-react";
import { FormMasuk } from "./form-masuk";

export const metadata: Metadata = {
  title: "Masuk | Stealth Password Vault",
  description: "Autentikasi sesi terproteksi Better Auth pada Stealth Password Vault.",
};

export default function HalamanMasuk() {
  return (
    <div className="min-h-screen bg-[#0c1427] text-slate-100 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-700/60 bg-slate-900/85 p-6 sm:p-8 shadow-2xl backdrop-blur-md space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-cyan-300 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Beranda</span>
          </Link>
          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/30">
            Better Auth 1.x
          </span>
        </div>

        <div className="space-y-1.5 text-center">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/25 text-cyan-400 flex items-center justify-center mx-auto mb-3">
            <Shield className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-white">Masuk ke Stealth Vault</h1>
          <p className="text-xs text-slate-400">
            Autentikasi berbasis sesi basis data dan proteksi kepemilikan kredensial.
          </p>
        </div>

        <FormMasuk />

        <p className="text-center text-xs text-slate-400">
          Belum memiliki akun brankas?{" "}
          <Link href="/daftar" className="text-cyan-400 hover:text-cyan-300 font-semibold underline">
            Daftar di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
