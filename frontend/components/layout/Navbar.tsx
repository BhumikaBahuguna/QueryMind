"use client";

import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import {
  Database,
  LogOut,
  ChevronDown,
  Zap,
  User as UserIcon,
} from "lucide-react";

/* ─── Types ───────────────────────────────────────────────────────────────── */

interface NavbarProps {
  /** Name of the currently active connection */
  connectionName?: string;
  /** Type of the current connection: "postgresql", "mysql", or "demo" */
  connectionType?: string;
  /** Whether the current connection's schema is cached */
  connectionReady?: boolean;
}

/* ─── Component ───────────────────────────────────────────────────────────── */

export default function Navbar({
  connectionName,
  connectionType,
  connectionReady,
}: NavbarProps) {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  /* Close dropdown on click outside */
  useEffect(() => {
    if (!menuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [menuOpen]);

  /* User initials for avatar */
  const initials = user?.name
    ? user.name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "?";

  return (
    <nav
      className={[
        "h-14 shrink-0",
        "flex items-center justify-between",
        "px-4 lg:px-6",
        "bg-[var(--bg-surface)]",
        "border-b border-[var(--border-default)]",
        "z-40",
      ].join(" ")}
    >
      {/* ─── Left: Logo + Wordmark ──────────────────────────────────────── */}
      <div className="flex items-center gap-2.5">
        <div
          className={[
            "w-8 h-8 rounded-[var(--radius-md)]",
            "bg-[var(--accent-primary)]",
            "flex items-center justify-center",
            "shadow-[var(--shadow-glow)]",
          ].join(" ")}
        >
          <Zap size={18} className="text-[#0a0a0f]" />
        </div>
        <span className="text-base font-medium text-[var(--text-primary)] tracking-tight">
          QueryMind
        </span>
      </div>

      {/* ─── Center: Connection Indicator ───────────────────────────────── */}
      {connectionName && (
        <div
          className={[
            "hidden md:flex items-center gap-2",
            "px-3 py-1.5",
            "bg-[var(--bg-elevated)]",
            "border border-[var(--border-subtle)]",
            "rounded-full",
          ].join(" ")}
        >
          {/* Status dot */}
          <span
            className={[
              "w-2 h-2 rounded-full shrink-0",
              connectionReady
                ? "bg-[var(--color-success)]"
                : "bg-[var(--color-warning)] animate-blink-slow",
            ].join(" ")}
          />

          <Database size={13} className="text-[var(--text-muted)]" />

          <span className="text-xs text-[var(--text-secondary)] font-medium max-w-[200px] truncate">
            {connectionName}
          </span>

          {connectionType && (
            <span className="text-[10px] text-[var(--text-muted)] uppercase font-mono">
              {connectionType}
            </span>
          )}
        </div>
      )}

      {/* ─── Right: User Menu ───────────────────────────────────────────── */}
      {user && (
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className={[
              "flex items-center gap-2",
              "px-2 py-1.5",
              "rounded-[var(--radius-md)]",
              "hover:bg-[var(--bg-elevated)]",
              "transition-colors duration-[var(--transition-fast)]",
              "cursor-pointer",
            ].join(" ")}
          >
            {/* Avatar */}
            <div
              className={[
                "w-7 h-7 rounded-full",
                "bg-[var(--accent-primary-muted)]",
                "border border-[var(--accent-primary)]",
                "flex items-center justify-center",
                "text-[10px] font-semibold text-[var(--accent-primary)]",
              ].join(" ")}
            >
              {initials}
            </div>

            <span className="hidden sm:block text-sm text-[var(--text-secondary)] max-w-[120px] truncate">
              {user.name}
            </span>

            <ChevronDown
              size={14}
              className={[
                "text-[var(--text-muted)]",
                "transition-transform duration-[var(--transition-fast)]",
                menuOpen ? "rotate-180" : "",
              ].join(" ")}
            />
          </button>

          {/* Dropdown */}
          {menuOpen && (
            <div
              className={[
                "absolute right-0 top-full mt-1",
                "w-56",
                "bg-[var(--bg-surface)]",
                "border border-[var(--border-default)]",
                "rounded-[var(--radius-lg)]",
                "shadow-[var(--shadow-lg)]",
                "py-1",
                "animate-fade-in",
                "z-50",
              ].join(" ")}
            >
              {/* User info */}
              <div className="px-3 py-2.5 border-b border-[var(--border-subtle)]">
                <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                  {user.name}
                </p>
                <p className="text-xs text-[var(--text-muted)] truncate">
                  {user.email}
                </p>
              </div>

              {/* Role badge */}
              <div className="px-3 py-2 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2">
                  <UserIcon size={13} className="text-[var(--text-muted)]" />
                  <span className="text-xs text-[var(--text-secondary)] font-mono uppercase">
                    {user.role}
                  </span>
                </div>
              </div>

              {/* Logout */}
              <button
                onClick={() => {
                  setMenuOpen(false);
                  logout();
                }}
                className={[
                  "w-full flex items-center gap-2",
                  "px-3 py-2.5",
                  "text-sm text-[var(--color-danger)]",
                  "hover:bg-[var(--bg-elevated)]",
                  "transition-colors duration-[var(--transition-fast)]",
                  "cursor-pointer",
                ].join(" ")}
              >
                <LogOut size={14} />
                Sign out
              </button>
            </div>
          )}
        </div>
      )}
    </nav>
  );
}

export type { NavbarProps };
