"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/* ─── Types ───────────────────────────────────────────────────────────────── */

type ModalSize = "sm" | "md" | "lg" | "xl";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  size?: ModalSize;
  closable?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/* ─── Size Styles ─────────────────────────────────────────────────────────── */

const sizeStyles: Record<ModalSize, string> = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-2xl",
};

/* ─── Component ───────────────────────────────────────────────────────────── */

export default function Modal({
  open,
  onClose,
  title,
  description,
  size = "md",
  closable = true,
  children,
  footer,
  className = "",
}: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  /* Close on Escape key */
  useEffect(() => {
    if (!open || !closable) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, closable, onClose]);

  /* Lock body scroll when modal is open */
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  /* Focus trap: focus the panel when modal opens */
  useEffect(() => {
    if (open && panelRef.current) {
      panelRef.current.focus();
    }
  }, [open]);

  if (!open) return null;

  /* Click outside to close */
  const handleOverlayClick = (e: React.MouseEvent) => {
    if (closable && e.target === overlayRef.current) {
      onClose();
    }
  };

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-modal animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? "modal-title" : undefined}
      aria-describedby={description ? "modal-description" : undefined}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={[
          "w-full",
          sizeStyles[size],
          "bg-[var(--bg-surface)]",
          "border border-[var(--border-default)]",
          "rounded-[var(--radius-xl)]",
          "shadow-[var(--shadow-lg)]",
          "animate-fade-in-scale",
          "outline-none",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {/* Header */}
        {(title || closable) && (
          <div className="flex items-start justify-between px-6 pt-6 pb-0">
            <div className="flex-1 min-w-0">
              {title && (
                <h2
                  id="modal-title"
                  className="text-lg font-medium text-[var(--text-primary)]"
                >
                  {title}
                </h2>
              )}
              {description && (
                <p
                  id="modal-description"
                  className="mt-1 text-sm text-[var(--text-secondary)]"
                >
                  {description}
                </p>
              )}
            </div>

            {closable && (
              <button
                onClick={onClose}
                className={[
                  "shrink-0 ml-4 p-1.5 rounded-[var(--radius-sm)]",
                  "text-[var(--text-muted)]",
                  "hover:text-[var(--text-primary)]",
                  "hover:bg-[var(--bg-elevated)]",
                  "transition-colors duration-[var(--transition-fast)]",
                  "cursor-pointer",
                ].join(" ")}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            )}
          </div>
        )}

        {/* Body */}
        <div className="px-6 py-5">{children}</div>

        {/* Footer */}
        {footer && (
          <div className="px-6 pb-6 pt-0 flex items-center justify-end gap-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export type { ModalProps, ModalSize };
