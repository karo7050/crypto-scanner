import { NextResponse } from "next/server";
import { scannerData } from "@/lib/scanner-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const signals = await scannerData.activeSignals();
    return NextResponse.json({ signals, count: signals.length });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load active signals" },
      { status: 500 },
    );
  }
}
