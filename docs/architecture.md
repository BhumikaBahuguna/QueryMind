# QueryMind — Architecture

## Overview

QueryMind is a three-tier architecture:

1. **Tier 1 — Frontend (Next.js 14):** Chat UI, schema browser, Monaco SQL editor, results table, risk modal, query history, rate limit countdown
2. **Tier 2 — Backend API (FastAPI):** JWT auth, rate limiter (slowapi, 5/5min), schema service, prompt builder, sqlglot validator, impact analyzer, execution engine, history service
3. **Tier 2b — AI Service (decoupled):** LLM provider switcher (Gemini/Ollama/OpenAI), prompt template engine, RAG pipeline (pgvector), self-critique loop, JSON response parser
4. **Tier 3 — Data Layer:** QueryMind metadata DB (PostgreSQL + pgvector on Railway), User's external DB (PostgreSQL/MySQL via encrypted connection string), Local DB with schema-per-user isolation

## Two-Database Principle

QueryMind operates two completely separate databases:
- **(A) Metadata DB** — stores encrypted credentials, schema cache, query history
- **(B) User's Database** — the user's own PostgreSQL/MySQL that QueryMind connects to for query execution

QueryMind NEVER copies or persists data from (B). The LLM sees only schema structure from (B), never data.

## LLM Provider Architecture

The AI service layer is provider-agnostic. A single `LLM_PROVIDER` environment variable switches between:
- `gemini` — Google Gemini 1.5 Flash (cloud, default)
- `ollama` — Ollama + Llama3 (local, free)
- `openai` — OpenAI GPT-4o-mini (fallback)

No code changes required to switch providers.

## Multi-User Isolation

| Scenario | Isolation Mechanism |
|----------|-------------------|
| External databases | Inherent — each user's connection string points to a separate physical database |
| Demo/sandbox database | PostgreSQL schema-per-user: `CREATE SCHEMA user_{id}` |
| Query history & session data | All rows tagged with `user_id`, all queries include `WHERE user_id = current_user` |
| LLM calls | Stateless HTTP requests — no cross-user context leakage |

---

*This document is updated as architectural decisions are made throughout development.*
