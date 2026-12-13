"use client";

import { useState, useMemo } from "react";
import { History, Play, Clock, Search, Inbox } from "lucide-react";
import Badge, { type BadgeVariant } from "@/components/ui/Badge";
import Tooltip from "@/components/ui/Tooltip";
import type { HistoryEntry } from "@/lib/api";

/* ─── Types ───────────────────────────────────────────────────────────────── */

interface QueryHistoryProps {
  entries: HistoryEntry[];
  loading?: boolean;
  /** Called when the user clicks re-run on a history entry */
  onRerun: (entry: HistoryEntry) => void;
}

/* ─── Helpers ─────────────────────────────────────────────────────────────── */

const riskVariant: Record<string, BadgeVariant> = {
  safe: "success",
  moderate: "warning",
  dangerous: "critical",
};

function formatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diff = now.getTime() - d.getTime();

  if (diff < 60000) return "Just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;

  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

function truncateSQL(sql: string, max: number = 60): string {
  const oneLine = sql.replace(/\s+/g, " ").trim();
  if (oneLine.length <= max) return oneLine;
  return oneLine.slice(0, max) + "…";
}

function getStatementType(sql: string): string {
  const first = sql.trim().split(/\s+/)[0]?.toUpperCase() || "";
  if (["SELECT", "INSERT", "UPDATE", "DELETE", "CREATE", "DROP", "ALTER", "WITH"].includes(first)) {
    return first;
  }
  return "SQL";
}

/* ─── History Item ────────────────────────────────────────────────────────── */

function HistoryItem({
  entry,
  onRerun,
}: {
  entry: HistoryEntry;
  onRerun: (entry: HistoryEntry) => void;
}) {
  const sqlText = entry.sql_text ?? entry.generated_sql ?? "";
  const stmtType = getStatementType(sqlText);
  const preview = truncateSQL(sqlText);

  return (
    <div
      className={[
        "flex items-start gap-3",
        "px-3 py-3",
        "border-b border-[var(--border-subtle)]",
        "hover:bg-[var(--bg-elevated)]",
        "transition-colors duration-[var(--transition-fast)]",
        "group",
      ].join(" ")}
    >
      <div className="flex-1 min-w-0">
        {/* Question */}
        {entry.question && (
          <p className="text-sm text-[var(--text-primary)] mb-1 truncate">
            {entry.question}
          </p>
        )}

        {/* SQL preview */}
        <p
          className="text-xs text-[var(--text-muted)] font-mono truncate"
          title={sqlText}
        >
          {preview}
        </p>

        {/* Metadata row */}
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          <Badge
            variant={riskVariant[entry.risk_level] || "neutral"}
            size="sm"
          >
            {entry.risk_level}
          </Badge>

          <Badge variant="neutral" size="sm">
            {stmtType}
          </Badge>

          {entry.execution_status && (
            <Badge
              variant={entry.execution_status === "success" ? "success" : "danger"}
              size="sm"
              dot
            >
              {entry.execution_status}
            </Badge>
          )}

          {entry.row_count !== null && entry.exec_time_ms !== null && (
            <span className="text-[10px] text-[var(--text-muted)] font-mono">
              {entry.row_count} rows · {entry.exec_time_ms}ms
            </span>
          )}

          <span className="text-[10px] text-[var(--text-muted)] flex items-center gap-0.5">
            <Clock size={10} />
            {formatTime(entry.created_at)}
          </span>
        </div>
      </div>

      {/* Re-run button */}
      <Tooltip content="Re-run this query">
        <button
          onClick={() => onRerun(entry)}
          className={[
            "shrink-0 p-1.5 rounded-[var(--radius-sm)]",
            "text-[var(--text-muted)]",
            "opacity-0 group-hover:opacity-100",
            "hover:text-[var(--accent-primary)]",
            "hover:bg-[var(--accent-primary-muted)]",
            "transition-all duration-[var(--transition-fast)]",
            "cursor-pointer",
          ].join(" ")}
          aria-label="Re-run query"
        >
          <Play size={14} />
        </button>
      </Tooltip>
    </div>
  );
}

/* ─── Main Component ──────────────────────────────────────────────────────── */

export default function QueryHistory({
  entries,
  loading = false,
  onRerun,
}: QueryHistoryProps) {
  const [search, setSearch] = useState("");
  const safeEntries = useMemo(
    () => (Array.isArray(entries) ? entries : []),
    [entries]
  );

  const filtered = useMemo(() => {
    if (!search.trim()) return safeEntries;
    const q = search.toLowerCase();
    return safeEntries.filter(
      (e) =>
        e.question?.toLowerCase().includes(q) ||
        (e.sql_text ?? e.generated_sql ?? "").toLowerCase().includes(q)
    );
  }, [safeEntries, search]);

  /* ─── Loading ──────────────────────────────────────────────────────── */

  if (loading) {
    return (
      <div className="p-4 space-y-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="space-y-2">
            <div className="h-4 w-4/5 rounded animate-skeleton" />
            <div className="h-3 w-full rounded animate-skeleton" />
            <div className="flex gap-2">
              <div className="h-4 w-12 rounded animate-skeleton" />
              <div className="h-4 w-16 rounded animate-skeleton" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  /* ─── Empty ────────────────────────────────────────────────────────── */

  if (safeEntries.length === 0) {
    return (
      <div className="px-4 py-10 text-center">
        <Inbox
          size={32}
          className="text-[var(--text-muted)] mx-auto mb-3"
        />
        <p className="text-sm text-[var(--text-secondary)] mb-1">
          No queries yet
        </p>
        <p className="text-xs text-[var(--text-muted)]">
          Your query history will appear here
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Search */}
      <div className="px-3 py-2 shrink-0">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search history..."
            className={[
              "w-full pl-8 pr-3 py-1.5",
              "bg-[var(--bg-elevated)]",
              "border border-[var(--border-subtle)]",
              "rounded-[var(--radius-sm)]",
              "text-xs text-[var(--text-primary)]",
              "placeholder:text-[var(--text-muted)]",
              "outline-none",
              "transition-colors duration-[var(--transition-fast)]",
              "focus:border-[var(--accent-primary)]",
            ].join(" ")}
          />
        </div>
      </div>

      {/* Count */}
      <div className="px-3 py-1 shrink-0 flex items-center gap-1.5">
        <History size={12} className="text-[var(--text-muted)]" />
        <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase">
          {filtered.length} quer{filtered.length !== 1 ? "ies" : "y"}
          {search && ` matching "${search}"`}
        </span>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <p className="px-4 py-6 text-xs text-[var(--text-muted)] text-center">
            No queries match &ldquo;{search}&rdquo;
          </p>
        ) : (
          filtered.map((entry) => (
            <HistoryItem
              key={entry.id}
              entry={entry}
              onRerun={onRerun}
            />
          ))
        )}
      </div>
    </div>
  );
}

export type { QueryHistoryProps };
