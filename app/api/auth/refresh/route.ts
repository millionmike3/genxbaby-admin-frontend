import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AUTH_BACKEND_URL = process.env.AUTH_BACKEND_URL;
const REFRESH_COOKIE_NAME =
  process.env.AUTH_REFRESH_COOKIE_NAME || "genxbaby_refresh";

function getSetCookieHeaders(headers: Headers): string[] {
  const extended = headers as Headers & {
    getSetCookie?: () => string[];
  };

  if (typeof extended.getSetCookie === "function") {
    return extended.getSetCookie();
  }

  const single = headers.get("set-cookie");
  return single ? [single] : [];
}

function extractRefreshCookie(headers: Headers): string | null {
  for (const header of getSetCookieHeaders(headers)) {
    const firstPart = header.split(";")[0]?.trim();
    if (!firstPart) continue;

    const separator = firstPart.indexOf("=");
    if (separator < 0) continue;

    const name = firstPart.slice(0, separator).trim();
    const value = firstPart.slice(separator + 1).trim();

    if (name === REFRESH_COOKIE_NAME && value) {
      return value;
    }
  }

  return null;
}

function readRefreshCookie(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(";")) {
    const cookie = part.trim();
    const prefix = `${REFRESH_COOKIE_NAME}=`;

    if (cookie.startsWith(prefix)) {
      const value = cookie.slice(prefix.length);
      return value || null;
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
  try {
    const requestUrl = new URL(request.url);
    const origin = request.headers.get("origin");

    if (origin && origin !== requestUrl.origin) {
      return NextResponse.json(
        { error: "Invalid request origin" },
        { status: 403 }
      );
    }

    if (!AUTH_BACKEND_URL) {
      return NextResponse.json(
        { error: "Authentication service is not configured" },
        { status: 503 }
      );
    }

    const refreshToken = readRefreshCookie(request);

    if (!refreshToken) {
      return NextResponse.json(
        { error: "No active refresh session" },
        { status: 401 }
      );
    }

    const authResponse = await fetch(
      `${AUTH_BACKEND_URL.replace(/\/+$/, "")}/auth/refresh`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          Cookie: `${REFRESH_COOKIE_NAME}=${refreshToken}`,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      }
    );

    const authData = await authResponse.json().catch(() => null);

    if (!authResponse.ok) {
      const response = NextResponse.json(
        {
          error:
            authData?.message ||
            authData?.error ||
            "Session refresh failed",
        },
        {
          status: authResponse.status,
          headers: { "Cache-Control": "no-store" },
        }
      );

      if (authResponse.status === 401 || authResponse.status === 403) {
        clearRefreshCookie(response);
      }

      return response;
    }

    if (
      typeof authData?.accessToken !== "string" ||
      !authData.accessToken ||
      typeof authData?.role !== "string"
    ) {
      return NextResponse.json(
        { error: "Authentication service returned an invalid response" },
        { status: 502 }
      );
    }

    const rotatedRefreshToken = extractRefreshCookie(authResponse.headers);

    if (!rotatedRefreshToken) {
      return NextResponse.json(
        { error: "Authentication service did not rotate the refresh cookie" },
        { status: 502 }
      );
    }

    const allowedRoles = new Set(["ADMIN", "OWNER"]);
    const normalizedRole = authData.role.toUpperCase();

    if (!allowedRoles.has(normalizedRole)) {
      await fetch(
        `${AUTH_BACKEND_URL.replace(/\/+$/, "")}/auth/logout`,
        {
          method: "POST",
          headers: {
            Cookie: `${REFRESH_COOKIE_NAME}=${rotatedRefreshToken}`,
          },
          cache: "no-store",
          signal: AbortSignal.timeout(10000),
        }
      ).catch(() => null);

      const response = NextResponse.json(
        { error: "This account is not authorized for the admin control center" },
        { status: 403 }
      );

      clearRefreshCookie(response);
      return response;
    }

    const response = NextResponse.json(
      {
        accessToken: authData.accessToken,
        tokenType: authData.tokenType || "Bearer",
        expiresIn: authData.expiresIn,
        role: authData.role,
        user: authData.user,
      },
      { headers: { "Cache-Control": "no-store" } }
    );

    response.cookies.set({
      name: REFRESH_COOKIE_NAME,
      value: rotatedRefreshToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/auth",
      maxAge: 30 * 24 * 60 * 60,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Unable to reach the authentication service" },
      {
        status: 502,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
