import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export const GUEST_COOKIE = "carz_guest";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Shared by /api/search and /api/search-feedback so both use one guest-identity scheme. */
export function signGuest(id: string) {
  if (!process.env.AUTH_SECRET) throw new Error("AUTH_SECRET required");
  return createHmac("sha256", process.env.AUTH_SECRET).update(`guest:${id}`).digest("hex");
}

export function guestIdFromCookie(value?: string): string | null {
  if (!value) return null;
  const [id, signature, extra] = value.split(".");
  if (extra !== undefined || !UUID.test(id ?? "") || !/^[0-9a-f]{64}$/.test(signature ?? "")) return null;
  return timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(signGuest(id), "hex")) ? id : null;
}

export function requestProtocol(request: Request) {
  return request.headers.get("x-forwarded-proto")?.split(",")[0].trim() ?? new URL(request.url).protocol.slice(0, -1);
}

export function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    const actual = new URL(origin);
    const expected = new URL(process.env.VERCEL === "1" ? request.url : process.env.AUTH_URL || request.url);
    if (expected.host !== host) return false;
    return actual.origin === origin && actual.origin === expected.origin;
  } catch {
    return false;
  }
}
