# QueryMind — Technology Stack

Every library used in QueryMind is listed here with the specific reason it was chosen.

## Frontend

| Library | Version | Reason |
|---------|---------|--------|
| Next.js | 14.x | App Router, SSR, TypeScript support, Vercel-optimized deployment |
| TypeScript | 5.x | Type safety across the entire frontend codebase |
| Tailwind CSS | 3.x | Utility-first CSS — fast development, consistent styling, production-grade |
| @monaco-editor/react | - | Browser-embedded VS Code-style SQL editor with syntax highlighting (dynamic import required in Next.js) |
| axios | - | HTTP client for backend API calls with interceptors for JWT token management |
| next-auth | - | Authentication framework (reserved for future Google OAuth integration) |
| lucide-react | - | Modern icon library — lightweight, tree-shakeable SVG icons |
| recharts | - | Interactive SQL-to-chart visualization (Bar, Line, Area, Donut, Composed) |
| html2canvas | - | Client-side PNG export for generated charts |

## Backend

| Library | Version | Reason |
|---------|---------|--------|
| FastAPI | - | Async Python API framework — auto-generated OpenAPI docs, dependency injection |
| uvicorn | - | ASGI server for FastAPI with hot reload support |
| asyncpg | - | High-performance async PostgreSQL driver |
| aiomysql | - | Async MySQL driver — consistent interface with asyncpg |
| sqlglot | - | SQL parser — validates syntax, detects hallucinated table/column names, transpiles dialects |
| slowapi | - | Rate limiting middleware for FastAPI (5 queries/5 min per user) |
| python-jose | - | JWT token encoding/decoding with cryptography backend |
| passlib | - | Password hashing with bcrypt (cost factor 12) |
| cryptography | - | AES-256 Fernet encryption for connection strings at rest |
| python-dotenv | - | Load .env file variables into os.environ |
| psycopg2-binary | - | Synchronous PostgreSQL driver (used for pgvector operations) |
| pgvector | - | Python client for PostgreSQL pgvector extension (schema embeddings) |
| python-multipart | - | Required by FastAPI for form data parsing (OAuth2PasswordRequestForm) |
| aiofiles | - | Async file operations |
| httpx | - | Async HTTP client for Ollama API calls |
| google-genai | - | Official Google Gemini API client |
| openai | - | Official OpenAI API client (used for GPT-4o-mini and Grok-3-mini via base_url) |

## Infrastructure

| Technology | Reason |
|-----------|--------|
| PostgreSQL + pgvector | Metadata DB — stores users, connections, schema cache, query history, and vector embeddings |
| Docker + Docker Compose | Local deployment — single command starts full stack |
| Vercel | Frontend CDN hosting with automatic Next.js optimization |
| Railway | Backend + PostgreSQL hosting with environment variable management |

---

*New libraries are added here as they are introduced in each phase.*
