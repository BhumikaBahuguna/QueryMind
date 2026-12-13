# QueryMind — API Reference

All backend API endpoints implemented in `backend/routers/` are documented below.

---

## Base URL

- **Local Development:** `http://localhost:8000`
- **Interactive OpenAPI Docs:** `http://localhost:8000/docs`

## Authentication & Headers

Protected endpoints require an `Authorization: Bearer <access_token>` header.
All API responses include security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Cache-Control: no-store`, etc.), and requests exceeding **1 MB** return `413 Payload Too Large`.

---

## Health Endpoint

### `GET /health`
Returns server health status.
- **Auth Required:** No
- **Response (`200 OK`):**
  ```json
  { "status": "healthy", "service": "QueryMind API" }
  ```

---

## Auth Endpoints (`/api/auth`)

### `POST /api/auth/register`
Creates a new user account (`role` defaults to `VIEWER`, minimum password length `8`) and returns JWT tokens.
- **Auth Required:** No
- **Rate Limit:** `5/minute` per IP
- **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "password": "securepassword",
    "name": "John Doe"
  }
  ```
- **Response (`201 Created`):**
  ```json
  {
    "access_token": "eyJhbG...",
    "refresh_token": "eyJhbG...",
    "token_type": "bearer",
    "user": {
      "id": 1,
      "email": "user@example.com",
      "name": "John Doe",
      "role": "VIEWER"
    }
  }
  ```

### `POST /api/auth/login`
Authenticates a user via `OAuth2PasswordRequestForm` (`username` = email, `password`) and returns JWT tokens.
- **Auth Required:** No
- **Rate Limit:** `10/minute` per IP
- **Response (`200 OK`):** Same structure as `/register`.

### `GET /api/auth/me`
Returns the authenticated user's public profile.
- **Auth Required:** Yes (Bearer token)
- **Response (`200 OK`):** `{ "id": 1, "email": "...", "name": "...", "role": "VIEWER" }`

---

## Connection Endpoints (`/api/connections`)

All endpoints require Bearer JWT authentication and enforce `user_id` ownership.

### `POST /api/connections/test`
Tests a PostgreSQL or MySQL connection string (`5s` timeout) without saving it.
- **Request Body:** `{ "connection_string": "postgresql://..." }`
- **Response (`200 OK`):** `{ "success": true, "message": "...", "dialect": "postgresql" }`

### `POST /api/connections/`
Tests, AES-256 encrypts, saves a connection, and caches its `information_schema` metadata.
- **Request Body:** `{ "name": "Production DB", "connection_string": "postgresql://..." }`
- **Response (`201 Created`):**
  ```json
  {
    "connection": {
      "id": 1,
      "name": "Production DB",
      "dialect": "postgresql",
      "created_at": "2026-..."
    },
    "schema": {
      "tables_cached": 5
    }
  }
  ```

### `GET /api/connections/`
Lists saved connections for the current user (never returns encrypted or plaintext connection strings).
- **Response (`200 OK`):** `[{ "id": 1, "name": "...", "dialect": "postgresql", "created_at": "..." }]`

### `GET /api/connections/{connection_id}/schema`
Returns cached tables and columns (`name`, `type`, `is_pk`, `is_fk`) from `schema_cache`.
- **Response (`200 OK`):** `{ "connection_id": 1, "tables": [...], "table_count": 5 }`

### `POST /api/connections/{connection_id}/refresh`
Decrypts the stored connection string in memory, re-extracts `information_schema`, and refreshes `schema_cache`.
- **Response (`200 OK`):** `{ "connection_id": 1, "tables_cached": 5, "message": "..." }`

### `DELETE /api/connections/{connection_id}`
Deletes associated `query_history`, `schema_cache`, and the `user_connections` record.
- **Response (`200 OK`):** `{ "message": "Connection deleted successfully" }`

---

## Query & Chart Endpoints (`/api/query`)

All endpoints require Bearer JWT authentication.

### `POST /api/query/generate`
Fetches cached schema for `connection_id` and generates SQL via the active LLM (`LLM_PROVIDER`).
- **Rate Limit:** `5/5minutes` per user
- **Request Body:** `{ "question": "Show top 5 employees", "connection_id": 1 }`
- **Response (`200 OK`):** `{ "sql": "...", "explanation": "...", "risk_level": "safe", "suggestions": [...], "provider_used": "gemini" }`

### `POST /api/query/validate`
Validates SQL syntax with `sqlglot` and assesses risk without executing.
- **Request Body:** `{ "sql": "SELECT ...", "dialect": "postgresql" }`
- **Response (`200 OK`):** `{ "valid": true, "errors": [], "parsed_type": "Select", "risk_level": "safe" }`

### `POST /api/query/execute`
Validates SQL with `sqlglot`, decrypts connection string in memory, executes (`30s` timeout, `500`-row cap), and logs to `query_history` and `audit_log`.
- **Rate Limit:** `5/5minutes` per user
- **Request Body:** `{ "sql": "SELECT ...", "connection_id": 1 }`
- **Response (`200 OK`):** `{ "columns": [...], "rows": [...], "row_count": 5, "exec_time_ms": 24, "risk_level": "safe", "history_id": 1 }`

### `POST /api/query/explain`
Generates a plain-English explanation of a SQL query via the active LLM (`gemini`, `ollama`, `openai`, or `grok`).
- **Rate Limit:** `10/5minutes` per user
- **Request Body:** `{ "sql": "SELECT ...", "dialect": "postgresql" }`
- **Response (`200 OK`):** `{ "sql": "...", "explanation": "..." }`

### `POST /api/query/full`
Combined pipeline: generate → `sqlglot` validate → assess risk → optionally execute & log if `auto_execute=true`, valid, and `risk_level == "safe"`.
- **Rate Limit:** `5/5minutes` per user
- **Request Body:** `{ "question": "...", "connection_id": 1, "auto_execute": false }`

### `POST /api/query/chart-insight`
Generates a concise chart title (max 8 words) and one-line insight; falls back gracefully to table name + row count if the LLM call fails.
- **Rate Limit:** `5/5minutes` per user
- **Request Body:** `{ "sql": "...", "columns": ["department", "count"], "row_count": 5 }`
- **Response (`200 OK`):** `{ "title": "...", "insight": "..." }`

---

## History Endpoints (`/api/history`)

All endpoints require Bearer JWT authentication and return SQL metadata only (never result rows).

### `GET /api/history/`
Lists query history for the current user.
- **Query Params:** `limit` (default `50`, `1–200`), `offset` (default `0`), `connection_id` (optional)
- **Response (`200 OK`):**
  ```json
  {
    "history": [
      {
        "id": 1,
        "sql_text": "SELECT ...",
        "row_count": 5,
        "exec_time_ms": 24,
        "risk_level": "safe",
        "connection_name": "Production DB",
        "created_at": "2026-..."
      }
    ],
    "limit": 50,
    "offset": 0
  }
  ```

### `GET /api/history/{history_id}`
Retrieves a single history entry belonging to the current user.

### `DELETE /api/history/{history_id}`
Deletes a history entry belonging to the current user.

---

## Demo Database Endpoints (`/api/demo`)

All endpoints require Bearer JWT authentication and operate inside the user's isolated `demo_user_{id}` PostgreSQL schema.

### `POST /api/demo/setup`
Drops (if existing) and creates an isolated `demo_user_{id}` schema with 4 sample tables (`departments`, `employees`, `projects`, `assignments`).

### `GET /api/demo/schema`
Returns the table/column structure of `demo_user_{id}` (returns `404` if not yet set up).

### `POST /api/demo/query`
Validates SQL with `sqlglot`, enforces cross-schema isolation (`_validate_demo_isolation`), and executes against `demo_user_{id}`.
- **Rate Limit:** `10/5minutes` per user
- **Request Body:** `{ "sql": "SELECT ..." }`

### `POST /api/demo/generate`
Generates SQL from a natural language question using the demo schema, validates with `sqlglot`, assesses risk, and optionally executes if `auto_execute=true`, valid, and `safe`.
- **Rate Limit:** `5/5minutes` per user
- **Request Body:** `{ "question": "...", "auto_execute": true }`

### `DELETE /api/demo/reset`
Drops and recreates the user's `demo_user_{id}` schema with fresh sample data.
