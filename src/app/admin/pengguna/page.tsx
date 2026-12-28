import { Suspense } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { connection } from "next/server";
import { ArrowLeft, ShieldAlert, Users } from "lucide-react";
import { sesiWajib } from "@/lib/dal";
import { catatKejadian, ekstrakIp } from "@/lib/log-keamanan";
import { boleh } from "@/lib/otorisasi";
import { prisma } from "@/lib/prisma";
import { TombolKeluar } from "@/components/TombolKeluar";

async function AdminPenggunaContent() {
  await connection();
  const p = await sesiWajib();

  if (!boleh(p, "pengguna:lihat")) {
    const ip = ekstrakIp(await headers());
    catatKejadian("akses_ditolak", {
      userId: p.id,
      rute: "/admin/pengguna",
      route: "/admin/pengguna",
      ip,
      status: 403,
    });
    return (
      <main className="min-h-[60vh] flex items-center justify-center p-4" role="alert">
        <div className="max-w-md w-full rounded-2xl border border-red-500/40 bg-slate-900/90 p-6 space-y-3 text-center">
          <ShieldAlert className="w-10 h-10 text-red-400 mx-auto" />
          <h1 className="text-xl font-bold text-red-300">403 — Akses Ditolak</h1>
          <p className="text-xs text-slate-300">
            Peran Anda (<code>{p.peran}</code>) tidak memiliki izin <code>pengguna:lihat</code>.
          </p>
          <Link
            href="/vault"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 text-cyan-300 text-xs font-semibold hover:bg-slate-700 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Brankas</span>
          </Link>
        </div>
      </main>
    );
  }

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      _count: { select: { credentials: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return (
    <main className="max-w-5xl w-full mx-auto p-4 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/vault"
            className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/60 text-slate-300 hover:text-white transition flex items-center gap-1.5 text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Brankas</span>
          </Link>
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-amber-400" />
            <div>
              <h1 className="text-base font-bold text-white">
                Daftar Akun Pengguna (Khusus ADMIN)
              </h1>
              <p className="text-[11px] text-slate-400">
                DTO minimal tanpa sandi atau token sesi · endpoint API: <code>GET /api/v1/pengguna</code>
              </p>
            </div>
          </div>
        </div>
        <TombolKeluar />
      </div>

      <div className="rounded-2xl border border-slate-700/60 bg-slate-900/80 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400 uppercase font-mono text-[10px]">
            <tr>
              <th className="px-4 py-3">Nama</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Peran</th>
              <th className="px-4 py-3">Jumlah Kredensial</th>
              <th className="px-4 py-3">Terdaftar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-slate-800/40">
                <td className="px-4 py-3 font-semibold text-white">{u.name}</td>
                <td className="px-4 py-3 font-mono text-cyan-300">{u.email}</td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[11px]">
                    {u.role ?? "PENGGUNA"}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono">{u._count.credentials}</td>
                <td className="px-4 py-3 text-slate-400">
                  {u.createdAt.toLocaleDateString("id-ID")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}

export default function AdminPenggunaPage() {
  return (
    <div className="min-h-screen bg-[#0c1427] text-slate-100">
      <Suspense fallback={<div className="p-8 text-sm text-slate-400">Memuat data pengguna...</div>}>
        <AdminPenggunaContent />
      </Suspense>
    </div>
  );
}
