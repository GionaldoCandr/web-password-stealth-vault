import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, UserCheck } from "lucide-react";
import { FormDaftar } from "./form-daftar";

export const metadata: Metadata = {
  title: "Daftar Akun | Stealth Password Vault",
  description: "Pendaftaran akun baru peran standar PENGGUNA di Stealth Password Vault.",
};

export default function HalamanDaftar() {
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
          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
            Default Role: PENGGUNA
          </span>
        </div>

        <div className="space-y-1.5 text-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 flex items-center justify-center mx-auto mb-3">
            <UserCheck className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-white">Daftar Akun Baru</h1>
          <p className="text-xs text-slate-400">
            Kata sandi disimpan menggunakan fungsi hash lambat <code>scrypt</code> melalui Better Auth.
          </p>
        </div>

        <FormDaftar />

        <p className="text-center text-xs text-slate-400">
          Sudah memiliki akun?{" "}
          <Link href="/masuk" className="text-cyan-400 hover:text-cyan-300 font-semibold underline">
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
