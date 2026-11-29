import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, readToken } from "@/lib/session";

const PUBLIC_PATHS = new Set(["/login", "/api/auth/login", "/api/auth/logout", "/api/auth/cerrar"]);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/_next") || pathname === "/favicon.ico" || pathname === "/icon.svg") {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await readToken(token) : null;
  const isApi = pathname.startsWith("/api/");

  if (!session && !PUBLIC_PATHS.has(pathname)) {
    if (isApi) {
      return NextResponse.json({ error: "Necesitas iniciar sesión." }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  const adminArea = pathname.startsWith("/admin") || pathname.startsWith("/api/admin");
  if (session && adminArea && session.role !== "admin") {
    if (isApi) {
      return NextResponse.json({ error: "Solo dirección puede entrar aquí." }, { status: 403 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/oficina";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.png$).*)"],
};
