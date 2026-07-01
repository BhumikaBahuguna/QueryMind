"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";

/* ─── Variant & Size Types ────────────────────────────────────────────────── */

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
  fullWidth?: boolean;
  children: ReactNode;
}

/* ─── Variant Styles ──────────────────────────────────────────────────────── */

const variantStyles: Record<ButtonVariant, string> = {
  primary: [
    "bg-[var(--accent-primary)] text-[#0a0a0f] font-medium",
    "hover:bg-[var(--accent-primary-hover)]",
    "active:brightness-90",
    "shadow-[var(--shadow-sm)]",
    "hover:shadow-[var(--shadow-glow)]",
  ].join(" "),

  secondary: [
    "bg-[var(--bg-elevated)] text-[var(--text-primary)]",
    "border border-[var(--border-default)]",
    "hover:bg-[var(--bg-hover)]",
    "hover:border-[var(--border-focus)]",
    "active:brightness-90",
  ].join(" "),

  danger: [
    "bg-[var(--color-danger)] text-white font-medium",
    "hover:brightness-110",
    "active:brightness-90",
    "shadow-[var(--shadow-sm)]",
  ].join(" "),

  ghost: [
    "bg-transparent text-[var(--text-secondary)]",
    "hover:bg-[var(--bg-elevated)]",
    "hover:text-[var(--text-primary)]",
    "active:brightness-90",
  ].join(" "),
};

/* ─── Size Styles ─────────────────────────────────────────────────────────── */

const sizeStyles: Record<ButtonSize, string> = {
  sm: "text-xs px-3 py-1.5 gap-1.5 rounded-[var(--radius-sm)]",
  md: "text-sm px-4 py-2 gap-2 rounded-[var(--radius-md)]",
  lg: "text-base px-6 py-2.5 gap-2.5 rounded-[var(--radius-md)]",
};

/* ─── Component ───────────────────────────────────────────────────────────── */

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      loading = false,
      icon,
      iconRight,
      fullWidth = false,
      disabled,
      children,
      className = "",
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        disabled={isDisabled}
        className={[
          // Base
          "inline-flex items-center justify-center",
          "font-sans font-medium",
          "transition-all duration-[var(--transition-fast)]",
          "select-none cursor-pointer",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
          // Variant & size
          variantStyles[variant],
          sizeStyles[size],
          // Width
          fullWidth ? "w-full" : "",
          // Disabled
          isDisabled
            ? "opacity-50 cursor-not-allowed pointer-events-none saturate-50"
            : "",
          // Custom
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        {...props}
      >
        {loading ? (
          <Loader2 className="animate-spin" size={size === "sm" ? 14 : 16} />
        ) : icon ? (
          <span className="shrink-0">{icon}</span>
        ) : null}

        {children}

        {iconRight && !loading && (
          <span className="shrink-0">{iconRight}</span>
        )}
      </button>
    );
  }
);

Button.displayName = "Button";

export default Button;
export type { ButtonProps, ButtonVariant, ButtonSize };
