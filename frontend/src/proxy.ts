import { NextResponse, type NextRequest } from "next/server";
import { backendOrigin } from "@/lib/api";

export function proxy(request: NextRequest) {
  // Behind Render, let Spring validate the original HTTPS Origin against its allowlist.
  if (process.env.CLASSFIX_RENDER === "true") return NextResponse.next();

  const host = request.headers.get("host");
  const origin = request.headers.get("origin");

  if (!host || origin !== `${request.nextUrl.protocol}//${host}`) {
    return NextResponse.next();
  }

  // Next rewrites the upstream Host. Keep same-origin browser requests same-origin upstream.
  const headers = new Headers(request.headers);
  headers.set("origin", new URL(backendOrigin()).origin);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: "/api/:path*" };
