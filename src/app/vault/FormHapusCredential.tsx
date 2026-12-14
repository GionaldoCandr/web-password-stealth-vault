"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { hapusCredential, type StatusAksi } from "./actions";

export function FormHapusCredential({
  id,
  variant = "icon",
  redirectTo,
}: {
  id: number;
  variant?: "icon" | "danger";
  redirectTo?: string;
}) {
  const [status, aksi, pending] = useActionState<StatusAksi, FormData>(
    hapusCredential,
    {}
  );

  return (
    <form action={aksi} className="inline-flex flex-col items-end gap-1">
      {/* Nilai id di input tersembunyi tetap dapat dimodifikasi pengguna; server selalu memverifikasi kepemilikan */}
      <input type="hidden" name="id" value={id} />
      {redirectTo && <input type="hidden" name="redirectTo" value={redirectTo} />}
      {variant === "danger" ? (
        <button
          type="submit"
          disabled={pending}
          className="px-4 py-2.5 bg-red-600/80 hover:bg-red-600 disabled:opacity-60 text-white font-bold text-xs rounded-xl transition flex items-center gap-2 cursor-pointer shadow-lg shadow-red-950/60"
        >
          <Trash2 className="w-4 h-4" />
          <span>
            {pending
              ? "Menghapus..."
              : "Hapus Kredensial & Seluruh Log Terkait"}
          </span>
        </button>
      ) : (
        <button
          type="submit"
          disabled={pending}
          title="Hapus Kredensial dan Log Audit terkait (Transaksi Atomik)"
          className="p-1.5 bg-red-950/30 hover:bg-red-900/50 disabled:opacity-60 text-red-400 border border-red-500/20 hover:border-red-500/40 rounded-lg text-xs transition cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
      {status.pesan && (
        <span aria-live="polite" className="text-[11px] text-amber-300">
          {status.pesan}
        </span>
      )}
    </form>
  );
}
