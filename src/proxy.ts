import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

export async function proxy(request: NextRequest) {
  // Hanya memeriksa keberadaan cookie secara optimistik, BUKAN keabsahan sesi.
  // Pengamanan sesungguhnya tetap berada di DAL (lib/dal.ts), Server Action, dan Route Handler.
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/masuk", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/vault/:path*", "/admin/:path*"],
};
