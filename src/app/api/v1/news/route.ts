import { jsonCors, optionsCors } from "@/lib/cors";
import { scannerData } from "@/lib/scanner-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function OPTIONS() {
  return optionsCors();
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const limit = parseInt(url.searchParams.get("limit") || "20", 10);
    const news = await scannerData.news(limit);
    return jsonCors({ news, count: news.length });
  } catch (err) {
    return jsonCors(
      { error: err instanceof Error ? err.message : "Failed to load news" },
      { status: 500 },
    );
  }
}
