import { NextRequest, NextResponse } from "next/server";
import { COOKIE, verifyToken } from "@/lib/auth";

const PUBLIC_PATHS = ["/login", "/api/login"];

export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const loggedIn = await verifyToken(req.cookies.get(COOKIE)?.value);

  if (PUBLIC_PATHS.includes(pathname)) {
    if (loggedIn && pathname === "/login") return NextResponse.redirect(new URL("/", req.url));
    return NextResponse.next();
  }
  if (loggedIn) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", req.url));
}

// Everything except static files the browser needs before login (PWA manifest, icons, service worker).
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline.html|icons/|logo.png).*)",
  ],
};
