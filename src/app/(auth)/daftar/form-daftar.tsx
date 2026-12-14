"use client";

import { useActionState } from "react";
import { UserPlus, User, Mail, KeyRound } from "lucide-react";
import { daftar, type StatusAuth } from "../actions";

export function FormDaftar() {
  const [status, aksi, pending] = useActionState<StatusAuth, FormData>(daftar, {});

  return (
    <form action={aksi} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="name" className="block text-xs font-semibold text-slate-200">
          Nama Lengkap / Alias Operator
        </label>
        <div className="relative">
          <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            required
            minLength={2}
            placeholder="Operator Alpha"
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 pl-10 pr-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="email" className="block text-xs font-semibold text-slate-200">
          Email
        </label>
        <div className="relative">
          <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="operator@contoh.test"
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 pl-10 pr-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="block text-xs font-semibold text-slate-200">
          Kata Sandi (8–128 karakter)
        </label>
        <div className="relative">
          <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            placeholder="Minimal 8 karakter"
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 pl-10 pr-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-600 hover:from-emerald-400 hover:to-cyan-500 disabled:opacity-60 px-4 py-2.5 text-sm font-bold text-slate-950 transition flex items-center justify-center gap-2 cursor-pointer"
      >
        <UserPlus className="w-4 h-4" />
        <span>{pending ? "Mendaftarkan..." : "Daftar Akun Brankas"}</span>
      </button>

      {status.pesan && (
        <p
          aria-live="polite"
          className="rounded-xl border border-red-500/30 bg-red-950/40 px-3 py-2 text-xs text-red-300"
        >
          {status.pesan}
        </p>
      )}
    </form>
  );
}
