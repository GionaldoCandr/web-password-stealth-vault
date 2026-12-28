import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { catatKejadian, ekstrakIp } from "@/lib/log-keamanan";

const handler = toNextJsHandler(auth);

export const GET = handler.GET;

export async function POST(request: Request) {
  const response = await handler.POST(request);

  // Better Auth rateLimit (429) memutus eksekusi sebelum hooks.after berjalan;
  // catat di wrapper agar percobaan brute-force beruntun (DET-01) tetap terekam penuh.
  if (
    response.status === 429 &&
    new URL(request.url).pathname === "/api/auth/sign-in/email"
  ) {
    catatKejadian("login_gagal", {
      ip: ekstrakIp(request.headers),
      rute: "/sign-in/email",
      status: 429,
      reason: "rate_limited",
    });
  }

  return response;
}
