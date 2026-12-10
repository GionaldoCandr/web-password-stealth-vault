export default function MemuatKatalog() {
  return (
    <div className="min-h-screen bg-[#0c1427] text-slate-100 flex flex-col">
      <div className="h-16 border-b border-slate-800 bg-slate-900/80 animate-pulse" />
      <main className="mx-auto max-w-6xl w-full p-4 sm:p-6 lg:p-8 space-y-6" aria-busy="true">
        <p className="sr-only">Memuat katalog layanan...</p>
        <div className="h-20 w-full animate-pulse rounded-2xl bg-slate-800/70" />
        <div className="h-28 w-full animate-pulse rounded-2xl bg-slate-800/50" />
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <li
              key={n}
              className="h-32 animate-pulse rounded-2xl bg-slate-800/60 border border-slate-700/40"
            />
          ))}
        </ul>
      </main>
    </div>
  );
}
