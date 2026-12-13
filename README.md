<div align="center">

# ⚡ QueryMind

### AI-Powered SQL Query Generator & Intelligent Database Assistant

*Talk to your database in plain English. Get validated, explained, safe SQL instantly.*

[![Next.js](https://img.shields.io/badge/Next.js_16-black?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)](https://postgresql.org)
[![Gemini](https://img.shields.io/badge/Gemini_2.5_Flash_Lite-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-00d4aa?style=for-the-badge)](LICENSE)

<br/>

> **QueryMind** enables any user — technical or non-technical — to interact with relational  
> databases using plain English. It generates, validates, explains, visualizes, and safely  
> executes SQL queries against connected PostgreSQL/MySQL databases or an isolated demo schema.

</div>

---

## 📋 Table of Contents

- [What is QueryMind?](#-what-is-querymind)
- [Key Features](#-key-features)
- [Security Architecture](#-security-architecture)
- [Tech Stack](#-tech-stack)
- [System Architecture](#-system-architecture)
- [How It Works](#-how-it-works)
- [Supported Databases](#-supported-databases)
- [LLM Providers](#-llm-providers)
- [Build Progress](#-build-progress)
- [Prerequisites](#-prerequisites)
- [Local Setup](#-local-setup)
- [Environment Variables](#-environment-variables)
- [Project Structure](#-project-structure)
- [License](#-license)

---

## 🤔 What is QueryMind?

Most people who need data cannot write SQL, and even experienced developers can make costly mistakes (such as running `DELETE` or `UPDATE` without a `WHERE` clause). QueryMind solves both problems:

- **For non-technical users:** Type a question in plain English, review the generated SQL and plain-English explanation, run it safely, and export or chart the results.
- **For technical users:** Inspect dialect-specific SQL in an embedded Monaco editor with syntax validation (`sqlglot`), risk classification, and confirmation gates before destructive queries run.
- **Privacy by design:** QueryMind extracts only structural metadata (`information_schema`)—the LLM sees table names, column names, types, and PK/FK flags, **never** actual table rows or database credentials.

---

## ✨ Key Features

### 🧠 AI-Powered Query Generation
- Converts natural language to SQL using a configurable LLM layer (`LLM_PROVIDER`: **Gemini**, **Ollama**, **OpenAI**, or **Grok**).
- **Schema-aware prompting:** Sends cached table/column structure and target SQL dialect (`postgresql` or `mysql`) to the LLM.
- **Plain-English explanations & suggestions:** Every generated response includes an explanation, risk level (`safe`, `moderate`, `dangerous`), and follow-up suggestions (any `SELECT` suggestion appears as an alternative query tab in `QueryCard`).

### 🛡️ Validation & Safety Controls
- **Syntax validation (`sqlglot`):** Parses and validates SQL syntax and statement types before execution.
- **Risk classification:** Classifies queries as `safe` (`SELECT`), `moderate` (`INSERT`, `UPDATE` with `WHERE`, `CREATE`), or `dangerous` (`DELETE`, `DROP`, `TRUNCATE`, `ALTER TABLE`, `GRANT`, `REVOKE`, `UPDATE` without `WHERE`), even when queries start with SQL comments.
- **Typed confirmation gate (`RiskModal`):** Queries flagged as `dangerous` require typing `CONFIRM` in a modal before execution proceeds.
- **Query sandboxing:** `30`-second execution timeout and `500`-row cap per query.

### 📊 SQL-to-Chart Visualization
- Auto-detects chartable `SELECT` results (at least 1 categorical + 1 numeric column and ≥ 2 rows) using **Recharts**.
- Supports **Bar**, **Line**, **Area**, **Donut**, and **Composed** charts with QueryMind's dark theme.
- **AI chart insights:** Calls `POST /api/query/chart-insight` for a concise chart title and one-line insight (with automatic table-name fallback on error).
- **One-click exports:** Export query results as **CSV** or **JSON**, and export charts as **PNG** via `html2canvas`.

### 🔗 Multi-Database Support & Isolated Demo Mode
- **External databases:** Connect PostgreSQL (`asyncpg`) or MySQL (`aiomysql`) via AES-256 Fernet encrypted connection strings, browse cached schemas in `SchemaBrowser`, and refresh schemas on demand.
- **Isolated Demo Database:** One-click sandboxed PostgreSQL schema per user (`demo_user_{id}`) with 4 sample tables (`departments`, `employees`, `projects`, `assignments`) and AST-level cross-schema isolation (`_validate_demo_isolation`) preventing access to `public.*`, `pg_*` catalogs, or other users' demo schemas.

### 📜 Query History & Audit Trail
- Saves executed query metadata (`sql_text`, `row_count`, `exec_time_ms`, `risk_level`) in `query_history` (never result rows) with search and one-click re-run.
- Logs SHA-256 hashed user IDs and query hashes in `audit_log`.

---

## 🔒 Security Architecture

| Security Layer | Actual Implementation |
|---|---|
| **Rate limiting** | `slowapi` keyed by JWT `user_id` (falls back to IP on auth routes): `5/5minutes` on `/api/query/generate`, `/execute`, `/full`, `/chart-insight`, and `/api/demo/generate`; `10/5minutes` on `/api/query/explain` and `/api/demo/query`; `10/minute` on `/login`; `5/minute` on `/register`. |
| **Server-side API keys** | All LLM keys live in `backend/.env`; the frontend never calls LLM APIs directly. |
| **Schema-only LLM exposure** | Only table/column DDL metadata is included in LLM prompts—never table rows or credentials. |
| **Connection encryption** | AES-256 (`cryptography.fernet`) encryption at rest in `user_connections`; decrypted in memory only during execution or schema refresh. |
| **SQL validation & isolation** | `sqlglot` syntax validation + keyword risk checks; demo queries additionally enforce single-statement AST schema isolation. |
| **Authentication & passwords** | `bcrypt` password hashing (`passlib`) + HS256 JWT access (`15m`) and refresh (`7d`) tokens (`python-jose`). |
| **HTTP & payload hardening** | Security response headers (`nosniff`, `DENY`, `no-store`, etc.), CORS restrictions, and `1 MB` max request size middleware. |
| **Privacy-preserving logs** | `query_history` never stores result rows; `audit_log` stores SHA-256 hashes of `user_id` and SQL text. |

---

## 🛠️ Tech Stack

### Frontend
| Technology | Purpose |
|---|---|
| **Next.js 16 + React 19 + TypeScript** | App Router UI pages (`/`, `/login`, `/register`, `/dashboard`) |
| **Tailwind CSS v4** | Dark-theme styling and responsive layout |
| **Axios** | Typed HTTP client with JWT Bearer request interceptor and `401` redirect |
| **Monaco Editor (`@monaco-editor/react`)** | Read-only SQL display with custom `querymind-dark` syntax highlighting |
| **Recharts + `html2canvas`** | Interactive SQL-to-Chart visualization and 2× PNG export |
| **Lucide React** | Icon library |

### Backend
| Technology | Purpose |
|---|---|
| **FastAPI + Uvicorn** | Async REST API server with OpenAPI docs (`/docs`) |
| **asyncpg / aiomysql** | Async PostgreSQL and MySQL drivers |
| **sqlglot** | SQL parsing, syntax validation, statement-type detection, and demo AST isolation |
| **slowapi** | Per-user / per-IP rate limiting middleware |
| **cryptography (Fernet)** | AES-256 encryption for stored connection strings |
| **python-jose + passlib (`bcrypt`)** | JWT token issuance/verification and password hashing |

### AI / LLM Providers
| Technology | Purpose |
|---|---|
| **Google Gemini (`google-genai`)** | Default provider (`gemini-2.5-flash-lite`) |
| **Ollama (`httpx`)** | Local LLM provider (`llama3` via `http://localhost:11434`) |
| **OpenAI (`openai`)** | Cloud fallback provider (`gpt-4o-mini`) |
| **xAI Grok (`openai` SDK)** | OpenAI-compatible provider (`grok-3-mini` via `https://api.x.ai/v1`) |

### Infrastructure & Testing
| Technology | Purpose |
|---|---|
| **PostgreSQL** | Metadata database (`users`, `user_connections`, `schema_cache`, `query_history`, `audit_log`) + per-user demo schemas (`demo_user_{id}`) |
| **Docker + Docker Compose** | Containerized `backend` + `frontend` local stack |
| **pytest + Jest / Testing Library** | `69` backend tests + `39` frontend component tests |

---

## 🏗️ System Architecture

```text
┌─────────────────────────────────────────────────────────────┐
│                   Frontend (Next.js 16)                     │
│  Auth UI · Connection & Schema Browser · Chat & Monaco SQL  │
│  RiskModal · ResultsTable (CSV/JSON) · Recharts · History   │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTPS / REST JSON + Bearer JWT
┌──────────────────────────────▼──────────────────────────────┐
│                 Backend API Server (FastAPI)                │
│  Middleware: CORS · Security Headers · 1 MB Limit · slowapi │
│                                                             │
│  ┌──────────────┐  ┌──────────────────┐  ┌───────────────┐  │
│  │ Auth &       │  │ Schema & Demo    │  │ AI Service &  │  │
│  │ Encryption   │  │ Managers         │  │ Query Engine  │  │
│  │ (JWT/Fernet) │  │ (info_schema)    │  │ (LLM/sqlglot) │  │
│  └──────────────┘  └──────────────────┘  └───────────────┘  │
└────────┬───────────────────────┬───────────────────────┬────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌───────────────────┐  ┌───────────────────┐  ┌───────────────────┐
│ Metadata DB       │  │ External User DBs │  │ LLM Providers     │
│ (PostgreSQL)      │  │ (PostgreSQL/MySQL)│  │ (Server-Side)     │
│ • users           │  │ • Temporary conn  │  │ • Gemini (default)│
│ • user_connections│  │   at schema/exec  │  │ • Ollama (local)  │
│ • schema_cache    │  │   time only       │  │ • OpenAI          │
│ • query_history   │  │ • No rows stored  │  │ • Grok (xAI)      │
│ • audit_log       │  └───────────────────┘  └───────────────────┘
│ • demo_user_{id}  │
└───────────────────┘
```

---

## ⚙️ How It Works

1. **Authenticate:** User registers or logs in; FastAPI verifies password (`bcrypt`) and returns JWT access/refresh tokens.
2. **Choose Data Source:**
   - *External DB:* User submits a PostgreSQL/MySQL connection string → backend tests it, encrypts it with AES-256 Fernet, saves it in `user_connections`, extracts `information_schema` structure, and caches it in `schema_cache`.
   - *Demo DB:* User clicks **Try Demo Database** → backend creates an isolated `demo_user_{id}` PostgreSQL schema with 4 sample tables.
3. **Ask a Question:** User enters a plain-English question → frontend calls `/api/query/generate` or `/api/demo/generate` with Bearer JWT.
4. **Generate SQL:** Backend checks rate limit (`5/5min`), loads cached schema structure (no data rows), and calls the active LLM provider to return `{ sql, explanation, risk_level, suggestions }`.
5. **Review & Confirm:** Frontend displays `QueryCard` (Monaco Editor, explanation, risk badge). Clicking **Run Query** opens `RiskModal` (requiring typed `CONFIRM`) if `risk_level === "dangerous"`.
6. **Validate & Execute:** Backend validates SQL via `sqlglot` (plus `_validate_demo_isolation` in demo mode), decrypts external connection strings in memory (or sets `search_path` to `demo_user_{id}`), executes with a `30s` timeout and `500`-row cap, and logs metadata/hashes for saved connections.
7. **View & Visualize:** Frontend renders paginated results (CSV/JSON export) and, for chartable `SELECT` outputs, offers interactive Recharts charts with PNG export and AI-generated chart insights.

---

## 🗄️ Supported Databases

| Database | Role | Driver |
|---|---|---|
| **PostgreSQL** | Metadata DB, Demo DB (`demo_user_{id}`), and External User DBs | `asyncpg` |
| **MySQL** | External User DBs (schema extraction & query execution) | `aiomysql` |

---

## 🤖 LLM Providers

Switch providers via `LLM_PROVIDER` in `backend/.env` with no code changes:

| Provider | `LLM_PROVIDER` | Default Model | Notes |
|---|---|---|---|
| **Google Gemini** | `gemini` | `gemini-2.5-flash-lite` | Default cloud provider via `google-genai` |
| **Ollama** | `ollama` | `llama3` | Local execution via `OLLAMA_BASE_URL` |
| **OpenAI** | `openai` | `gpt-4o-mini` | Cloud fallback via `OPENAI_API_KEY` |
| **xAI Grok** | `grok` | `grok-3-mini` | OpenAI-compatible API via `XAI_API_KEY` |

---

## 📦 Build Progress

| Phase | Module | Status |
|---|---|---|
| **0–1** | Project & Frontend Initialization | ✅ Complete |
| **2** | PostgreSQL Metadata Schema & Pool (`asyncpg`) | ✅ Complete |
| **3** | Authentication (`JWT` + `bcrypt`) | ✅ Complete |
| **4** | Encrypted Database Connections & Schema Cache | ✅ Complete |
| **5** | AI Service Layer (`Gemini`, `Ollama`, `OpenAI`) | ✅ Complete |
| **6** | Core Query Flow (`generate` → `validate` → `execute` → `history`) | ✅ Complete |
| **7** | Rate Limiting (`slowapi`) & Security Middleware | ✅ Complete |
| **8** | Schema-Per-User Demo Isolation (`demo_user_{id}`) | ✅ Complete |
| **9** | Docker Compose Local Deployment | ✅ Complete |
| **10** | Full Next.js 16 Dark-Theme Frontend | ✅ Complete |
| **11** | Automated Tests (`69` backend + `39` frontend) | ✅ Complete |
| **13** | SQL-to-Chart Visualization & AI Chart Insights | ✅ Complete |
| **13b** | Grok (xAI) LLM Provider | ✅ Complete |

*Note: `pgvector` schema embeddings/RAG, pre-execution `COUNT(*)` impact analysis, RBAC execution restrictions, and Google OAuth (`next-auth`) are present only as future/reserved scaffolding and are not active in the current release.*

---

## 📋 Prerequisites

- **Python 3.11+**
- **Node.js 20+**
- **PostgreSQL** (local PostgreSQL, Supabase, Neon, or any reachable PostgreSQL instance for the metadata DB)
- **Docker Desktop** *(optional, for container deployment)*
- **Ollama** *(optional, if using `LLM_PROVIDER=ollama`)*

---

## 🚀 Local Setup

### 1. Metadata Database Tables
Before starting the backend against a fresh PostgreSQL database, create the 5 metadata tables once:

```sql
CREATE TABLE IF NOT EXISTS users (
    id            SERIAL PRIMARY KEY,
    email         VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    name          VARCHAR(100),
    role          VARCHAR(20) DEFAULT 'VIEWER',
    created_at    TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_connections (
    id              SERIAL PRIMARY KEY,
    user_id         INTEGER REFERENCES users(id) ON DELETE CASCADE,
    name            VARCHAR(100) NOT NULL,
    dialect         VARCHAR(20) NOT NULL,
    encrypted_conn  TEXT NOT NULL,
    created_at      TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS schema_cache (
    id            SERIAL PRIMARY KEY,
    connection_id INTEGER REFERENCES user_connections(id) ON DELETE CASCADE,
    table_name    VARCHAR(100),
    column_data   JSONB,
    cached_at     TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS query_history (
    id            SERIAL PRIMARY KEY,
    user_id       INTEGER REFERENCES users(id) ON DELETE CASCADE,
    connection_id INTEGER REFERENCES user_connections(id),
    sql_text      TEXT NOT NULL,
    row_count     INTEGER,
    exec_time_ms  INTEGER,
    risk_level    VARCHAR(20),
    created_at    TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_log (
    id            SERIAL PRIMARY KEY,
    user_id_hash  VARCHAR(64) NOT NULL,
    query_hash    VARCHAR(64) NOT NULL,
    rows_affected INTEGER,
    exec_time_ms  INTEGER,
    risk_level    VARCHAR(20),
    created_at    TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_conn_user ON user_connections(user_id);
CREATE INDEX IF NOT EXISTS idx_hist_user ON query_history(user_id);
```

### 2. Run Locally (Manual Setup — Windows PowerShell)

**Backend (port `8000`):**
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

**Frontend (port `3000`):**
```powershell
cd frontend
npm install
npm run dev
```

- Web App: `http://localhost:3000`
- Backend Health: `http://localhost:8000/health`
- Swagger UI: `http://localhost:8000/docs`

### 3. Run via Docker Compose
```powershell
docker compose up --build
```
*(Ensure `backend/.env` exists and `DATABASE_URL` points to an accessible PostgreSQL server.)*

### 4. Run Automated Tests
```powershell
# Backend (69 tests)
.\backend\venv\Scripts\python.exe -m pytest backend\tests -v

# Frontend (39 tests)
cd frontend
npm test
```

---

## 🔑 Environment Variables

Copy `.env.example` to `backend/.env` and configure:

```env
DATABASE_URL=postgresql://user:password@host:5432/querymind_db

JWT_SECRET=your-generated-hex-secret
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=7

ENCRYPTION_KEY=your-generated-fernet-key

LLM_PROVIDER=gemini
GEMINI_API_KEY=your-gemini-api-key
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3
OPENAI_API_KEY=
XAI_API_KEY=

FRONTEND_URL=http://localhost:3000
```

Optionally create `frontend/.env.local` (defaults to `http://localhost:8000` if omitted):
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

---

## 📁 Project Structure

```text
QueryMind/
├── frontend/                        # Next.js 16 + React 19 + TypeScript
│   ├── app/
│   │   ├── page.tsx                 # Landing page
│   │   ├── login/page.tsx           # Login page
│   │   ├── register/page.tsx        # Registration page
│   │   ├── dashboard/page.tsx       # Main workspace (chat, schema, results)
│   │   ├── layout.tsx / providers.tsx / globals.css
│   ├── components/
│   │   ├── chat/                    # ChatInput, ChatMessage, QueryCard, RiskModal
│   │   ├── database/                # ConnectionManager, SchemaBrowser
│   │   ├── history/                 # QueryHistory
│   │   ├── layout/                  # Navbar, Sidebar, MobileNav
│   │   ├── results/                 # ResultsTable, ChartView, ChartInsight
│   │   └── ui/                      # Badge, Button, Modal, Skeleton, Toast, Tooltip
│   ├── lib/
│   │   ├── api.ts                   # Typed Axios API client + JWT interceptors
│   │   └── auth-context.tsx         # Auth state provider (localStorage JWT)
│   └── __tests__/                   # 39 Jest + React Testing Library tests
│
├── backend/                         # FastAPI + Python 3.11
│   ├── main.py                      # App entry point, middleware, router setup
│   ├── routers/
│   │   ├── auth.py                  # /api/auth (register, login, me)
│   │   ├── connections.py           # /api/connections (test, save, list, schema, refresh, delete)
│   │   ├── query.py                 # /api/query (generate, validate, execute, explain, full)
│   │   ├── chart.py                 # /api/query/chart-insight
│   │   ├── history.py               # /api/history (list, get, delete)
│   │   └── demo.py                  # /api/demo (setup, schema, query, generate, reset)
│   ├── services/
│   │   ├── ai_service.py            # Multi-provider LLM layer (Gemini/Ollama/OpenAI/Grok)
│   │   ├── query_service.py         # sqlglot validation, risk, execution, history/audit logs
│   │   ├── schema_service.py        # PostgreSQL/MySQL info_schema extraction & caching
│   │   └── demo_service.py          # Per-user demo schema setup & AST isolation guard
│   ├── utils/
│   │   ├── database.py              # asyncpg pool (2–10 connections)
│   │   ├── encryption.py            # AES-256 Fernet helpers
│   │   ├── rate_limiter.py          # slowapi JWT-keyed rate limiter
│   │   └── security.py              # bcrypt + HS256 JWT helpers
│   └── tests/                       # 69 pytest tests
│
├── docs/                            # Architecture, API reference, stack, features, modules
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 📜 License
This project is licensed under the MIT License — see [LICENSE](LICENSE).

---

<div align="center">

Built with ⚡ by **Bhumika Bahuguna**  
B.Tech Computer Science & Engineering · Graphic Era Deemed to be University

</div>
