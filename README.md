# QueryMind

**AI-Powered SQL Query Generator & Intelligent Database Assistant**

QueryMind enables any user — technical or non-technical — to interact with relational databases using plain English. It generates, validates, explains, and safely executes SQL queries against the user's own connected database.

---

## Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend | Next.js 14 + TypeScript | App Router, SSR, type safety |
| SQL Editor | Monaco Editor | Browser-embedded SQL editor with syntax highlighting |
| Styling | Tailwind CSS | Utility-first CSS framework |
| Backend API | FastAPI (Python) | Async API — auth, validation, execution, rate limiting |
| Rate Limiting | slowapi | 5 queries/5 min per user |
| SQL Parsing | sqlglot | Syntax validation, dialect transpilation |
| PostgreSQL Driver | asyncpg | Async high-performance PostgreSQL client |
| MySQL Driver | aiomysql | Async MySQL client |
| LLM (Cloud) | Gemini 1.5 Flash | Primary LLM — free tier, 1M token context |
| LLM (Local) | Ollama + Llama3 | Local free LLM — zero API cost |
| LLM (Fallback) | OpenAI GPT-4o-mini | Fallback cloud LLM |
| LLM (Fast Cloud) | Grok-3-mini (xAI) | Fast OpenAI-compatible alternative |
| Embeddings | text-embedding-004 | Schema table embeddings for RAG |
| Vector Store | pgvector | Schema embeddings in PostgreSQL |
| Auth | JWT + bcrypt | Email/password authentication |
| Encryption | cryptography (Fernet) | AES-256 connection string encryption |
| Containers | Docker + Docker Compose | Local full-stack deployment |
| Frontend Deploy | Vercel | CDN, automatic Next.js optimization |
| Backend Deploy | Railway | Python + PostgreSQL hosting |

---


## Build Progress

| Phase | Module | Status |
|-------|--------|--------|
| 0 | Project Initialization | ✅ Complete |
| 1 | Frontend Initialization | ✅ Complete |
| 2 | Database Setup (PostgreSQL + pgvector) | ✅ Complete |
| 3 | Authentication (JWT + bcrypt) | ✅ Complete |
| 4 | Database Connection Management | ✅ Complete |
| 5 | AI Service Layer | ✅ Complete |
| 6 | Core Query Flow | ✅ Complete |
| 7 | Rate Limiting & Security Hardening | ✅ Complete |
| 8 | Schema-Per-User Isolation | ✅ Complete |
| 9 | Docker Compose & Local Deployment | ✅ Complete |
| 10 | Frontend Components | ✅ Complete |
| 11 | Tests | ✅ Complete |
| 12 | Deployment (Railway + Vercel) | ⬜ Pending |
| 13 | SQL-to-Chart Visualization | ✅ Complete |
| 13b | Grok LLM Provider | ✅ Complete |

---

## Prerequisites

- **Node.js** v20+ — [nodejs.org](https://nodejs.org)
- **Python** 3.11+ — [python.org](https://python.org)
- **Git** — [git-scm.com](https://git-scm.com)
- **Docker Desktop** — [docker.com](https://docker.com/products/docker-desktop) (for local deployment, Phase 9)

---

## Quick Start

> Setup instructions will be added as each phase is completed.

```powershell
# Clone the repository
git clone https://github.com/your-username/querymind.git
cd querymind

# Copy environment template
copy .env.example .env
# Edit .env and fill in your values
```

---

## Features & Security

- ✅ Rate limiting: 5 queries per 5 minutes per authenticated user
- ✅ API keys stored server-side only — never exposed to browser
- ✅ LLM sees schema structure only — never actual data
- ✅ AES-256 encrypted connection strings at rest
- ✅ PostgreSQL schema-per-user isolation for multi-tenant safety
- ✅ Role-based access: VIEWER / EDITOR / ADMIN
- ✅ Full local deployment via Docker Compose + Ollama
- ✅ SQL-to-Chart Visualization (Bar, Line, Area, Donut, Composed)
- ✅ Multiple LLM providers: Gemini, Ollama, OpenAI, Grok

---

## License

Academic Project — Confidential
