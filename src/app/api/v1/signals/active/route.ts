import { jsonCors, optionsCors } from "@/lib/cors";
import { scannerData } from "@/lib/scanner-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function OPTIONS() {
  return optionsCors();
}

export async function GET() {
  try {
    const signals = await scannerData.activeSignals();
    return jsonCors({ signals, count: signals.length });
  } catch (err) {
    return jsonCors(
      { error: err instanceof Error ? err.message : "Failed to load active signals" },
      { status: 500 },
    );
  }
}
