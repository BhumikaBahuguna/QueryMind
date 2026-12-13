# QueryMind — System Architecture

## Overview

QueryMind uses a layered client–server architecture with strict separation between metadata storage, external user databases, and server-side LLM calls:

1. **Frontend (Next.js 16 + React 19 + TypeScript):**
   - Authentication pages (`/login`, `/register`) backed by `AuthContext` (`localStorage` JWT) and an Axios Bearer interceptor (`frontend/lib/api.ts`).
   - Workspace UI (`/dashboard`): `ConnectionManager`, `SchemaBrowser`, `ChatInput` (with rate-limit countdown), `QueryCard` (Monaco SQL editor), `RiskModal` (typed `CONFIRM` gate for dangerous queries), `ResultsTable` (paginated table with CSV/JSON export), `ChartView` / `ChartInsight` (Recharts + PNG export via `html2canvas`), and `QueryHistory`.
2. **Backend API Server (FastAPI + Uvicorn):**
   - **Middleware:** CORS (`http://localhost:3000` + `FRONTEND_URL`), HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `X-XSS-Protection`, `Referrer-Policy`, `Cache-Control: no-store`), `1 MB` payload size limiter, and `slowapi` per-user/per-IP rate limiting.
   - **Routers:** `auth`, `connections`, `query`, `chart`, `history`, and `demo`.
   - **Services & Utilities:**
     - `utils/security.py` & `utils/encryption.py`: `bcrypt` password hashing, HS256 JWT tokens, and AES-256 Fernet connection string encryption/decryption.
     - `services/schema_service.py`: Tests PostgreSQL/MySQL connections and extracts structural metadata from `information_schema` into `schema_cache` (never reads data rows).
     - `services/ai_service.py`: Formats cached schema metadata + dialect + question into prompts and dispatches to the configured LLM (`gemini`, `ollama`, `openai`, or `grok`), plus `explain_sql()` and `call_llm()` for chart insights.
     - `services/query_service.py`: `sqlglot` syntax validation, comment-aware keyword risk classification (`safe`, `moderate`, `dangerous`), async query execution (`30s` timeout, `500`-row cap), `query_history` logging, and SHA-256 `audit_log` recording.
     - `services/demo_service.py`: Creates isolated `demo_user_{id}` schemas in PostgreSQL and enforces `_validate_demo_isolation()` via `sqlglot` AST inspection before executing demo queries.
3. **Data Layer (Two-Database Principle):**
   - **(A) Metadata DB (PostgreSQL via `asyncpg` pool):** Stores `users`, `user_connections` (encrypted connection strings), `schema_cache` (JSONB table/column definitions), `query_history` (SQL + execution metrics, never result rows), `audit_log` (SHA-256 hashes), and isolated `demo_user_{id}` schemas.
   - **(B) User's External DB (PostgreSQL or MySQL):** Accessed temporarily using connection strings decrypted in memory only during schema refresh or query execution. QueryMind never copies or stores user table rows.

## LLM Provider Architecture

A single `LLM_PROVIDER` environment variable selects the active backend provider (`backend/services/ai_service.py`):
- `gemini` — Google Gemini via `google-genai` SDK (default model: `gemini-2.5-flash-lite`)
- `ollama` — Local Ollama server via `httpx` (default model: `llama3`)
- `openai` — OpenAI via `openai` SDK (default model: `gpt-4o-mini`)
- `grok` — xAI Grok via OpenAI-compatible base URL (`grok-3-mini`)

## Multi-User Isolation

| Scenario | Isolation Mechanism |
|---|---|
| External databases | Separate physical databases per user connection; every query verifies `user_id` ownership of `connection_id`. |
| Demo / sandbox database | Dedicated PostgreSQL schema per user (`demo_user_{id}`), `SET search_path`, and `_validate_demo_isolation()` blocking `public.*`, `pg_*`, and cross-schema queries. |
| Metadata & history | All `user_connections` and `query_history` queries filter by `WHERE user_id = current_user`. |
| LLM calls | Stateless HTTP requests containing schema structure and question only—no cross-user context or table data. |

## Current Scope Notes
- The full cached schema for the selected connection is passed directly in the LLM prompt; `pgvector` embeddings/RAG retrieval, `COUNT(*)` impact pre-checks, and role-based SQL blocking (`VIEWER`/`EDITOR`/`ADMIN`) are not currently implemented.
