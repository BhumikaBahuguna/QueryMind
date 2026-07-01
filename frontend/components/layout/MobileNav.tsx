"use client";

import { MessageSquare, GitBranch, History } from "lucide-react";

/* ─── Types ───────────────────────────────────────────────────────────────── */

export type MobileTab = "chat" | "schema" | "history";

interface MobileNavProps {
  activeTab: MobileTab;
  onTabChange: (tab: MobileTab) => void;
}

/* ─── Tab Config ──────────────────────────────────────────────────────────── */

const tabs: { id: MobileTab; label: string; icon: typeof MessageSquare }[] = [
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "schema", label: "Schema", icon: GitBranch },
  { id: "history", label: "History", icon: History },
];

/* ─── Component ───────────────────────────────────────────────────────────── */

export default function MobileNav({ activeTab, onTabChange }: MobileNavProps) {
  return (
    <nav
      className={[
        "show-on-mobile-only",
        "fixed bottom-0 left-0 right-0",
        "h-16",
        "flex items-stretch",
        "bg-[var(--bg-surface)]",
        "border-t border-[var(--border-default)]",
        "z-40",
        // Safe area for phones with gesture bars
        "pb-[env(safe-area-inset-bottom)]",
      ].join(" ")}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={[
              "flex-1",
              "flex flex-col items-center justify-center gap-1",
              "transition-colors duration-[var(--transition-fast)]",
              "cursor-pointer",
              "relative",
              isActive
                ? "text-[var(--accent-primary)]"
                : "text-[var(--text-muted)]",
            ].join(" ")}
            aria-label={tab.label}
            aria-current={isActive ? "page" : undefined}
          >
            {/* Active indicator line */}
            {isActive && (
              <span
                className={[
                  "absolute top-0 left-1/2 -translate-x-1/2",
                  "w-8 h-0.5",
                  "bg-[var(--accent-primary)]",
                  "rounded-full",
                ].join(" ")}
              />
            )}

            <Icon size={20} strokeWidth={isActive ? 2.2 : 1.8} />
            <span className="text-[10px] font-medium">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export type { MobileNavProps };
