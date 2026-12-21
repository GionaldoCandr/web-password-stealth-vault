import { Prisma } from "@/generated/prisma/client";
import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";
import {
  buatAuditLogMilik,
  daftarAuditLogMilik,
  detailCredentialMilik,
} from "@/lib/layanan/credential";
import { catatKejadian } from "@/lib/log-keamanan";
import {
  bacaId,
  bacaJson,
  belumMasuk,
  denganPenangananGalat,
  ditolak,
  galatValidasi,
  problem,
} from "@/lib/api/problem";
import { skemaAuditLogBaru } from "@/lib/skema";

type Ctx = { params: Promise<{ id: string }> };

const idTidakSah = () =>
  problem(400, "Bad Request", { detail: "id harus bilangan bulat positif." });

const tidakAda = (id: number) =>
  problem(404, "Not Found", { detail: `Kredensial ${id} tidak ditemukan.` });

// GET /api/v1/credentials/{id}/audit-logs: daftar log audit kredensial milik sesi
export const GET = denganPenangananGalat(
  async (_request: Request, { params }: Ctx) => {
    const p = await ambilSesi();
    if (!p) {
      catatKejadian("akses_ditolak", { rute: "GET /api/v1/credentials/[id]/audit-logs", status: 401 });
      return belumMasuk();
    }

    const id = await bacaId(params);
    if (id === null) return idTidakSah();

    const logs = await daftarAuditLogMilik(p, id);
    if (!logs) {
      catatKejadian("akses_ditolak", {
        userId: p.id,
        credentialId: id,
        rute: "GET /api/v1/credentials/[id]/audit-logs",
        status: 404,
      });
      return tidakAda(id);
    }

    return Response.json({ data: logs });
  }
);

// POST /api/v1/credentials/{id}/audit-logs: catat entri audit pada kredensial milik sesi
export const POST = denganPenangananGalat(
  async (request: Request, { params }: Ctx) => {
    const p = await ambilSesi();
    if (!p) {
      catatKejadian("akses_ditolak", { rute: "POST /api/v1/credentials/[id]/audit-logs", status: 401 });
      return belumMasuk();
    }
    if (!boleh(p, "audit-log:buat-milik")) {
      catatKejadian("akses_ditolak", {
        userId: p.id,
        rute: "POST /api/v1/credentials/[id]/audit-logs",
        status: 403,
      });
      return ditolak();
    }

    const id = await bacaId(params);
    if (id === null) return idTidakSah();

    const indukAda = await detailCredentialMilik(p, id);
    if (!indukAda) {
      catatKejadian("akses_ditolak", {
        userId: p.id,
        credentialId: id,
        rute: "POST /api/v1/credentials/[id]/audit-logs",
        status: 404,
      });
      return tidakAda(id);
    }

    const body = await bacaJson(request);
    if (!body.ok) return body.res;

    const hasil = skemaAuditLogBaru.safeParse(body.data);
    if (!hasil.success) return galatValidasi(hasil.error);

    try {
      const auditLog = await buatAuditLogMilik(p, id, hasil.data);
      if (!auditLog) return tidakAda(id);

      return Response.json(auditLog, {
        status: 201,
        headers: { Location: `/api/v1/credentials/${id}/audit-logs` },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return problem(409, "Conflict", {
          detail: `Perangkat '${hasil.data.deviceId}' sudah mencatat log audit pada kredensial ${id}.`,
          errors: {
            deviceId: ["Perangkat ini sudah memiliki catatan status audit aktif."],
          },
        });
      }
      throw error;
    }
  }
);
