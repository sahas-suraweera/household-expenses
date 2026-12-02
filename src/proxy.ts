import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, readToken } from "@/lib/auth-token";

// Every page, action and API route needs a signed-in user, except the login page and static files.
export function proxy(request: NextRequest) {
  if (readToken(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  if (request.method !== "GET" || request.nextUrl.pathname.startsWith("/api/")) {
    return new NextResponse("Please sign in.", { status: 401 });
  }
  const url = new URL("/login", request.url);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!login|_next/static|_next/image|favicon.ico|robots.txt).*)"],
};
