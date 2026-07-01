"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Zap, Mail, Lock, Eye, EyeOff, User } from "lucide-react";
import Button from "@/components/ui/Button";
import { useAuth } from "@/lib/auth-context";
import { getErrorMessage } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const canSubmit =
    name.trim() && email.trim() && password.trim().length >= 6 && !loading;

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!canSubmit) return;

      setLoading(true);
      setError("");

      try {
        await register(name.trim(), email.trim(), password);
        router.push("/dashboard");
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [canSubmit, name, email, password, register, router]
  );

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 relative">
      {/* Background glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-[var(--accent-primary)] opacity-[0.03] blur-[120px] rounded-full pointer-events-none" />

      <div className="w-full max-w-sm animate-fade-in">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <Link href="/" className="flex items-center gap-2.5 mb-6">
            <div className="w-10 h-10 rounded-[var(--radius-lg)] bg-[var(--accent-primary)] flex items-center justify-center shadow-[var(--shadow-glow)]">
              <Zap size={22} className="text-[#0a0a0f]" />
            </div>
          </Link>
          <h1 className="text-2xl font-medium tracking-tight">
            Create your account
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Start querying your databases with AI
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Error */}
          {error && (
            <div className="px-3 py-2.5 rounded-[var(--radius-md)] bg-[#ef444418] border border-[#ef444430] text-sm text-[var(--color-danger)] animate-fade-in">
              {error}
            </div>
          )}

          {/* Name */}
          <div>
            <label className="block text-xs text-[var(--text-secondary)] font-medium mb-1.5">
              Full Name
            </label>
            <div className="relative">
              <User
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="John Doe"
                autoComplete="name"
                autoFocus
                className={[
                  "w-full pl-10 pr-3 py-2.5",
                  "bg-[var(--bg-surface)]",
                  "border border-[var(--border-default)]",
                  "rounded-[var(--radius-md)]",
                  "text-sm text-[var(--text-primary)]",
                  "placeholder:text-[var(--text-muted)]",
                  "outline-none",
                  "transition-all duration-[var(--transition-fast)]",
                  "focus:border-[var(--accent-primary)]",
                  "focus:shadow-[0_0_0_3px_var(--accent-primary-muted)]",
                ].join(" ")}
              />
            </div>
          </div>

          {/* Email */}
          <div>
            <label className="block text-xs text-[var(--text-secondary)] font-medium mb-1.5">
              Email
            </label>
            <div className="relative">
              <Mail
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className={[
                  "w-full pl-10 pr-3 py-2.5",
                  "bg-[var(--bg-surface)]",
                  "border border-[var(--border-default)]",
                  "rounded-[var(--radius-md)]",
                  "text-sm text-[var(--text-primary)]",
                  "placeholder:text-[var(--text-muted)]",
                  "outline-none",
                  "transition-all duration-[var(--transition-fast)]",
                  "focus:border-[var(--accent-primary)]",
                  "focus:shadow-[0_0_0_3px_var(--accent-primary-muted)]",
                ].join(" ")}
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs text-[var(--text-secondary)] font-medium mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                autoComplete="new-password"
                className={[
                  "w-full pl-10 pr-10 py-2.5",
                  "bg-[var(--bg-surface)]",
                  "border border-[var(--border-default)]",
                  "rounded-[var(--radius-md)]",
                  "text-sm text-[var(--text-primary)]",
                  "placeholder:text-[var(--text-muted)]",
                  "outline-none",
                  "transition-all duration-[var(--transition-fast)]",
                  "focus:border-[var(--accent-primary)]",
                  "focus:shadow-[0_0_0_3px_var(--accent-primary-muted)]",
                ].join(" ")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors cursor-pointer"
                tabIndex={-1}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {/* Password strength hint */}
            {password.length > 0 && password.length < 6 && (
              <p className="text-[10px] text-[var(--color-warning)] mt-1">
                Password must be at least 6 characters
              </p>
            )}
          </div>

          {/* Submit */}
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={loading}
            disabled={!canSubmit}
          >
            Create Account
          </Button>
        </form>

        {/* Login link */}
        <p className="text-center text-sm text-[var(--text-secondary)] mt-6">
          Already have an account?{" "}
          <Link
            href="/login"
            className="text-[var(--accent-primary)] hover:underline font-medium"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
