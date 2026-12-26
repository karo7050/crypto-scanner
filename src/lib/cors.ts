// ====== CORS helper for API routes ======
// The dashboard calls its own API routes (same origin), but explicit CORS
// headers keep the API usable for diagnostics and future integrations.

import { NextResponse } from "next/server";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept",
  "Access-Control-Max-Age": "86400",
};

/** JSON response with CORS headers attached. */
export function jsonCors<T>(data: T, init?: ResponseInit): NextResponse {
  const res = NextResponse.json(data, init);
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    res.headers.set(k, v);
  }
  return res;
}

/** Preflight handler for OPTIONS requests. */
export function optionsCors(): NextResponse {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS }) as NextResponse;
}
