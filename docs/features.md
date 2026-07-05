# QueryMind — Features Checklist

## Core Features

- [ ] Natural Language to SQL — converts plain English into executable SQL (SELECT, INSERT, UPDATE, DELETE, DDL)
- [ ] Multiple Alternatives — 2–3 SQL options when user intent is ambiguous
- [ ] Schema-Aware Generation — reads actual DB schema; LLM only sees structure, never data
- [ ] Query Explanation — clause-by-clause plain English explanation before execution
- [ ] Impact Analysis — COUNT(*) pre-check for DELETE/UPDATE with exact rows and risk level
- [ ] SQL Validation — sqlglot validates syntax and checks table/column names against schema cache
- [ ] Safe Execution — parameterized queries, 30s timeout, 1000 row cap, role-based access
- [ ] Rate Limiting — 5 queries per 5 minutes per user (cost protection, server-side enforced)
- [ ] Multi-Database Support — user-supplied PostgreSQL or MySQL via encrypted connection string
- [ ] Multi-User Isolation — PostgreSQL schema-per-user for demo DB; connection string isolation for external DBs
- [ ] Local Deployment — full stack runs locally via Docker Compose with Ollama for zero-cost LLM
- [ ] Role-Based Access — VIEWER (SELECT only) · EDITOR (SELECT+INSERT+UPDATE) · ADMIN (all)

## Teacher-Mandated Security Requirements

- [ ] Rate limiting — 5 queries per 5 minutes per authenticated user
- [ ] API key hidden from users — all LLM calls server-side only
- [ ] Schema-only LLM access — no data rows ever sent to LLM
- [ ] Local deployment support — Docker Compose + Ollama
- [ ] Multi-user session isolation — PostgreSQL schema-per-user
- [ ] LLM provider flexibility — Gemini / Ollama / OpenAI via env var

## Frontend Features

- [ ] Landing page with project description
- [ ] Email/password login and registration
- [ ] Connection manager — paste/test/save connection strings
- [ ] Schema browser — collapsible tree of tables and columns
- [ ] Chat input with rate-limit countdown timer
- [ ] SQL display via Monaco Editor with syntax highlighting
- [ ] Risk modal for HIGH/CRITICAL operations with typed CONFIRM
- [x] Paginated results table with CSV/JSON export
- [x] Query history with re-run capability
- [x] SQL-to-Chart Visualization (Bar, Line, Area, Donut, Composed)

## Deployment

- [ ] Docker Compose local deployment
- [ ] Vercel frontend deployment
- [ ] Railway backend + database deployment

---

*Features are checked off as they are implemented in each phase.*
