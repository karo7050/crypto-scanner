import { NextResponse } from "next/server";
import { scannerData } from "@/lib/scanner-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const data = await scannerData.marketOverview();
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load market overview" },
      { status: 500 },
    );
  }
}
