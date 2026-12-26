import { jsonCors, optionsCors } from "@/lib/cors";
import { scannerData } from "@/lib/scanner-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function OPTIONS() {
  return optionsCors();
}

export async function GET() {
  try {
    const data = await scannerData.performance();
    return jsonCors(data);
  } catch (err) {
    return jsonCors(
      { error: err instanceof Error ? err.message : "Failed to load performance" },
      { status: 500 },
    );
  }
}
