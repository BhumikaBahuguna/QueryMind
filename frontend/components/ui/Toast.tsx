"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { CheckCircle, AlertTriangle, XCircle, Info, X } from "lucide-react";

/* ─── Types ───────────────────────────────────────────────────────────────── */

type ToastType = "success" | "warning" | "error" | "info";

interface Toast {
  id: string;
  type: ToastType;
  message: string;
  exiting?: boolean;
}

interface ToastContextValue {
  toast: (type: ToastType, message: string) => void;
  success: (message: string) => void;
  warning: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

/* ─── Styling ─────────────────────────────────────────────────────────────── */

const typeStyles: Record<ToastType, { border: string; icon: typeof CheckCircle; iconColor: string }> = {
  success: {
    border: "border-l-[var(--color-success)]",
    icon: CheckCircle,
    iconColor: "text-[var(--color-success)]",
  },
  warning: {
    border: "border-l-[var(--color-warning)]",
    icon: AlertTriangle,
    iconColor: "text-[var(--color-warning)]",
  },
  error: {
    border: "border-l-[var(--color-danger)]",
    icon: XCircle,
    iconColor: "text-[var(--color-danger)]",
  },
  info: {
    border: "border-l-[var(--color-info)]",
    icon: Info,
    iconColor: "text-[var(--color-info)]",
  },
};

/* ─── Context ─────────────────────────────────────────────────────────────── */

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}

/* ─── Provider ────────────────────────────────────────────────────────────── */

const TOAST_DURATION = 4000;
const TOAST_EXIT_DURATION = 200;
const MAX_TOASTS = 5;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timersRef = useRef<Map<string, NodeJS.Timeout>>(new Map());

  const removeToast = useCallback((id: string) => {
    // Start exit animation
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, exiting: true } : t))
    );

    // Remove after animation completes
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      const timer = timersRef.current.get(id);
      if (timer) {
        clearTimeout(timer);
        timersRef.current.delete(id);
      }
    }, TOAST_EXIT_DURATION);
  }, []);

  const addToast = useCallback(
    (type: ToastType, message: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      setToasts((prev) => {
        const next = [...prev, { id, type, message }];
        // Limit max visible toasts
        if (next.length > MAX_TOASTS) {
          return next.slice(next.length - MAX_TOASTS);
        }
        return next;
      });

      // Auto-dismiss
      const timer = setTimeout(() => removeToast(id), TOAST_DURATION);
      timersRef.current.set(id, timer);
    },
    [removeToast]
  );

  const contextValue: ToastContextValue = {
    toast: addToast,
    success: useCallback((msg: string) => addToast("success", msg), [addToast]),
    warning: useCallback((msg: string) => addToast("warning", msg), [addToast]),
    error: useCallback((msg: string) => addToast("error", msg), [addToast]),
    info: useCallback((msg: string) => addToast("info", msg), [addToast]),
  };

  return (
    <ToastContext.Provider value={contextValue}>
      {children}

      {/* Toast Container — fixed top-right */}
      <div
        className="fixed top-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none"
        aria-live="polite"
        aria-label="Notifications"
      >
        {toasts.map((t) => {
          const style = typeStyles[t.type];
          const Icon = style.icon;

          return (
            <div
              key={t.id}
              className={[
                "pointer-events-auto",
                "w-80 max-w-[calc(100vw-2rem)]",
                "flex items-start gap-3",
                "px-4 py-3",
                "bg-[var(--bg-surface)]",
                "border border-[var(--border-default)]",
                "border-l-[3px]",
                style.border,
                "rounded-[var(--radius-md)]",
                "shadow-[var(--shadow-lg)]",
                t.exiting ? "animate-toast-out" : "animate-toast-in",
              ].join(" ")}
              role="alert"
            >
              <Icon size={18} className={`shrink-0 mt-0.5 ${style.iconColor}`} />

              <p className="flex-1 text-sm text-[var(--text-primary)] leading-snug">
                {t.message}
              </p>

              <button
                onClick={() => removeToast(t.id)}
                className={[
                  "shrink-0 p-0.5 rounded",
                  "text-[var(--text-muted)]",
                  "hover:text-[var(--text-secondary)]",
                  "transition-colors duration-[var(--transition-fast)]",
                  "cursor-pointer",
                ].join(" ")}
                aria-label="Dismiss notification"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export type { ToastType, Toast };
