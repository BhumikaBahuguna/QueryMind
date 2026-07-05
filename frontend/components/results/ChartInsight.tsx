"use client";

import { useState, useEffect, useRef } from "react";
import { queryApi } from "@/lib/api";

/* ─── Types ───────────────────────────────────────────────────────────────── */

interface ChartInsightProps {
  sql: string;
  columns: string[];
  rowCount: number;
  /** Called when the AI title/insight is loaded (or fallback is used). */
  onLoaded: (title: string, insight: string) => void;
}

/* ─── Component ───────────────────────────────────────────────────────────── */

/**
 * ChartInsight fetches the AI-generated chart title and insight
 * from /api/query/chart-insight. It is a headless component that
 * only triggers the API call and passes results up via onLoaded.
 *
 * Renders nothing — all display is handled by ChartView.
 */
export default function ChartInsight({
  sql,
  columns,
  rowCount,
  onLoaded,
}: ChartInsightProps) {
  const fetchedRef = useRef(false);

  useEffect(() => {
    // Only fetch once per mount
    if (fetchedRef.current) return;
    fetchedRef.current = true;

    let cancelled = false;

    const fetchInsight = async () => {
      try {
        const data = await queryApi.chartInsight(sql, columns, rowCount);
        if (!cancelled) {
          onLoaded(data.title, data.insight);
        }
      } catch {
        // Fallback: extract table name from SQL
        if (!cancelled) {
          const match = sql.match(/\bFROM\s+(\w+)/i);
          const fallbackTitle = match ? match[1] : "Query Results";
          onLoaded(fallbackTitle, `${rowCount} rows returned`);
        }
      }
    };

    fetchInsight();

    return () => {
      cancelled = true;
    };
  }, [sql, columns, rowCount, onLoaded]);

  // This is a headless component — renders nothing
  return null;
}

export type { ChartInsightProps };
