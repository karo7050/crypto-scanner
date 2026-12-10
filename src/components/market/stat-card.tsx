"use client";

import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { LucideIcon } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string | number | null | undefined;
  hint?: string;
  icon?: LucideIcon;
  tone?: "default" | "long" | "short" | "amber";
  className?: string;
}

/** Compact stat tile used across the dashboard. */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  className,
}: StatCardProps) {
  const toneText =
    tone === "long"
      ? "text-long"
      : tone === "short"
        ? "text-short"
        : tone === "amber"
          ? "text-amber-400"
          : "text-foreground";

  const toneBg =
    tone === "long"
      ? "bg-long"
      : tone === "short"
        ? "bg-short"
        : tone === "amber"
          ? "bg-amber-500/15"
          : "bg-secondary";

  return (
    <Card className={cn("py-4", className)}>
      <CardHeader className="px-4 pb-0">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </CardTitle>
          {Icon && (
            <span
              className={cn(
                "flex size-7 items-center justify-center rounded-md",
                toneBg,
                toneText,
              )}
              aria-hidden="true"
            >
              <Icon className="size-4" />
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent className="px-4 pt-2">
        <p
          className={cn(
            "font-mono text-lg font-semibold tabular-nums sm:text-xl",
            toneText,
          )}
        >
          {value ?? "—"}
        </p>
        {hint && (
          <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
        )}
      </CardContent>
    </Card>
  );
}
