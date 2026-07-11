"use client";

import { useState, useCallback } from "react";
import {
  Plus,
  Database,
  Trash2,
  RefreshCw,
  Check,
  Loader2,
  Sparkles,
  Link,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import Tooltip from "@/components/ui/Tooltip";
import { connectionsApi, demoApi, type Connection } from "@/lib/api";
import { getErrorMessage } from "@/lib/api";

/* ─── Types ───────────────────────────────────────────────────────────────── */

interface ConnectionManagerProps {
  connections: Connection[];
  activeConnectionId: number | null;
  onSelect: (connection: Connection) => void;
  onRefresh: () => void;
  /** Called when demo DB is set up — parent should handle loading schema */
  onDemoSetup: () => void;
  /** Whether the demo is currently the active mode */
  isDemoMode: boolean;
}

/* ─── Status Dot ──────────────────────────────────────────────────────────── */

function ConnectionDot({
  status,
  testing = false,
}: {
  status: "connected" | "stale" | "failed";
  testing?: boolean;
}) {
  const colors: Record<string, string> = {
    connected: "bg-[var(--color-success)]",
    stale: "bg-[var(--color-warning)]",
    failed: "bg-[var(--color-danger)]",
  };

  const labels: Record<string, string> = {
    connected: "Connected — schema cached",
    stale: "Schema stale — needs refresh",
    failed: "Connection failed",
  };

  return (
    <Tooltip content={testing ? "Testing connection..." : labels[status]}>
      <span
        className={[
          "inline-block w-2 h-2 rounded-full shrink-0",
          colors[status],
          testing ? "animate-blink-slow" : "",
        ].join(" ")}
      />
    </Tooltip>
  );
}

/* ─── Component ───────────────────────────────────────────────────────────── */

export default function ConnectionManager({
  connections,
  activeConnectionId,
  onSelect,
  onRefresh,
  onDemoSetup,
  isDemoMode,
}: ConnectionManagerProps) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState("postgresql");
  const [formConnStr, setFormConnStr] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [settingUpDemo, setSettingUpDemo] = useState(false);

  const { success, error, info } = useToast();

  /* ─── Test connection ──────────────────────────────────────────────── */

  const handleTest = useCallback(async () => {
    if (!formConnStr.trim()) return;
    setTesting(true);
    setTestResult(null);
    try {
      const result = await connectionsApi.test(formConnStr.trim());
      setTestResult(result);
      if (result.success) {
        success("Connection successful!");
      } else {
        error(result.message || "Connection failed");
      }
    } catch (err) {
      setTestResult({ success: false, message: getErrorMessage(err) });
      error(getErrorMessage(err));
    } finally {
      setTesting(false);
    }
  }, [formConnStr, success, error]);

  /* ─── Save connection ──────────────────────────────────────────────── */

  const handleSave = useCallback(async () => {
    if (!formName.trim() || !formConnStr.trim()) return;
    setSaving(true);
    try {
      const conn = await connectionsApi.create({
        name: formName.trim(),
        db_type: formType,
        connection_string: formConnStr.trim(),
      });
      success("Connection saved!");
      setShowAddModal(false);
      resetForm();
      onRefresh();
      onSelect(conn);
    } catch (err) {
      error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }, [formName, formType, formConnStr, success, error, onRefresh, onSelect]);

  /* ─── Delete connection ────────────────────────────────────────────── */

  const handleDelete = useCallback(
    async (id: number) => {
      setDeletingId(id);
      try {
        await connectionsApi.delete(id);
        info("Connection deleted");
        onRefresh();
      } catch (err) {
        error(getErrorMessage(err));
      } finally {
        setDeletingId(null);
      }
    },
    [info, error, onRefresh]
  );

  /* ─── Demo setup ───────────────────────────────────────────────────── */

  const handleDemoSetup = useCallback(async () => {
    setSettingUpDemo(true);
    try {
      await demoApi.setup();
      success("Demo database created!");
      onDemoSetup();
    } catch (err) {
      error(getErrorMessage(err));
    } finally {
      setSettingUpDemo(false);
    }
  }, [success, error, onDemoSetup]);

  /* ─── Reset form ───────────────────────────────────────────────────── */

  const resetForm = () => {
    setFormName("");
    setFormType("postgresql");
    setFormConnStr("");
    setTestResult(null);
  };

  /* ─── Connection status ────────────────────────────────────────────── */

  const getStatus = (conn: Connection): "connected" | "stale" | "failed" => {
    if (conn.schema_cached) return "connected";
    return "stale";
  };

  return (
    <div className="flex flex-col h-full">
      {/* ─── Header ──────────────────────────────────────────────────── */}
      <div className="px-3 py-3 space-y-2">
        <Button
          variant="primary"
          size="sm"
          fullWidth
          icon={<Plus size={14} />}
          onClick={() => setShowAddModal(true)}
        >
          Add Connection
        </Button>

        <Button
          variant={isDemoMode ? "primary" : "ghost"}
          size="sm"
          fullWidth
          icon={<Sparkles size={14} />}
          loading={settingUpDemo}
          onClick={handleDemoSetup}
        >
          {isDemoMode ? "Demo Active" : "Try Demo Database"}
        </Button>
      </div>

      <div className="border-t border-[var(--border-subtle)]" />

      {/* ─── Connection List ─────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto">
        {connections.length === 0 ? (
          /* Empty state */
          <div className="px-4 py-8 text-center">
            <Database
              size={32}
              className="text-[var(--text-muted)] mx-auto mb-3"
            />
            <p className="text-sm text-[var(--text-secondary)] mb-1">
              No connections saved
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Connect your first database →
            </p>
          </div>
        ) : (
          <ul className="py-1">
            {connections.map((conn) => {
              const isActive = activeConnectionId === conn.id;
              const status = getStatus(conn);

              return (
                <li key={conn.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelect(conn)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelect(conn);
                      }
                    }}
                    className={[
                      "w-full flex items-center gap-3",
                      "px-3 py-2.5",
                      "text-left",
                      "transition-colors duration-[var(--transition-fast)]",
                      "cursor-pointer group",
                      isActive
                        ? "bg-[var(--accent-primary-muted)] border-r-2 border-r-[var(--accent-primary)]"
                        : "hover:bg-[var(--bg-elevated)]",
                    ].join(" ")}
                  >
                    {/* Status dot */}
                    <ConnectionDot
                      status={status}
                      testing={deletingId === conn.id}
                    />

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p
                        className={[
                          "text-sm truncate",
                          isActive
                            ? "text-[var(--accent-primary)] font-medium"
                            : "text-[var(--text-primary)]",
                        ].join(" ")}
                      >
                        {conn.name}
                      </p>
                      <p className="text-[10px] text-[var(--text-muted)] font-mono uppercase">
                        {conn.db_type} · {conn.database_name}
                      </p>
                    </div>

                    {/* Delete button (visible on hover) */}
                    <Tooltip content="Delete connection">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(conn.id);
                        }}
                        className={[
                          "shrink-0 p-1 rounded",
                          "text-[var(--text-muted)]",
                          "opacity-0 group-hover:opacity-100",
                          "hover:text-[var(--color-danger)]",
                          "hover:bg-[var(--bg-hover)]",
                          "transition-all duration-[var(--transition-fast)]",
                          "cursor-pointer",
                        ].join(" ")}
                        aria-label={`Delete ${conn.name}`}
                      >
                        {deletingId === conn.id ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Trash2 size={14} />
                        )}
                      </button>
                    </Tooltip>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* ─── Add Connection Modal ────────────────────────────────────── */}
      <Modal
        open={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          resetForm();
        }}
        title="Add Database Connection"
        description="Paste your connection string to connect a database."
        size="lg"
      >
        <div className="space-y-4">
          {/* Name */}
          <div>
            <label className="block text-xs text-[var(--text-secondary)] font-medium mb-1.5">
              Connection Name
            </label>
            <input
              type="text"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="e.g., Production DB"
              className={[
                "w-full px-3 py-2",
                "bg-[var(--bg-elevated)]",
                "border border-[var(--border-default)]",
                "rounded-[var(--radius-md)]",
                "text-sm text-[var(--text-primary)]",
                "placeholder:text-[var(--text-muted)]",
                "outline-none",
                "transition-colors duration-[var(--transition-fast)]",
                "focus:border-[var(--accent-primary)]",
                "focus:shadow-[0_0_0_3px_var(--accent-primary-muted)]",
              ].join(" ")}
            />
          </div>

          {/* Database type */}
          <div>
            <label className="block text-xs text-[var(--text-secondary)] font-medium mb-1.5">
              Database Type
            </label>
            <div className="flex gap-2">
              {["postgresql", "mysql"].map((type) => (
                <button
                  key={type}
                  onClick={() => setFormType(type)}
                  className={[
                    "flex-1 py-2 text-sm font-medium",
                    "rounded-[var(--radius-md)]",
                    "border",
                    "transition-all duration-[var(--transition-fast)]",
                    "cursor-pointer",
                    formType === type
                      ? "bg-[var(--accent-primary-muted)] border-[var(--accent-primary)] text-[var(--accent-primary)]"
                      : "bg-[var(--bg-elevated)] border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]",
                  ].join(" ")}
                >
                  {type === "postgresql" ? "PostgreSQL" : "MySQL"}
                </button>
              ))}
            </div>
          </div>

          {/* Connection string */}
          <div>
            <label className="block text-xs text-[var(--text-secondary)] font-medium mb-1.5">
              Connection String
            </label>
            <textarea
              value={formConnStr}
              onChange={(e) => {
                setFormConnStr(e.target.value);
                setTestResult(null);
              }}
              placeholder="postgresql://user:password@host:5432/database"
              rows={3}
              className={[
                "w-full px-3 py-2",
                "bg-[var(--bg-elevated)]",
                "border border-[var(--border-default)]",
                "rounded-[var(--radius-md)]",
                "text-sm text-[var(--text-primary)] font-mono",
                "placeholder:text-[var(--text-muted)]",
                "outline-none resize-none",
                "transition-colors duration-[var(--transition-fast)]",
                "focus:border-[var(--accent-primary)]",
                "focus:shadow-[0_0_0_3px_var(--accent-primary-muted)]",
              ].join(" ")}
            />
          </div>

          {/* Test result */}
          {testResult && (
            <div
              className={[
                "flex items-center gap-2 px-3 py-2",
                "rounded-[var(--radius-md)]",
                "text-sm",
                testResult.success
                  ? "bg-[#10b98118] text-[var(--color-success)] border border-[#10b98130]"
                  : "bg-[#ef444418] text-[var(--color-danger)] border border-[#ef444430]",
              ].join(" ")}
            >
              {testResult.success ? (
                <Check size={16} />
              ) : (
                <RefreshCw size={16} />
              )}
              {testResult.message}
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center gap-3 pt-2">
            <Button
              variant="secondary"
              size="md"
              onClick={handleTest}
              loading={testing}
              disabled={!formConnStr.trim()}
              icon={<Link size={14} />}
            >
              Test Connection
            </Button>

            <Button
              variant="primary"
              size="md"
              fullWidth
              onClick={handleSave}
              loading={saving}
              disabled={!formName.trim() || !formConnStr.trim()}
              icon={<Database size={14} />}
            >
              Save Connection
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export { ConnectionDot };
export type { ConnectionManagerProps };
