import { revalidateTag } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { ambilSesi } from "@/lib/dal";
import {
  detailCredentialMilik,
  hapusCredentialApiMilik,
  ubahCredentialMilik,
} from "@/lib/layanan/credential";
import {
  bacaId,
  bacaJson,
  belumMasuk,
  denganPenangananGalat,
  galatValidasi,
  problem,
} from "@/lib/api/problem";
import { skemaCredentialUbah } from "@/lib/skema";

type Ctx = { params: Promise<{ id: string }> };

const idTidakSah = () =>
  problem(400, "Bad Request", { detail: "id harus bilangan bulat positif." });

const tidakAda = (id: number) =>
  problem(404, "Not Found", { detail: `Kredensial ${id} tidak ditemukan.` });

const konflikUnik = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

// GET /api/v1/credentials/{id}
export const GET = denganPenangananGalat(
  async (_request: Request, { params }: Ctx) => {
    const p = await ambilSesi();
    if (!p) return belumMasuk();

    const id = await bacaId(params);
    if (id === null) return idTidakSah();

    const credential = await detailCredentialMilik(p, id);
    return credential ? Response.json(credential) : tidakAda(id);
  }
);

// PATCH /api/v1/credentials/{id}: ubah sebagian field (wajib pemilik atau ADMIN)
export const PATCH = denganPenangananGalat(
  async (request: Request, { params }: Ctx) => {
    const p = await ambilSesi();
    if (!p) return belumMasuk();

    const id = await bacaId(params);
    if (id === null) return idTidakSah();

    const body = await bacaJson(request);
    if (!body.ok) return body.res;

    const hasil = skemaCredentialUbah.safeParse(body.data);
    if (!hasil.success) return galatValidasi(hasil.error);

    try {
      const credential = await ubahCredentialMilik(p, id, hasil.data);
      if (!credential) return tidakAda(id);

      revalidateTag("vault-catalog", "max");
      return Response.json(credential);
    } catch (e) {
      if (konflikUnik(e)) {
        return problem(409, "Conflict", {
          detail: "Nama layanan (service) sudah digunakan oleh kredensial lain.",
          errors: {
            service: ["Nama layanan (service) bentrok dengan data yang ada."],
          },
        });
      }
      throw e;
    }
  }
);

// DELETE /api/v1/credentials/{id}: hapus hanya jika milik sendiri (atau ADMIN) dan tanpa AuditLog
export const DELETE = denganPenangananGalat(
  async (_request: Request, { params }: Ctx) => {
    const p = await ambilSesi();
    if (!p) return belumMasuk();

    const id = await bacaId(params);
    if (id === null) return idTidakSah();

    const hasil = await hapusCredentialApiMilik(p, id);
    if (hasil === "not_found") return tidakAda(id);
    if (hasil === "conflict") {
      return problem(409, "Conflict", {
        detail: `Kredensial ${id} masih memiliki log audit terkait.`,
      });
    }

    revalidateTag("vault-catalog", "max");
    return new Response(null, { status: 204 });
  }
);
