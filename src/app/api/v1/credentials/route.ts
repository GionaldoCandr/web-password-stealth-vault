import type { NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import {
  buatCredentialMilik,
  daftarCredentialPaginasi,
} from "@/lib/layanan/credential";
import {
  bacaJson,
  belumMasuk,
  denganPenangananGalat,
  ditolak,
  galatValidasi,
  problem,
} from "@/lib/api/problem";
import { skemaCredentialBaru, skemaKueriCredential } from "@/lib/skema";

// GET /api/v1/credentials?halaman=1&batas=10&kategori=work
export const GET = denganPenangananGalat(async (request: NextRequest) => {
  const p = await ambilSesi();
  if (!p) return belumMasuk();

  const kueri = skemaKueriCredential.safeParse(
    Object.fromEntries(request.nextUrl.searchParams)
  );
  if (!kueri.success) {
    return problem(400, "Bad Request", {
      detail: "Parameter kueri tidak valid.",
      errors: z.flattenError(kueri.error).fieldErrors,
    });
  }

  const { halaman, batas } = kueri.data;
  const { data, total } = await daftarCredentialPaginasi(p, kueri.data);

  return Response.json({
    data,
    meta: { halaman, batas, total },
  });
});

// POST /api/v1/credentials
export const POST = denganPenangananGalat(async (request: Request) => {
  const p = await ambilSesi();
  if (!p) return belumMasuk();
  if (!boleh(p, "credential:buat")) return ditolak();

  const body = await bacaJson(request);
  if (!body.ok) return body.res; // 400: body bukan JSON valid

  const hasil = skemaCredentialBaru.safeParse(body.data);
  if (!hasil.success) return galatValidasi(hasil.error); // 422: gagal validasi Zod

  try {
    const credential = await buatCredentialMilik(p, hasil.data);

    revalidateTag("vault-catalog", "max");

    return Response.json(credential, {
      status: 201,
      headers: { Location: `/api/v1/credentials/${credential.id}` },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return problem(409, "Conflict", {
        detail: `Layanan '${hasil.data.service}' sudah terdaftar di dalam brankas.`,
        errors: {
          service: ["Nama layanan (service) ini sudah digunakan."],
        },
      });
    }
    throw error;
  }
});
