import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs";

const execFileAsync = promisify(execFile);

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 60;

/**
 * POST /api/v1/scan/run
 *
 * On serverless platforms (Netlify/Vercel) Python is not available, so this
 * endpoint triggers a GitHub Actions workflow dispatch via the GitHub API
 * instead. The workflow runs the scanner in a proper Ubuntu environment
 * and writes results to Supabase.
 *
 * For local development (where Python is available), it falls back to
 * running the scanner directly via child_process.
 */

// NOTE: Do NOT read process.env at module scope on Cloudflare Workers.
// At global-scope initialization the bindings are not populated yet, so any
// value captured here would be empty forever. Read env inside the handler.
const SCANNER_DIR = path.resolve(process.cwd(), "download/crypto_scanner");
const SCANNER_SCRIPT = path.join(SCANNER_DIR, "run_scanner.py");

interface ScanSummary {
  total: number;
  longs: number;
  shorts: number;
}

export async function POST() {
  // Read env vars inside the request handler so the Cloudflare bindings are
  // populated (process.env is empty during global-scope initialization).
  const GITHUB_REPO = process.env.GITHUB_REPO || "karo7050/crypto-scanner";
  const GITHUB_TOKEN = process.env.GITHUB_TOKEN || "";

  // Try GitHub Actions dispatch first (works on Netlify/Vercel)
  if (GITHUB_TOKEN) {
    const result = await triggerGitHubActionsScan(GITHUB_REPO, GITHUB_TOKEN);
    if (result.success) {
      // Read current signal count from Supabase to return in response
      const stats = await readSignalStats();
      return NextResponse.json({
        status: "triggered",
        ...stats,
        message: "Scan triggered on GitHub Actions. Results will appear in ~5 minutes.",
        workflow_url: result.workflow_url,
      });
    }

    return NextResponse.json(
      {
        status: "error",
        error: `GitHub API rejected the scan dispatch (HTTP ${result.status ?? "unknown"}). Check that GITHUB_TOKEN is valid and has Actions: read/write permission on ${GITHUB_REPO}.`,
        github_status: result.status ?? null,
      },
      { status: 502 },
    );
  }

  // Fallback: try running Python locally (only works in dev)
  if (fs.existsSync(SCANNER_SCRIPT)) {
    return await runLocalScan();
  }

  return NextResponse.json(
    {
      status: "error",
      error:
        "Cannot trigger scan. Set GITHUB_TOKEN env var to use GitHub Actions, or run locally with Python.",
    },
    { status: 502 },
  );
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
    console.error("[scan/run] GitHub API error:", res.status, text);
    return { success: false, status: res.status };
  } catch (err) {
    console.error("[scan/run] GitHub dispatch failed:", err);
    return { success: false };
  }
}

async function readSignalStats(): Promise<ScanSummary & { active: number; new_signals: number }> {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_KEY?.trim() || process.env.SUPABASE_ANON_KEY?.trim();
  if (!url || !key) {
    return { total: 0, longs: 0, shorts: 0, active: 0, new_signals: 0 };
  }

  try {
    const sb = createClient(url, key, { auth: { persistSession: false } });
    const { data, error } = await sb
      .from("signals")
      .select("direction,status")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error || !data) {
      return { total: 0, longs: 0, shorts: 0, active: 0, new_signals: 0 };
    }

    const total = data.length;
    const longs = data.filter((s) => s.direction === "LONG").length;
    const shorts = data.filter((s) => s.direction === "SHORT").length;
    const active = data.filter((s) => s.status === "ACTIVE").length;

    return { total, longs, shorts, active, new_signals: 0 };
  } catch {
    return { total: 0, longs: 0, shorts: 0, active: 0, new_signals: 0 };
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
      return NextResponse.json(
        { status: "partial", ...stats, warning: "Scanner produced stderr" },
        { status: 202 },
      );
    }
    return NextResponse.json({ status: "ok", ...stats });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const stats = await readSignalStats();
    return NextResponse.json(
      { status: "error", ...stats, error: message },
      { status: 502 },
    );
  }
}
