"use client";

import { useActionState } from "react";
import { LogIn, Mail, KeyRound } from "lucide-react";
import { masuk, type StatusAuth } from "../actions";

export function FormMasuk() {
  const [status, aksi, pending] = useActionState<StatusAuth, FormData>(masuk, {});

  return (
    <form action={aksi} className="space-y-4">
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
          Kata Sandi
        </label>
        <div className="relative">
          <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="Minimal 8 karakter"
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 pl-10 pr-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-60 px-4 py-2.5 text-sm font-bold text-slate-950 transition flex items-center justify-center gap-2 cursor-pointer"
      >
        <LogIn className="w-4 h-4" />
        <span>{pending ? "Memproses..." : "Masuk ke Brankas"}</span>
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
