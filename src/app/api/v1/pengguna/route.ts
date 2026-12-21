import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import {
  belumMasuk,
  denganPenangananGalat,
  ditolak,
} from "@/lib/api/problem";
import { prisma } from "@/lib/prisma";
import { catatKejadian } from "@/lib/log-keamanan";

// GET /api/v1/pengguna: daftar akun pengguna terdaftar (khusus peran ADMIN, DTO minimal)
export const GET = denganPenangananGalat(async () => {
  const p = await ambilSesi();
  if (!p) {
    catatKejadian("akses_ditolak", { rute: "GET /api/v1/pengguna", status: 401 });
    return belumMasuk();
  }
  if (!boleh(p, "pengguna:lihat")) {
    catatKejadian("akses_ditolak", {
      userId: p.id,
      rute: "GET /api/v1/pengguna",
      status: 403,
    });
    return ditolak();
  }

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
