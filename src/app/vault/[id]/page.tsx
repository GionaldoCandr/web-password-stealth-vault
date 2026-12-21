import React, { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { sesiWajib } from "@/lib/dal";
import { detailCredentialLengkapMilik } from "@/lib/layanan/credential";
import { TombolKeluar } from "@/components/TombolKeluar";
import { FormEditCredential } from "./FormEditCredential";
import { FormTambahAudit } from "./FormTambahAudit";
import { FormHapusCredential } from "../FormHapusCredential";
import { hapusAuditLog } from "../actions";
import {
  ArrowLeft,
  KeyRound,
  Activity,
  Trash2,
  AlertOctagon,
  Laptop,
  CheckCircle2,
} from "lucide-react";

interface PageProps {
  params: Promise<{ id: string }>;
}

async function DetailCredentialContent({ params }: PageProps) {
  await connection();
  const p = await sesiWajib();
  const { id } = await params;
  const numId = parseInt(id, 10);

  if (isNaN(numId) || !/^\d+$/.test(id)) {
    notFound();
  }

  // Filter kepemilikan: bila bukan milik pengguna (kecuali ADMIN), dikembalikan null -> 404
  const credential = await detailCredentialLengkapMilik(p, numId);

  if (!credential) {
    notFound();
  }

  const getCategoryBadge = (category: string) => {
    switch (category) {
      case "campus":
        return { label: "Kampus", color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" };
      case "finance":
        return { label: "Finansial", color: "bg-amber-500/10 text-amber-400 border-amber-500/20" };
      case "work":
        return { label: "Pekerjaan", color: "bg-blue-500/10 text-blue-400 border-blue-500/20" };
      case "social":
        return { label: "Sosial", color: "bg-purple-500/10 text-purple-400 border-purple-500/20" };
      default:
        return { label: category, color: "bg-slate-500/10 text-slate-400 border-slate-500/20" };
    }
  };

  const badge = getCategoryBadge(credential.category);

  return (
    <div className="min-h-screen bg-[#0c1427] text-slate-100 flex flex-col font-sans">
      {/* Top Header Bar */}
      <header className="border-b border-slate-700/60 bg-slate-900/80 backdrop-blur-md sticky top-0 z-40 px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/vault"
            className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/60 text-slate-300 hover:text-white hover:border-slate-600 transition flex items-center gap-1.5 text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Brankas</span>
          </Link>
          <div className="h-4 w-px bg-slate-800 hidden sm:block" />
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-lg">
              <KeyRound className="w-4 h-4" />
            </span>
            <div>
              <h1 className="text-sm font-bold text-white flex items-center gap-2">
                {credential.service}
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${badge.color}`}>
                  {badge.label}
                </span>
                {credential.isActive ? (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Aktif
                  </span>
                ) : (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                    Nonaktif
                  </span>
                )}
              </h1>
              <p className="text-[10px] text-slate-400">
                ID Kredensial: #{credential.id} · Pemilik: {credential.pemilikId ?? "Legacy (ADMIN)"} · Dibuat:{" "}
                {credential.createdAt.toLocaleString("id-ID")}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 bg-slate-800/80 border border-slate-700/60 rounded-xl text-xs flex items-center gap-2 text-slate-300">
            <Activity className="w-3.5 h-3.5 text-blue-400" />
            <span>{credential.auditLogs.length} Entri Log Audit</span>
          </div>
          <TombolKeluar />
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-8 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Kolom Kiri: Form Ubah Kredensial + Danger Zone (7 Kolom) */}
          <div className="lg:col-span-7 space-y-6">
            <FormEditCredential credential={credential} />

            {/* Pratinjau Catatan Aman (JSX auto-escaping + CSS whitespace-pre-line) */}
            {credential.notes && (
              <section
                aria-labelledby="pratinjau-catatan-judul"
                className="bg-slate-800/60 border border-slate-700/60 rounded-2xl p-5 space-y-2"
              >
                <h3 id="pratinjau-catatan-judul" className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Catatan Kredensial Tersimpan
                </h3>
                <p className="text-xs text-slate-300 whitespace-pre-line break-words bg-slate-950/60 border border-slate-800 rounded-xl p-3">
                  {credential.notes}
                </p>
              </section>
            )}

            {/* Danger Zone: Hapus Kredensial Transaksional */}
            <div className="bg-red-950/20 border border-red-900/40 rounded-2xl p-6 shadow-xl">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl">
                  <AlertOctagon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-red-200">Zona Bahaya: Hapus Kredensial</h3>
                  <p className="text-[11px] text-red-400/80">
                    Operasi ini bersifat permanen dan diverifikasi kepemilikannya di server.
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-300 mb-4 leading-relaxed">
                Menghapus kredensial ini mengeksekusi <code className="text-red-300 font-mono">prisma.$transaction</code> terhadap seluruh ({credential.auditLogs.length}) catatan log audit terkait sebelum menghapus entri induk (<code className="text-red-300 font-mono">onDelete: Restrict</code>).
              </p>
              <FormHapusCredential id={credential.id} variant="danger" redirectTo="/vault" />
            </div>
          </div>

          {/* Kolom Kanan: Log Audit Relasional 1:N (5 Kolom) */}
          <div className="lg:col-span-5 space-y-6">
            <FormTambahAudit credentialId={credential.id} />

            <div className="bg-slate-800/70 border border-slate-700/60 rounded-2xl p-6 shadow-xl backdrop-blur-md">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-700/60">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-blue-400" />
                  <h3 className="text-sm font-bold text-white">
                    Histori Audit ({credential.auditLogs.length})
                  </h3>
                </div>
                <span className="text-[10px] text-slate-400 font-mono">
                  Relasi: VaultCredential 1 ── N AuditLog
                </span>
              </div>

              {credential.auditLogs.length === 0 ? (
                <div className="p-6 text-center border border-dashed border-slate-800 rounded-xl bg-slate-950/40">
                  <Activity className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                  <p className="text-xs text-slate-400 font-semibold">Belum ada rekam jejak audit.</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Gunakan formulir di atas untuk mencatat verifikasi keamanan perangkat pertama.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                  {credential.auditLogs.map((log) => {
                    const deleteAuditAction = hapusAuditLog.bind(null, log.id, credential.id);

                    return (
                      <div
                        key={log.id}
                        className="p-3.5 bg-slate-950/80 border border-slate-800/80 rounded-xl hover:border-slate-700 transition"
                      >
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2">
                            <span className="p-1 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-md">
                              <Laptop className="w-3 h-3" />
                            </span>
                            <span className="text-xs font-mono font-semibold text-slate-200">
                              {log.deviceId}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono px-1.5 py-0.5 bg-amber-500/10 text-amber-300 border border-amber-500/20 rounded">
                              {"⭐".repeat(log.securityRate)} {log.securityRate}/5
                            </span>
                            <form action={deleteAuditAction}>
                              <button
                                type="submit"
                                title="Hapus entri log ini"
                                className="p-1 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </form>
                          </div>
                        </div>

                        <div className="mb-2">
                          <span className="text-[10px] uppercase font-mono font-bold tracking-wider text-cyan-400 bg-cyan-950/40 px-1.5 py-0.5 rounded border border-cyan-800/40">
                            {log.action}
                          </span>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/60 p-2.5 rounded-lg border border-slate-800/60">
                          {log.details}
                        </p>

                        <div className="mt-2 text-[10px] text-slate-500 flex items-center justify-between font-mono">
                          <span>Log ID: #{log.id}</span>
                          <span>{log.createdAt.toLocaleString("id-ID")}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function DetailCredentialPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0c1427] p-8" aria-busy="true">
          <div className="max-w-7xl mx-auto space-y-6">
            <div className="h-14 rounded-2xl bg-slate-800/70 animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 h-80 rounded-2xl bg-slate-800/60 animate-pulse" />
              <div className="lg:col-span-5 h-80 rounded-2xl bg-slate-800/60 animate-pulse" />
            </div>
          </div>
        </div>
      }
    >
      <DetailCredentialContent params={params} />
    </Suspense>
  );
}
