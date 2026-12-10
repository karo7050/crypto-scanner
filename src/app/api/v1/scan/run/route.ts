import { NextResponse } from "next/server";
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs";

const execFileAsync = promisify(execFile);

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 60;

const SCANNER_DIR = path.resolve(process.cwd(), "download/crypto_scanner");
const SCANNER_SCRIPT = path.join(SCANNER_DIR, "run_scanner.py");
const DB_QUERY_SCRIPT = path.join(SCANNER_DIR, "db_query.py");
const PYTHON_BIN = process.env.PYTHON_BIN || "python3";

interface ScanSummary {
  total: number;
  longs: number;
  shorts: number;
}

/**
 * POST /api/v1/scan/run
 * Triggers the Python crypto scanner.
 *
 * To keep the HTTP request responsive we:
 *  1. Read the current signal count from the DB (before).
 *  2. Spawn the scanner with a timeout.
 *  3. Read the new signal count (after).
 *  4. Return a summary.
 *
 * If the scanner takes too long we still return a 202 with whatever we have.
 */
export async function POST() {
  if (!fs.existsSync(SCANNER_SCRIPT)) {
    return NextResponse.json(
      { error: "Scanner script not found", path: SCANNER_SCRIPT },
      { status: 500 },
    );
  }

  const before = countSignals();

  try {
    // Run scanner with a hard timeout of 50s (maxDuration=60s).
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

    const after = countSignals();
    const summary = summarizeScannerOutput(stdout, before, after);

    if (stderr && !stdout) {
      return NextResponse.json(
        {
          status: "partial",
          ...summary,
          warning: "Scanner produced stderr output",
        },
        { status: 202 },
      );
    }

    return NextResponse.json({ status: "ok", ...summary });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    // Even if it timed out, we may have new signals
    const after = countSignals();
    const summary = summarizeScannerOutput("", before, after);

    if (after.total > before.total) {
      return NextResponse.json(
        {
          status: "partial",
          ...summary,
          warning: "Scanner timed out but produced new signals",
        },
        { status: 202 },
      );
    }

    return NextResponse.json(
      {
        status: "error",
        ...summary,
        error: message,
      },
      { status: 502 },
    );
  }
}

function countSignals(): { total: number; active: number } {
  try {
    const out = execFileSync(PYTHON_BIN, [
      DB_QUERY_SCRIPT,
      "signals",
      "1000",
    ]).toString();
    const parsed = JSON.parse(out.trim());
    if (Array.isArray(parsed)) {
      const active = parsed.filter(
        (s: { status?: string }) => s?.status === "ACTIVE",
      ).length;
      return { total: parsed.length, active };
    }
  } catch {
    /* ignore */
  }
  return { total: 0, active: 0 };
}

function summarizeScannerOutput(
  _stdout: string,
  before: { total: number; active: number },
  after: { total: number; active: number },
): ScanSummary & { active: number; new_signals: number } {
  const newSignals = Math.max(0, after.total - before.total);
  // Try to parse longs/shorts from the latest signals
  let longs = 0;
  let shorts = 0;
  try {
    const out = execFileSync(PYTHON_BIN, [
      DB_QUERY_SCRIPT,
      "signals",
      String(Math.max(newSignals, 10)),
    ]).toString();
    const parsed = JSON.parse(out.trim());
    if (Array.isArray(parsed)) {
      const recent = parsed.slice(0, Math.max(newSignals, 10));
      for (const s of recent) {
        const d = String(s.direction || "").toUpperCase();
        if (d === "LONG") longs++;
        else if (d === "SHORT") shorts++;
      }
    }
  } catch {
    /* ignore */
  }

  return {
    total: after.total,
    longs,
    shorts,
    active: after.active,
    new_signals: newSignals,
  };
}
