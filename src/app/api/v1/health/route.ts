import { jsonCors, optionsCors } from "@/lib/cors";
import { scannerData, isSupabaseConfigured, isGithubConfigured } from "@/lib/scanner-data";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function OPTIONS() {
  return optionsCors();
}

export async function GET() {
  try {
    const data = await scannerData.deepHealth();

    // Meaningful server-side logging for diagnosing deployment issues.
    // (Cloudflare Workers Logs picks these up: wrangler.jsonc observability.logs)
    console.error(
      "[health]",
      JSON.stringify({
        status: data.status,
        supabase_configured: data.checks.supabase.configured,
        supabase_connected: data.checks.supabase.connected,
        supabase_error: data.checks.supabase.error,
        price_source: data.checks.prices.source,
        price_ok: data.checks.prices.ok,
        github_configured: data.checks.github.configured,
      }),
    );

    return jsonCors(data, {
      status: data.status === "ok" ? 200 : 200, // always 200; `status` field carries health
    });
  } catch (err) {
    console.error("[health] unexpected failure:", err);
    return jsonCors(
      {
        status: "degraded",
        version: "2.1.0",
        time: new Date().toISOString(),
        runtime: "unknown",
        checks: {
          supabase: { configured: isSupabaseConfigured(), connected: false, latency_ms: null, error: "health check crashed" },
          prices: { ok: false, source: "none", btc_price: null, error: "health check crashed" },
          github: { configured: isGithubConfigured(), hint: null },
        },
        error: err instanceof Error ? err.message : "Unknown",
      },
      { status: 200 },
    );
  }
}
