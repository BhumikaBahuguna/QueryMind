"use client";

import { useState, useCallback } from "react";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";

/* ─── Types ───────────────────────────────────────────────────────────────── */

interface RiskModalProps {
  open: boolean;
  onClose: () => void;
  /** The dangerous SQL query */
  sql: string;
  /** Risk level */
  riskLevel: string;
  /** Statement type (DELETE, DROP, UPDATE, etc.) */
  statementType?: string;
  /** Number of rows that will be affected (from impact analysis) */
  affectedRows?: number;
  /** Called when user confirms execution */
  onConfirm: (sql: string) => void;
  /** Whether execution is in progress */
  executing?: boolean;
}

/* ─── Component ───────────────────────────────────────────────────────────── */

export default function RiskModal({
  open,
  onClose,
  sql,
  riskLevel,
  statementType,
  affectedRows,
  onConfirm,
  executing = false,
}: RiskModalProps) {
  const [confirmText, setConfirmText] = useState("");

  const isConfirmed = confirmText === "CONFIRM";

  const handleConfirm = useCallback(() => {
    if (!isConfirmed || executing) return;
    onConfirm(sql);
    setConfirmText("");
  }, [isConfirmed, executing, sql, onConfirm]);

  const handleClose = useCallback(() => {
    setConfirmText("");
    onClose();
  }, [onClose]);

  return (
    <Modal
      open={open}
      onClose={handleClose}
      closable={!executing}
      size="md"
    >
      {/* ─── Warning Icon ────────────────────────────────────────────── */}
      <div className="flex flex-col items-center text-center mb-6">
        <div
          className={[
            "w-14 h-14 rounded-full",
            "bg-[#ef444418]",
            "flex items-center justify-center",
            "mb-4",
            "animate-pulse-critical",
          ].join(" ")}
        >
          <ShieldAlert size={28} className="text-[var(--color-danger)]" />
        </div>

        <h2 className="text-lg font-medium text-[var(--text-primary)]">
          Dangerous Query Detected
        </h2>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          This query may cause irreversible changes to your data.
        </p>
      </div>

      {/* ─── Details ─────────────────────────────────────────────────── */}
      <div className="space-y-3 mb-6">
        {/* Risk + Statement type */}
        <div className="flex items-center gap-2">
          <Badge variant="critical" size="md">
            {riskLevel}
          </Badge>
          {statementType && (
            <Badge variant="danger" size="md">
              {statementType}
            </Badge>
          )}
        </div>

        {/* Affected rows */}
        {affectedRows !== undefined && (
          <div
            className={[
              "flex items-center gap-2",
              "px-3 py-2.5",
              "bg-[#ef444410]",
              "border border-[#ef444430]",
              "rounded-[var(--radius-md)]",
            ].join(" ")}
          >
            <AlertTriangle size={16} className="text-[var(--color-danger)] shrink-0" />
            <p className="text-sm text-[var(--color-danger)]">
              This will affect{" "}
              <span className="font-semibold font-mono">
                {affectedRows.toLocaleString()}
              </span>{" "}
              row{affectedRows !== 1 ? "s" : ""}.
            </p>
          </div>
        )}

        {/* SQL preview */}
        <div
          className={[
            "p-3",
            "bg-[var(--bg-elevated)]",
            "border border-[var(--border-default)]",
            "rounded-[var(--radius-md)]",
            "font-mono text-xs text-[var(--text-secondary)]",
            "max-h-28 overflow-y-auto",
            "whitespace-pre-wrap break-all",
          ].join(" ")}
        >
          {sql}
        </div>
      </div>

      {/* ─── Confirmation Input ──────────────────────────────────────── */}
      <div className="mb-6">
        <label className="block text-sm text-[var(--text-secondary)] mb-2">
          Type <span className="font-mono font-semibold text-[var(--text-primary)]">CONFIRM</span> to proceed
        </label>
        <input
          type="text"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder="Type CONFIRM"
          disabled={executing}
          autoFocus
          className={[
            "w-full",
            "px-3 py-2.5",
            "bg-[var(--bg-elevated)]",
            "text-sm text-[var(--text-primary)] font-mono",
            "placeholder:text-[var(--text-muted)]",
            "rounded-[var(--radius-md)]",
            "outline-none",
            "transition-all duration-[var(--transition-fast)]",
            "border-2",
            isConfirmed
              ? "border-[var(--color-success)] shadow-[0_0_0_3px_#10b98118]"
              : confirmText.length > 0
                ? "border-[var(--color-danger)] shadow-[0_0_0_3px_#ef444418]"
                : "border-[var(--border-default)]",
            executing ? "opacity-50 cursor-not-allowed" : "",
          ].join(" ")}
          onKeyDown={(e) => {
            if (e.key === "Enter" && isConfirmed) {
              handleConfirm();
            }
          }}
        />
      </div>

      {/* ─── Actions ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleClose}
          disabled={executing}
          className={[
            "flex-1 py-2.5",
            "text-sm font-medium",
            "rounded-[var(--radius-md)]",
            "border border-[var(--border-default)]",
            "bg-[var(--bg-elevated)]",
            "text-[var(--text-secondary)]",
            "hover:bg-[var(--bg-hover)]",
            "hover:text-[var(--text-primary)]",
            "transition-colors duration-[var(--transition-fast)]",
            "cursor-pointer",
            executing ? "opacity-50 cursor-not-allowed" : "",
          ].join(" ")}
        >
          Cancel
        </button>

        <button
          onClick={handleConfirm}
          disabled={!isConfirmed || executing}
          className={[
            "flex-1 py-2.5",
            "flex items-center justify-center gap-2",
            "text-sm font-medium",
            "rounded-[var(--radius-md)]",
            "transition-all duration-[var(--transition-fast)]",
            isConfirmed && !executing
              ? "bg-[var(--color-danger)] text-white hover:brightness-110 cursor-pointer shadow-[var(--shadow-sm)]"
              : "bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-not-allowed border border-[var(--border-default)]",
          ].join(" ")}
        >
          {executing ? (
            <>
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              Executing...
            </>
          ) : (
            <>
              <AlertTriangle size={16} />
              Execute Query
            </>
          )}
        </button>
      </div>
    </Modal>
  );
}

export type { RiskModalProps };
