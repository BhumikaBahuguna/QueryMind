"use client";

import { useState, type ReactNode } from "react";
import { PanelLeftClose, PanelLeft, Database, GitBranch } from "lucide-react";
import Tooltip from "@/components/ui/Tooltip";

/* ─── Types ───────────────────────────────────────────────────────────────── */

interface SidebarProps {
  /** Connection manager component */
  connections: ReactNode;
  /** Schema browser component */
  schema: ReactNode;
}

type SidebarTab = "connections" | "schema";

/* ─── Component ───────────────────────────────────────────────────────────── */

export default function Sidebar({ connections, schema }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<SidebarTab>("connections");

  if (collapsed) {
    return (
      <div
        className={[
          "hide-on-mobile",
          "shrink-0 w-12",
          "flex flex-col items-center",
          "py-3 gap-3",
          "bg-[var(--bg-surface)]",
          "border-r border-[var(--border-default)]",
        ].join(" ")}
      >
        <Tooltip content="Expand sidebar" position="right">
          <button
            onClick={() => setCollapsed(false)}
            className={[
              "p-2 rounded-[var(--radius-sm)]",
              "text-[var(--text-muted)]",
              "hover:text-[var(--text-primary)]",
              "hover:bg-[var(--bg-elevated)]",
              "transition-colors duration-[var(--transition-fast)]",
              "cursor-pointer",
            ].join(" ")}
            aria-label="Expand sidebar"
          >
            <PanelLeft size={18} />
          </button>
        </Tooltip>

        <div className="w-6 border-t border-[var(--border-subtle)]" />

        <Tooltip content="Connections" position="right">
          <button
            onClick={() => {
              setCollapsed(false);
              setActiveTab("connections");
            }}
            className={[
              "p-2 rounded-[var(--radius-sm)]",
              activeTab === "connections"
                ? "text-[var(--accent-primary)] bg-[var(--accent-primary-muted)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
              "hover:bg-[var(--bg-elevated)]",
              "transition-colors duration-[var(--transition-fast)]",
              "cursor-pointer",
            ].join(" ")}
          >
            <Database size={18} />
          </button>
        </Tooltip>

        <Tooltip content="Schema" position="right">
          <button
            onClick={() => {
              setCollapsed(false);
              setActiveTab("schema");
            }}
            className={[
              "p-2 rounded-[var(--radius-sm)]",
              activeTab === "schema"
                ? "text-[var(--accent-primary)] bg-[var(--accent-primary-muted)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)]",
              "hover:bg-[var(--bg-elevated)]",
              "transition-colors duration-[var(--transition-fast)]",
              "cursor-pointer",
            ].join(" ")}
          >
            <GitBranch size={18} />
          </button>
        </Tooltip>
      </div>
    );
  }

  return (
    <aside
      className={[
        "hide-on-mobile",
        "shrink-0 w-72 lg:w-80",
        "flex flex-col",
        "bg-[var(--bg-surface)]",
        "border-r border-[var(--border-default)]",
        "overflow-hidden",
      ].join(" ")}
    >
      {/* ─── Header ──────────────────────────────────────────────────────── */}
      <div
        className={[
          "shrink-0 h-11",
          "flex items-center justify-between",
          "px-3",
          "border-b border-[var(--border-subtle)]",
        ].join(" ")}
      >
        {/* Tabs */}
        <div className="flex items-center gap-1">
          <TabButton
            active={activeTab === "connections"}
            onClick={() => setActiveTab("connections")}
            icon={<Database size={14} />}
            label="Connections"
          />
          <TabButton
            active={activeTab === "schema"}
            onClick={() => setActiveTab("schema")}
            icon={<GitBranch size={14} />}
            label="Schema"
          />
        </div>

        {/* Collapse button */}
        <Tooltip content="Collapse sidebar" position="bottom">
          <button
            onClick={() => setCollapsed(true)}
            className={[
              "p-1.5 rounded-[var(--radius-sm)]",
              "text-[var(--text-muted)]",
              "hover:text-[var(--text-primary)]",
              "hover:bg-[var(--bg-elevated)]",
              "transition-colors duration-[var(--transition-fast)]",
              "cursor-pointer",
            ].join(" ")}
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose size={16} />
          </button>
        </Tooltip>
      </div>

      {/* ─── Content (scrollable) ────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === "connections" && connections}
        {activeTab === "schema" && schema}
      </div>
    </aside>
  );
}

/* ─── Tab Button ──────────────────────────────────────────────────────────── */

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={[
        "flex items-center gap-1.5",
        "px-2.5 py-1.5",
        "rounded-[var(--radius-sm)]",
        "text-xs font-medium",
        "transition-colors duration-[var(--transition-fast)]",
        "cursor-pointer",
        active
          ? "text-[var(--accent-primary)] bg-[var(--accent-primary-muted)]"
          : "text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]",
      ].join(" ")}
    >
      {icon}
      {label}
    </button>
  );
}

export type { SidebarProps };
