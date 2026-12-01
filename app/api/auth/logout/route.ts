import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AUTH_BACKEND_URL = process.env.AUTH_BACKEND_URL;
const REFRESH_COOKIE_NAME =
  process.env.AUTH_REFRESH_COOKIE_NAME || "genxbaby_refresh";

function readRefreshCookie(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  const prefix = `${REFRESH_COOKIE_NAME}=`;

  for (const part of cookieHeader.split(";")) {
    const cookie = part.trim();

    if (cookie.startsWith(prefix)) {
      return cookie.slice(prefix.length) || null;
    }
  }

  return null;
}

function clearRefreshCookie(response: NextResponse) {
  response.cookies.set({
    name: REFRESH_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 0,
  });
}

export async function POST(request: Request) {
  const requestUrl = new URL(request.url);
  const origin = request.headers.get("origin");

  if (origin && origin !== requestUrl.origin) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  const refreshToken = readRefreshCookie(request);
  let upstreamRevoked = false;

  if (refreshToken && AUTH_BACKEND_URL) {
    try {
      const authResponse = await fetch(
        `${AUTH_BACKEND_URL.replace(/\/+$/, "")}/auth/logout`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            Cookie: `${REFRESH_COOKIE_NAME}=${refreshToken}`,
          },
          cache: "no-store",
          signal: AbortSignal.timeout(10000),
        }
      );

      upstreamRevoked = authResponse.ok ||
        authResponse.status === 401 ||
        authResponse.status === 403;
    } catch {
      upstreamRevoked = false;
    }
  }

  const response = NextResponse.json(
    {
      loggedOut: true,
      upstreamRevoked,
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );

  clearRefreshCookie(response);
  return response;
}
