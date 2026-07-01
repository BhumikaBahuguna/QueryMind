"use client";

import { useState, useRef, useCallback, type ReactNode } from "react";

/* ─── Types ───────────────────────────────────────────────────────────────── */

type TooltipPosition = "top" | "bottom" | "left" | "right";

interface TooltipProps {
  content: string;
  position?: TooltipPosition;
  delay?: number;
  children: ReactNode;
  className?: string;
}

/* ─── Position Styles ─────────────────────────────────────────────────────── */

const positionStyles: Record<TooltipPosition, string> = {
  top: "bottom-full left-1/2 -translate-x-1/2 mb-2",
  bottom: "top-full left-1/2 -translate-x-1/2 mt-2",
  left: "right-full top-1/2 -translate-y-1/2 mr-2",
  right: "left-full top-1/2 -translate-y-1/2 ml-2",
};

const arrowStyles: Record<TooltipPosition, string> = {
  top: "top-full left-1/2 -translate-x-1/2 border-t-[var(--bg-elevated)] border-x-transparent border-b-transparent",
  bottom: "bottom-full left-1/2 -translate-x-1/2 border-b-[var(--bg-elevated)] border-x-transparent border-t-transparent",
  left: "left-full top-1/2 -translate-y-1/2 border-l-[var(--bg-elevated)] border-y-transparent border-r-transparent",
  right: "right-full top-1/2 -translate-y-1/2 border-r-[var(--bg-elevated)] border-y-transparent border-l-transparent",
};

/* ─── Component ───────────────────────────────────────────────────────────── */

export default function Tooltip({
  content,
  position = "top",
  delay = 300,
  children,
  className = "",
}: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const show = useCallback(() => {
    timerRef.current = setTimeout(() => setVisible(true), delay);
  }, [delay]);

  const hide = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setVisible(false);
  }, []);

  return (
    <div
      className={`relative inline-flex ${className}`}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}

      {visible && (
        <div
          className={[
            "absolute z-50 pointer-events-none",
            positionStyles[position],
          ].join(" ")}
          role="tooltip"
        >
          <div
            className={[
              "px-2.5 py-1.5",
              "bg-[var(--bg-elevated)]",
              "border border-[var(--border-default)]",
              "rounded-[var(--radius-sm)]",
              "shadow-[var(--shadow-md)]",
              "text-xs text-[var(--text-primary)]",
              "whitespace-nowrap",
              "animate-fade-in",
            ].join(" ")}
          >
            {content}
          </div>

          {/* Arrow */}
          <div
            className={[
              "absolute w-0 h-0",
              "border-[4px]",
              arrowStyles[position],
            ].join(" ")}
          />
        </div>
      )}
    </div>
  );
}

export type { TooltipProps, TooltipPosition };
