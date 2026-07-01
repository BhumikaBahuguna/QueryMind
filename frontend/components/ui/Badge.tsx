"use client";

import { type ReactNode } from "react";

/* ─── Variant Types ───────────────────────────────────────────────────────── */

type BadgeVariant = "success" | "warning" | "danger" | "critical" | "info" | "neutral";
type BadgeSize = "sm" | "md";

interface BadgeProps {
  variant?: BadgeVariant;
  size?: BadgeSize;
  pulse?: boolean;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

/* ─── Variant Styles ──────────────────────────────────────────────────────── */

const variantStyles: Record<BadgeVariant, string> = {
  success: [
    "bg-[#10b98118] text-[var(--color-success)]",
    "border border-[#10b98130]",
  ].join(" "),

  warning: [
    "bg-[#f59e0b18] text-[var(--color-warning)]",
    "border border-[#f59e0b30]",
  ].join(" "),

  danger: [
    "bg-[#ef444418] text-[var(--color-danger)]",
    "border border-[#ef444430]",
  ].join(" "),

  critical: [
    "bg-[#ef444425] text-[var(--color-danger)]",
    "border border-[#ef444450]",
    "font-semibold",
  ].join(" "),

  info: [
    "bg-[#3b82f618] text-[var(--color-info)]",
    "border border-[#3b82f630]",
  ].join(" "),

  neutral: [
    "bg-[var(--bg-elevated)] text-[var(--text-secondary)]",
    "border border-[var(--border-default)]",
  ].join(" "),
};

/* ─── Dot Colors ──────────────────────────────────────────────────────────── */

const dotColors: Record<BadgeVariant, string> = {
  success: "bg-[var(--color-success)]",
  warning: "bg-[var(--color-warning)]",
  danger: "bg-[var(--color-danger)]",
  critical: "bg-[var(--color-danger)]",
  info: "bg-[var(--color-info)]",
  neutral: "bg-[var(--text-muted)]",
};

/* ─── Size Styles ─────────────────────────────────────────────────────────── */

const sizeStyles: Record<BadgeSize, string> = {
  sm: "text-[10px] px-1.5 py-0.5 gap-1",
  md: "text-xs px-2.5 py-1 gap-1.5",
};

/* ─── Component ───────────────────────────────────────────────────────────── */

export default function Badge({
  variant = "neutral",
  size = "md",
  pulse = false,
  dot = false,
  children,
  className = "",
}: BadgeProps) {
  const shouldPulse = pulse || variant === "critical";

  return (
    <span
      className={[
        "inline-flex items-center rounded-full",
        "font-mono font-medium uppercase tracking-wider",
        "whitespace-nowrap select-none",
        variantStyles[variant],
        sizeStyles[size],
        shouldPulse ? "animate-pulse-critical" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {dot && (
        <span
          className={[
            "w-1.5 h-1.5 rounded-full shrink-0",
            dotColors[variant],
            shouldPulse ? "animate-pulse-gentle" : "",
          ].join(" ")}
        />
      )}
      {children}
    </span>
  );
}

export type { BadgeProps, BadgeVariant, BadgeSize };
