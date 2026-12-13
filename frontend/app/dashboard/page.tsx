"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  MessageSquare,
  Sparkles,
  Database,
  ChevronRight,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/ui/Toast";
import {
  connectionsApi,
  queryApi,
  demoApi,
  historyApi,
  getErrorMessage,
  type Connection,
  type GenerateResponse,
  type QueryResult,
  type HistoryEntry,
} from "@/lib/api";
import type { SchemaTable } from "@/components/database/SchemaBrowser";

/* ─── Components ──────────────────────────────────────────────────────────── */

import Navbar from "@/components/layout/Navbar";
import Sidebar from "@/components/layout/Sidebar";
import MobileNav, { type MobileTab } from "@/components/layout/MobileNav";
import ConnectionManager from "@/components/database/ConnectionManager";
import SchemaBrowser from "@/components/database/SchemaBrowser";
import ChatInput from "@/components/chat/ChatInput";
import ChatMessage from "@/components/chat/ChatMessage";
import QueryCard from "@/components/chat/QueryCard";
import RiskModal from "@/components/chat/RiskModal";
import ResultsTable from "@/components/results/ResultsTable";
import QueryHistory from "@/components/history/QueryHistory";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { QueryCardSkeleton } from "@/components/ui/Skeleton";

/* ─── Chat Message Types ──────────────────────────────────────────────────── */

interface ChatEntry {
  id: string;
  role: "user" | "assistant";
  content?: string;
  response?: GenerateResponse;
  result?: QueryResult;
  loading?: boolean;
  timestamp: string;
}

/* ─── Suggestion Prompts ──────────────────────────────────────────────────── */

const SUGGESTIONS = [
  "Show all tables in the database",
  "List the 10 most recent orders",
  "Count rows in each table",
  "Show employees with the highest salary",
  "Find all columns of type VARCHAR",
];

/* ─── Page ────────────────────────────────────────────────────────────────── */

export default function DashboardPage() {
  const router = useRouter();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { success, error: toastError, info } = useToast();
  const chatEndRef = useRef<HTMLDivElement>(null);

  /* ─── State ──────────────────────────────────────────────────────────── */

  // Connections
  const [connections, setConnections] = useState<Connection[]>([]);
  const [activeConnection, setActiveConnection] = useState<Connection | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  // Schema
  const [schema, setSchema] = useState<SchemaTable[]>([]);
  const [schemaLoading, setSchemaLoading] = useState(false);

  // Chat
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [generating, setGenerating] = useState(false);
  const [rateLimitSeconds, setRateLimitSeconds] = useState(0);

  // Results (slide-over drawer)
  const [activeResult, setActiveResult] = useState<QueryResult | null>(null);
  const [activeRiskLevel, setActiveRiskLevel] = useState<string>("");
  const [activeSql, setActiveSql] = useState<string>("");
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Risk modal
  const [riskModal, setRiskModal] = useState<{
    open: boolean;
    sql: string;
    riskLevel: string;
    statementType?: string;
  }>({ open: false, sql: "", riskLevel: "" });
  const [executing, setExecuting] = useState(false);

  // History
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Welcome modal
  const [showWelcome, setShowWelcome] = useState(false);

  // Mobile
  const [mobileTab, setMobileTab] = useState<MobileTab>("chat");

  /* ─── Auth guard ─────────────────────────────────────────────────────── */

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [authLoading, isAuthenticated, router]);

  /* ─── Load connections on mount ──────────────────────────────────────── */

  const loadConnections = useCallback(async () => {
    try {
      const conns = await connectionsApi.list();
      setConnections(conns);
      setActiveConnection((prev) =>
        prev && !conns.some((c) => c.id === prev.id) ? null : prev
      );

      // Show welcome if no connections and first time
      if (conns.length === 0 && !isDemoMode) {
        const dismissed = localStorage.getItem("qm_welcome_dismissed");
        if (!dismissed) setShowWelcome(true);
      }
    } catch {
      // Silently fail — user might not have backend running
    }
  }, [isDemoMode]);

  useEffect(() => {
    if (isAuthenticated) {
      loadConnections();
    }
  }, [isAuthenticated, loadConnections]);

  /* ─── Load schema when connection changes ────────────────────────────── */

  const loadSchema = useCallback(
    async (connectionId?: number) => {
      setSchemaLoading(true);
      try {
        if (isDemoMode) {
          const data = await demoApi.getSchema();
          setSchema(data.tables);
        } else if (connectionId) {
          const data = await connectionsApi.getSchema(connectionId);
          setSchema(data.tables);
        }
      } catch (err) {
        toastError(getErrorMessage(err));
        setSchema([]);
      } finally {
        setSchemaLoading(false);
      }
    },
    [isDemoMode, toastError]
  );

  useEffect(() => {
    if (activeConnection) {
      loadSchema(activeConnection.id);
    } else if (isDemoMode) {
      loadSchema();
    }
  }, [activeConnection, isDemoMode, loadSchema]);

  /* ─── Load history ───────────────────────────────────────────────────── */

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const data = await historyApi.list(activeConnection?.id);
      setHistory(data);
    } catch {
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }, [activeConnection]);

  useEffect(() => {
    if (isAuthenticated) {
      loadHistory();
    }
  }, [isAuthenticated, activeConnection, loadHistory]);

  /* ─── Scroll chat to bottom ──────────────────────────────────────────── */

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  /* ─── Generate query ─────────────────────────────────────────────────── */

  const handleSubmit = useCallback(
    async (question: string) => {
      if (!activeConnection && !isDemoMode) {
        toastError("Please connect a database first.");
        return;
      }

      const userMsg: ChatEntry = {
        id: `msg-${Date.now()}`,
        role: "user",
        content: question,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      const loadingMsg: ChatEntry = {
        id: `msg-${Date.now()}-loading`,
        role: "assistant",
        loading: true,
        timestamp: "",
      };

      setMessages((prev) => [...prev, userMsg, loadingMsg]);
      setGenerating(true);

      try {
        let response: GenerateResponse;

        if (isDemoMode) {
          response = await demoApi.generate(question, false);
        } else {
          response = await queryApi.generate(question, activeConnection!.id);
        }

        const assistantMsg: ChatEntry = {
          id: `msg-${Date.now()}-response`,
          role: "assistant",
          response,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };

        // Replace loading message
        setMessages((prev) => [...prev.slice(0, -1), assistantMsg]);

        // Auto-execute if safe SELECT and result is available
        if (response.executed && response.result) {
          setActiveResult(response.result);
          setActiveRiskLevel(response.risk_level);
          setActiveSql(response.sql);
          setDrawerOpen(true);
        }

        loadHistory();
      } catch (err) {
        const errMsg = getErrorMessage(err);

        // Handle rate limiting
        if (errMsg.includes("Rate limit")) {
          setRateLimitSeconds(60);
        }

        const errorMsg: ChatEntry = {
          id: `msg-${Date.now()}-error`,
          role: "assistant",
          content: errMsg,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };

        setMessages((prev) => [...prev.slice(0, -1), errorMsg]);
        toastError(errMsg);
      } finally {
        setGenerating(false);
      }
    },
    [activeConnection, isDemoMode, toastError, loadHistory]
  );

  /* ─── Execute query ──────────────────────────────────────────────────── */

  const handleExecute = useCallback(
    async (sql: string) => {
      setExecuting(true);
      try {
        let result: QueryResult;

        if (isDemoMode) {
          const demoResult = await demoApi.query(sql);
          result = {
            columns: demoResult.columns,
            rows: demoResult.rows,
            row_count: demoResult.row_count,
            exec_time_ms: demoResult.exec_time_ms,
            risk_level: demoResult.risk_level,
          };
        } else {
          result = await queryApi.execute(sql, activeConnection!.id);
        }

        setActiveResult(result);
        setActiveRiskLevel(result.risk_level || "safe");
        setActiveSql(sql);
        setDrawerOpen(true);
        success(`Query executed — ${result.row_count} rows · ${result.exec_time_ms}ms`);
        setRiskModal({ open: false, sql: "", riskLevel: "" });
        loadHistory();
      } catch (err) {
        toastError(getErrorMessage(err));
      } finally {
        setExecuting(false);
      }
    },
    [isDemoMode, activeConnection, success, toastError, loadHistory]
  );

  /* ─── Danger confirm ─────────────────────────────────────────────────── */

  const handleDangerConfirm = useCallback((sql: string) => {
    setRiskModal({
      open: true,
      sql,
      riskLevel: "dangerous",
      statementType: sql.trim().split(/\s+/)[0]?.toUpperCase(),
    });
  }, []);

  /* ─── Demo setup ─────────────────────────────────────────────────────── */

  const handleDemoSetup = useCallback(() => {
    setIsDemoMode(true);
    setActiveConnection(null);
    setShowWelcome(false);
    localStorage.setItem("qm_welcome_dismissed", "true");
  }, []);

  /* ─── Select connection ──────────────────────────────────────────────── */

  const handleSelectConnection = useCallback((conn: Connection) => {
    setActiveConnection(conn);
    setIsDemoMode(false);
    setMessages([]);
    setActiveResult(null);
    setDrawerOpen(false);
  }, []);

  /* ─── Insert table name into chat ────────────────────────────────────── */

  const chatInputRef = useRef<string>("");

  const handleTableClick = useCallback((tableName: string) => {
    info(`Table "${tableName}" — use it in your next prompt`);
    chatInputRef.current = tableName;
    setMobileTab("chat");
  }, [info]);

  /* ─── Re-run from history ────────────────────────────────────────────── */

  const handleRerun = useCallback(
    (entry: HistoryEntry) => {
      if (entry.question) {
        handleSubmit(entry.question);
      } else {
        const sqlText = entry.sql_text ?? entry.generated_sql;
        if (sqlText && (activeConnection || isDemoMode)) {
          if (entry.risk_level === "dangerous") {
            handleDangerConfirm(sqlText);
          } else {
            handleExecute(sqlText);
          }
        }
      }
      setMobileTab("chat");
    },
    [handleSubmit, handleExecute, handleDangerConfirm, activeConnection, isDemoMode]
  );

  /* ─── Welcome modal dismiss ─────────────────────────────────────────── */

  const handleWelcomeDismiss = useCallback(() => {
    setShowWelcome(false);
    localStorage.setItem("qm_welcome_dismissed", "true");
  }, []);

  /* ─── Loading state ──────────────────────────────────────────────────── */

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[var(--accent-primary)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) return null;

  /* ─── Render ─────────────────────────────────────────────────────────── */

  const connectionName = isDemoMode
    ? "Demo Database"
    : activeConnection?.name;
  const connectionType = isDemoMode
    ? "demo"
    : activeConnection?.dialect;
  const connectionReady =
    isDemoMode ||
    (!!activeConnection &&
      (schema.length > 0 || activeConnection.schema_cached !== false));

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {/* Navbar */}
      <Navbar
        connectionName={connectionName}
        connectionType={connectionType}
        connectionReady={connectionReady}
      />

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar (desktop) */}
        <Sidebar
          connections={
            <ConnectionManager
              connections={connections}
              activeConnectionId={activeConnection?.id ?? null}
              onSelect={handleSelectConnection}
              onRefresh={loadConnections}
              onDemoSetup={handleDemoSetup}
              isDemoMode={isDemoMode}
            />
          }
          schema={
            <SchemaBrowser
              tables={schema}
              loading={schemaLoading}
              onTableClick={handleTableClick}
            />
          }
        />

        {/* ─── Center: Chat Panel ──────────────────────────────────────── */}
        <main
          className={[
            "flex-1 flex flex-col",
            "min-w-0",
            // Hide on mobile when not on chat tab
            mobileTab !== "chat" ? "hidden md:flex" : "flex",
          ].join(" ")}
        >
          {/* Chat messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {messages.length === 0 ? (
              /* Empty state: suggestion prompts */
              <div className="flex-1 flex flex-col items-center justify-center h-full min-h-[400px]">
                <div className="flex items-center gap-2 mb-6">
                  <Sparkles size={20} className="text-[var(--accent-primary)]" />
                  <h2 className="text-lg font-medium text-[var(--text-secondary)]">
                    What would you like to know?
                  </h2>
                </div>

                <div className="flex flex-col gap-2 w-full max-w-md">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => handleSubmit(s)}
                      disabled={!activeConnection && !isDemoMode}
                      className={[
                        "flex items-center gap-3",
                        "px-4 py-3",
                        "text-left text-sm",
                        "card",
                        "hover:border-[var(--accent-primary)]",
                        "hover:shadow-[var(--shadow-glow)]",
                        "transition-all duration-[var(--transition-base)]",
                        "cursor-pointer group",
                        "disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-[var(--border-default)] disabled:hover:shadow-none",
                      ].join(" ")}
                    >
                      <MessageSquare
                        size={16}
                        className="text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] transition-colors shrink-0"
                      />
                      <span className="text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors">
                        {s}
                      </span>
                      <ChevronRight
                        size={14}
                        className="ml-auto text-[var(--text-muted)] opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                      />
                    </button>
                  ))}
                </div>

                {!activeConnection && !isDemoMode && (
                  <p className="text-xs text-[var(--text-muted)] mt-4">
                    Connect a database or try the demo to get started
                  </p>
                )}
              </div>
            ) : (
              <>
                {messages.map((msg) => (
                  <ChatMessage
                    key={msg.id}
                    role={msg.role}
                    content={msg.role === "user" ? msg.content : (!msg.response && !msg.loading ? msg.content : undefined)}
                    timestamp={msg.timestamp}
                  >
                    {msg.loading && <QueryCardSkeleton />}
                    {msg.response && (
                      <QueryCard
                        alternatives={[
                          {
                            sql: msg.response.sql,
                            explanation: msg.response.explanation,
                          },
                          ...(msg.response.suggestions?.length
                            ? msg.response.suggestions
                                .filter((s) => s.trim().toUpperCase().startsWith("SELECT"))
                                .map((s) => ({ sql: s }))
                            : []),
                        ]}
                        riskLevel={
                          (msg.response.risk_level as "safe" | "moderate" | "dangerous") || "safe"
                        }
                        statementType={
                          msg.response.validation?.parsed_type || msg.response.sql.trim().split(/\s+/)[0]?.toUpperCase()
                        }
                        tablesUsed={extractTables(msg.response.sql)}
                        suggestions={msg.response.suggestions}
                        providerUsed={msg.response.provider_used}
                        onExecute={handleExecute}
                        onDangerConfirm={handleDangerConfirm}
                        executing={executing}
                      />
                    )}
                  </ChatMessage>
                ))}
                <div ref={chatEndRef} />
              </>
            )}
          </div>

          {/* Chat input */}
          <ChatInput
            onSubmit={handleSubmit}
            loading={generating}
            disabled={!activeConnection && !isDemoMode}
            rateLimitSeconds={rateLimitSeconds}
          />
        </main>

        {/* ─── Right: Results Drawer ───────────────────────────────────── */}
        {drawerOpen && activeResult && (
          <aside
            className={[
              "hide-on-mobile",
              "w-[420px] lg:w-[500px]",
              "shrink-0",
              "flex flex-col",
              "border-l border-[var(--border-default)]",
              "bg-[var(--bg-primary)]",
              "overflow-hidden",
              "animate-slide-in-right",
            ].join(" ")}
          >
            {/* Drawer header */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border-subtle)] shrink-0">
              <h3 className="text-sm font-medium text-[var(--text-primary)]">
                Query Results
              </h3>
              <button
                onClick={() => setDrawerOpen(false)}
                className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Results table */}
            <div className="flex-1 overflow-y-auto p-4">
              <ResultsTable
                columns={activeResult.columns}
                rows={activeResult.rows}
                rowCount={activeResult.row_count}
                execTimeMs={activeResult.exec_time_ms}
                riskLevel={activeRiskLevel}
                sql={activeSql}
              />
            </div>
          </aside>
        )}

        {/* ─── Mobile: Schema Panel ────────────────────────────────────── */}
        {mobileTab === "schema" && (
          <div className="flex-1 flex flex-col md:hidden overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-subtle)] shrink-0">
              <h2 className="text-sm font-medium">Schema Browser</h2>
            </div>
            <div className="flex-1 overflow-y-auto">
              <SchemaBrowser
                tables={schema}
                loading={schemaLoading}
                onTableClick={handleTableClick}
              />
            </div>
          </div>
        )}

        {/* ─── Mobile: History Panel ───────────────────────────────────── */}
        {mobileTab === "history" && (
          <div className="flex-1 flex flex-col md:hidden overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border-subtle)] shrink-0">
              <h2 className="text-sm font-medium">Query History</h2>
            </div>
            <div className="flex-1 overflow-y-auto">
              <QueryHistory
                entries={history}
                loading={historyLoading}
                onRerun={handleRerun}
              />
            </div>
          </div>
        )}
      </div>

      {/* Mobile Nav */}
      <MobileNav activeTab={mobileTab} onTabChange={setMobileTab} />

      {/* ─── Risk Modal ────────────────────────────────────────────────── */}
      <RiskModal
        open={riskModal.open}
        onClose={() => setRiskModal({ open: false, sql: "", riskLevel: "" })}
        sql={riskModal.sql}
        riskLevel={riskModal.riskLevel}
        statementType={riskModal.statementType}
        onConfirm={handleExecute}
        executing={executing}
      />

      {/* ─── Welcome Modal ─────────────────────────────────────────────── */}
      <Modal
        open={showWelcome}
        onClose={handleWelcomeDismiss}
        size="md"
      >
        <div className="flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-[var(--accent-primary)] flex items-center justify-center mb-5 shadow-[var(--shadow-glow)]">
            <Zap size={28} className="text-[#0a0a0f]" />
          </div>

          <h2 className="text-xl font-medium mb-2">Welcome to QueryMind</h2>
          <p className="text-sm text-[var(--text-secondary)] mb-8 max-w-xs leading-relaxed">
            Convert natural language into validated SQL queries. Connect your
            database to get started.
          </p>

          <div className="flex flex-col gap-3 w-full">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              icon={<Database size={18} />}
              onClick={() => {
                handleWelcomeDismiss();
                // The sidebar Connections tab is already the default
              }}
            >
              Connect your own database
            </Button>

            <Button
              variant="secondary"
              size="lg"
              fullWidth
              icon={<Sparkles size={18} />}
              onClick={handleDemoSetup}
            >
              Try with demo database
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ─── Helper: extract table names from SQL ────────────────────────────────── */

function extractTables(sql: string): string[] {
  const tables: string[] = [];
  const regex = /(?:FROM|JOIN|INTO|UPDATE|TABLE)\s+([a-zA-Z_]\w*)/gi;
  let match;
  while ((match = regex.exec(sql)) !== null) {
    const name = match[1].toLowerCase();
    if (!tables.includes(name)) tables.push(name);
  }
  return tables;
}
