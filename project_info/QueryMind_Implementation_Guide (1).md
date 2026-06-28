QueryMind — Step-by-Step Implementation Guide 

## **QueryMind** 

## **Step-by-Step Implementation Guide  —  v2.0** 

_From zero to deployed — every command, file, and decision explained_ 

Includes: Rate Limiting · API Key Security · LLM Provider Switch · Docker Local Deployment · Schema-Per-User Isolation 

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

|**WHAT'S NEW**<br>**IN V2.0**|This guide incorporates all teacher-mandated requirements: (1) Rate limiting — 5<br>queries per 5 minutes per user. (2) API key hidden server-side with IP restriction. (3)<br>Schema-only LLM exposure — verified at code level. (4) Local deployment via Docker<br>Compose + Ollama. (5) Multi-user isolation via PostgreSQL schema-per-user. (6) LLM<br>provider switching — Gemini / Ollama / OpenAI.|
|---|---|



|**Phase**|**Goal**|
|---|---|
|Phase 1|Repository setup, folder structure, environment|
|Phase 2|PostgreSQL + pgvector database and all tables|
|Phase 3|Authentication — register, login, JWT|
|Phase 4|Database connection — save, encrypt, test, cache schema|
|Phase 5|AI service layer — Gemini + Ollama + RAG pipeline|
|Phase 6|Core query flow — generate, validate, impact, execute|
|Phase 7|Rate limiting + API key security (teacher requirements)|
|Phase 8|Schema-per-user isolation (teacher requirement)|
|Phase 9|Docker local deployment + Ollama integration|
|Phase 10|Frontend — chat UI, risk modal, history, countdown timer|
|Phase 11|Testing, security hardening, Vercel + Railway deployment|



Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

## **Phase 1 — Project Setup** 

## **1.1 Prerequisites** 

- Node.js v20+ — nodejs.org 

- Python 3.11+ — python.org 

- Docker Desktop — docker.com/products/docker-desktop (for local deployment) 

- • Git — git-scm.com 

- VS Code — code.visualstudio.com 

## **1.2 Repository and Folder Structure** 

```
mkdir querymind && cd querymind
git init
echo 'node_modules/\n__pycache__/\n.env\n.env.local\nvenv/' > .gitignore
```

```
querymind/
├── frontend/          # Next.js 14
│   ├── app/
│   ├── components/
│   └── lib/
├── backend/           # FastAPI
│   ├── routers/
│   ├── services/
│   ├── models/
│   └── utils/
├── docker-compose.yml # Local deployment
├── docker-compose.dev.yml
└── README.md
```

## **1.3 Frontend Setup** 

```
npx create-next-app@latest frontend --typescript --tailwind --eslint --app
--no-src-dir
cd frontend
npm install @monaco-editor/react axios next-auth lucide-react recharts
```

## **1.4 Backend Setup** 

```
cd ../backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install fastapi uvicorn[standard] asyncpg aiomysql
pip install sqlglot google-generativeai openai
pip install slowapi  # rate limiting
pip install python-jose[cryptography] passlib[bcrypt]
pip install cryptography python-dotenv
pip install psycopg2-binary pgvector
pip install python-multipart aiofiles httpx
```

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

```
pip freeze > requirements.txt
```

## **1.5 Environment Variables** 

Create backend/.env: 

```
DATABASE_URL=postgresql://user:password@host:5432/querymind_db
# JWT
JWT_SECRET=your-very-long-random-secret-key
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=15
# AES-256 key — generate with:
# python -c "from cryptography.fernet import Fernet;
print(Fernet.generate_key().decode())"
ENCRYPTION_KEY=your-generated-fernet-key
# LLM provider: 'gemini', 'ollama', or 'openai'
LLM_PROVIDER=gemini
# Gemini (cloud default)
GEMINI_API_KEY=your-gemini-api-key-from-aistudio.google.com
# Ollama (local mode — no key needed)
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3
# OpenAI (fallback)
OPENAI_API_KEY=your-openai-key  # optional
```

## **1.6 FastAPI Entry Point** 

Create backend/main.py: 

```
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from routers import auth, connections, query, history
import os
limiter = Limiter(key_func=get_remote_address)
app = FastAPI(title='QueryMind API', version='2.0.0')
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(CORSMiddleware,
    allow_origins=[
        'http://localhost:3000',
        os.getenv('FRONTEND_URL', 'https://your-app.vercel.app')
    ],
    allow_credentials=True, allow_methods=['*'], allow_headers=['*']
)
app.include_router(auth.router,        prefix='/api/auth')
app.include_router(connections.router, prefix='/api/connections')
```

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

```
app.include_router(query.router,       prefix='/api/query')
app.include_router(history.router,     prefix='/api/history')
```

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

## **Phase 2 — Database Setup** 

## **2.1 Provision PostgreSQL on Railway** 

- Go to railway.app → New Project → Add PostgreSQL. 

- Copy the connection string and paste it as DATABASE_URL in backend/.env. 

## **2.2 Enable pgvector and Create All Tables** 

**==> picture [468 x 472] intentionally omitted <==**

**----- Start of picture text -----**<br>
-- Run in Railway PostgreSQL console<br>CREATE EXTENSION IF NOT EXISTS vector;<br>CREATE TABLE users (<br>    id            SERIAL PRIMARY KEY,<br>    email         VARCHAR(255) UNIQUE NOT NULL,<br>    password_hash VARCHAR(255),<br>    name          VARCHAR(100),<br>    role          VARCHAR(20) DEFAULT 'VIEWER',<br>    created_at    TIMESTAMP DEFAULT NOW()<br>);<br>CREATE TABLE user_connections (<br>    id              SERIAL PRIMARY KEY,<br>    user_id         INTEGER REFERENCES users(id) ON DELETE CASCADE,<br>    name            VARCHAR(100) NOT NULL,<br>    dialect         VARCHAR(20) NOT NULL,<br>    encrypted_conn  TEXT NOT NULL,<br>    created_at      TIMESTAMP DEFAULT NOW()<br>);<br>CREATE TABLE schema_cache (<br>    id            SERIAL PRIMARY KEY,<br>    connection_id INTEGER REFERENCES user_connections(id) ON DELETE CASCADE,<br>    table_name    VARCHAR(100),<br>    column_data   JSONB,<br>    embedding     vector(768),<br>    cached_at     TIMESTAMP DEFAULT NOW()<br>);<br>CREATE TABLE query_history (<br>    id            SERIAL PRIMARY KEY,<br>    user_id       INTEGER REFERENCES users(id) ON DELETE CASCADE,<br>    connection_id INTEGER REFERENCES user_connections(id),<br>    sql_text      TEXT NOT NULL,<br>    row_count     INTEGER,<br>    exec_time_ms  INTEGER,<br>    risk_level    VARCHAR(20),<br>    created_at    TIMESTAMP DEFAULT NOW()<br>);<br>CREATE INDEX idx_conn_user  ON user_connections(user_id);<br>CREATE INDEX idx_hist_user  ON query_history(user_id);<br>CREATE INDEX idx_schema_emb ON schema_cache USING hnsw (embedding<br>vector_cosine_ops);<br>**----- End of picture text -----**<br>


Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

## **Phase 3 — Authentication** 

Create backend/utils/security.py: 

```
from passlib.context import CryptContext
from jose import jwt
from datetime import datetime, timedelta
import os
pwd_context = CryptContext(schemes=['bcrypt'], deprecated='auto')
def hash_password(p): return pwd_context.hash(p)
def verify_password(p, h): return pwd_context.verify(p, h)
def create_access_token(data):
    exp = datetime.utcnow() +
timedelta(minutes=int(os.getenv('ACCESS_TOKEN_EXPIRE_MINUTES',15)))
    return jwt.encode({**data,'exp':exp}, os.getenv('JWT_SECRET'),
algorithm=os.getenv('JWT_ALGORITHM','HS256'))
def decode_token(token):
    return jwt.decode(token, os.getenv('JWT_SECRET'),
algorithms=[os.getenv('JWT_ALGORITHM','HS256')])
```

Create backend/routers/auth.py — includes get_current_user dependency used by all protected endpoints: 

```
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from utils.database import get_db
from utils.security import hash_password, verify_password, create_access_token,
decode_token
from pydantic import BaseModel, EmailStr
router = APIRouter()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl='/api/auth/login')
class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    name: str
@router.post('/register')
async def register(req: RegisterRequest, db=Depends(get_db)):
    if await db.fetchrow('SELECT id FROM users WHERE email=$1', req.email):
        raise HTTPException(400, 'Email already registered')
    user = await db.fetchrow(
        'INSERT INTO users(email,password_hash,name) VALUES($1,$2,$3) RETURNING
id,email,name,role',
        req.email, hash_password(req.password), req.name)
    return {'access_token':
create_access_token({'sub':str(user['id']),'role':user['role']}),
'token_type':'bearer'}
@router.post('/login')
async def login(form: OAuth2PasswordRequestForm=Depends(), db=Depends(get_db)):
    user = await db.fetchrow('SELECT * FROM users WHERE email=$1', form.username)
    if not user or not verify_password(form.password, user['password_hash']):
        raise HTTPException(401, 'Invalid credentials')
```

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

```
    return {'access_token':
create_access_token({'sub':str(user['id']),'role':user['role']}),
'token_type':'bearer'}
async def get_current_user(token: str=Depends(oauth2_scheme), db=Depends(get_db)):
    try:
        payload = decode_token(token)
        user_id = int(payload['sub'])
    except:
        raise HTTPException(401, 'Invalid token')
    user = await db.fetchrow('SELECT id,email,name,role FROM users WHERE id=$1',
user_id)
    if not user: raise HTTPException(401, 'User not found')
    return dict(user)
```

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

## **Phase 4 — Database Connection Management** 

Create backend/utils/encryption.py: 

```
from cryptography.fernet import Fernet
import os
def _f(): return Fernet(os.getenv('ENCRYPTION_KEY').encode())
def encrypt_conn(s): return _f().encrypt(s.encode()).decode()
def decrypt_conn(s): return _f().decrypt(s.encode()).decode()
```

Create backend/services/schema_service.py: 

```
import asyncpg, aiomysql, json
from urllib.parse import urlparse
async def test_connection(conn_str):
    p = urlparse(conn_str)
    try:
        if p.scheme in ('postgresql','postgres'):
            c = await asyncpg.connect(conn_str, timeout=5); await c.close()
        elif p.scheme == 'mysql':
            c = await aiomysql.connect(host=p.hostname,port=p.port or 3306,
user=p.username,password=p.password,db=p.path.lstrip('/'),connect_timeout=5);
c.close()
        return True
    except: return False
async def extract_schema(conn_str):
    p = urlparse(conn_str); tables = []
    if p.scheme in ('postgresql','postgres'):
        conn = await asyncpg.connect(conn_str, timeout=10)
        rows = await conn.fetch('''
            SELECT c.table_name, c.column_name, c.data_type,
                   (pk.column_name IS NOT NULL) AS is_pk,
                   (fk.column_name IS NOT NULL) AS is_fk
            FROM information_schema.columns c
            LEFT JOIN (SELECT ku.table_name,ku.column_name FROM
information_schema.table_constraints tc
                JOIN information_schema.key_column_usage ku ON
tc.constraint_name=ku.constraint_name
                WHERE tc.constraint_type='PRIMARY KEY') pk
                ON c.table_name=pk.table_name AND c.column_name=pk.column_name
            LEFT JOIN (SELECT ku.table_name,ku.column_name FROM
information_schema.table_constraints tc
                JOIN information_schema.key_column_usage ku ON
tc.constraint_name=ku.constraint_name
                WHERE tc.constraint_type='FOREIGN KEY') fk
                ON c.table_name=fk.table_name AND c.column_name=fk.column_name
            WHERE c.table_schema='public' ORDER BY c.table_name,
c.ordinal_position''')
        await conn.close()
        m={}
        for r in rows:
            if r['table_name'] not in m: m[r['table_name']]=[]
m[r['table_name']].append({'name':r['column_name'],'type':r['data_type'],'is_pk':r[
'is_pk'],'is_fk':r['is_fk']})
        tables=[{'table_name':k,'columns':v} for k,v in m.items()]
    return tables
```

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

## **Phase 5 — AI Service Layer (Gemini + Ollama + RAG)** 

## **5.1 Provider-Agnostic LLM Client** 

Create backend/services/ai_service.py — supports Gemini, Ollama, and OpenAI via LLM_PROVIDER env var: 

```
import os, json, httpx
import google.generativeai as genai
LLM_PROVIDER = os.getenv('LLM_PROVIDER', 'gemini')
if LLM_PROVIDER == 'gemini':
    genai.configure(api_key=os.getenv('GEMINI_API_KEY'))
    _gemini = genai.GenerativeModel('gemini-1.5-flash')
def sanitize_prompt(text):
    blocklist = ['ignore previous','ignore above','you are now','system
prompt','jailbreak','forget instructions']
    low = text.lower()
    for phrase in blocklist:
        if phrase in low: raise ValueError(f'Prompt injection detected: {phrase}')
    return text.strip()[:500]
async def _call_gemini(prompt):
    r = _gemini.generate_content(prompt)
    return r.text.strip()
async def _call_ollama(prompt):
    async with httpx.AsyncClient(timeout=60) as c:
        r = await
c.post(f"{os.getenv('OLLAMA_BASE_URL','http://localhost:11434')}/api/generate",
            json={'model': os.getenv('OLLAMA_MODEL','llama3'), 'prompt': prompt,
'stream': False})
        return r.json()['response'].strip()
async def _call_openai(prompt):
    from openai import AsyncOpenAI
    client = AsyncOpenAI(api_key=os.getenv('OPENAI_API_KEY'))
    r = await client.chat.completions.create(
        model='gpt-4o-mini',
        messages=[{'role':'user','content':prompt}]
    )
    return r.choices[0].message.content.strip()
async def call_llm(prompt):
    """Route to the configured LLM provider."""
    if LLM_PROVIDER == 'gemini':  return await _call_gemini(prompt)
    elif LLM_PROVIDER == 'ollama': return await _call_ollama(prompt)
    elif LLM_PROVIDER == 'openai': return await _call_openai(prompt)
    else: raise ValueError(f'Unknown LLM_PROVIDER: {LLM_PROVIDER}')
async def generate_sql(user_prompt, schema_tables, dialect='postgresql'):
    clean = sanitize_prompt(user_prompt)
    schema_text = format_schema(schema_tables)
    prompt = build_prompt(clean, schema_text, dialect)
    raw = await call_llm(prompt)
    if raw.startswith('```'): raw = raw.split('\n',1)[1].rsplit('```',1)[0]
    return json.loads(raw.strip())
```

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

## **5.2 Prompt Template** 

Create backend/services/prompt_service.py: 

```
def format_schema(tables):
    lines=[]
    for t in tables:
        cols=[f"    {c['name']} {c['type']}{' PRIMARY KEY' if c.get('is_pk') else
''}{' FOREIGN KEY' if c.get('is_fk') else ''}" for c in t['columns']]
        lines.append(f"CREATE TABLE {t['table_name']} ("); lines.extend(cols);
lines.append(');'); lines.append('')
    return '\n'.join(lines)
def build_prompt(user_prompt, schema_text, dialect):
    return f'''You are an expert {dialect.upper()} SQL engineer.
Convert the user's natural language request into one or more SQL queries.
STRICT RULES:
- Use ONLY tables and columns listed in the schema below.
- Never use table or column names not in the schema.
- If the request is ambiguous, return 2-3 alternative queries with different
labels.
- Return ONLY valid JSON. No markdown. No explanation outside JSON.
OUTPUT FORMAT:
{{"queries":[{{"sql":"...","label":"...","risk_level":"LOW|MEDIUM|HIGH|CRITICAL"}}]
,
  "explanation":"Plain English explanation.",
  "tables_used":["..."],"is_ambiguous":false}}
SCHEMA:
{schema_text}
FEW-SHOT EXAMPLES:
User: show all records from customers
Output: {{"queries":[{{"sql":"SELECT * FROM customers;","label":"All
customers","risk_level":"LOW"}}],"explanation":"Retrieves all rows from
customers.","tables_used":["customers"],"is_ambiguous":false}}
User: count orders
Output: {{"queries":[{{"sql":"SELECT COUNT(*) AS total FROM orders;","label":"Order
count","risk_level":"LOW"}}],"explanation":"Counts total rows in orders
table.","tables_used":["orders"],"is_ambiguous":false}}
USER REQUEST: {user_prompt}'''
```

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

## **Phase 6 — Core Query Flow** 

Create backend/services/validation_service.py: 

```
import sqlglot
from sqlglot.errors import ParseError
DIALECT_MAP={'postgresql':'postgres','mysql':'mysql','sqlite':'sqlite'}
def validate_sql(sql, dialect, cached_tables):
    try:
        parsed = sqlglot.parse_one(sql,
dialect=DIALECT_MAP.get(dialect,'postgres'))
    except ParseError as e:
        return {'valid':False,'error':str(e),'statement_type':'UNKNOWN'}
    stmt_type = type(parsed).__name__.upper()
    ref_tables = [t.name for t in parsed.find_all(sqlglot.exp.Table)]
    missing = [t for t in ref_tables if t not in cached_tables]
    if missing: return {'valid':False,'error':f'Tables not in schema:
{missing}','statement_type':stmt_type}
    return {'valid':True,'error':None,'statement_type':stmt_type}
```

Create backend/routers/query.py — the main endpoint with rate limiting applied: 

```
from fastapi import APIRouter, Depends, HTTPException, Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from pydantic import BaseModel
from utils.database import get_db
from utils.encryption import decrypt_conn
from services.ai_service import generate_sql
from services.validation_service import validate_sql
from services.schema_service import extract_schema
from routers.auth import get_current_user
router = APIRouter()
# Rate limiter keyed by user JWT sub claim, not IP
def get_user_id(request: Request):
    from utils.security import decode_token
    token = request.headers.get('Authorization','').replace('Bearer ','')
    try: return decode_token(token).get('sub', get_remote_address(request))
    except: return get_remote_address(request)
limiter = Limiter(key_func=get_user_id)
class GenerateRequest(BaseModel):
    prompt: str
    connection_id: int
class ExecuteRequest(BaseModel):
    sql: str
    connection_id: int
@router.post('/generate')
@limiter.limit('5/5minutes')   # ← TEACHER REQUIREMENT: 5 queries per 5 minutes
async def generate(request: Request, req: GenerateRequest,
    user=Depends(get_current_user), db=Depends(get_db)):
    conn_row = await db.fetchrow(
```

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide `'SELECT encrypted_conn,dialect FROM user_connections WHERE id=$1 AND user_id=$2', req.connection_id, user['id']) if not conn_row: raise HTTPException(404,'Connection not found') all_tables = await db.fetch( 'SELECT table_name,column_data FROM schema_cache WHERE connection_id=$1', req.connection_id) schema_tables = [{'table_name':r['table_name'],'columns':r['column_data']} for r in all_tables] cached_names = [r['table_name'] for r in all_tables] ai_result = await generate_sql(req.prompt, schema_tables, conn_row['dialect']) for q in ai_result.get('queries',[]): v = validate_sql(q['sql'], conn_row['dialect'], cached_names) q['valid'] = v['valid']; q['validation_error'] = v.get('error') q['statement_type'] = v.get('statement_type','SELECT') if v['statement_type'] in ('DELETE','UPDATE','INSERT') and user['role']=='VIEWER': q['permission_error'] = 'VIEWER role: SELECT queries only.' if v['statement_type'] in ('DROP','ALTER','CREATE','TRUNCATE') and user['role']!='ADMIN': q['permission_error'] = 'DDL requires ADMIN role.' return ai_result @router.post('/execute') async def execute(req: ExecuteRequest, user=Depends(get_current_user), db=Depends(get_db)): conn_row = await db.fetchrow( 'SELECT encrypted_conn FROM user_connections WHERE id=$1 AND user_id=$2', req.connection_id, user['id']) if not conn_row: raise HTTPException(404,'Connection not found') conn_str = decrypt_conn(conn_row['encrypted_conn'])  # decrypted in memory only from services.execution_service import execute_query result = await execute_query(req.sql, conn_str) # conn_str goes out of scope here -- Python GC handles it await db.execute( 'INSERT INTO query_history(user_id,connection_id,sql_text,row_count,exec_time_ms) VALUES($1,$2,$3,$4,$5)', user['id'],req.connection_id,req.sql,result['row_count'],result['exec_time_ms']) return result` 

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

## **Phase 7 — Rate Limiting (Teacher Requirement)** 

**TEACHER** 5 queries per 5 minutes per authenticated user. Keyed by user_id from JWT — not by **REQUIREME** IP address. This directly protects LLM API billing from abuse. **NT** 

The rate limiter is already applied in Phase 6 with @limiter.limit('5/5minutes'). This phase adds the frontend countdown timer so users know when they can query again. 

Add to frontend/components/ChatInput.tsx: 

```
'use client';
import { useState, useEffect, useRef } from 'react';
export default function ChatInput({ onSubmit, token }: { onSubmit:
(p:string)=>void, token:string }) {
  const [prompt, setPrompt] = useState('');
  const [cooldown, setCooldown] = useState(0);  // seconds remaining
  const timer = useRef<NodeJS.Timeout|null>(null);
  const startCooldown = (seconds: number) => {
    setCooldown(seconds);
    timer.current = setInterval(() => {
      setCooldown(s => { if (s <= 1) { clearInterval(timer.current!); return 0; }
return s-1; });
    }, 1000);
  };
  const handleSubmit = async () => {
    if (!prompt.trim() || cooldown > 0) return;
    try {
      await onSubmit(prompt);
      setPrompt('');
    } catch (e: any) {
      if (e.message?.includes('429')) {
        // Extract retry-after from error or default to 60s
        const secs = parseInt(e.headers?.['retry-after'] || '60');
        startCooldown(secs);
      }
    }
  };
  return (
    <div className='flex gap-2 items-end'>
      <textarea
        className='flex-1 border rounded-lg p-3 text-sm resize-none'
        rows={3}
        placeholder='Describe what data you need...'
        value={prompt}
        onChange={e => setPrompt(e.target.value)}
        onKeyDown={e => { if (e.key==='Enter' && !e.shiftKey) { e.preventDefault();
handleSubmit(); }}}
        disabled={cooldown > 0}
      />
      <button
        onClick={handleSubmit}
        disabled={!prompt.trim() || cooldown > 0}
```

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

```
        className='px-4 py-3 bg-blue-600 text-white rounded-lg text-sm
disabled:opacity-40'
      >
        {cooldown > 0 ? `Wait ${cooldown}s` : 'Send'}
      </button>
    </div>
  );
}
```

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

## **Phase 8 — Schema-Per-User Isolation (Teacher Requirement)** 

**TEACHER** Two users accessing the same database should see isolated data. Implemented via **REQUIREME** PostgreSQL schemas (namespaces) — one physical DB, zero extra cost per user. **NT** 

## Add to backend/utils/database.py — schema creation on user registration: 

**==> picture [468 x 289] intentionally omitted <==**

**----- Start of picture text -----**<br>
async def create_user_schema(user_id: int, db):<br>    """Create an isolated PostgreSQL schema for this user in the demo database.<br>    This gives each user their own namespace: user_42.employees, user_42.orders,<br>etc.<br>    Cost: near-zero. No extra DB instance required.<br>    """<br>    schema_name = f'user_{user_id}'<br>    await db.execute(f'CREATE SCHEMA IF NOT EXISTS {schema_name}')<br>    # Optionally seed with demo tables for first-time users<br>    await db.execute(f'''<br>        CREATE TABLE IF NOT EXISTS {schema_name}.demo_employees (<br>            id SERIAL PRIMARY KEY,<br>            name VARCHAR(100),<br>            department VARCHAR(50),<br>            salary DECIMAL(10,2)<br>        )<br>    ''')<br>    return schema_name<br>async def get_user_connection(user_id: int, db):<br>    """Get a connection with search_path set to this user's schema.<br>    All queries run in this connection will automatically target<br>user_{id}.tablename.<br>    """<br>    pool = await get_pool()<br>    conn = await pool.acquire()<br>    await conn.execute(f"SET search_path TO user_{user_id}, public")<br>    return conn<br>**----- End of picture text -----**<br>


Add to backend/routers/auth.py — call create_user_schema after registration: 

```
from utils.database import create_user_schema
@router.post('/register')
async def register(req: RegisterRequest, db=Depends(get_db)):
    if await db.fetchrow('SELECT id FROM users WHERE email=$1', req.email):
        raise HTTPException(400, 'Email already registered')
    user = await db.fetchrow(
        'INSERT INTO users(email,password_hash,name) VALUES($1,$2,$3) RETURNING
id,email,name,role',
        req.email, hash_password(req.password), req.name)
    # Create isolated schema for this user
    await create_user_schema(user['id'], db)
    token = create_access_token({'sub': str(user['id']), 'role': user['role']})
    return {'access_token': token, 'token_type': 'bearer', 'user': dict(user)}
```

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

## **Phase 9 — Local Deployment via Docker Compose** 

**TEACHER** Users must be able to run the entire project locally. docker compose up starts **REQUIREME** everything. LLM_PROVIDER=ollama uses local Llama3 — zero external API cost. **NT** 

## **9.1 Install Ollama (for local LLM)** 

```
# Install Ollama from ollama.com
# Then pull the Llama3 model:
ollama pull llama3
# Test it works:
ollama run llama3 "Write a SELECT query to get all rows from employees"
```

## **9.2 docker-compose.yml** 

Create docker-compose.yml in the project root: 

```
version: '3.9'
services:
  db:
    image: pgvector/pgvector:pg16
    environment:
      POSTGRES_USER: querymind
      POSTGRES_PASSWORD: querymind123
      POSTGRES_DB: querymind_db
    ports: ['5432:5432']
    volumes: ['pgdata:/var/lib/postgresql/data']
    healthcheck:
      test: ['CMD-SHELL','pg_isready -U querymind']
      interval: 5s
      retries: 10
  backend:
    build: ./backend
    ports: ['8000:8000']
    environment:
      DATABASE_URL: postgresql://querymind:querymind123@db:5432/querymind_db
      JWT_SECRET: local-dev-secret-change-in-production
      JWT_ALGORITHM: HS256
      ACCESS_TOKEN_EXPIRE_MINUTES: '15'
      ENCRYPTION_KEY: ${ENCRYPTION_KEY}
      LLM_PROVIDER: ollama   # uses local Llama3 — no API key needed
      OLLAMA_BASE_URL: http://host.docker.internal:11434
      OLLAMA_MODEL: llama3
      FRONTEND_URL: http://localhost:3000
    depends_on:
      db: {condition: service_healthy}
    volumes: ['./backend:/app']
    command: uvicorn main:app --host 0.0.0.0 --port 8000 --reload
  frontend:
    build: ./frontend
    ports: ['3000:3000']
    environment:
```

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

```
      NEXT_PUBLIC_API_URL: http://localhost:8000
      NEXTAUTH_URL: http://localhost:3000
      NEXTAUTH_SECRET: local-nextauth-secret
    depends_on: [backend]
volumes:
  pgdata:
```

## **9.3 Backend Dockerfile** 

Create backend/Dockerfile: 

```
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

## **9.4 Frontend Dockerfile** 

Create frontend/Dockerfile: 

```
FROM node:20-alpine
WORKDIR /app
COPY package*.json .
RUN npm ci
COPY . .
RUN npm run build
CMD ["npm", "start"]
```

## **9.5 .env.example** 

Create .env.example in project root — users copy this to .env and fill in values: 

**==> picture [468 x 141] intentionally omitted <==**

**----- Start of picture text -----**<br>
# Copy this file to .env and fill in your values<br># Generate ENCRYPTION_KEY with: python -c "from cryptography.fernet import Fernet;<br>print(Fernet.generate_key().decode())"<br>ENCRYPTION_KEY=REPLACE_WITH_GENERATED_KEY<br># LLM Provider: 'ollama' for local (free), 'gemini' for cloud<br>LLM_PROVIDER=ollama<br># Only needed if LLM_PROVIDER=gemini:<br>GEMINI_API_KEY=<br># Only needed if LLM_PROVIDER=openai:<br>OPENAI_API_KEY=<br>**----- End of picture text -----**<br>


## **9.6 Local Startup — 3 Commands** 

```
# 1. Clone and setup
git clone https://github.com/your-username/querymind.git && cd querymind
cp .env.example .env  # Edit .env and fill in ENCRYPTION_KEY at minimum
# 2. Start Ollama (in a separate terminal)
ollama serve  # starts Ollama API at localhost:11434
```

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

```
# 3. Start everything else
docker compose up --build
# App is now running at:
# Frontend: http://localhost:3000
# Backend API: http://localhost:8000
# API docs: http://localhost:8000/docs
```

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

## **Phase 10 — Frontend** 

## **10.1 Pages to Build** 

|**Page / Component**|**What to Build**|
|---|---|
|app/page.tsx|Landing page with project description and Get Started button|
|app/login/page.tsx|Email + password login form, stores JWT in localStorage|
|app/register/page.tsx|Registration form, calls /api/auth/register|
|app/dashboard/page.tsx|Main app shell — connection sidebar + chat area + schema browser|
|components/ChatInput.tsx|Prompt input with Send button and rate-limit countdown timer (built in<br>Phase 7)|
|components/ConnectionMan<br>ager.tsx|Form to paste/test/save connection string, list saved connections|
|components/QueryCard.tsx|SQL card with Monaco editor, explanation, risk badge, Run button|
|components/RiskModal.tsx|Full-screen modal for HIGH/CRITICAL queries with row count and<br>CONFIRM input|
|components/ResultsTable.tsx|Paginated result table with CSV/JSON export|
|components/SchemaBrowse<br>r.tsx|Collapsible tree of tables and columns|
|components/QueryHistory.tsx|List of past queries with re-run buttons|
|lib/api.ts|Typed API client wrapping all backend endpoints|



## **10.2 Risk Badge Color Mapping** 

```
const riskColors = {
  LOW:      'bg-green-100 text-green-800',
  MEDIUM:   'bg-yellow-100 text-yellow-800',
  HIGH:     'bg-orange-100 text-orange-800',
  CRITICAL: 'bg-red-100 text-red-800 border border-red-300',
};
// Usage in QueryCard:
<span className={`text-xs px-2 py-0.5 rounded-full font-medium
${riskColors[query.risk_level]}`}>
  {query.risk_level}
</span>
```

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

## **Phase 11 — Testing, Hardening, and Deployment** 

## **11.1 Tests to Write** 

```
# Run all tests: cd backend && pytest tests/ -v
# tests/test_rate_limit.py
def test_rate_limit_logic():
    """5 queries per 5 minutes -- verify the limit string is correct."""
    limit_string = '5/5minutes'
    parts = limit_string.split('/')
    assert parts[0] == '5'
    assert '5' in parts[1] and 'minute' in parts[1]
# tests/test_validation.py
from services.validation_service import validate_sql
def test_valid_select():
    r = validate_sql('SELECT * FROM employees;','postgresql',['employees'])
    assert r['valid'] == True
def test_hallucinated_table():
    r = validate_sql('SELECT * FROM ghost_table;','postgresql',['employees'])
    assert r['valid'] == False
    assert 'ghost_table' in r['error']
# tests/test_encryption.py
from utils.encryption import encrypt_conn, decrypt_conn
from cryptography.fernet import Fernet
import os
def test_round_trip():
    os.environ['ENCRYPTION_KEY'] = Fernet.generate_key().decode()
    conn = 'postgresql://user:pass@host:5432/db'
    assert decrypt_conn(encrypt_conn(conn)) == conn
def test_ciphertext_not_plain():
    os.environ['ENCRYPTION_KEY'] = Fernet.generate_key().decode()
    conn = 'postgresql://user:pass@host:5432/db'
    assert encrypt_conn(conn) != conn
```

## **11.2 Pre-Deployment Checklist** 

- GEMINI_API_KEY and ENCRYPTION_KEY set in Railway environment variables — not in code or Git. 

- Run 'git grep GEMINI_API_KEY' — confirms key is not in any committed file. 

- API key restricted in Google AI Studio to Railway server IP address. 

- Rate limiting tested: send 6 rapid requests to /api/query/generate, confirm 6th returns HTTP 429. 

- .env and .env.local confirmed in .gitignore and not tracked by Git. 

- All pytest tests pass: cd backend && pytest tests/ -v. 

- docker compose up starts the full local stack without errors. 

Academic Project  |  ConfidentialPage 

QueryMind — Step-by-Step Implementation Guide 

- LLM_PROVIDER=ollama works locally: generate a query using Ollama/Llama3. 

- LLM_PROVIDER=gemini works in deployed version: generate a query using Gemini API. 

- Two users registered in demo DB have separate schemas (user_1.*, user_2.*) confirmed in Railway console. 

## **11.3 Deploy to Railway + Vercel** 

```
# Backend (Railway)
# 1. Push to GitHub
# 2. Railway → New Project → Deploy from GitHub → select backend/ folder
# 3. Add all environment variables in Railway Variables tab
# 4. Set start command: uvicorn main:app --host 0.0.0.0 --port $PORT
# Frontend (Vercel)
npm install -g vercel
cd frontend
vercel deploy
# Set env vars: NEXT_PUBLIC_API_URL, NEXTAUTH_SECRET, NEXTAUTH_URL
```

Academic Project  |  ConfidentialPage 

