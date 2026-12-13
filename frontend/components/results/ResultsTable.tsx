"use client";

import { useState, useCallback, useMemo } from "react";
import {
  Download,
  FileJson,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
  Clock,
  Rows3,
  Search,
  BarChart3,
} from "lucide-react";
import Badge from "@/components/ui/Badge";
import Tooltip from "@/components/ui/Tooltip";
import { useToast } from "@/components/ui/Toast";
import ChartView from "@/components/results/ChartView";
import ChartInsight from "@/components/results/ChartInsight";

/* ─── Types ───────────────────────────────────────────────────────────────── */

interface ResultsTableProps {
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  execTimeMs: number;
  riskLevel?: string;
  sql?: string;
}

/* ─── Constants ───────────────────────────────────────────────────────────── */

const PAGE_SIZE = 25;

/* ─── Component ───────────────────────────────────────────────────────────── */

export default function ResultsTable({
  columns,
  rows,
  rowCount,
  execTimeMs,
  riskLevel,
  sql,
}: ResultsTableProps) {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [showChart, setShowChart] = useState(false);
  const [chartTitle, setChartTitle] = useState<string | undefined>();
  const [chartInsight, setChartInsight] = useState<string | undefined>();
  const [insightLoading, setInsightLoading] = useState(false);
  const { success } = useToast();

  /* ─── Chartable detection ──────────────────────────────────────── */

  const isChartable = useMemo(() => {
    if (!columns || columns.length < 2) return false;
    if (!rows || rows.length < 2) return false;

    const numericColumns = columns.filter((col) =>
      rows.every((row) => {
        const val = row[col];
        if (val === null || val === undefined || val === "") return false;
        return !isNaN(Number(val));
      })
    );

    const categoricalColumns = columns.filter(
      (col) => !numericColumns.includes(col)
    );

    // Need at least 1 categorical + 1 numeric to chart
    return numericColumns.length >= 1 && categoricalColumns.length >= 1;
  }, [columns, rows]);

  const handleVisualize = useCallback(() => {
    setShowChart(true);
    setInsightLoading(true);
    setChartTitle(undefined);
    setChartInsight(undefined);
  }, []);

  const handleInsightLoaded = useCallback((title: string, insight: string) => {
    setChartTitle(title);
    setChartInsight(insight);
    setInsightLoading(false);
  }, []);

  const handleCloseChart = useCallback(() => {
    setShowChart(false);
  }, []);

  /* ─── Filter rows by search ────────────────────────────────────────── */

  const filteredRows = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter((row) =>
      Object.values(row).some((v) =>
        String(v ?? "").toLowerCase().includes(q)
      )
    );
  }, [rows, search]);

  /* ─── Pagination ───────────────────────────────────────────────────── */

  const totalPages = Math.ceil(filteredRows.length / PAGE_SIZE);
  const pagedRows = filteredRows.slice(
    page * PAGE_SIZE,
    (page + 1) * PAGE_SIZE
  );

  /* ─── Export CSV ───────────────────────────────────────────────────── */

  const exportCSV = useCallback(() => {
    const header = columns.join(",");
    const body = rows
      .map((row) =>
        columns
          .map((col) => {
            const val = String(row[col] ?? "");
            // Escape commas and quotes
            if (val.includes(",") || val.includes('"') || val.includes("\n")) {
              return `"${val.replace(/"/g, '""')}"`;
            }
            return val;
          })
          .join(",")
      )
      .join("\n");

    const csv = `${header}\n${body}`;
    downloadFile(csv, "query_results.csv", "text/csv");
    success("CSV exported");
  }, [columns, rows, success]);

  /* ─── Export JSON ──────────────────────────────────────────────────── */

  const exportJSON = useCallback(() => {
    const json = JSON.stringify(rows, null, 2);
    downloadFile(json, "query_results.json", "application/json");
    success("JSON exported");
  }, [rows, success]);

  /* ─── Non-tabular (DML / DDL) & empty states ───────────────────────── */

  if (columns.length === 0) {
    return (
      <div className="card animate-fade-in">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
          <StatsBar
            rowCount={rowCount}
            execTimeMs={execTimeMs}
            riskLevel={riskLevel}
          />
        </div>

        <div className="px-4 py-10 text-center">
          <Rows3
            size={28}
            className="text-[var(--accent-primary)] mx-auto mb-2"
          />
          <p className="text-sm text-[var(--text-primary)]">
            Query executed successfully
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {rowCount} row{rowCount !== 1 ? "s" : ""} affected · {execTimeMs}ms
          </p>
        </div>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="card animate-fade-in">
        {/* Header bar */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-subtle)]">
          <StatsBar rowCount={0} execTimeMs={execTimeMs} riskLevel={riskLevel} />
        </div>

        <div className="px-4 py-10 text-center">
          <Rows3
            size={28}
            className="text-[var(--text-muted)] mx-auto mb-2"
          />
          <p className="text-sm text-[var(--text-secondary)]">
            No results found
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            The query returned 0 rows · {execTimeMs}ms
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="card overflow-hidden animate-fade-in">
      {/* ─── Header ──────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border-subtle)]">
        <StatsBar
          rowCount={rowCount}
          execTimeMs={execTimeMs}
          riskLevel={riskLevel}
        />

        <div className="flex items-center gap-1.5">
          {/* Search */}
          <div className="relative hidden sm:block">
            <Search
              size={13}
              className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Filter..."
              className={[
                "pl-7 pr-2 py-1",
                "w-32 focus:w-44",
                "bg-[var(--bg-elevated)]",
                "border border-[var(--border-subtle)]",
                "rounded-[var(--radius-sm)]",
                "text-xs text-[var(--text-primary)]",
                "placeholder:text-[var(--text-muted)]",
                "outline-none",
                "transition-all duration-[var(--transition-base)]",
                "focus:border-[var(--accent-primary)]",
              ].join(" ")}
            />
          </div>

          {/* Export CSV */}
          <Tooltip content="Export CSV">
            <button
              onClick={exportCSV}
              className={[
                "p-1.5 rounded-[var(--radius-sm)]",
                "text-[var(--text-muted)]",
                "hover:text-[var(--text-primary)]",
                "hover:bg-[var(--bg-elevated)]",
                "transition-colors duration-[var(--transition-fast)]",
                "cursor-pointer",
              ].join(" ")}
              aria-label="Export as CSV"
            >
              <FileSpreadsheet size={15} />
            </button>
          </Tooltip>

          {/* Export JSON */}
          <Tooltip content="Export JSON">
            <button
              onClick={exportJSON}
              className={[
                "p-1.5 rounded-[var(--radius-sm)]",
                "text-[var(--text-muted)]",
                "hover:text-[var(--text-primary)]",
                "hover:bg-[var(--bg-elevated)]",
                "transition-colors duration-[var(--transition-fast)]",
                "cursor-pointer",
              ].join(" ")}
              aria-label="Export as JSON"
            >
              <FileJson size={15} />
            </button>
          </Tooltip>

          {/* Visualize */}
          {isChartable && sql && (
            <Tooltip content="Visualize as chart">
              <button
                onClick={handleVisualize}
                className={[
                  "p-1.5 rounded-[var(--radius-sm)]",
                  showChart
                    ? "text-[var(--accent-primary)] bg-[var(--accent-primary-muted)]"
                    : "text-[var(--text-muted)]",
                  "hover:text-[var(--accent-primary)]",
                  "hover:bg-[var(--accent-primary-muted)]",
                  "transition-colors duration-[var(--transition-fast)]",
                  "cursor-pointer",
                ].join(" ")}
                aria-label="Visualize as chart"
              >
                <BarChart3 size={15} />
              </button>
            </Tooltip>
          )}
        </div>
      </div>

      {/* ─── Table ───────────────────────────────────────────────────── */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--border-subtle)]">
              {columns.map((col) => (
                <th
                  key={col}
                  className={[
                    "px-4 py-2",
                    "text-left text-xs font-medium",
                    "text-[var(--text-secondary)]",
                    "bg-[var(--bg-elevated)]",
                    "whitespace-nowrap",
                    "font-mono uppercase tracking-wider",
                  ].join(" ")}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((row, i) => (
              <tr
                key={i}
                className={[
                  "border-b border-[var(--border-subtle)]",
                  "hover:bg-[var(--bg-elevated)]",
                  "transition-colors duration-[var(--transition-fast)]",
                ].join(" ")}
              >
                {columns.map((col) => (
                  <td
                    key={col}
                    className={[
                      "px-4 py-2",
                      "text-[var(--text-primary)]",
                      "whitespace-nowrap",
                      "max-w-[300px] truncate",
                    ].join(" ")}
                    title={String(row[col] ?? "")}
                  >
                    {row[col] === null || row[col] === undefined ? (
                      <span className="text-[var(--text-muted)] italic">
                        NULL
                      </span>
                    ) : (
                      String(row[col])
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ─── Pagination ──────────────────────────────────────────────── */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-[var(--border-subtle)]">
          <span className="text-xs text-[var(--text-muted)]">
            Showing {page * PAGE_SIZE + 1}–
            {Math.min((page + 1) * PAGE_SIZE, filteredRows.length)} of{" "}
            {filteredRows.length}
          </span>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className={[
                "p-1 rounded",
                "transition-colors duration-[var(--transition-fast)]",
                "cursor-pointer",
                page === 0
                  ? "text-[var(--text-muted)] cursor-not-allowed opacity-40"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]",
              ].join(" ")}
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
            </button>

            <span className="text-xs text-[var(--text-secondary)] px-2 font-mono">
              {page + 1}/{totalPages}
            </span>

            <button
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className={[
                "p-1 rounded",
                "transition-colors duration-[var(--transition-fast)]",
                "cursor-pointer",
                page >= totalPages - 1
                  ? "text-[var(--text-muted)] cursor-not-allowed opacity-40"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]",
              ].join(" ")}
              aria-label="Next page"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ─── Chart Panel (slide-in below table) ──────────────────── */}
      <div
        className="overflow-hidden transition-all ease-out"
        style={{
          maxHeight: showChart ? "700px" : "0px",
          transitionDuration: "400ms",
        }}
      >
        <div className="p-4 border-t border-[var(--border-subtle)]">
          {showChart && sql && (
            <>
              <ChartInsight
                sql={sql}
                columns={columns}
                rowCount={rowCount}
                onLoaded={handleInsightLoaded}
              />
              <ChartView
                columns={columns}
                rows={rows}
                sql={sql}
                title={chartTitle}
                insight={chartInsight}
                titleLoading={insightLoading}
                onClose={handleCloseChart}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── Stats Bar ───────────────────────────────────────────────────────────── */

function StatsBar({
  rowCount,
  execTimeMs,
  riskLevel,
}: {
  rowCount: number;
  execTimeMs: number;
  riskLevel?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] font-mono">
        <Rows3 size={13} className="text-[var(--text-muted)]" />
        <span>{rowCount.toLocaleString()} row{rowCount !== 1 ? "s" : ""}</span>
        <span className="text-[var(--text-muted)]">·</span>
        <Clock size={13} className="text-[var(--text-muted)]" />
        <span>{execTimeMs}ms</span>
      </div>
      {riskLevel && (
        <Badge
          variant={
            riskLevel === "safe"
              ? "success"
              : riskLevel === "moderate"
                ? "warning"
                : "danger"
          }
          size="sm"
        >
          {riskLevel}
        </Badge>
      )}
    </div>
  );
}

/* ─── Download Helper ─────────────────────────────────────────────────────── */

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export type { ResultsTableProps };
