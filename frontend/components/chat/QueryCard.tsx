"use client";

import { useState, useCallback } from "react";
import dynamic from "next/dynamic";
import type { editor } from "monaco-editor";
import type { Monaco } from "@monaco-editor/react";
import {
  Copy,
  Play,
  Check,
  AlertTriangle,
  Lightbulb,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import Badge from "@/components/ui/Badge";
import Tooltip from "@/components/ui/Tooltip";
import { useToast } from "@/components/ui/Toast";

/* ─── Lazy load Monaco (no SSR) ───────────────────────────────────────────── */

const Editor = dynamic(() => import("@monaco-editor/react"), { ssr: false });

/* ─── Types ───────────────────────────────────────────────────────────────── */

interface QueryAlternative {
  sql: string;
  explanation?: string;
}

interface QueryCardProps {
  /** Array of SQL alternatives — tabs shown if more than 1 */
  alternatives: QueryAlternative[];
  /** Risk level from the AI / validator */
  riskLevel: "safe" | "moderate" | "dangerous";
  /** SQL statement type (SELECT, DELETE, UPDATE, INSERT, etc.) */
  statementType?: string;
  /** Tables referenced in the query */
  tablesUsed?: string[];
  /** AI-generated suggestions */
  suggestions?: string[];
  /** Provider that generated this query */
  providerUsed?: string;
  /** Called when user clicks Run Query */
  onExecute: (sql: string) => void;
  /** Called when a dangerous query needs confirmation */
  onDangerConfirm?: (sql: string) => void;
  /** Whether execution is in progress */
  executing?: boolean;
}

/* ─── Risk mapping ────────────────────────────────────────────────────────── */

const riskBadgeVariant: Record<string, "success" | "warning" | "danger" | "critical"> = {
  safe: "success",
  moderate: "warning",
  dangerous: "critical",
};

const runButtonStyles: Record<string, string> = {
  safe: "bg-[var(--accent-primary)] text-[#0a0a0f] hover:bg-[var(--accent-primary-hover)]",
  moderate: "bg-[var(--color-warning)] text-[#0a0a0f] hover:brightness-110",
  dangerous: "bg-[var(--color-danger)] text-white hover:brightness-110",
};

/* ─── Monaco Theme ────────────────────────────────────────────────────────── */

function registerTheme(monaco: Monaco) {
  monaco.editor.defineTheme("querymind-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "keyword.sql", foreground: "00d4aa", fontStyle: "bold" },
      { token: "string.sql", foreground: "fbbf24" },
      { token: "number", foreground: "a78bfa" },
      { token: "comment", foreground: "55556a", fontStyle: "italic" },
      { token: "operator.sql", foreground: "00d4aa" },
    ],
    colors: {
      "editor.background": "#111118",
      "editor.foreground": "#f0f0f5",
      "editorLineNumber.foreground": "#55556a",
      "editorLineNumber.activeForeground": "#8888aa",
      "editor.lineHighlightBackground": "#111118",
      "editorCursor.foreground": "#00d4aa",
      "editor.selectionBackground": "#00d4aa22",
    },
  });
}

/* ─── Monaco Options ──────────────────────────────────────────────────────── */

const monacoOptions: editor.IStandaloneEditorConstructionOptions = {
  readOnly: true,
  language: "sql",
  theme: "querymind-dark",
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  lineNumbers: "on",
  lineNumbersMinChars: 2,
  folding: false,
  wordWrap: "on",
  fontSize: 13,
  fontFamily: "Geist Mono, Menlo, Monaco, monospace",
  padding: { top: 12, bottom: 12 },
  automaticLayout: true,
  scrollbar: { vertical: "hidden", horizontal: "auto" },
  overviewRulerLanes: 0,
  hideCursorInOverviewRuler: true,
  renderLineHighlight: "none",
  contextmenu: false,
};

/* ─── Component ───────────────────────────────────────────────────────────── */

export default function QueryCard({
  alternatives,
  riskLevel,
  statementType,
  tablesUsed = [],
  suggestions = [],
  providerUsed,
  onExecute,
  onDangerConfirm,
  executing = false,
}: QueryCardProps) {
  const [activeTab, setActiveTab] = useState(0);
  const [copied, setCopied] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const { success: toastSuccess } = useToast();

  const currentAlt = alternatives[activeTab] || alternatives[0];
  const currentSql = currentAlt?.sql || "";
  const currentExplanation = currentAlt?.explanation || "";

  /* ─── Copy SQL ───────────────────────────────────────────────────────── */

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(currentSql);
      setCopied(true);
      toastSuccess("SQL copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const ta = document.createElement("textarea");
      ta.value = currentSql;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      toastSuccess("SQL copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    }
  }, [currentSql, toastSuccess]);

  /* ─── Run Query ──────────────────────────────────────────────────────── */

  const handleRun = useCallback(() => {
    if (riskLevel === "dangerous" && onDangerConfirm) {
      onDangerConfirm(currentSql);
    } else {
      onExecute(currentSql);
    }
  }, [riskLevel, currentSql, onExecute, onDangerConfirm]);

  /* ─── Monaco mount handler ───────────────────────────────────────────── */

  const handleEditorMount = useCallback(
    (editorInstance: editor.IStandaloneCodeEditor) => {
      const lineCount = editorInstance.getModel()?.getLineCount() || 4;
      const lineHeight = 20;
      const padding = 24;
      const minHeight = 4 * lineHeight + padding;
      const maxHeight = 12 * lineHeight + padding;
      const height = Math.min(
        Math.max(lineCount * lineHeight + padding, minHeight),
        maxHeight
      );
      const domNode = editorInstance.getDomNode();
      if (domNode) {
        domNode.style.height = height + "px";
        editorInstance.layout();
      }
    },
    []
  );

  return (
    <div className="card overflow-hidden animate-fade-in">
      {/* ─── Header ────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          {/* Statement type */}
          {statementType && (
            <Badge variant="neutral" size="sm">
              {statementType}
            </Badge>
          )}

          {/* Tables used */}
          {tablesUsed.length > 0 && (
            <span className="text-xs text-[var(--text-muted)] truncate max-w-[200px]">
              {tablesUsed.join(", ")}
            </span>
          )}

          {/* Provider */}
          {providerUsed && (
            <span className="text-[10px] text-[var(--text-muted)] font-mono uppercase hidden md:inline">
              via {providerUsed}
            </span>
          )}
        </div>

        {/* Risk badge — always top right */}
        <Badge
          variant={riskBadgeVariant[riskLevel] || "success"}
          size="sm"
        >
          {riskLevel}
        </Badge>
      </div>

      {/* ─── Alternative Tabs (if multiple) ────────────────────────────── */}
      {alternatives.length > 1 && (
        <div className="flex items-center gap-1 px-4 pb-2">
          {alternatives.map((_, i) => (
            <button
              key={i}
              onClick={() => setActiveTab(i)}
              className={[
                "px-3 py-1",
                "text-xs font-medium",
                "rounded-[var(--radius-sm)]",
                "transition-colors duration-[var(--transition-fast)]",
                "cursor-pointer",
                activeTab === i
                  ? "bg-[var(--accent-primary-muted)] text-[var(--accent-primary)] border border-[var(--accent-primary)]"
                  : "bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-transparent hover:text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]",
              ].join(" ")}
            >
              Query {i + 1}
            </button>
          ))}
        </div>
      )}

      {/* ─── Monaco Editor ─────────────────────────────────────────────── */}
      <div className="mx-4 rounded-[var(--radius-md)] overflow-hidden border border-[var(--border-subtle)]">
        <Editor
          value={currentSql}
          language="sql"
          theme="querymind-dark"
          beforeMount={registerTheme}
          onMount={handleEditorMount}
          options={monacoOptions}
          loading={
            <div className="h-[104px] bg-[#111118] animate-skeleton rounded-[var(--radius-md)]" />
          }
        />
      </div>

      {/* ─── Explanation ───────────────────────────────────────────────── */}
      {currentExplanation && (
        <div className="px-4 pt-3">
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {currentExplanation}
          </p>
        </div>
      )}

      {/* ─── Suggestions (collapsible) ─────────────────────────────────── */}
      {suggestions.length > 0 && (
        <div className="px-4 pt-2">
          <button
            onClick={() => setShowSuggestions((v) => !v)}
            className={[
              "flex items-center gap-1.5",
              "text-xs text-[var(--text-muted)]",
              "hover:text-[var(--text-secondary)]",
              "transition-colors duration-[var(--transition-fast)]",
              "cursor-pointer",
            ].join(" ")}
          >
            <Lightbulb size={12} />
            <span>{suggestions.length} suggestion{suggestions.length !== 1 ? "s" : ""}</span>
            {showSuggestions ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>

          {showSuggestions && (
            <ul className="mt-2 space-y-1 animate-slide-down">
              {suggestions.map((s, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-xs text-[var(--text-muted)]"
                >
                  <span className="text-[var(--accent-primary)] mt-0.5">•</span>
                  {s}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* ─── Footer: Copy + Run ────────────────────────────────────────── */}
      <div className="flex items-center gap-3 px-4 pt-3 pb-4">
        {/* Copy SQL */}
        <Tooltip content={copied ? "Copied!" : "Copy SQL"}>
          <button
            onClick={handleCopy}
            className={[
              "flex items-center gap-1.5",
              "px-3 py-2",
              "text-xs font-medium",
              "rounded-[var(--radius-md)]",
              "border border-[var(--border-default)]",
              "bg-[var(--bg-elevated)]",
              "transition-all duration-[var(--transition-fast)]",
              "cursor-pointer",
              copied
                ? "text-[var(--color-success)] border-[var(--color-success)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]",
            ].join(" ")}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? "Copied" : "Copy SQL"}
          </button>
        </Tooltip>

        {/* Run Query */}
        <button
          onClick={handleRun}
          disabled={executing}
          className={[
            "flex-1",
            "flex items-center justify-center gap-2",
            "py-2",
            "text-sm font-medium",
            "rounded-[var(--radius-md)]",
            "transition-all duration-[var(--transition-fast)]",
            "cursor-pointer",
            "shadow-[var(--shadow-sm)]",
            executing
              ? "opacity-50 cursor-not-allowed bg-[var(--bg-elevated)] text-[var(--text-muted)]"
              : runButtonStyles[riskLevel] || runButtonStyles.safe,
          ].join(" ")}
        >
          {executing ? (
            <>
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              Executing...
            </>
          ) : riskLevel === "dangerous" ? (
            <>
              <AlertTriangle size={16} />
              Run Query (Dangerous)
            </>
          ) : (
            <>
              <Play size={16} />
              Run Query
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export type { QueryCardProps, QueryAlternative };
