import { z } from "zod";
import { ambilSecurityAdvisory } from "@/lib/eksternal/advisory";
import { problem } from "@/lib/api/problem";

const skemaKueriAdvisory = z.object({
  batas: z.coerce
    .number({ error: "Parameter batas harus berupa angka" })
    .int("Parameter batas harus bilangan bulat")
    .min(1, "Parameter batas minimal 1")
    .max(10, "Parameter batas maksimal 10")
    .default(3),
});

// GET /api/v1/advisories: meneruskan peringatan kerentanan keamanan global terkini
export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const kueri = skemaKueriAdvisory.safeParse(
    Object.fromEntries(searchParams)
  );
  if (!kueri.success) {
    return problem(400, "Bad Request", {
      detail: "Parameter kueri tidak valid.",
      errors: z.flattenError(kueri.error).fieldErrors,
    });
  }

  const advisory = await ambilSecurityAdvisory(kueri.data.batas);
  if (!advisory) {
    return problem(503, "Service Unavailable", {
      detail:
        "Layanan Security Advisory belum dapat dihubungi. Coba lagi beberapa saat.",
    });
  }

  return Response.json(advisory, {
    headers: { "Cache-Control": "no-store" },
  });
}
