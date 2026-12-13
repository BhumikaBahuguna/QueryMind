# QueryMind — Features Checklist

## Implemented Core Features

- [x] **Natural Language to SQL** — Converts plain English into executable SQL (`SELECT`, `INSERT`, `UPDATE`, `DELETE`, DDL) via configurable LLM provider (`gemini`, `ollama`, `openai`, `grok`)
- [x] **Follow-Up / Alternative Suggestions** — Displays LLM-suggested queries (with `SELECT` suggestions rendered as selectable tabs in `QueryCard`)
- [x] **Schema-Aware Prompting** — Extracts `information_schema` structure; LLM sees schema metadata only, never actual table rows
- [x] **Query Explanation** — Plain-English explanation returned with generated SQL (plus `/api/query/explain` endpoint)
- [x] **SQL Syntax Validation** — `sqlglot` validates syntax and identifies statement types before execution
- [x] **Risk Classification & Confirmation Gate** — Classifies queries as `safe`, `moderate`, or `dangerous` (handling SQL comments safely) and requires typing `CONFIRM` in `RiskModal` for `dangerous` queries
- [x] **Safe Execution & Sandboxing** — `30`-second statement timeout and `500`-row cap per query
- [x] **Rate Limiting** — `slowapi` per-user limits (`5/5minutes` on query generation/execution/chart insights; `10/5minutes` on demo query & explain; `5–10/minute` on auth)
- [x] **Multi-Database Support** — Connect external PostgreSQL (`asyncpg`) or MySQL (`aiomysql`) via AES-256 Fernet encrypted connection strings
- [x] **Multi-User & Demo Schema Isolation** — User-scoped DB lookups plus per-user demo schemas (`demo_user_{id}`) with AST-level cross-schema isolation guard (`_validate_demo_isolation`)
- [x] **Audit & History Logging** — `query_history` stores SQL & execution metrics (never result rows); `audit_log` stores SHA-256 user and query hashes
- [x] **Local Deployment** — Manual setup or `docker compose up --build`, with optional local Ollama support

## Implemented Frontend Features

- [x] **Landing Page** — Overview and navigation to login/registration
- [x] **Email/Password Auth** — Login and registration (8+ character password enforcement) with JWT `localStorage` persistence
- [x] **Connection Manager** — Test, save, list, select, and delete PostgreSQL/MySQL connections, plus one-click Demo Database launch
- [x] **Schema Browser** — Searchable collapsible tree of tables, columns, data types, and PK/FK indicators
- [x] **Chat Interface & Rate-Limit Countdown** — Prompt input (`Ctrl+Enter`), starter suggestions, and cooldown timer on `429` responses
- [x] **Monaco SQL Editor (`QueryCard`)** — Syntax-highlighted SQL preview, copy button, risk badge, explanation, and execution trigger
- [x] **Dangerous-Query `RiskModal`** — Requires typing `CONFIRM` before executing `dangerous` queries
- [x] **Paginated Results Table** — Search filter, non-tabular DML/DDL affected-row summary, and CSV/JSON export
- [x] **Query History** — View and re-run past queries
- [x] **SQL-to-Chart Visualization** — Interactive Recharts charts (`Bar`, `Line`, `Area`, `Donut`, `Composed`), PNG export (`html2canvas`), and AI chart title/insight

## Planned / Future Enhancements (Not Implemented in Current Code)

- [ ] **RAG Schema Filtering (`pgvector` / Embeddings)** — `pgvector` is listed in `requirements.txt`, but embeddings are not generated or queried; the full cached schema is sent in prompts
- [ ] **Pre-Execution `COUNT(*)` Impact Analysis** — `RiskModal` accepts an optional `affectedRows` prop, but the backend does not run a pre-check `COUNT(*)` query yet
- [ ] **Role-Based Access Enforcement (`VIEWER` / `EDITOR` / `ADMIN`)** — `role` is stored in `users` and JWT payloads, but endpoints do not restrict SQL statement types by role yet
- [ ] **Google OAuth (`next-auth`)** — `next-auth` is in `frontend/package.json` but unused
- [ ] **SQLite Live Execution & Cloud Production Deployment** — Local/Supabase/Docker verified; production Vercel/Railway hosting not finalized
