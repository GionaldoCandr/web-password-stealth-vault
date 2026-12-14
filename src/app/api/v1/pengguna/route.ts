import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import {
  belumMasuk,
  denganPenangananGalat,
  ditolak,
} from "@/lib/api/problem";
import { prisma } from "@/lib/prisma";

// GET /api/v1/pengguna: daftar akun pengguna terdaftar (khusus peran ADMIN, DTO minimal)
export const GET = denganPenangananGalat(async () => {
  const p = await ambilSesi();
  if (!p) return belumMasuk();
  if (!boleh(p, "pengguna:lihat")) return ditolak();

  const data = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });

  return Response.json({ data });
});
