"use client";

import { useEffect } from "react";

export default function GalatKatalog({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("galat katalog", error.digest);
  }, [error]);

  return (
    <main
      className="min-h-[60vh] flex items-center justify-center p-4"
      role="alert"
    >
      <div className="max-w-lg w-full rounded-2xl border border-red-500/40 bg-slate-900/90 p-6 space-y-4 shadow-2xl">
        <h1 className="text-2xl font-bold text-red-400">
          Katalog gagal dimuat
        </h1>
        <p className="text-sm text-slate-300">
          Periksa koneksi Anda ke server atau basis data, lalu coba lagi.
        </p>
        <p className="text-xs font-mono text-slate-400">
          Digest galat: {error.digest ?? "lokal-development"}
        </p>
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-xl bg-cyan-600 hover:bg-cyan-500 px-4 py-2 text-sm font-semibold text-white transition cursor-pointer"
        >
          Coba lagi
        </button>
      </div>
    </main>
  );
}
