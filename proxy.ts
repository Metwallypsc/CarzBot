import { NextResponse } from "next/server";
import { auth } from "@/auth";

export default auth((req) => {
  const isAdminRoute = req.nextUrl.pathname.startsWith("/admin");
  const isLoginRoute = req.nextUrl.pathname === "/admin/login";
  const isAccountRoute =
    req.nextUrl.pathname === "/account" ||
    req.nextUrl.pathname === "/history";

  if (isAdminRoute && !isLoginRoute && req.auth && !["admin", "staff"].includes(req.auth.user.role)) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }
  if (isAdminRoute && !isLoginRoute && !req.auth) {
    const loginUrl = new URL("/admin/login", req.nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", req.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }
  if (isAccountRoute && !req.auth) {
    const loginUrl = new URL("/login", req.nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", req.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }
});

export const config = {
  matcher: ["/admin/:path*", "/account", "/history"],
};
