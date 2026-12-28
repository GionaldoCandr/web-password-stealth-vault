import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { catatKejadian, ekstrakIp, hashIdentitas, samarkanEmail } from "@/lib/log-keamanan";
import { prisma } from "@/lib/prisma";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  user: {
    additionalFields: {
      role: {
        type: ["PENGGUNA", "ADMIN"],
        required: false,
        defaultValue: "PENGGUNA",
        input: false, // tidak dapat diisi dari body/formulir pendaftaran
      },
    },
  },
  rateLimit: {
    enabled: true, // diaktifkan di semua lingkungan agar proteksi brute-force 429 aktif & teruji
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
    },
  },
  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/email") return;
      const ip = ekstrakIp(ctx.headers ?? ctx.request?.headers);
      const body = ctx.body as { email?: unknown } | undefined;
      const email = String(body?.email ?? "");
      if (ctx.context.returned instanceof APIError) {
        const status = ctx.context.returned.statusCode ?? 401;
        catatKejadian("login_gagal", {
          account: hashIdentitas(email),
          email: samarkanEmail(email),
          ip,
          rute: ctx.path,
          status,
          reason: status === 429 ? "rate_limited" : "invalid_credentials",
        });
        return;
      }
      if (ctx.context.newSession) {
        catatKejadian("login_berhasil", {
          userId: ctx.context.newSession.user.id,
          account: hashIdentitas(ctx.context.newSession.user.email),
          ip,
          rute: ctx.path,
          status: 200,
        });
      }
    }),
  },
  plugins: [nextCookies()], // wajib berada di posisi plugin terakhir
});
