import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRICING_ENGINE_URL = process.env.PRICING_ENGINE_URL;

export async function POST(request: Request) {
  try {
    const authorization = request.headers.get("authorization");

    if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) {
      return NextResponse.json(
        { error: "A valid access token is required." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!PRICING_ENGINE_URL) {
      return NextResponse.json(
        { error: "Pricing Engine service is not configured." },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    const payload = await request.json();

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return NextResponse.json(
        { error: "A valid pricing scenario payload is required." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const engineUrl =
      `${PRICING_ENGINE_URL.replace(/\/+$/, "")}/admin/test-scenario`;

    const engineResponse = await fetch(engineUrl, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: authorization,
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    });

    const result = await engineResponse.json().catch(() => null);

    return NextResponse.json(
      result ?? {
        error: "Pricing Engine returned an invalid response.",
      },
      {
        status: engineResponse.status,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    const timedOut =
      error instanceof Error && error.name === "TimeoutError";

    return NextResponse.json(
      {
        error: timedOut
          ? "Pricing Engine request timed out."
          : "Unable to reach the Pricing Engine.",
      },
      {
        status: timedOut ? 504 : 502,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
