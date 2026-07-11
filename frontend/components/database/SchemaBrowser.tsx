"use client";

import { useState, useCallback } from "react";
import {
  Table2,
  ChevronRight,
  Key,
  Link2,
  Hash,
  Type,
  Calendar,
  ToggleLeft,
  Search,
} from "lucide-react";
import Tooltip from "@/components/ui/Tooltip";

/* ─── Types ───────────────────────────────────────────────────────────────── */

interface Column {
  name: string;
  type: string;
  is_pk: boolean;
  is_fk: boolean;
}

interface SchemaTable {
  table_name: string;
  columns: Column[];
}

interface SchemaBrowserProps {
  tables: SchemaTable[];
  loading?: boolean;
  /** Called when user clicks a table name — inserts into chat input */
  onTableClick?: (tableName: string) => void;
}

/* ─── Column type icon helper ─────────────────────────────────────────────── */

function getTypeIcon(type: string) {
  const t = type.toLowerCase();
  if (t.includes("int") || t.includes("serial") || t.includes("numeric") || t.includes("decimal") || t.includes("float") || t.includes("double"))
    return Hash;
  if (t.includes("char") || t.includes("text") || t.includes("varchar"))
    return Type;
  if (t.includes("date") || t.includes("time") || t.includes("timestamp"))
    return Calendar;
  if (t.includes("bool"))
    return ToggleLeft;
  return Type;
}

/* ─── Table Row Component ─────────────────────────────────────────────────── */

function TableNode({
  table,
  onTableClick,
}: {
  table: SchemaTable;
  onTableClick?: (name: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const columns = Array.isArray(table.columns)
    ? table.columns
    : typeof table.columns === "string"
      ? JSON.parse(table.columns)
      : [];

  const pkCount = columns.filter((c: Column) => c.is_pk).length;
  const fkCount = columns.filter((c: Column) => c.is_fk).length;

  return (
    <div>
      {/* Table header */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className={[
          "w-full flex items-center gap-2",
          "px-3 py-2",
          "text-left",
          "transition-colors duration-[var(--transition-fast)]",
          "cursor-pointer group",
          expanded
            ? "bg-[var(--accent-primary-muted)]"
            : "hover:bg-[var(--bg-elevated)]",
        ].join(" ")}
      >
        {/* Chevron */}
        <ChevronRight
          size={14}
          className={[
            "shrink-0 text-[var(--text-muted)]",
            "transition-transform duration-[var(--transition-base)]",
            expanded ? "rotate-90" : "",
          ].join(" ")}
        />

        {/* Table icon */}
        <Table2
          size={14}
          className={[
            "shrink-0",
            expanded
              ? "text-[var(--accent-primary)]"
              : "text-[var(--text-muted)]",
          ].join(" ")}
        />

        {/* Table name — clickable to insert */}
        <span
          onClick={(e) => {
            e.stopPropagation();
            onTableClick?.(table.table_name);
          }}
          className={[
            "flex-1 text-sm font-medium truncate",
            "hover:text-[var(--accent-primary)] hover:underline",
            "transition-colors duration-[var(--transition-fast)]",
            expanded
              ? "text-[var(--accent-primary)]"
              : "text-[var(--text-primary)]",
          ].join(" ")}
          title={`Click to insert "${table.table_name}" into prompt`}
        >
          {table.table_name}
        </span>

        {/* Column count + key indicators */}
        <span className="shrink-0 flex items-center gap-1.5 text-[10px] font-mono text-[var(--text-muted)]">
          {pkCount > 0 && (
            <Tooltip content={`${pkCount} primary key${pkCount > 1 ? "s" : ""}`}>
              <span className="flex items-center gap-0.5 text-[var(--color-warning)]">
                <Key size={10} />
                {pkCount}
              </span>
            </Tooltip>
          )}
          {fkCount > 0 && (
            <Tooltip content={`${fkCount} foreign key${fkCount > 1 ? "s" : ""}`}>
              <span className="flex items-center gap-0.5 text-[var(--accent-primary)]">
                <Link2 size={10} />
                {fkCount}
              </span>
            </Tooltip>
          )}
          <span>{columns.length} cols</span>
        </span>
      </button>

      {/* Columns (animated expand) */}
      <div
        className={[
          "overflow-hidden",
          "transition-all duration-[var(--transition-slow)]",
          expanded ? "max-h-[1000px] opacity-100" : "max-h-0 opacity-0",
        ].join(" ")}
      >
        <div className="border-l-2 border-[var(--border-subtle)] ml-[22px] py-1">
          {columns.map((col: Column) => {
            const TypeIcon = getTypeIcon(col.type);

            return (
              <div
                key={col.name}
                className={[
                  "flex items-center gap-2",
                  "pl-4 pr-3 py-1.5",
                  "text-xs",
                  "hover:bg-[var(--bg-elevated)]",
                  "transition-colors duration-[var(--transition-fast)]",
                  "group/col",
                ].join(" ")}
              >
                {/* Column icon */}
                <TypeIcon
                  size={12}
                  className="shrink-0 text-[var(--text-muted)]"
                />

                {/* Column name */}
                <span
                  className={[
                    "flex-1 truncate",
                    col.is_pk
                      ? "text-[var(--color-warning)] font-medium"
                      : col.is_fk
                        ? "text-[var(--accent-primary)]"
                        : "text-[var(--text-secondary)]",
                  ].join(" ")}
                >
                  {col.name}
                </span>

                {/* Key badges */}
                {col.is_pk && (
                  <Tooltip content="Primary key">
                    <Key size={10} className="text-[var(--color-warning)]" />
                  </Tooltip>
                )}
                {col.is_fk && (
                  <Tooltip content="Foreign key">
                    <Link2 size={10} className="text-[var(--accent-primary)]" />
                  </Tooltip>
                )}

                {/* Data type */}
                <span className="shrink-0 text-[10px] font-mono text-[var(--text-muted)] opacity-0 group-hover/col:opacity-100 transition-opacity">
                  {col.type}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ─── Main Component ──────────────────────────────────────────────────────── */

export default function SchemaBrowser({
  tables,
  loading = false,
  onTableClick,
}: SchemaBrowserProps) {
  const [search, setSearch] = useState("");

  const filteredTables = tables.filter((t) =>
    t.table_name.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="p-4 space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="space-y-2">
            <div className="h-5 w-3/4 rounded animate-skeleton" />
            <div className="h-3 w-1/2 rounded animate-skeleton ml-6" />
          </div>
        ))}
      </div>
    );
  }

  if (tables.length === 0) {
    return (
      <div className="px-4 py-8 text-center">
        <Table2
          size={32}
          className="text-[var(--text-muted)] mx-auto mb-3"
        />
        <p className="text-sm text-[var(--text-secondary)] mb-1">
          No schema loaded
        </p>
        <p className="text-xs text-[var(--text-muted)]">
          Select a connection to view its schema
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
            placeholder="Filter tables..."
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

      {/* Table count */}
      <div className="px-3 py-1 shrink-0">
        <span className="text-[10px] font-mono text-[var(--text-muted)] uppercase">
          {filteredTables.length} table{filteredTables.length !== 1 ? "s" : ""}
          {search && ` matching "${search}"`}
        </span>
      </div>

      {/* Table tree */}
      <div className="flex-1 overflow-y-auto">
        {filteredTables.length === 0 ? (
          <p className="px-4 py-4 text-xs text-[var(--text-muted)] text-center">
            No tables match &ldquo;{search}&rdquo;
          </p>
        ) : (
          filteredTables.map((table) => (
            <TableNode
              key={table.table_name}
              table={table}
              onTableClick={onTableClick}
            />
          ))
        )}
      </div>
    </div>
  );
}

export type { SchemaBrowserProps, SchemaTable, Column };
