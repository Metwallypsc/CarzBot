import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { GUEST_COOKIE, guestIdFromCookie, isSameOrigin, requestProtocol, signGuest } from "@/lib/guest-session";
import { reserveRate } from "@/lib/rate-limit";

// Establish the signed identity before the first search. Never rotate a valid guest.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const response = new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  if (!guestIdFromCookie((await cookies()).get(GUEST_COOKIE)?.value)) {
    if (!(await reserveRate("search:global", 1200))) return new Response(null, { status: 429 });
    const id = randomUUID();
    response.cookies.set(GUEST_COOKIE, id + "." + signGuest(id), {
      httpOnly: true, sameSite: "lax", secure: requestProtocol(request) === "https",
      path: "/", maxAge: 60 * 60 * 24 * 365,
    });
  }
  return response;
}
