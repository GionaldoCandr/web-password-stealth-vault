import { NextResponse } from "next/server";

// Endpoint healthcheck internal container (tidak mengakses/membocorkan data basis data atau secrets)
export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      service: "web-password-stealth-vault",
      time: new Date().toISOString(),
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
