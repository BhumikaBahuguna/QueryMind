QueryMind — Complete Project Documentation 

## **QueryMind** 

AI-Powered SQL Query Generator & Intelligent Database Assistant _Complete Project Documentation  —  v2.0 (Teacher Requirements Incorporated)_ 

Stack: Next.js · FastAPI · PostgreSQL · pgvector · Gemini 1.5 Flash · Ollama/Llama3 · sqlglot Version 2.0  |  Academic Project  |  2024–2025 

Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

## **1. Project Overview** 

## **1.1 Project Title** 

QueryMind: An Intelligent SQL Query Generator and Database Assistant powered by Generative AI 

## **1.2 Mission** 

**MISSION** QueryMind enables any user — technical or non-technical — to interact with relational databases using plain English. It generates, explains, validates, and safely executes SQL queries against the user's own connected database, with strict rate limiting, server-side API key management, schema-only LLM data exposure, and complete multi-user session isolation. 

## **1.3 Teacher-Mandated Security Requirements (v2.0 additions)** 

**MANDATORY** These six requirements were specified by the project supervisor and are compulsory features, not optional enhancements. Every item below is implemented in the system. 

|**Requirement**|**Implementation**|
|---|---|
|Rate limiting — 5 queries per<br>5 minutes|slowapi middleware on /api/query/generate keyed by user_id from<br>JWT. HTTP 429 returned with retry-after header. Frontend shows<br>countdown timer.|
|API key hidden from users|Gemini/Ollama API key stored in Railway environment variable only. All<br>LLM calls made server-side from FastAPI. Browser never contacts LLM<br>API. Key restricted to server IP in Google AI Studio.|
|Schema-only LLM access —<br>no data|LLM receives only DDL structure (table names, column names, data<br>types). Never receives SELECT results, row values, or any actual data.<br>Verified at code level — no data path to LLM exists.|
|Local deployment support|docker-compose.yml starts full stack locally. LLM_MODE=local env var<br>switches from Gemini API to Ollama/Llama3 running on the user's own<br>machine. Zero external API cost in local mode.|
|Multi-user session isolation|PostgreSQL schema-per-user for the demo database. User 1's tables<br>at user_1.employees, User 2's at user_2.employees. Same physical<br>DB, zero data bleed between users.|
|LLM provider flexibility|AI service layer supports Gemini 1.5 Flash (cloud, default),<br>Ollama/Llama3 (local, free), and OpenAI GPT-4o-mini (fallback).<br>Switched via LLM_PROVIDER env var — no code changes required.|



## **1.4 Core Capabilities** 

**Capability Description** 

Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

|Natural Language to SQL|Converts plain English into executable SQL — SELECT, INSERT,<br>UPDATE, DELETE, DDL|
|---|---|
|Multiple Alternatives|2–3 SQL options when user intent is ambiguous|
|Schema-Aware Generation|Reads actual DB schema — LLM only sees structure, never data|
|Query Explanation|Clause-by-clause plain English explanation before execution|
|Impact Analysis|COUNT(*) pre-check for DELETE/UPDATE — exact rows, risk level,<br>typed confirmation|
|SQL Validation|sqlglot validates syntax and checks table/column names against<br>schema cache|
|Safe Execution|Parameterized queries, 30s timeout, 1000 row cap, role-based access|
|Rate Limiting|5 queries per 5 minutes per user — cost protection enforced<br>server-side|
|Multi-Database Support|User-supplied PostgreSQL or MySQL via encrypted connection string|
|Multi-User Isolation|PostgreSQL schema-per-user for demo DB; connection string isolation<br>for external DBs|
|Local Deployment|Full stack runs locally via Docker Compose with Ollama for zero-cost<br>LLM|
|Role-Based Access|VIEWER (SELECT only) · EDITOR (SELECT+INSERT+UPDATE) ·<br>ADMIN (all)|



Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

## **2. Problem Statement** 

## **2.1 Background** 

Relational databases store the core data of virtually every organization. Accessing that data requires SQL, which demands training most users lack. This creates bottlenecks, errors, and safety risks. QueryMind solves all three. 

## **2.2 The Five Problem Dimensions** 

- **Accessibility gap: Non-technical users cannot write SQL and depend on engineering teams, creating delays.** 

- **Error-proneness: Even developers write queries with logic errors or missing WHERE clauses on destructive operations.** 

- **Safety risks: DELETE without WHERE affects entire tables with no warning or preview.** 

- **Productivity bottleneck: Data requests routed through engineering teams introduce unnecessary wait time.** 

- **Comprehension barrier: Users receiving SQL from others cannot verify whether it is safe to run.** 

## **2.3 Limitations of Existing Solutions** 

|**Approach**|**Tool Example**|**Limitation**|
|---|---|---|
|Manual SQL writing|DBeaver, psql|Requires training; inaccessible to<br>non-technical users|
|GUI query builders|phpMyAdmin|Still requires schema knowledge; no<br>natural language|
|BI tools|Tableau, Power BI|Pre-built dashboards only; no ad-hoc<br>queries; expensive|
|Basic chatbot SQL|Early NL2SQL|No schema grounding; hallucinated<br>SQL; no validation|
|IDE copilots|GitHub Copilot|Developer-only context; not accessible<br>to business users|



Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

## **3. System Architecture** 

## **3.1 Architecture Tiers** 

|**Tier**|**Components**|
|---|---|
|Tier 1 — Frontend (Next.js)|Chat UI, schema browser, Monaco SQL editor, results table, risk<br>modal, query history, rate limit countdown|
|Tier 2 — Backend API<br>(FastAPI)|JWT auth, rate limiter (slowapi, 5/5min), schema service, prompt<br>builder, sqlglot validator, impact analyzer, execution engine, history<br>service|
|Tier 2b — AI Service<br>(decoupled)|LLM provider switcher (Gemini/Ollama/OpenAI), prompt template<br>engine, RAG pipeline (pgvector), self-critique loop, JSON response<br>parser|
|Tier 3 — Data Layer|QueryMind metadata DB (PostgreSQL + pgvector on Railway), User's<br>external DB (PostgreSQL/MySQL via connection string), Local DB with<br>schema-per-user isolation|



## **3.2 LLM Provider Architecture** 

**KEY DESIGN** The AI service layer is provider-agnostic. A single environment variable (LLM_PROVIDER) switches between Gemini 1.5 Flash (cloud), Ollama/Llama3 (local, free), and OpenAI GPT-4o-mini (fallback). No code changes required to switch providers. 

|**LLM_PROVIDER value**|**Provider used**|
|---|---|
|gemini (default)|Google Gemini 1.5 Flash|
|ollama|Ollama + Llama3 (local)|
|openai|OpenAI GPT-4o-mini|



## **3.3 Two-Database Principle** 

**KEY DESIGN** QueryMind operates two completely separate databases: (A) its own metadata DB storing encrypted credentials, schema cache, and history — and (B) the user's own external database. QueryMind NEVER copies or persists data from (B). The LLM sees only schema from (B), never data. 

## **3.4 Multi-User Session Isolation** 

Isolation is enforced at three levels depending on which database scenario applies: 

Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

|**Scenario**|**Isolation Mechanism**|
|---|---|
|Users connecting their own<br>external databases|Inherent isolation — each user's connection string points to a<br>completely separate physical database. No shared data is possible.|
|Users using the QueryMind<br>demo/sandbox database|PostgreSQL schema-per-user: CREATE SCHEMA user_{id}. User 1's<br>tables live at user_1.employees. User 2 cannot see or modify<br>user_1.employees. Same physical DB, zero cost per user.|
|Query history and session<br>data|All rows tagged with user_id. All API queries include AND user_id =<br>current_user. Cross-user access is structurally impossible.|
|LLM calls|Each call is a stateless HTTP request. No user's schema or prompt<br>appears in any other user's LLM context.|



Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

## **4. Teacher-Mandated Security Features — Detailed Implementation** 

## **4.1 Rate Limiting — 5 Queries per 5 Minutes** 

This is the primary cost-protection mechanism. It prevents any single user from exhausting the Gemini API free tier quota through rapid automated requests. 

- Limit: 5 queries per 5-minute sliding window per authenticated user (not per IP — switching networks does not reset the limit). 

- Enforcement: slowapi middleware on the /api/query/generate endpoint, keyed by user_id extracted from the JWT token. 

- Response on limit exceeded: HTTP 429 with JSON body: {error: 'Rate limit exceeded', retry_after_seconds: N, message: 'You can send 5 queries every 5 minutes.'}. 

- Frontend behavior: When 429 is received, the Send button is disabled and a countdown timer shows seconds until the next query is allowed. 

- Admin exemption: Users with ADMIN role have a higher limit of 20 queries per 5 minutes to support project demonstrations. 

## **4.2 API Key Security** 

- The LLM API key (Gemini or OpenAI) is stored exclusively in the Railway server environment variable store. 

- The key is never present in any frontend code, never committed to Git, never returned in any API response, and never written to any log file. 

- All LLM API calls are made from FastAPI. The user's browser never contacts the LLM provider directly. 

- The API key is additionally restricted in Google AI Studio to accept requests only from the Railway server's IP address. Even if someone discovered the key value, they could not use it from any other machine. 

- In local deployment mode (Ollama), no external API key is required at all — the LLM runs on the user's own machine. 

## **4.3 Schema-Only LLM Exposure — Data Never Sent to LLM** 

This is verified at the code level — there is no code path by which actual data rows reach the LLM. The following table documents exactly what the LLM receives and does not receive: 

|**LLM Receives**|**LLM NEVER Receives**|
|---|---|
|Table names (from schema<br>cache)|Actual data rows from any query result|



Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

|Column names and data<br>types (from schema cache)|Values in any column of any table|
|---|---|
|Foreign key and primary key<br>information|Connection strings or database credentials|
|The user's sanitized natural<br>language prompt|User identity, email, or account information|
|3–5 few-shot example<br>question→SQL pairs|Query results from previously executed queries|
|System instructions for<br>output format|Any information about other users' schemas or data|



The result summary feature uses only the SQL text and column names — not data values — when generating the plain-English summary. Specifically: the LLM is told '34 rows were returned with columns: emp_name, salary, dept'. It is never told 'John Smith, 75000, Sales'. 

## **4.4 Multi-User Session Isolation — PostgreSQL Schema-Per-User** 

For the QueryMind demo database (the database hosted by QueryMind itself), user isolation is implemented using PostgreSQL schemas (namespaces). This provides complete data isolation at zero additional infrastructure cost. 

- When a user registers, a dedicated PostgreSQL schema is created: CREATE SCHEMA IF NOT EXISTS user_{user_id}; 

- All demo database tables for that user are created within their schema: user_42.employees, user_42.orders, etc. 

- The connection's search_path is set on every query: SET search_path TO user_{user_id}, public; 

- User 1 running SELECT * FROM employees sees only user_1.employees. User 2 sees only user_2.employees. Neither can access the other's schema. 

- This requires no separate database instance, no separate server, and adds zero cost per user. 

- For external databases connected via connection strings, isolation is inherent — each user's connection string points to a completely separate physical database that QueryMind does not host. 

Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

## **5. Module Descriptions** 

## **Module 1 — User Prompt Processing** 

**PURPOSE** Accept, sanitize, rate-check, classify, and prepare the user's natural language input for downstream processing. 

- Input acceptance: Receive free-form English text up to 500 characters from the chat interface. 

- Rate limit check: Before any other processing, verify the user has not exceeded 5 queries in the last 5 minutes. If exceeded, return HTTP 429 immediately — no LLM call is made. 

- Sanitization: Strip prompt-injection patterns: 'ignore previous instructions', 'you are now', 'system prompt', 'jailbreak', 'forget instructions'. 

- Intent classification: Classify as READ / WRITE / ADMIN / AMBIGUOUS using a rule-based classifier before LLM call. ADMIN intents rejected immediately for non-ADMIN users. 

- Ambiguity detection: Flag ambiguous prompts and request 2–3 alternatives from the LLM. 

- Context carryover: Last 5 prompts and their SQL stored in session context for follow-up queries. 

## **Module 2 — Database Schema Understanding** 

**PURPOSE** Read, cache, and index the connected database schema — providing only structural context to the LLM, never data. 

- Schema extraction: On first connection, query information_schema for table names, column names, data types, primary keys, and foreign keys. 

- Data never extracted: Only structural DDL is read. No SELECT on user data is performed during schema extraction. 

- Schema caching: Stored in QueryMind's metadata DB tagged by user_id and connection_id. 

- Vector embedding: Each table description embedded with text-embedding-004 and stored in pgvector for RAG retrieval. 

- RAG retrieval: For schemas with 15+ tables, top 5 most relevant tables retrieved by cosine similarity at query time. 

## **Module 3 — AI-Based Query Generation** 

**PURPOSE** Use a Large Language Model with schema-grounded, few-shot prompts to generate accurate SQL. LLM sees only schema structure — never data. 

- Provider selection: LLM_PROVIDER env var selects Gemini 1.5 Flash (default), Ollama/Llama3 (local), or OpenAI GPT-4o-mini (fallback). 

- Prompt construction: System instructions + schema DDL + 3–5 few-shot examples + sanitized user prompt. 

Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

- Chain-of-thought: LLM instructed to identify tables → join conditions → filters → write SQL. 

- Structured JSON output: Response must be valid JSON with keys: queries, explanation, tables_used, is_ambiguous. 

- Self-critique loop: Second LLM call reviews complex queries (JOINs, aggregations) and rewrites if errors found. 

- Dialect awareness: System prompt specifies PostgreSQL or MySQL syntax based on connected database type. 

## **Module 4 — Query Explanation Engine** 

**PURPOSE** Translate generated SQL back into plain English so users understand what will execute before they run it. 

- Clause-by-clause: Each SQL clause explained in a separate sentence (SELECT, FROM, JOIN, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT). 

- Tables-involved: Frontend highlights referenced tables in the schema browser. 

- Complexity rating: SIMPLE / MODERATE / COMPLEX based on JOINs, subqueries, and aggregations. 

- Reverse SQL: Users can paste any existing SQL to receive a plain-English explanation without executing. 

## **Module 5 — Query Impact Analyzer** 

**PURPOSE** Before any write operation executes, predict exact impact and require explicit confirmation for risky operations. 

- Row count pre-check: For DELETE/UPDATE, run SELECT COUNT(*) with the same WHERE conditions. Return exact row count. 

- Risk classification: LOW (<10 rows) · MEDIUM (10–100) · HIGH (100–1,000) · CRITICAL (>1,000 or no WHERE clause). 

- Typed confirmation: HIGH and CRITICAL operations require the user to type CONFIRM before Run is enabled. 

- DDL always CRITICAL: DROP, TRUNCATE, ALTER always CRITICAL regardless of row count. 

## **Module 6 — Query Validation and Optimization** 

**PURPOSE** Independently verify SQL correctness using sqlglot — separate from and after the LLM — as a deterministic safety net. 

- Syntax validation: sqlglot.parse_one() with target dialect. Parse failures returned as errors before execution. 

- Hallucination detection: Cross-reference all table and column names against schema cache. Flag non-existent entities. 

Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

- Optimization hints: Detect SELECT *, non-indexed WHERE columns, and unnecessary subqueries. 

## **Module 7 — User Selection and Execution** 

**PURPOSE** Present validated SQL options, accept confirmed selection, execute safely, return results, save to history. 

- Query display: Syntax-highlighted SQL cards with label, explanation, risk badge, and tables used. 

- Execution: Decrypt connection string in memory → open asyncpg/aiomysql connection (30s timeout) → execute parameterized query → fetch ≤1,000 rows → close connection immediately → discard decrypted string. 

- Results: Paginated table, type-aware formatting, CSV/JSON export. 

- Result summary: Lightweight LLM call generates one-sentence summary using SQL text and column names only (never data values). 

- History: Query text, timestamp, row count, exec time saved. Result rows never saved. 

Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

## **6. Database Support** 

## **6.1 Supported Databases** 

|**Database**|**Support Level**|
|---|---|
|PostgreSQL|Primary — full support via asyncpg. All query types. pgvector extension<br>used on QueryMind's own metadata DB.|
|MySQL|Secondary — full support via aiomysql. All DML. sqlglot handles dialect<br>differences.|
|SQLite|Demo/schema-only — user uploads .db file. Schema extracted for<br>query generation only. No live execution. File deleted after extraction.|



## **6.2 Connection String Format** 

- PostgreSQL:  postgresql://username:password@host:5432/database_name 

- MySQL:  mysql://username:password@host:3306/database_name 

Connection string lifecycle: Receive → parse → test connection (5s timeout) → encrypt with AES-256 → store ciphertext → extract schema → close. Decrypted string exists in RAM only during steps 3 and 5. 

## **6.3 What QueryMind Stores vs. Never Stores** 

|**Data**|**Stored?**|**Notes**|
|---|---|---|
|Encrypted connection<br>string|Yes|AES-256 ciphertext only. Encryption<br>key in environment variable.|
|User account|Yes|Email and bcrypt-hashed password.<br>Never plain text.|
|Database schema<br>structure|Yes (cached)|Table/column names and types only.<br>No data values ever.|
|Query text (SQL)|Yes (history)|For user reference and re-run<br>functionality.|
|Query result rows|Never|Shown in browser, discarded from<br>server memory immediately.|
|Actual data from<br>user's database|Never|QueryMind never copies, caches, or<br>stores user database data.|
|Plain-text connection<br>string|Never|Decrypted in memory only, never<br>written anywhere.|



Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

## **7. GenAI Integration Strategy** 

## **7.1 LLM Provider Decision** 

|**Provider**|**Mode**|
|---|---|
|Gemini 1.5 Flash|Cloud|
|Ollama + Llama3 8B|Local|
|OpenAI GPT-4o-mini|Cloud|



The AI service layer is designed around a provider interface. Switching providers requires only changing the LLM_PROVIDER environment variable — no code changes, no redeployment of logic. 

## **7.2 Prompt Engineering Techniques** 

|**Technique**|**Implementation**|
|---|---|
|Schema grounding|Actual database DDL injected into system prompt. LLM uses only real<br>table/column names.|
|Few-shot prompting|3–5 example (NL → SQL) pairs specific to the connected schema<br>included in every prompt.|
|Chain-of-thought (CoT)|Prompt instructs: identify tables → join conditions → filters → write<br>SQL. Step-by-step before output.|
|RAG|For 15+ table schemas, table embeddings in pgvector. Top 5 tables<br>retrieved by cosine similarity at query time.|
|Structured JSON output|LLM instructed to return only valid JSON. No markdown, no preamble.<br>Parsed and validated before use.|
|Self-critique loop|Second LLM call reviews complex queries and rewrites. Applied to<br>JOINs and aggregations only (+~1s).|
|Prompt injection defense|User input wrapped in [USER] tags. Injection phrases filtered before<br>prompt construction.|



Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

## **8. Security Architecture** 

|**Security Layer**|**Implementation**|
|---|---|
|Rate limiting|5 queries per 5-minute window per user (user_id from JWT). HTTP 429<br>on exceed. Admin users: 20/5min.|
|API key protection|Server environment variable only. Browser never contacts LLM API.<br>Key IP-restricted in provider console.|
|LLM data exposure|LLM receives schema structure only. No data values, no connection<br>strings, no user identity.|
|Authentication|JWT: 15-minute access token + 7-day refresh. Google OAuth2<br>available via NextAuth.js.|
|Authorization|VIEWER (SELECT only) · EDITOR (SELECT+INSERT+UPDATE) ·<br>ADMIN (all). Enforced server-side.|
|Connection string encryption|AES-256 (Fernet). Key in server env var. Ciphertext stored. Decryption<br>in memory only.|
|SQL injection prevention|User input never in SQL. LLM output treated as untrusted text. sqlglot<br>validates. asyncpg parameterized.|
|Prompt injection defense|User input sanitized and wrapped in explicit tags. LLM output validated<br>as SQL before any execution.|
|Query sandboxing|30-second timeout. 1,000 row cap. Read-only mode default. Writes<br>require explicit role and confirmation.|
|Multi-user isolation|All DB lookups include WHERE user_id = current_user. PostgreSQL<br>schema-per-user for demo DB.|
|Password storage|bcrypt with cost factor 12. Plain text never stored or logged.|
|Audit logging|user_id hash, timestamp, query_hash, rows_affected, exec_time<br>logged. Result data never logged.|



Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

## **9. Technology Stack** 

|**Layer**|**Technology**|**Role in QueryMind**|
|---|---|---|
|Frontend|Next.js 14 + TypeScript|App Router, SSR, type safety across<br>the entire frontend|
|SQL editor|Monaco Editor|VS Code-equivalent SQL editor with<br>syntax highlighting|
|Styling|Tailwind CSS|Utility-first styling — fast, consistent,<br>production-grade|
|Backend API|FastAPI (Python)|Async API server — handles auth,<br>validation, execution, rate limiting|
|Rate limiting|slowapi|5/5min per user on /api/query/generate<br>endpoint|
|SQL parsing|sqlglot|Validates SQL, detects hallucinated<br>names, transpiles dialects|
|PostgreSQL driver|asyncpg|Async high-performance PostgreSQL<br>client|
|MySQL driver|aiomysql|Async MySQL client — consistent<br>interface with asyncpg|
|LLM — cloud|Gemini 1.5 Flash|Primary LLM — free tier, 1M token<br>context, fast|
|LLM — local|Ollama + Llama3 8B|Local free LLM — zero API cost, data<br>stays on-machine|
|LLM — fallback|OpenAI GPT-4o-mini|Fallback cloud LLM — highest SQL<br>accuracy|
|Embeddings|text-embedding-004 (Google)|Schema table embeddings for RAG<br>pipeline|
|Vector store|pgvector (PostgreSQL)|Schema embeddings — no extra<br>infrastructure|
|Auth|NextAuth.js|JWT + Google OAuth — fast setup,<br>professional demo|
|Encryption|cryptography (Fernet)|AES-256 connection string encryption<br>at rest|
|Containerization|Docker + Docker Compose|Local deployment — single command<br>to start full stack|
|Frontend deployment|Vercel|CDN, automatic Next.js optimization,<br>free tier|
|Backend deployment|Railway|Python + PostgreSQL support, env var<br>management, free tier|



Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

## **10. Capabilities and Limitations** 

## **10.1 Capabilities** 

|**Capability**|**Detail**|
|---|---|
|Database types|PostgreSQL (full), MySQL (full), SQLite (schema demo only)|
|Query types|SELECT, INSERT, UPDATE, DELETE. DDL with ADMIN role +<br>CONFIRM typed confirmation.|
|LLM providers|Gemini 1.5 Flash (cloud), Ollama/Llama3 (local, free), OpenAI<br>GPT-4o-mini (fallback)|
|Deployment modes|Cloud (Vercel + Railway) or fully local (Docker Compose + Ollama)|
|Rate limiting|5 queries per 5 minutes per user — enforced server-side via JWT<br>user_id|
|Schema size|Up to 15 tables: full injection. 15+ tables: RAG top-5 retrieval.|
|Multi-user isolation|Schema-per-user for demo DB; connection string isolation for external<br>DBs|
|Result export|CSV and JSON download for any SELECT result|
|Query history|Persistent, searchable, re-runnable per user|



## **10.2 Known Limitations** 

|**Limitation**|**Detail and Mitigation**|
|---|---|
|LLM hallucination|LLM may reference non-existent columns on unfamiliar schemas.<br>Mitigated by sqlglot table/column existence validation against schema<br>cache.|
|No stored procedures|Cannot generate or call stored procedures, triggers, or user-defined<br>functions.|
|No NoSQL support|MongoDB, Redis, Cassandra out of scope. Relational databases only.|
|Network access required|User's database must be network-accessible from Railway server.<br>Localhost databases cannot be reached in cloud mode.|
|Schema staleness|Cached schema goes stale if user modifies their database structure.<br>Manual refresh required.|
|No undo for writes|Committed DELETE/UPDATE cannot be reversed. Dry-run (transaction<br>preview + ROLLBACK) is planned future scope.|
|Rate limit shared Gemini<br>quota|Free tier has per-minute and per-day limits. Per-user rate limiting<br>(5/5min) mitigates abuse.|
|Result size cap|1,000 rows maximum per query. Full-dataset analytics require a<br>dedicated BI tool.|



Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

## **11. Future Scope** 

- Dry-run mode: Wrap destructive queries in a transaction, preview affected rows, ROLLBACK without committing. 

- Voice-to-SQL: Web Speech API for spoken prompts through the existing NL2SQL pipeline. 

- AI-generated charts: Auto-suggest and render bar/line/pie charts from SELECT results using Recharts. 

- EXPLAIN ANALYZE parser: Translate PostgreSQL query plan into plain-English performance notes. 

- AI-generated ERD: Auto-generate entity-relationship diagram from schema foreign keys using Mermaid.js. 

- Additional database support: Snowflake, BigQuery, MSSQL via sqlglot dialect transpilation. 

- Scheduled queries: Cron-scheduled SELECT queries with email delivery of results. 

Academic Project  |  ConfidentialPage 

QueryMind — Complete Project Documentation 

## **12. Resume and Placement Reference** 

## **12.1 Project Title Line** 

QueryMind — AI-Powered SQL Assistant  |  Next.js · FastAPI · PostgreSQL · Gemini API · Ollama · RAG · pgvector · Docker 

## **12.2 ATS-Optimized Bullet Points** 

- Engineered a GenAI-powered web application converting natural language to validated SQL using schema-aware prompt engineering with Gemini 1.5 Flash and Ollama/Llama3, supporting PostgreSQL and MySQL via AES-256 encrypted user-supplied connection strings. 

- Implemented a Retrieval-Augmented Generation (RAG) pipeline using text-embedding-004 and pgvector to semantically retrieve relevant schema tables, reducing LLM prompt token usage by ~60% on large schemas. 

- Designed a provider-agnostic AI service layer supporting three LLM backends (Gemini, Ollama, OpenAI) switchable via environment variable — enabling zero-cost local deployment with Ollama/Llama3. 

- Built a query impact analyzer executing COUNT(*) pre-checks before destructive operations and enforcing typed confirmation for operations affecting over 100 rows. 

- Implemented server-side rate limiting (5 queries/5 minutes per authenticated user via JWT) protecting LLM API billing from abuse, and enforced schema-only LLM data exposure with no code path allowing actual data values to reach the LLM. 

- Deployed full-stack application with Docker Compose for local execution and Vercel + Railway for cloud deployment, with PostgreSQL schema-per-user isolation for multi-user session safety. 

## **12.3 Key Interview Keywords** 

Generative AI · LLM · Prompt Engineering · RAG · NL2SQL · Schema Grounding · Few-Shot Prompting · Chain-of-Thought · pgvector · Vector Embeddings · FastAPI · asyncpg · Ollama · Docker Compose · Rate Limiting · JWT Authentication · Multi-Tenant Architecture · PostgreSQL Schema Isolation · Role-Based Access Control · AES-256 Encryption · SQL Optimization · Prompt Injection Defense · Privacy by Design · Data Minimization 

Academic Project  |  ConfidentialPage 

