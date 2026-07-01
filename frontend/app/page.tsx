import Link from "next/link";
import {
  Zap,
  Database,
  Shield,
  Sparkles,
  ArrowRight,
  Terminal,
  Brain,
  Lock,
  Gauge,
  GitBranch,
} from "lucide-react";

/* ─── Feature Card Data ───────────────────────────────────────────────────── */

const features = [
  {
    icon: Brain,
    title: "Natural Language to SQL",
    description:
      "Ask questions in plain English. QueryMind generates validated, executable SQL instantly.",
  },
  {
    icon: Shield,
    title: "Impact Analysis",
    description:
      "See exactly how many rows will be affected before running destructive queries.",
  },
  {
    icon: Database,
    title: "Multi-Database Support",
    description:
      "Connect PostgreSQL or MySQL databases via encrypted connection strings.",
  },
  {
    icon: Lock,
    title: "Schema-Only AI Access",
    description:
      "The AI sees your table structure — never your actual data. Privacy by design.",
  },
  {
    icon: Gauge,
    title: "Rate Limiting & Security",
    description:
      "Built-in rate limiting, JWT authentication, and server-side API key management.",
  },
  {
    icon: GitBranch,
    title: "Multi-User Isolation",
    description:
      "Each user gets their own isolated schema. Zero data bleed between accounts.",
  },
];

/* ─── Page ────────────────────────────────────────────────────────────────── */

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* ─── Nav ───────────────────────────────────────────────────────── */}
      <nav className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[var(--radius-md)] bg-[var(--accent-primary)] flex items-center justify-center shadow-[var(--shadow-glow)]">
            <Zap size={18} className="text-[#0a0a0f]" />
          </div>
          <span className="text-base font-medium tracking-tight">
            QueryMind
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-[var(--transition-fast)]"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="text-sm font-medium px-4 py-2 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-[#0a0a0f] hover:bg-[var(--accent-primary-hover)] transition-colors duration-[var(--transition-fast)] shadow-[var(--shadow-sm)]"
          >
            Get Started
          </Link>
        </div>
      </nav>

      {/* ─── Hero ──────────────────────────────────────────────────────── */}
      <section className="flex-1 flex flex-col items-center justify-center px-6 py-20 md:py-28 text-center relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[var(--accent-primary)] opacity-[0.04] blur-[120px] rounded-full pointer-events-none" />

        {/* Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] mb-8 animate-fade-in">
          <Sparkles size={14} className="text-[var(--accent-primary)]" />
          <span className="text-xs text-[var(--text-secondary)]">
            Powered by Gemini AI
          </span>
        </div>

        {/* Heading */}
        <h1 className="text-4xl md:text-6xl font-medium tracking-tight leading-[1.1] max-w-3xl mb-6 animate-fade-in">
          Ask your database
          <br />
          <span className="text-[var(--accent-primary)]">anything.</span>
        </h1>

        {/* Subheading */}
        <p className="text-lg md:text-xl text-[var(--text-secondary)] max-w-xl mb-10 leading-relaxed animate-fade-in">
          Convert plain English into validated, executable SQL queries.
          Connect your database, ask questions, get instant results.
        </p>

        {/* CTA Buttons */}
        <div className="flex items-center gap-4 animate-fade-in">
          <Link
            href="/register"
            className="group inline-flex items-center gap-2 px-6 py-3 rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-[#0a0a0f] text-sm font-medium hover:bg-[var(--accent-primary-hover)] transition-all duration-[var(--transition-fast)] shadow-[var(--shadow-glow)]"
          >
            Get Started Free
            <ArrowRight
              size={16}
              className="group-hover:translate-x-0.5 transition-transform"
            />
          </Link>

          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-[var(--radius-md)] border border-[var(--border-default)] text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-all duration-[var(--transition-fast)]"
          >
            <Terminal size={16} />
            Sign In
          </Link>
        </div>

        {/* Code preview */}
        <div className="mt-16 w-full max-w-2xl mx-auto animate-fade-in">
          <div className="card overflow-hidden">
            {/* Terminal header */}
            <div className="flex items-center gap-2 px-4 py-2.5 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <div className="flex gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#ef4444] opacity-70" />
                <span className="w-3 h-3 rounded-full bg-[#f59e0b] opacity-70" />
                <span className="w-3 h-3 rounded-full bg-[#10b981] opacity-70" />
              </div>
              <span className="text-xs text-[var(--text-muted)] font-mono ml-2">
                querymind
              </span>
            </div>

            {/* Content */}
            <div className="p-4 md:p-6 font-mono text-sm space-y-3">
              <div>
                <span className="text-[var(--text-muted)]">You:</span>{" "}
                <span className="text-[var(--text-primary)]">
                  &quot;Show me the top 5 highest paid employees with their departments&quot;
                </span>
              </div>

              <div className="border-l-2 border-[var(--accent-primary)] pl-4 space-y-1">
                <span className="text-[var(--text-muted)] text-xs">Generated SQL:</span>
                <pre className="text-xs leading-relaxed">
                  <code>
                    <span className="text-[var(--sql-keyword)] font-bold">SELECT</span>
                    {" e.name, d.name, e.salary\n"}
                    <span className="text-[var(--sql-keyword)] font-bold">FROM</span>
                    {" employees e\n"}
                    <span className="text-[var(--sql-keyword)] font-bold">JOIN</span>
                    {" departments d "}
                    <span className="text-[var(--sql-keyword)] font-bold">ON</span>
                    {" e.dept_id = d.id\n"}
                    <span className="text-[var(--sql-keyword)] font-bold">ORDER BY</span>
                    {" e.salary "}
                    <span className="text-[var(--sql-keyword)] font-bold">DESC</span>
                    {"\n"}
                    <span className="text-[var(--sql-keyword)] font-bold">LIMIT</span>
                    {" "}
                    <span className="text-[var(--sql-number)]">5</span>
                    {";"}
                  </code>
                </pre>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#10b98118] text-[var(--color-success)] border border-[#10b98130]">
                  ✓ SAFE
                </span>
                <span className="text-[var(--text-muted)]">
                  5 rows · 23ms
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Features ──────────────────────────────────────────────────── */}
      <section className="px-6 py-20 border-t border-[var(--border-subtle)]">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-medium text-center mb-4 tracking-tight">
            Built for security,{" "}
            <span className="text-[var(--accent-primary)]">
              designed for simplicity
            </span>
          </h2>
          <p className="text-center text-[var(--text-secondary)] mb-14 max-w-xl mx-auto">
            Every feature was built to meet strict academic security
            requirements while remaining effortless to use.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="card p-5 group hover:border-[var(--accent-primary)] hover:shadow-[var(--shadow-glow)] transition-all duration-[var(--transition-base)]"
                >
                  <div className="w-10 h-10 rounded-[var(--radius-md)] bg-[var(--accent-primary-muted)] flex items-center justify-center mb-4 group-hover:bg-[var(--accent-primary)] transition-colors duration-[var(--transition-base)]">
                    <Icon
                      size={20}
                      className="text-[var(--accent-primary)] group-hover:text-[#0a0a0f] transition-colors duration-[var(--transition-base)]"
                    />
                  </div>
                  <h3 className="text-sm font-medium mb-1.5">
                    {f.title}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {f.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── Footer ────────────────────────────────────────────────────── */}
      <footer className="px-6 py-6 border-t border-[var(--border-subtle)]">
        <div className="flex items-center justify-between max-w-5xl mx-auto">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Zap size={14} className="text-[var(--accent-primary)]" />
            <span>QueryMind</span>
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            Academic Project · 2024–2025
          </span>
        </div>
      </footer>
    </div>
  );
}
