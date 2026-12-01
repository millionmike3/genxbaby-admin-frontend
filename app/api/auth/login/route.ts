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

    const body = await request.json().catch(() => null);

    if (
      !body ||
      typeof body.email !== "string" ||
      typeof body.password !== "string" ||
      !body.email.trim() ||
      !body.password
    ) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    const authResponse = await fetch(
      `${AUTH_BACKEND_URL.replace(/\/+$/, "")}/auth/login`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify({
          email: body.email.trim(),
          password: body.password,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      }
    );

    const authData = await authResponse.json().catch(() => null);

    if (!authResponse.ok) {
      return NextResponse.json(
        {
          error:
            authData?.message ||
            authData?.error ||
            "Authentication failed",
        },
        { status: authResponse.status }
      );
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

    const refreshToken = extractRefreshCookie(authResponse.headers);

    if (!refreshToken) {
      return NextResponse.json(
        { error: "Authentication service did not issue a refresh cookie" },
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
            Cookie: `${REFRESH_COOKIE_NAME}=${refreshToken}`,
          },
          cache: "no-store",
          signal: AbortSignal.timeout(10000),
        }
      ).catch(() => null);

      return NextResponse.json(
        { error: "This account is not authorized for the admin control center" },
        { status: 403 }
      );
    }
    const response = NextResponse.json({
      accessToken: authData.accessToken,
      tokenType: authData.tokenType || "Bearer",
      expiresIn: authData.expiresIn,
      role: authData.role,
      user: authData.user,
    });

    response.cookies.set({
      name: REFRESH_COOKIE_NAME,
      value: refreshToken,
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
      { status: 502 }
    );
  }
}
