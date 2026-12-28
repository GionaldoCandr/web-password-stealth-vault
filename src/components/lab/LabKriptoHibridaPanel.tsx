'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  KeyRound,
  RefreshCw,
  AlertTriangle,
  Lock,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useSandboxStore } from '@/stores/useSandboxStore';

type ModeAksi = 'alur-hibrida' | 'rotasi-kek' | 'siklus-registri';
type MutasiOpt = 'none' | 'tamper-byte' | 'kunci-asing' | 'aad-salah' | 'epk-nol';

export const LabKriptoHibridaPanel: React.FC = () => {
  const { themeMode } = useSandboxStore();
  const isLight = themeMode === 'light';

  const [aksi, setAksi] = useState<ModeAksi>('alur-hibrida');
  const [mutasi, setMutasi] = useState<MutasiOpt>('none');
  const [loading, setLoading] = useState(false);
  const [hasilJson, setHasilJson] = useState<Record<string, unknown> | null>(null);
  const [butuhLogin, setButuhLogin] = useState(false);

  const jalankanSimulasi = async (targetAksi: ModeAksi, targetMutasi: MutasiOpt = mutasi) => {
    setLoading(true);
    setButuhLogin(false);
    try {
      const res = await fetch('/api/v1/kripto/alur', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aksi: targetAksi,
          service: 'portal-akademik.uji.local',
          username: 'ani.uji@uji.local',
          secret: 'SandiSintetis#Tugas3',
          mutasiNegatif: targetMutasi,
          passwordLama: 'MasterLama!#2026',
          passwordBaru: 'MasterBaru!#2027',
        }),
      });
      if (res.status === 401) {
        setButuhLogin(true);
        setHasilJson({
          status: '401 Unauthorized',
          detail:
            'Endpoint /api/v1/kripto/alur dilindungi sesi Better Auth. Silakan masuk dengan akun uji terlebih dahulu.',
        });
        return;
      }
      const data = (await res.json()) as Record<string, unknown>;
      setHasilJson(data);
    } catch (err) {
      setHasilJson({
        status: 'ERROR',
        detail: err instanceof Error ? err.message : 'Gagal menghubungi server Web Hub.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`border rounded-2xl overflow-hidden shadow-xl ${
        isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
      }`}
    >
      <div
        className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950 border-slate-800'
        }`}
      >
        <div className="flex items-center gap-2">
          <ShieldCheck className={`w-4 h-4 ${isLight ? 'text-cyan-700' : 'text-cyan-400'}`} />
          <h3 className={`text-xs font-bold ${isLight ? 'text-slate-900' : 'text-slate-200'}`}>
            Laboratorium Kriptografi v0.3: X25519 + Ed25519 + KEK-DEK &amp; Pencabutan Kunci
          </h3>
        </div>

        <div className="flex items-center gap-1 bg-slate-800/30 p-1 rounded-xl border border-slate-700/40">
          {(
            [
              { id: 'alur-hibrida', label: 'A: Hibrida Sign-Encrypt', icon: <Lock className="w-3 h-3" /> },
              { id: 'rotasi-kek', label: 'B1: Rotasi KEK->DEK', icon: <RefreshCw className="w-3 h-3" /> },
              { id: 'siklus-registri', label: 'B2: Kompromi & Audit', icon: <AlertTriangle className="w-3 h-3" /> },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setAksi(tab.id)}
              className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition flex items-center gap-1 cursor-pointer ${
                aksi === tab.id
                  ? 'bg-cyan-600 text-white'
                  : isLight
                  ? 'text-slate-600 hover:bg-slate-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 space-y-4 text-xs">
        {aksi === 'alur-hibrida' && (
          <div className="space-y-3">
            <p className={isLight ? 'text-slate-600' : 'text-slate-400'}>
              Menjalankan enkripsi entri <code className="text-cyan-500 font-mono">AES-256-GCM + AAD</code>,
              rantai tanda tangan <code className="text-cyan-500 font-mono">Ed25519</code>, dan amplop
              <code className="text-cyan-500 font-mono"> X25519 + HKDF-SHA256</code> nyata lewat{' '}
              <code className="font-mono">POST /api/v1/kripto/alur</code>.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-[11px] font-semibold">Skenario / Uji Negatif:</label>
              <select
                value={mutasi}
                onChange={(e) => setMutasi(e.target.value as MutasiOpt)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono ${
                  isLight
                    ? 'bg-white border-slate-300 text-slate-800'
                    : 'bg-slate-950 border-slate-700 text-slate-200'
                }`}
              >
                <option value="none">Normal (Alur Sah -&gt; DITERIMA)</option>
                <option value="tamper-byte">Uji Negatif: Tamper 1 Byte Paket (-&gt; InvalidTag)</option>
                <option value="kunci-asing">Uji Negatif: Penyerang Bungkus ke PK Server (-&gt; TTD Ditolak)</option>
                <option value="aad-salah">Uji Negatif: Salah AAD Penerima (-&gt; DITOLAK)</option>
                <option value="epk-nol">Uji Negatif: EPK Titik Nol RFC 7748 (-&gt; DITOLAK)</option>
              </select>
              <button
                type="button"
                disabled={loading}
                onClick={() => jalankanSimulasi('alur-hibrida', mutasi)}
                className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white font-bold rounded-lg transition cursor-pointer"
              >
                {loading ? 'Memproses...' : 'Jalankan Alur Hibrida'}
              </button>
            </div>
          </div>
        )}

        {aksi === 'rotasi-kek' && (
          <div className="space-y-3">
            <p className={isLight ? 'text-slate-600' : 'text-slate-400'}>
              Merotasi kata sandi induk / KEK (<code className="font-mono">kid 1 -&gt; 2</code>) dengan
              membungkus ulang 1 <code className="font-mono">DEK</code> tanpa menyentuh ciphertext entri brankas,
              serta membuktikan kata sandi lama langsung ditolak.
            </p>
            <button
              type="button"
              disabled={loading}
              onClick={() => jalankanSimulasi('rotasi-kek', 'none')}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-lg transition flex items-center gap-1.5 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{loading ? 'Merotasi...' : 'Uji Rotasi KEK -> DEK'}</span>
            </button>
          </div>
        )}

        {aksi === 'siklus-registri' && (
          <div className="space-y-3">
            <p className={isLight ? 'text-slate-600' : 'text-slate-400'}>
              Menguji rotasi <code className="font-mono">kid 1 (nonaktif) -&gt; kid 2 (aktif)</code> lalu pencabutan
              kompromi (<code className="font-mono">dicabut sejak 2026-12-03T00:00Z</code>): arsip sebelum batas tetap{' '}
              <strong className="text-emerald-400">SAH</strong>, sedangkan kiriman berstempel waktu mundur sesudahnya
              tertangkap <strong className="text-rose-400">MENCURIGAKAN</strong>.
            </p>
            <button
              type="button"
              disabled={loading}
              onClick={() => jalankanSimulasi('siklus-registri', 'none')}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-bold rounded-lg transition cursor-pointer"
            >
              {loading ? 'Mengaudit...' : 'Simulasikan Rotasi & Audit Kompromi'}
            </button>
          </div>
        )}

        {hasilJson && (
          <div
            className={`p-3 rounded-xl border font-mono text-[11px] space-y-2 ${
              hasilJson.status === 'DITERIMA' ||
              hasilJson.status === 'ROTASI_BERHASIL' ||
              hasilJson.status === 'AUDIT_SELESAI'
                ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300'
                : 'bg-rose-950/30 border-rose-500/40 text-rose-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold flex items-center gap-1.5">
                {hasilJson.status === 'DITERIMA' ||
                hasilJson.status === 'ROTASI_BERHASIL' ||
                hasilJson.status === 'AUDIT_SELESAI' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-400" />
                )}
                Status: {String(hasilJson.status)}
              </span>
              {butuhLogin && (
                <Link
                  href="/masuk"
                  className="px-2.5 py-1 rounded bg-cyan-600 text-white text-[10px] font-sans font-bold"
                >
                  Masuk Akun Uji
                </Link>
              )}
            </div>
            <pre className="overflow-x-auto whitespace-pre-wrap break-all text-slate-200">
              {JSON.stringify(hasilJson, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
