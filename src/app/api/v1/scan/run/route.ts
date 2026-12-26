import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs";
import { jsonCors, optionsCors } from "@/lib/cors";

const execFileAsync = promisify(execFile);

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 60;

/**
 * POST /api/v1/scan/run
 *
 * On serverless platforms (Cloudflare Workers) Python is not available, so
 * this endpoint triggers a GitHub Actions workflow dispatch via the GitHub
 * API instead. The workflow runs the scanner on Ubuntu, writes results to
 * Supabase and sends the Telegram report.
 *
 * Error handling policy (no more opaque HTTP 502 toasts):
 * - GITHUB_TOKEN missing      -> 200 {status: "not_configured", hint}
 * - GitHub rejects the token  -> 503 {status: "auth_error", error, hint}
 * - Success                   -> 200 {status: "triggered", ...stats}
 *
 * NOTE: Do NOT read process.env at module scope on Cloudflare Workers.
 * At global-scope initialization the bindings are not populated yet, so any
 * value captured here would be empty forever. Read env inside the handler.
 */

const SCANNER_DIR = path.resolve(process.cwd(), "download/crypto_scanner");
const SCANNER_SCRIPT = path.join(SCANNER_DIR, "run_scanner.py");

interface ScanSummary {
  total: number;
  longs: number;
  shorts: number;
  active: number;
  new_signals: number;
}

const EMPTY_STATS: ScanSummary = {
  total: 0,
  longs: 0,
  shorts: 0,
  active: 0,
  new_signals: 0,
};

export async function OPTIONS() {
  return optionsCors();
}

export async function POST() {
  // Read env vars inside the request handler so the Cloudflare bindings are
  // populated (process.env is empty during global-scope initialization).
  const GITHUB_REPO = process.env.GITHUB_REPO || "karo7050/crypto-scanner";
  const GITHUB_TOKEN = process.env.GITHUB_TOKEN || "";

  // Try GitHub Actions dispatch first (works on Cloudflare Workers)
  if (GITHUB_TOKEN) {
    const result = await triggerGitHubActionsScan(GITHUB_REPO, GITHUB_TOKEN);
    if (result.success) {
      // Read current signal count from Supabase to return in response
      const stats = await readSignalStats();
      console.log("[scan/run] dispatch ok", JSON.stringify({ repo: GITHUB_REPO }));
      return jsonCors({
        status: "triggered",
        ...stats,
        message: "Scan triggered on GitHub Actions. Results will appear in ~5 minutes.",
        workflow_url: result.workflow_url,
      });
    }

    // GitHub rejected the request (401/403 usually = token without
    // `workflow` scope, or revoked token). Return a clean, actionable
    // response instead of a bare 502 that the UI showed as "HTTP 502".
    console.error(
      "[scan/run] GitHub dispatch rejected",
      JSON.stringify({ repo: GITHUB_REPO, github_status: result.status ?? null }),
    );
    return jsonCors(
      {
        status: "auth_error",
        ...EMPTY_STATS,
        error: `GitHub API rejected the scan dispatch (HTTP ${result.status ?? "unknown"}).`,
        hint: `The GITHUB_TOKEN configured on this Worker was rejected. Generate a Personal Access Token (classic) with 'repo' AND 'workflow' scopes, then update the GITHUB_TOKEN secret: Cloudflare Dashboard -> Workers & Pages -> marketplus -> Settings -> Variables and Secrets.`,
        github_status: result.status ?? null,
      },
      { status: 503 },
    );
  }

  // Fallback: try running Python locally (only works in dev)
  if (fs.existsSync(SCANNER_SCRIPT)) {
    return await runLocalScan();
  }

  // No token and no local scanner: explain exactly what to configure.
  // This is a configuration state, not a server fault -> 200 with status.
  console.error("[scan/run] not configured: GITHUB_TOKEN missing and no local scanner");
  return jsonCors({
    status: "not_configured",
    ...EMPTY_STATS,
    message: "Scan trigger is not configured on this deployment.",
    hint: "Add the GITHUB_TOKEN secret (PAT with repo + workflow scopes) to the Worker: Cloudflare Dashboard -> Workers & Pages -> marketplus -> Settings -> Variables and Secrets.",
  });
}

async function triggerGitHubActionsScan(
  githubRepo: string,
  githubToken: string,
): Promise<{
  success: boolean;
  status?: number;
  workflow_url?: string;
}> {
  try {
    const url = `https://api.github.com/repos/${githubRepo}/actions/workflows/crypto-scanner.yml/dispatches`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        // GitHub requires a User-Agent on every API request; Workers fetch
        // sends none by default, so set one explicitly (403 otherwise).
        "User-Agent": "MarketPlus-Worker/2.1",
        Authorization: `Bearer ${githubToken}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ref: "main",
      }),
    });

    if (res.status === 204 || res.ok) {
      return {
        success: true,
        workflow_url: `https://github.com/${githubRepo}/actions`,
      };
    }

    const text = await res.text();
    console.error("[scan/run] GitHub API error:", res.status, text.slice(0, 300));
    return { success: false, status: res.status };
  } catch (err) {
    console.error("[scan/run] GitHub dispatch failed:", err);
    return { success: false };
  }
}

async function readSignalStats(): Promise<ScanSummary> {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_KEY?.trim() || process.env.SUPABASE_ANON_KEY?.trim();
  if (!url || !key) {
    return EMPTY_STATS;
  }

  try {
    const sb = createClient(url, key, { auth: { persistSession: false } });
    const { data, error } = await sb
      .from("signals")
      .select("direction,status")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error || !data) {
      if (error) console.error("[scan/run] signals stats query error:", error.message);
      return EMPTY_STATS;
    }

    const total = data.length;
    const longs = data.filter((s) => s.direction === "LONG").length;
    const shorts = data.filter((s) => s.direction === "SHORT").length;
    const active = data.filter((s) => s.status === "ACTIVE").length;

    return { total, longs, shorts, active, new_signals: 0 };
  } catch {
    return EMPTY_STATS;
  }
}

async function runLocalScan() {
  const PYTHON_BIN = process.env.PYTHON_BIN || "python3";
  try {
    const { stdout, stderr } = await execFileAsync(
      PYTHON_BIN,
      [SCANNER_SCRIPT, "--headless"],
      {
        cwd: SCANNER_DIR,
        timeout: 50_000,
        maxBuffer: 4 * 1024 * 1024,
        env: {
          ...process.env,
          PYTHONUNBUFFERED: "1",
          TZ: "Asia/Tehran",
          HEADLESS: "1",
        },
      },
    );

    const stats = await readSignalStats();
    if (stderr && !stdout) {
      return jsonCors(
        { status: "partial", ...stats, warning: "Scanner produced stderr" },
        { status: 202 },
      );
    }
    return jsonCors({ status: "ok", ...stats });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[scan/run] local scan failed:", message);
    const stats = await readSignalStats();
    return jsonCors(
      { status: "error", ...stats, error: message },
      { status: 502 },
    );
  }
}
