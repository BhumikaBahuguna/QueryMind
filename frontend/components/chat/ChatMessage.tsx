"use client";

import { type ReactNode } from "react";
import { User, Zap } from "lucide-react";

/* ─── Types ───────────────────────────────────────────────────────────────── */

type MessageRole = "user" | "assistant";

interface ChatMessageProps {
  role: MessageRole;
  /** Text content for user messages */
  content?: string;
  /** ReactNode content for assistant messages (QueryCard, skeleton, etc.) */
  children?: ReactNode;
  /** Timestamp string */
  timestamp?: string;
}

/* ─── Component ───────────────────────────────────────────────────────────── */

export default function ChatMessage({
  role,
  content,
  children,
  timestamp,
}: ChatMessageProps) {
  if (role === "user") {
    return (
      <div className="flex justify-end gap-3 animate-fade-in">
        <div className="flex flex-col items-end max-w-[80%] md:max-w-[65%]">
          {/* User bubble */}
          <div
            className={[
              "px-4 py-2.5",
              "bg-[var(--accent-primary)]",
              "text-[#0a0a0f]",
              "text-sm font-medium leading-relaxed",
              "rounded-2xl rounded-br-md",
              "shadow-[var(--shadow-sm)]",
            ].join(" ")}
          >
            {content}
          </div>

          {/* Timestamp */}
          {timestamp && (
            <span className="text-[10px] text-[var(--text-muted)] mt-1 mr-1">
              {timestamp}
            </span>
          )}
        </div>

        {/* User avatar */}
        <div
          className={[
            "shrink-0 w-7 h-7 rounded-full",
            "bg-[var(--accent-primary-muted)]",
            "border border-[var(--accent-primary)]",
            "flex items-center justify-center",
            "mt-0.5",
          ].join(" ")}
        >
          <User size={14} className="text-[var(--accent-primary)]" />
        </div>
      </div>
    );
  }

  // Assistant message
  return (
    <div className="flex justify-start gap-3 animate-fade-in">
      {/* AI avatar */}
      <div
        className={[
          "shrink-0 w-7 h-7 rounded-full",
          "bg-[var(--accent-secondary-muted)]",
          "border border-[var(--accent-secondary)]",
          "flex items-center justify-center",
          "mt-0.5",
        ].join(" ")}
      >
        <Zap size={14} className="text-[var(--accent-secondary)]" />
      </div>

      <div className="flex flex-col items-start max-w-[90%] md:max-w-[80%] min-w-0">
        {/* Text content (explanation, error, etc.) */}
        {content && (
          <div
            className={[
              "px-4 py-2.5",
              "bg-[var(--bg-elevated)]",
              "border border-[var(--border-subtle)]",
              "text-sm text-[var(--text-secondary)] leading-relaxed",
              "rounded-2xl rounded-bl-md",
            ].join(" ")}
          >
            {content}
          </div>
        )}

        {/* Rich content (QueryCard, skeleton, results) */}
        {children && (
          <div className="w-full mt-1">{children}</div>
        )}

        {/* Timestamp */}
        {timestamp && (
          <span className="text-[10px] text-[var(--text-muted)] mt-1 ml-1">
            {timestamp}
          </span>
        )}
      </div>
    </div>
  );
}

export type { ChatMessageProps, MessageRole };
