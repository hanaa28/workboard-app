import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { auth } from "@/auth";

const PUBLIC_PATHS = ["/signin"];

/**
 * Protects every page when the Graph data source is used. Running `auth` here on
 * each request also refreshes the Microsoft access token and re-writes the session cookie.
 */
const authProxy = auth((request) => {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  const signedIn = !!request.auth?.user && !request.auth.error;

  if (!signedIn && !isPublic) {
    const url = new URL("/signin", request.nextUrl.origin);
    if (pathname !== "/") url.searchParams.set("callbackUrl", pathname + request.nextUrl.search);
    if (request.auth?.error) url.searchParams.set("expired", "1");
    return NextResponse.redirect(url);
  }
  if (signedIn && isPublic) {
    return NextResponse.redirect(new URL("/", request.nextUrl.origin));
  }
  return NextResponse.next();
});

export function proxy(request: NextRequest, event: NextFetchEvent) {
  // Local mode works without Microsoft sign-in.
  if (process.env.DATA_SOURCE === "local") return NextResponse.next();
  return authProxy(request, event as never);
}

export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|ico|jpg|jpeg|webp)$).*)"],
};
