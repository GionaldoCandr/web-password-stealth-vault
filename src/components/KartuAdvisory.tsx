import { connection } from "next/server";
import { ShieldAlert, ExternalLink, Radio } from "lucide-react";
import { ambilSecurityAdvisory } from "@/lib/eksternal/advisory";

const severityStyle: Record<string, string> = {
  critical: "bg-red-500/15 text-red-300 border-red-500/30",
  high: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  medium: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  low: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
};

// Server Component: berjalan saat permintaan di dalam <Suspense>, tidak di-cache
export default async function KartuAdvisory() {
  await connection();
  const hasil = await ambilSecurityAdvisory(3);

  if (!hasil) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-amber-500/40 bg-amber-950/30 p-4 text-sm text-amber-200 flex items-start gap-3"
      >
        <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-amber-300">
            Kondisi Sebagian: Feed Security Advisory belum tersedia
          </p>
          <p className="text-xs text-amber-200/80 mt-0.5">
            Layanan eksternal peringatan kerentanan sedang tidak dapat dijangkau. Katalog layanan dan brankas Stealth Vault tetap dapat digunakan.
          </p>
        </div>
      </div>
    );
  }

  const waktuWib = new Date(hasil.diambilPada).toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
  });

  return (
    <section
      aria-label="Threat Advisory Feed Eksternal"
      className="rounded-2xl border border-cyan-500/25 bg-slate-900/80 p-4 sm:p-5 space-y-3 backdrop-blur-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-cyan-400 animate-pulse" />
          <h2 className="text-sm font-bold text-white">
            Threat Advisory Feed Terkini
          </h2>
        </div>
        <span className="text-[11px] font-mono text-slate-400">
          Live request-time · {waktuWib} WIB · {hasil.sumber}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {hasil.advisories.map((adv) => (
          <a
            key={adv.ghsaId}
            href={adv.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-xl border border-slate-700/70 bg-slate-950/60 p-3.5 hover:border-cyan-400/50 transition space-y-2 group"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-cyan-300 font-semibold">
                {adv.cveId ?? adv.ghsaId}
              </span>
              <span
                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                  severityStyle[adv.severity] ?? severityStyle.low
                }`}
              >
                {adv.severity}
              </span>
            </div>
            <p className="text-xs text-slate-200 line-clamp-2 leading-relaxed group-hover:text-white">
              {adv.summary}
            </p>
            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
              <span>{adv.ghsaId}</span>
              <span className="inline-flex items-center gap-1 text-cyan-400">
                Rincian <ExternalLink className="w-3 h-3" />
              </span>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
