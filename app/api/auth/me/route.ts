import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AUTH_BACKEND_URL = process.env.AUTH_BACKEND_URL;
const ALLOWED_ROLES = new Set(["ADMIN", "OWNER"]);

export async function GET(request: Request) {
  try {
    const requestUrl = new URL(request.url);
    const origin = request.headers.get("origin");

    if (origin && origin !== requestUrl.origin) {
      return NextResponse.json(
        { error: "Invalid request origin" },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!AUTH_BACKEND_URL) {
      return NextResponse.json(
        { error: "Authentication service is not configured" },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    const authorization = request.headers.get("authorization");

    if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) {
      return NextResponse.json(
        { error: "A valid access token is required" },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    const authResponse = await fetch(
      `${AUTH_BACKEND_URL.replace(/\/+$/, "")}/auth/me`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: authorization,
        },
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
            "Session validation failed",
        },
        {
          status: authResponse.status,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    const user = authData?.user ?? authData;

    if (
      !user ||
      typeof user.id !== "number" ||
      typeof user.role !== "string" ||
      !ALLOWED_ROLES.has(user.role.toUpperCase())
    ) {
      return NextResponse.json(
        { error: "This account is not authorized for the admin control center" },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      { user },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to validate the session with the authentication service" },
      {
        status: 502,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
