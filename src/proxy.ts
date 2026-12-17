import { NextResponse, type NextRequest } from "next/server";
import { AUTH_TOKEN_COOKIE, AUTH_USER_COOKIE, LOGIN_PATH } from "@/features/auth/cookie-names";
import { parseBackendSession } from "@/features/auth/server/backend-session";

// 1. /dev-users is unreachable in production with a real HTTP 404 (a
//    notFound() thrown while rendering the page streams with status 200).
//    The page itself also refuses to render in production (defense in depth).
// 2. Every route except /login redirects to /login without a usable session
//    cookie. A revoked token is caught by central 401 handling in lib/api/http.ts.
// API routes are excluded: they answer with their own status codes.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    process.env.NODE_ENV === "production" &&
    (pathname === "/dev-users" || pathname.startsWith("/dev-users/"))
  ) {
    return NextResponse.rewrite(new URL("/_dev-users-disabled", request.url));
  }

  const session = parseBackendSession(request.cookies.get(AUTH_TOKEN_COOKIE)?.value);
  if (session) return NextResponse.next();

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = LOGIN_PATH;
  loginUrl.search = "";
  const response = pathname === LOGIN_PATH ? NextResponse.next() : NextResponse.redirect(loginUrl);
  if (session === null) {
    response.cookies.delete(AUTH_TOKEN_COOKIE);
    response.cookies.delete(AUTH_USER_COOKIE);
  }
  return response;
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
