# QueryMind — Technology Stack

Every library actively used in QueryMind is listed below alongside its verified role in the repository.

## Frontend (`frontend/package.json`)

| Library | Version | Role |
|---|---|---|
| `next` | `16.2.9` | App Router React framework and pages (`/`, `/login`, `/register`, `/dashboard`) |
| `react` / `react-dom` | `19.2.4` | UI rendering library |
| `typescript` | `^5` | Static type checking across frontend code |
| `tailwindcss` / `@tailwindcss/postcss` | `^4` | Utility-first styling and custom dark theme tokens |
| `@monaco-editor/react` | `^4.7.0` | Lazy-loaded SQL viewer with custom `querymind-dark` theme |
| `axios` | `^1.18.1` | HTTP client with JWT Bearer request interceptor and `401` handling |
| `lucide-react` | `^1.21.0` | Tree-shakeable SVG icons |
| `recharts` | `^3.9.0` | Interactive charts (`Bar`, `Line`, `Area`, `Donut`, `Composed`) |
| `html2canvas` | `^1.4.1` | Client-side 2× PNG chart export |
| `jest` / `@testing-library/react` | `^30.4.2` / `^16.3.2` | Frontend component test suite (`39` passing tests) |

*(Note: `next-auth` is present in `frontend/package.json` as a reserved dependency for future OAuth and is not imported in active code.)*

## Backend (`backend/requirements.txt`)

| Library | Version | Role |
|---|---|---|
| `fastapi` | `0.138.1` | Async REST API framework with OpenAPI docs and dependency injection |
| `uvicorn` | `0.49.0` | ASGI server |
| `asyncpg` | `0.31.0` | Async PostgreSQL connection pool (metadata DB, demo schemas, external PostgreSQL DBs) |
| `aiomysql` | `0.3.2` | Async MySQL driver for external MySQL connections |
| `sqlglot` | `30.12.0` | SQL syntax validation, statement-type detection, and demo schema AST isolation |
| `slowapi` | `0.1.10` | Per-user (JWT) and per-IP rate limiting middleware |
| `python-jose` | `3.5.0` | HS256 JWT encoding and verification |
| `passlib` + `bcrypt` | `1.7.4` / `4.0.1` | Salted bcrypt password hashing |
| `cryptography` | `49.0.0` | AES-256 Fernet symmetric encryption for connection strings at rest |
| `python-dotenv` | `1.2.2` | Loads `.env` environment variables |
| `python-multipart` | `0.0.32` | Form parsing for `OAuth2PasswordRequestForm` (`/api/auth/login`) |
| `email-validator` | `2.3.0` | Email validation for Pydantic `EmailStr` |
| `httpx` | `0.28.1` | Async HTTP client for Ollama API and FastAPI `AsyncClient` tests |
| `google-genai` | `2.10.0` | Official Google Gemini SDK (default model: `gemini-2.5-flash-lite`) |
| `openai` | `2.44.0` | Official OpenAI SDK (used for `gpt-4o-mini` and xAI `grok-3-mini` via `base_url`) |
| `pytest` + `pytest-asyncio` | `9.1.1` / `1.4.0` | Backend automated test suite (`69` passing tests) |

*(Note: `pgvector`, `psycopg2-binary`, `numpy`, and `google-generativeai` appear in `backend/requirements.txt` from initial scaffolding/deprecation migration and are not imported in runtime code.)*

## Infrastructure

| Technology | Role |
|---|---|
| **PostgreSQL** | Metadata database (`users`, `user_connections`, `schema_cache`, `query_history`, `audit_log`) + isolated `demo_user_{id}` schemas (tested with Supabase & local PostgreSQL) |
| **Docker + Docker Compose** | Multi-container local setup (`backend` + `frontend`) |
