"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAPIError } from "better-auth/api";
import { auth } from "@/lib/auth";

export type StatusAuth = { pesan?: string };

const SkemaDaftar = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(80),
  email: z.email("Email tidak valid"),
  password: z
    .string()
    .min(8, "Kata sandi minimal 8 karakter")
    .max(128, "Kata sandi maksimal 128 karakter"),
});

const SkemaMasuk = SkemaDaftar.pick({ email: true, password: true });

export async function daftar(
  _prev: StatusAuth,
  fd: FormData
): Promise<StatusAuth> {
  const h = SkemaDaftar.safeParse(Object.fromEntries(fd));
  if (!h.success) {
    return { pesan: h.error.issues[0]?.message ?? "Isian pendaftaran tidak valid." };
  }

  try {
    await auth.api.signUpEmail({ body: h.data });
  } catch (e) {
    if (isAPIError(e)) {
      return { pesan: "Pendaftaran gagal. Gunakan email lain." };
    }
    throw e;
  }

  // Dipanggil di luar try-catch agar eksepsi NEXT_REDIRECT tidak tertangkap
  redirect("/vault");
}

export async function masuk(
  _prev: StatusAuth,
  fd: FormData
): Promise<StatusAuth> {
  const h = SkemaMasuk.safeParse(Object.fromEntries(fd));
  if (!h.success) {
    // Pesan galat netral: tidak membocorkan apakah email terdaftar atau belum
    return { pesan: "Email atau kata sandi salah." };
  }

  try {
    await auth.api.signInEmail({ body: h.data });
  } catch (e) {
    if (isAPIError(e)) {
      return { pesan: "Email atau kata sandi salah." };
    }
    throw e;
  }

  redirect("/vault");
}

export async function keluar() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/masuk");
}
