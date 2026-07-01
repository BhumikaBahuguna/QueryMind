"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Send, Loader2, Clock } from "lucide-react";

/* ─── Types ───────────────────────────────────────────────────────────────── */

interface ChatInputProps {
  onSubmit: (question: string) => void;
  loading?: boolean;
  disabled?: boolean;
  /** Set to number of seconds remaining when rate-limited (429) */
  rateLimitSeconds?: number;
  /** Called when the user clicks a suggestion prompt */
  placeholder?: string;
}

/* ─── Constants ───────────────────────────────────────────────────────────── */

const MAX_CHARS = 500;

/* ─── Component ───────────────────────────────────────────────────────────── */

export default function ChatInput({
  onSubmit,
  loading = false,
  disabled = false,
  rateLimitSeconds = 0,
  placeholder = "Ask a question about your database...",
}: ChatInputProps) {
  const [value, setValue] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  /* ─── Rate limit countdown ─────────────────────────────────────────── */

  useEffect(() => {
    if (rateLimitSeconds > 0) {
      setCooldown(rateLimitSeconds);
    }
  }, [rateLimitSeconds]);

  useEffect(() => {
    if (cooldown <= 0) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          timerRef.current = null;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [cooldown]);

  /* ─── Auto-resize textarea ─────────────────────────────────────────── */

  const adjustHeight = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    // Min 1 row (~40px), max 5 rows (~120px)
    ta.style.height = Math.min(ta.scrollHeight, 120) + "px";
  }, []);

  useEffect(() => {
    adjustHeight();
  }, [value, adjustHeight]);

  /* ─── Submit ────────────────────────────────────────────────────────── */

  const canSubmit =
    value.trim().length > 0 && !loading && !disabled && cooldown === 0;

  const handleSubmit = useCallback(() => {
    if (!canSubmit) return;
    onSubmit(value.trim());
    setValue("");
    // Reset height after clearing
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
    }, 0);
  }, [canSubmit, value, onSubmit]);

  /* ─── Keyboard shortcut: Ctrl+Enter ────────────────────────────────── */

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit]
  );

  /* ─── Character count ──────────────────────────────────────────────── */

  const charCount = value.length;
  const charWarning = charCount > MAX_CHARS * 0.9;
  const charExceeded = charCount > MAX_CHARS;

  return (
    <div className="shrink-0 px-4 pb-4">
      <div
        className={[
          "flex items-end gap-2",
          "p-2",
          "bg-[var(--bg-surface)]",
          "border border-[var(--border-default)]",
          "rounded-[var(--radius-lg)]",
          "transition-colors duration-[var(--transition-fast)]",
          "focus-within:border-[var(--accent-primary)]",
          "focus-within:shadow-[0_0_0_3px_var(--accent-primary-muted)]",
        ].join(" ")}
      >
        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => {
            if (e.target.value.length <= MAX_CHARS) {
              setValue(e.target.value);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={cooldown > 0 ? `Rate limited — wait ${cooldown}s` : placeholder}
          disabled={disabled || cooldown > 0}
          rows={1}
          className={[
            "flex-1",
            "bg-transparent",
            "text-sm text-[var(--text-primary)]",
            "placeholder:text-[var(--text-muted)]",
            "resize-none",
            "outline-none border-none",
            "py-1.5 px-2",
            "font-sans",
            disabled || cooldown > 0 ? "opacity-50 cursor-not-allowed" : "",
          ].join(" ")}
        />

        {/* Send / Cooldown button */}
        {cooldown > 0 ? (
          <div
            className={[
              "shrink-0",
              "flex items-center gap-1.5",
              "px-3 py-2",
              "rounded-[var(--radius-md)]",
              "bg-[var(--bg-elevated)]",
              "text-[var(--color-warning)]",
              "text-xs font-mono font-medium",
            ].join(" ")}
          >
            <Clock size={14} className="animate-pulse-gentle" />
            {cooldown}s
          </div>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className={[
              "shrink-0",
              "p-2",
              "rounded-[var(--radius-md)]",
              "transition-all duration-[var(--transition-fast)]",
              "cursor-pointer",
              canSubmit
                ? "bg-[var(--accent-primary)] text-[#0a0a0f] hover:bg-[var(--accent-primary-hover)] shadow-[var(--shadow-sm)]"
                : "bg-[var(--bg-elevated)] text-[var(--text-muted)] cursor-not-allowed",
            ].join(" ")}
            aria-label="Send message"
          >
            {loading ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Send size={18} />
            )}
          </button>
        )}
      </div>

      {/* Footer hints */}
      <div className="flex items-center justify-between mt-1.5 px-1">
        <span className="text-[10px] text-[var(--text-muted)]">
          <kbd className="px-1 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-muted)] font-mono text-[10px]">
            Ctrl
          </kbd>
          {" + "}
          <kbd className="px-1 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-muted)] font-mono text-[10px]">
            Enter
          </kbd>
          {" to send"}
        </span>

        <span
          className={[
            "text-[10px] font-mono",
            charExceeded
              ? "text-[var(--color-danger)]"
              : charWarning
                ? "text-[var(--color-warning)]"
                : "text-[var(--text-muted)]",
          ].join(" ")}
        >
          {charCount}/{MAX_CHARS}
        </span>
      </div>
    </div>
  );
}

export type { ChatInputProps };
