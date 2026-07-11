<div align="center">

# ⚡ QueryMind

### AI-Powered SQL Query Generator & Intelligent Database Assistant

*Talk to your database in plain English. Get validated, explained, safe SQL instantly.*

[![Next.js](https://img.shields.io/badge/Next.js_14-black?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)](https://postgresql.org)
[![Gemini](https://img.shields.io/badge/Gemini_1.5_Flash-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-00d4aa?style=for-the-badge)](LICENSE)

<br/>

> **QueryMind** enables any user — technical or non-technical — to interact with relational  
> databases using plain English. It generates, validates, explains, and safely executes  
> SQL queries against the user's own connected database.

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
- [Deployment](#-deployment)
- [Project Structure](#-project-structure)
- [License](#-license)

---

## 🤔 What is QueryMind?

Most people who need data cannot write SQL. Most people who can write SQL still make mistakes — a `DELETE` without a `WHERE` clause can wipe an entire table. QueryMind solves both problems.

**For non-technical users:** Type a question in plain English. Get the correct SQL, an explanation of what it does, and a safe way to run it — without knowing a single SQL keyword.

**For technical users:** Get instant, validated, optimized SQL with impact analysis before any destructive operation runs.

**For everyone:** Connect your own PostgreSQL or MySQL database. QueryMind reads your schema and generates SQL that references your real tables and columns — not hallucinated ones.

---

## ✨ Key Features

### 🧠 AI-Powered Query Generation
- Converts natural language to validated SQL using **Gemini 1.5 Flash**
- **Schema-aware prompting** — LLM sees your real table/column names, never actual data
- **Multiple alternatives** when intent is ambiguous (e.g. "show top employees" → by salary? by experience?)
- **Self-critique loop** for complex JOIN queries — catches errors before you see them
- **Retrieval-Augmented Generation (RAG)** for large schemas — only relevant tables injected into prompt

### 🔍 Query Understanding
- **Clause-by-clause explanation** in plain English before execution
- **Tables involved** highlighted in schema browser
- **Complexity rating** — SIMPLE / MODERATE / COMPLEX
- **Reverse SQL** — paste any existing SQL and get a plain-English explanation

### 🛡️ Safety First
- **Impact analysis** — runs `COUNT(*)` before any DELETE or UPDATE, shows exact rows affected
- **Risk classification** — LOW / MEDIUM / HIGH / CRITICAL with color-coded badges
- **Typed confirmation** — HIGH and CRITICAL operations require typing `CONFIRM` to proceed
- **Role-based access** — VIEWER (SELECT only) · EDITOR (SELECT + INSERT + UPDATE) · ADMIN (all)

### 📊 SQL-to-Chart Visualization
- Auto-generates charts from SELECT results using **Recharts**
- Intelligently selects chart type based on data shape:
  - **Bar** — categorical vs numeric
  - **Line / Area** — sequential/time-series data
  - **Donut** — proportional data with few categories
  - **Composed** — multiple numeric series (bars + line overlay)
- Custom QueryMind dark theme — electric teal accent, not default Recharts colors
- **Download chart as PNG** with one click
- AI-generated chart title and data insight via Gemini

### 🔗 Multi-Database Support
- Connect **any** PostgreSQL or MySQL database via encrypted connection string
- Schema auto-extracted from `information_schema` on first connection
- Multiple saved connections per user — switch instantly
- Schema refresh on demand

### 📜 Query History
- Persistent history of all executed queries per user
- Re-run any past query with one click
- Search and filter history by connection

---

## 🔒 Security Architecture

QueryMind was built with security as a first-class concern, not an afterthought.

| Security Layer | Implementation |
|---|---|
| **Rate limiting** | 5 queries / 5 minutes per authenticated user (keyed by JWT `user_id`, not IP) |
| **API key protection** | LLM API keys stored in server environment variables only — browser never contacts LLM API directly |
| **Schema-only LLM exposure** | LLM receives DDL structure only — never actual data rows, never connection credentials |
| **Connection encryption** | AES-256 (Fernet) encryption at rest — plaintext decrypted in memory only, never written to disk |
| **SQL injection prevention** | User input never concatenated into SQL — LLM output validated by sqlglot, executed via parameterized queries |
| **Prompt injection defense** | User input sanitized and wrapped in explicit `[USER]` tags, separated from system instructions |
| **Multi-user isolation** | All DB lookups scoped by `user_id` — users cannot access each other's connections or history |
| **Schema-per-user (demo DB)** | Each user gets a dedicated PostgreSQL schema — `user_42.employees` is invisible to all other users |
| **Password storage** | bcrypt with cost factor 12 — plaintext passwords never stored or logged |
| **Query sandboxing** | 30-second execution timeout · 1,000 row cap · read-only mode by default |
| **Audit logging** | Every executed query logged with user hash, timestamp, query hash, rows affected |

---

## 🛠️ Tech Stack

### Frontend
| Technology | Purpose |
|---|---|
| **Next.js 14 + TypeScript** | App Router, SSR, full type safety across the codebase |
| **Tailwind CSS** | Utility-first styling — custom QueryMind dark theme |
| **Monaco Editor** | Browser-embedded VS Code-quality SQL editor with syntax highlighting |
| **Recharts** | Interactive chart rendering for SQL-to-Chart visualization |
| **Lucide React** | Icon system |

### Backend
| Technology | Purpose |
|---|---|
| **FastAPI (Python)** | Async API server — handles auth, validation, rate limiting, execution |
| **asyncpg** | High-performance async PostgreSQL client |
| **aiomysql** | Async MySQL client |
| **sqlglot** | SQL syntax validation, dialect transpilation, hallucination detection |
| **slowapi** | Rate limiting middleware — 5 queries/5 min per JWT user |
| **cryptography (Fernet)** | AES-256 encryption for connection strings at rest |
| **python-jose + bcrypt** | JWT token management and hashing |

### AI / ML
| Technology | Purpose |
|---|---|
| **Gemini 1.5 Flash** | Primary LLM — free tier, 1M token context window, fast |
| **text-embedding-004** | Schema table embeddings for RAG retrieval pipeline |
| **pgvector** | Vector similarity search — finds relevant tables for large schemas |
| **Ollama + Llama3 8B** | Local LLM — zero API cost, data never leaves your machine |
| **OpenAI GPT-4o-mini** | Fallback cloud LLM — highest SQL accuracy |
| **Grok-3-mini (xAI)** | Fast OpenAI-compatible alternative provider |

### Infrastructure
| Technology | Purpose |
|---|---|
| **PostgreSQL** | QueryMind metadata DB — users, connections, schema cache, history |
| **pgvector extension** | Vector storage for schema embeddings (same PostgreSQL instance) |
| **Docker + Docker Compose** | Local full-stack deployment — one command to start everything |
| **JWT (NextAuth.js)** | Authentication — 15-minute access tokens + 7-day refresh tokens |

---

## 🏗️ System Architecture
┌─────────────────────────────────────────────────────────────┐
│                    User's Browser                           │
│         Next.js 14 — Chat UI, Schema Browser,               │
│         Monaco SQL Editor, Recharts Visualization           │
└──────────────────────────┬──────────────────────────────────┘
│ HTTPS (JWT authenticated)
┌──────────────────────────▼──────────────────────────────────┐
│                  FastAPI Backend (Railway)                   │
│                                                             │
│  ┌─────────────┐  ┌──────────────┐  ┌───────────────────┐  │
│  │  Auth +     │  │  AI Service  │  │  Query Engine     │  │
│  │  Rate Limit │  │  (Gemini /   │  │  sqlglot +        │  │
│  │  5/5min JWT │  │  Ollama /    │  │  Impact Analyzer  │  │
│  └─────────────┘  │  OpenAI /    │  │  + Execution      │  │
│                   │  Grok)       │  └───────────────────┘  │
│                   └──────────────┘                          │
└────────┬──────────────────────────────────────┬────────────┘
│                                      │
▼                                      ▼
┌─────────────────────┐              ┌──────────────────────┐
│  QueryMind Meta DB  │              │  User's Own Database │
│  (Railway PostgreSQL│              │  (PostgreSQL / MySQL │
│  + pgvector)        │              │  hosted anywhere)    │
│                     │              │                      │
│  • User accounts    │              │  • Their actual data │
│  • Encrypted conn   │              │  • QueryMind never   │
│    strings          │              │    copies this data  │
│  • Schema cache     │              │  • Temporary conn    │
│  • Query history    │              │    only at exec time │
│  • Vector embeddings│              └──────────────────────┘
└─────────────────────┘

---

## ⚙️ How It Works
User types: "show all employees earning above 50,000"
│
▼

JWT auth check + rate limit check (5/5min per user)
│
▼
Schema retrieved from cache → RAG selects relevant tables
│
▼
Prompt built: system instructions + schema DDL + few-shot examples + user prompt
│
▼
Gemini API → returns structured JSON: {queries, explanation, tables_used, risk_level}
│
▼
sqlglot validates syntax + cross-checks table/column names against schema cache
│
▼
Permission check: VIEWER / EDITOR / ADMIN role enforced
│
▼
User sees: SQL card + explanation + risk badge + table references
│
▼
User clicks Run → impact analysis (COUNT pre-check for writes) → confirmation if HIGH/CRITICAL
│
▼
FastAPI decrypts connection string in memory → executes parameterized query → returns results
│
▼
Results shown in paginated table → Visualize button if chartable → query saved to history


---

## 🗄️ Supported Databases

| Database | Support | Connection |
|---|---|---|
| **PostgreSQL** | ✅ Full — all query types including DDL | Connection string via asyncpg |
| **MySQL** | ✅ Full — all DML query types | Connection string via aiomysql |
| **SQLite** | ⚠️ Schema-only demo mode | Upload .db file — schema extracted, no live execution |

---

## 🤖 LLM Providers

Switch providers by setting one environment variable — no code changes required.

| Provider | `LLM_PROVIDER` value | Cost | Best for |
|---|---|---|---|
| **Gemini 1.5 Flash** | `gemini` | Free tier | Default — best balance of speed and accuracy |
| **Ollama + Llama3** | `ollama` | Free (local) | Privacy-sensitive use — data never leaves your machine |
| **OpenAI GPT-4o-mini** | `openai` | ~$0.15/1M tokens | Highest SQL accuracy |
| **Grok-3-mini (xAI)** | `grok` | Free tier available | Fast responses for short structured tasks |

---

## 📦 Build Progress

| Phase | Module | Status |
|---|---|---|
| **0** | Project Initialization | ✅ Complete |
| **1** | Frontend Initialization | ✅ Complete |
| **2** | Database Setup (PostgreSQL + pgvector) | ✅ Complete |
| **3** | Authentication (JWT + bcrypt) | ✅ Complete |
| **4** | Database Connection Management | ✅ Complete |
| **5** | AI Service Layer (Gemini + Ollama + RAG) | ✅ Complete |
| **6** | Core Query Flow (generate → validate → execute) | ✅ Complete |
| **7** | Rate Limiting & Security Hardening | ✅ Complete |
| **8** | Schema-Per-User Isolation | ✅ Complete |
| **9** | Docker Compose & Local Deployment | ✅ Complete |
| **10** | Frontend Components | ✅ Complete |
| **11** | Tests (59 backend + 39 frontend) | ✅ Complete |
| **13** | SQL-to-Chart Visualization | ✅ Complete |
| **13b** | Grok LLM Provider | ✅ Complete |
| **12** | Deployment (Railway + Vercel) | ⬜ Pending |

---

## 📋 Prerequisites

Before setting up QueryMind locally, make sure you have:

- **Node.js v20+** — [nodejs.org](https://nodejs.org)
- **Python 3.11+** — [python.org](https://python.org)
- **Git** — [git-scm.com](https://git-scm.com)
- **Docker Desktop** — [docker.com](https://docker.com/products/docker-desktop) *(for local full-stack deployment)*
- **Ollama** *(optional, for local LLM)* — [ollama.com](https://ollama.com)

---

## 🚀 Local Setup

### Option A — Docker Compose (Recommended)

The fastest way to run the full stack locally. One command starts everything.

```bash
# 1. Clone the repository
git clone https://github.com/BhumikaBahuguna/QueryMind.git
cd QueryMind

# 2. Copy the environment template
copy .env.example .env      # Windows
# cp .env.example .env      # Mac/Linux

# 3. Fill in your values in .env (see Environment Variables section)

# 4. (Optional) Start Ollama for local LLM — in a separate terminal
ollama pull llama3
ollama serve

# 5. Start everything
docker compose up --build

# App is now running at:
# Frontend:  http://localhost:3000
# Backend:   http://localhost:8000
# API Docs:  http://localhost:8000/docs
```

### Option B — Manual Setup

**Backend:**
```bash
cd backend
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # Mac/Linux

pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

---

## 🔑 Environment Variables

Copy `.env.example` to `.env` and fill in these values:

```env
# ── Database (QueryMind's own metadata DB) ───────────────────
DATABASE_URL=postgresql://user:password@host:5432/querymind_db

# ── JWT Authentication ────────────────────────────────────────
# Generate with: python -c "import secrets; print(secrets.token_hex(32))"
JWT_SECRET=your-generated-secret-here
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=15

# ── Connection String Encryption (AES-256) ────────────────────
# Generate ONCE with: python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
# ⚠️  NEVER change this after saving connections — existing connections will break
ENCRYPTION_KEY=your-generated-fernet-key-here

# ── LLM Provider ─────────────────────────────────────────────
# Options: gemini | ollama | openai | grok
LLM_PROVIDER=gemini

# Gemini (default — get key from aistudio.google.com)
GEMINI_API_KEY=your-gemini-api-key

# Ollama (local mode — no key needed)
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3

# OpenAI (fallback — optional)
OPENAI_API_KEY=your-openai-api-key

# Grok/xAI (optional — get key from console.x.ai)
XAI_API_KEY=your-xai-api-key

# ── Frontend URL (for CORS) ───────────────────────────────────
FRONTEND_URL=http://localhost:3000
```

**Frontend** (`.env.local` inside `/frontend`):
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-nextauth-secret
```

---

## 📁 Project Structure
```
querymind/
├── frontend/                    # Next.js 14 application
│   ├── app/                     # App Router pages
│   │   ├── page.tsx             # Landing page
│   │   ├── login/               # Login page
│   │   ├── register/            # Registration page
│   │   └── dashboard/           # Main application
│   ├── components/
│   │   ├── ui/                  # Reusable primitives (Button, Badge, Modal, Toast)
│   │   ├── layout/              # Navbar, Sidebar
│   │   ├── chat/                # ChatInput, QueryCard, LoadingSkeleton
│   │   ├── database/            # ConnectionManager, SchemaBrowser
│   │   ├── results/             # ResultsTable, ChartView, ChartInsight
│   │   └── history/             # QueryHistory
│   └── lib/
│       ├── api.ts               # Typed API client
│       └── auth-context.tsx     # JWT auth context
│
├── backend/                     # FastAPI application
│   ├── routers/                 # API route handlers
│   │   ├── auth.py              # Register, login, JWT
│   │   ├── connections.py       # Save, test, schema extract
│   │   ├── query.py             # Generate, execute, impact
│   │   ├── chart.py             # Chart insight endpoint
│   │   └── history.py           # Query history
│   ├── services/                # Business logic
│   │   ├── ai_service.py        # Multi-provider LLM client
│   │   ├── prompt_service.py    # Prompt templates + few-shot examples
│   │   ├── schema_service.py    # Schema extraction + RAG embeddings
│   │   ├── validation_service.py# sqlglot validation
│   │   ├── impact_service.py    # Risk analysis + COUNT pre-check
│   │   └── execution_service.py # Query execution engine
│   ├── utils/
│   │   ├── database.py          # Connection pool + schema isolation
│   │   ├── security.py          # JWT + bcrypt
│   │   └── encryption.py        # AES-256 Fernet
│   └── tests/                   # 59 pytest tests
│
├── docs/                        # Project documentation
│   ├── architecture.md
│   ├── api_reference.md
│   ├── features.md
│   ├── tech_stack.md
│   └── modules/                 # mod1.txt through mod13.txt
│
├── docker-compose.yml           # Local full-stack deployment
├── .env.example                 # Environment variable template
└── README.md
```

---

## 🌐 Deployment

QueryMind is deployed with:
- **Frontend** → [Vercel](https://vercel.com) — automatic Next.js optimization, global CDN
- **Backend + Database** → [Railway](https://railway.app) — Python + PostgreSQL with pgvector

*Deployment guide and live URL will be added after Phase 12 is complete.*

---

## 📜 License
This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

<div align="center">

Built with ⚡ by **Bhumika Bahuguna**  
B.Tech Computer Science & Engineering · Graphic Era Deemed to be University

*QueryMind — Because everyone deserves to talk to their data.*

</div>
