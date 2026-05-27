import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { decodeJwt } from "jose";

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-for-csjmu-portal";
const encoder = new TextEncoder();
const secretKey = encoder.encode(JWT_SECRET);

export async function middleware(request: NextRequest) {
  const token = request.cookies.get("csjmu_token")?.value;
  const { pathname } = request.nextUrl;

  // Paths requiring authentication
  const protectedRoutes = ["/chat", "/attendance", "/calendar", "/tests", "/qpapers", "/notifications"];
  const isProtected = protectedRoutes.some((route) => pathname.startsWith(route));

  // Path for landing / login
  const isAuthPage = pathname === "/";

  if (isProtected) {
    if (!token) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    try {
      const payload = decodeJwt(token);
      const isExpired = payload.exp ? payload.exp * 1000 < Date.now() : true;
      if (isExpired) {
        throw new Error("Token expired");
      }
      return NextResponse.next();
    } catch (err) {
      console.warn("Invalid JWT cookie token, redirecting:", err);
      const response = NextResponse.redirect(new URL("/", request.url));
      response.cookies.delete("csjmu_token");
      return response;
    }
  }

  if (isAuthPage && token) {
    try {
      const payload = decodeJwt(token);
      const isExpired = payload.exp ? payload.exp * 1000 < Date.now() : true;
      if (!isExpired) {
        return NextResponse.redirect(new URL("/chat", request.url));
      }
    } catch {
      // Token is invalid, let them log in
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/chat/:path*",
    "/attendance/:path*",
    "/calendar/:path*",
    "/tests/:path*",
    "/qpapers/:path*",
    "/notifications/:path*",
  ],
};
