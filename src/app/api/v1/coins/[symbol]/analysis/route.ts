import { jsonCors, optionsCors } from "@/lib/cors";
import { scannerData } from "@/lib/scanner-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function OPTIONS() {
  return optionsCors();
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ symbol: string }> },
) {
  try {
    const { symbol } = await params;
    const data = await scannerData.coinAnalysis(symbol);
    return jsonCors(data);
  } catch (err) {
    return jsonCors(
      { error: err instanceof Error ? err.message : "Failed to load analysis" },
      { status: 500 },
    );
  }
}
