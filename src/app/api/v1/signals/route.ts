import { NextResponse } from "next/server";
import { scannerData } from "@/lib/scanner-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const limit = parseInt(url.searchParams.get("limit") || "20", 10);
    const signals = await scannerData.signals(limit);
    return NextResponse.json({ signals, count: signals.length });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load signals" },
      { status: 500 },
    );
  }
}
