import { LogOut } from "lucide-react";
import { keluar } from "@/app/(auth)/actions";

export function TombolKeluar({ className }: { className?: string }) {
  return (
    <form action={keluar}>
      <button
        type="submit"
        className={
          className ??
          "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-950/40 hover:bg-red-900/50 text-red-300 border border-red-500/30 text-xs font-semibold transition cursor-pointer"
        }
      >
        <LogOut className="w-3.5 h-3.5" />
        <span>Keluar</span>
      </button>
    </form>
  );
}
