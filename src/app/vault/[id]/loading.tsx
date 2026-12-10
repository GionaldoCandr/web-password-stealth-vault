export default function MemuatDetailVault() {
  return (
    <div className="min-h-screen bg-[#0c1427] text-slate-100 p-4 sm:p-8" aria-busy="true">
      <p className="sr-only">Memuat detail kredensial...</p>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="h-14 rounded-2xl bg-slate-800/70 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 h-96 rounded-2xl bg-slate-800/60 animate-pulse" />
          <div className="lg:col-span-5 h-96 rounded-2xl bg-slate-800/60 animate-pulse" />
        </div>
      </div>
    </div>
  );
}
