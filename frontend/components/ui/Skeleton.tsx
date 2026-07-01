"use client";

/* ─── Types ───────────────────────────────────────────────────────────────── */

interface SkeletonProps {
  /** Width — accepts Tailwind class like "w-full" or "w-3/4" */
  width?: string;
  /** Height — accepts Tailwind class like "h-4" or "h-8" */
  height?: string;
  /** Use rounded-full instead of rounded for circular skeletons */
  circle?: boolean;
  className?: string;
}

/* ─── Base Skeleton ───────────────────────────────────────────────────────── */

export default function Skeleton({
  width = "w-full",
  height = "h-4",
  circle = false,
  className = "",
}: SkeletonProps) {
  return (
    <div
      className={[
        "animate-skeleton",
        circle ? "rounded-full" : "rounded-[var(--radius-sm)]",
        width,
        height,
        className,
      ].join(" ")}
      aria-hidden="true"
    />
  );
}

/* ─── Skeleton Presets ────────────────────────────────────────────────────── */

/** Skeleton shaped like a QueryCard — used while AI is generating */
export function QueryCardSkeleton() {
  return (
    <div className="card p-4 space-y-4 animate-fade-in">
      {/* Header row: risk badge + statement type + tables */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Skeleton width="w-16" height="h-5" />
          <Skeleton width="w-20" height="h-5" />
        </div>
        <Skeleton width="w-14" height="h-5" />
      </div>

      {/* Monaco editor area */}
      <div className="space-y-2 p-3 rounded-[var(--radius-md)] bg-[var(--bg-elevated)]">
        <Skeleton width="w-3/4" height="h-3.5" />
        <Skeleton width="w-full" height="h-3.5" />
        <Skeleton width="w-5/6" height="h-3.5" />
        <Skeleton width="w-2/3" height="h-3.5" />
      </div>

      {/* Explanation area */}
      <div className="space-y-2">
        <Skeleton width="w-24" height="h-3" />
        <Skeleton width="w-full" height="h-3" />
        <Skeleton width="w-4/5" height="h-3" />
      </div>

      {/* Footer: Copy + Run buttons */}
      <div className="flex items-center gap-3 pt-1">
        <Skeleton width="w-24" height="h-9" />
        <Skeleton width="w-full" height="h-9" />
      </div>
    </div>
  );
}

/** Skeleton for a single text line */
export function TextSkeleton({ lines = 3 }: { lines?: number }) {
  const widths = ["w-full", "w-5/6", "w-4/5", "w-3/4", "w-2/3"];
  return (
    <div className="space-y-2.5">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} width={widths[i % widths.length]} height="h-3.5" />
      ))}
    </div>
  );
}

/** Skeleton for a table row */
export function TableRowSkeleton({ columns = 4 }: { columns?: number }) {
  return (
    <div className="flex items-center gap-4 py-3 px-4 border-b border-[var(--border-subtle)]">
      {Array.from({ length: columns }).map((_, i) => (
        <Skeleton key={i} width="w-full" height="h-4" />
      ))}
    </div>
  );
}

export type { SkeletonProps };
