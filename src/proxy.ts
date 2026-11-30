import { NextRequest, NextResponse } from "next/server";

const PUBLIC = ["/login", "/register", "/forgot-password", "/auth/callback"];

// Redirect visitors without a session cookie to the login page (APIs check the session themselves).
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const signedIn = req.cookies.has("sfy_session");
  if (PUBLIC.includes(pathname)) {
    return signedIn && pathname !== "/auth/callback" ? NextResponse.redirect(new URL("/dashboard", req.url)) : NextResponse.next();
  }
  if (!signedIn) {
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!api|_next|favicon|logo|theme-init|.*\\.(?:png|svg|ico|js)$).*)"] };
