"""
QueryMind — AI Service Layer

Unified interface for LLM-powered SQL generation. Supports four providers:
    1. Gemini 1.5 Flash (primary, free tier)
    2. Ollama + Llama3 (local, zero API cost)
    3. OpenAI GPT-4o-mini (fallback)
    4. Grok-3-mini (xAI, fast, OpenAI-compatible API)

The active provider is selected via the LLM_PROVIDER environment variable.
All providers receive the same prompt format and return the same response structure.

SECURITY PROPERTY:
    The LLM only ever sees schema structure (table names, column names, types, keys).
    It NEVER sees actual data rows from the user's database.
"""

import os
import json
import re

from dotenv import load_dotenv

load_dotenv()


# ─── System Prompt ────────────────────────────────────────────────────────────

SYSTEM_PROMPT = """You are QueryMind, an expert SQL assistant. Your job is to:
1. Generate accurate SQL queries from natural language questions
2. Use ONLY the tables and columns provided in the schema below
3. Never guess column or table names — if a table or column doesn't exist in the schema, say so
4. Always use proper JOIN syntax (never comma-separated tables)
5. Default to SELECT queries unless the user explicitly asks for INSERT/UPDATE/DELETE
6. Use aliases for readability in complex queries
7. Add LIMIT 100 to SELECT queries unless the user specifies a limit

IMPORTANT RULES:
- Never use SELECT * in production queries — always list specific columns
- For aggregations, always include GROUP BY
- For date filtering, use standard SQL date functions
- In PostgreSQL, when listing tables from information_schema.tables, always use table_schema = current_schema() (never hardcode 'public')
- If the question is ambiguous, generate the most likely interpretation and explain your assumption
- If the question cannot be answered with the given schema, explain why

Respond in this exact JSON format:
{
    "sql": "THE SQL QUERY HERE",
    "explanation": "Brief explanation of what the query does and why you wrote it this way",
    "risk_level": "safe|moderate|dangerous",
    "suggestions": ["Optional list of follow-up queries or improvements"]
}

Risk levels:
- "safe": SELECT queries, read-only operations
- "moderate": INSERT, UPDATE with WHERE clause, CREATE TABLE
- "dangerous": DELETE, DROP, TRUNCATE, UPDATE without WHERE, ALTER TABLE
"""


def _build_schema_context(schema_tables: list[dict]) -> str:
    """Build a human-readable schema description for the LLM prompt.
    
    Args:
        schema_tables: List of table dicts with table_name and columns.
    
    Returns:
        Formatted string describing all tables and their columns.
    """
    if not schema_tables:
        return "No schema information available."
    
    lines = ["DATABASE SCHEMA:"]
    for table in schema_tables:
        table_name = table.get("table_name", "unknown")
        columns = table.get("columns", [])
        
        # Handle columns stored as JSON string or as list
        if isinstance(columns, str):
            try:
                columns = json.loads(columns)
            except json.JSONDecodeError:
                columns = []
        
        lines.append(f"\nTable: {table_name}")
        lines.append("-" * (len(table_name) + 7))
        
        for col in columns:
            flags = []
            if col.get("is_pk"):
                flags.append("PRIMARY KEY")
            if col.get("is_fk"):
                flags.append("FOREIGN KEY")
            flag_str = f" [{', '.join(flags)}]" if flags else ""
            lines.append(f"  - {col['name']} ({col['type']}){flag_str}")
    
    return "\n".join(lines)


def _build_user_prompt(question: str, schema_tables: list[dict], dialect: str) -> str:
    """Build the full user prompt with schema context and question.
    
    Args:
        question: The natural language question from the user.
        schema_tables: List of table dicts from the schema cache.
        dialect: SQL dialect (postgresql or mysql).
    
    Returns:
        Complete prompt string.
    """
    schema_context = _build_schema_context(schema_tables)
    
    return f"""{schema_context}

SQL DIALECT: {dialect}

USER QUESTION: {question}

Generate a SQL query for the above question using ONLY the tables and columns listed in the schema.
Respond in the exact JSON format specified in your instructions."""


def _parse_llm_response(raw_text: str) -> dict:
    """Parse the LLM response, extracting JSON from potential markdown wrapping.
    
    Handles cases where the LLM wraps JSON in ```json ... ``` blocks.
    
    Args:
        raw_text: Raw text response from the LLM.
    
    Returns:
        Parsed dictionary with keys: sql, explanation, risk_level, suggestions.
    """
    text = raw_text.strip()
    
    # Try to extract JSON from markdown code block
    json_match = re.search(r"```(?:json)?\s*\n?(.*?)\n?```", text, re.DOTALL)
    if json_match:
        text = json_match.group(1).strip()
    
    try:
        parsed = json.loads(text)
        # Ensure required fields exist with defaults
        return {
            "sql": parsed.get("sql", ""),
            "explanation": parsed.get("explanation", ""),
            "risk_level": parsed.get("risk_level", "safe"),
            "suggestions": parsed.get("suggestions", []),
        }
    except json.JSONDecodeError:
        # If JSON parsing fails, treat the entire response as a SQL query
        return {
            "sql": text,
            "explanation": "Response was not in expected JSON format. Treating as raw SQL.",
            "risk_level": "moderate",
            "suggestions": [],
        }


# ─── Provider: Gemini ─────────────────────────────────────────────────────────


async def _generate_with_gemini(question: str, schema_tables: list[dict], dialect: str) -> dict:
    """Generate SQL using Google Gemini 2.0 Flash.
    
    Uses the new google-genai SDK (replaces deprecated google-generativeai).
    Free tier: 15 RPM, 1M TPM.
    """
    from google import genai
    from google.genai import types
    
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not set in environment variables.")
    
    client = genai.Client(api_key=api_key)
    
    user_prompt = _build_user_prompt(question, schema_tables, dialect)
    
    response = client.models.generate_content(
        model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash-lite"),
        contents=user_prompt,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_PROMPT,
            temperature=0.1,
            max_output_tokens=2048,
        ),
    )
    
    return _parse_llm_response(response.text)


# ─── Provider: Ollama ─────────────────────────────────────────────────────────


async def _generate_with_ollama(question: str, schema_tables: list[dict], dialect: str) -> dict:
    """Generate SQL using a local Ollama model (e.g., Llama3).
    
    Connects to the Ollama HTTP API running on localhost.
    Zero API cost — runs entirely on the local machine.
    """
    import httpx
    
    ollama_url = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
    model_name = os.getenv("OLLAMA_MODEL", "llama3")
    
    user_prompt = _build_user_prompt(question, schema_tables, dialect)
    
    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(
            f"{ollama_url}/api/generate",
            json={
                "model": model_name,
                "prompt": f"{SYSTEM_PROMPT}\n\n{user_prompt}",
                "stream": False,
                "options": {
                    "temperature": 0.1,
                    "num_predict": 2048,
                },
            },
        )
        response.raise_for_status()
        data = response.json()
    
    return _parse_llm_response(data.get("response", ""))


# ─── Provider: OpenAI ─────────────────────────────────────────────────────────


async def _generate_with_openai(question: str, schema_tables: list[dict], dialect: str) -> dict:
    """Generate SQL using OpenAI GPT-4o-mini (fallback provider).
    
    Uses the openai Python SDK with chat completions API.
    """
    from openai import AsyncOpenAI
    
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise RuntimeError("OPENAI_API_KEY is not set in environment variables.")
    
    client = AsyncOpenAI(api_key=api_key)
    
    user_prompt = _build_user_prompt(question, schema_tables, dialect)
    
    response = await client.chat.completions.create(
        model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
        temperature=0.1,
        max_tokens=2048,
    )
    
    return _parse_llm_response(response.choices[0].message.content or "")


# ─── Provider: Grok (xAI) ────────────────────────────────────────────────────


async def _generate_with_grok(question: str, schema_tables: list[dict], dialect: str) -> dict:
    """Generate SQL using Grok-3-mini from xAI.
    
    Uses the OpenAI-compatible API — no new SDK required.
    Free tier available at console.x.ai.
    """
    from openai import AsyncOpenAI
    
    api_key = os.getenv("XAI_API_KEY")
    if not api_key:
        raise RuntimeError("XAI_API_KEY is not set in environment variables.")
    
    client = AsyncOpenAI(
        api_key=api_key,
        base_url="https://api.x.ai/v1",
    )
    
    user_prompt = _build_user_prompt(question, schema_tables, dialect)
    
    response = await client.chat.completions.create(
        model="grok-3-mini",
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
        temperature=0.1,
        max_tokens=2048,
    )
    
    return _parse_llm_response(response.choices[0].message.content or "")


# ─── Unified Interface ───────────────────────────────────────────────────────


# Provider dispatch map
_PROVIDERS = {
    "gemini": _generate_with_gemini,
    "ollama": _generate_with_ollama,
    "openai": _generate_with_openai,
    "grok": _generate_with_grok,
}


async def generate_sql(
    question: str,
    schema_tables: list[dict],
    dialect: str = "postgresql",
    provider: str | None = None,
) -> dict:
    """Generate a SQL query from a natural language question.
    
    This is the main entry point for AI-powered query generation.
    
    Args:
        question: Natural language question (e.g., "Show me all users who signed up last week")
        schema_tables: List of table dicts from schema cache (table_name + columns)
        dialect: SQL dialect — "postgresql" or "mysql"
        provider: Override the default provider. If None, uses LLM_PROVIDER env var.
    
    Returns:
        dict with keys: sql, explanation, risk_level, suggestions, provider_used
    
    Raises:
        ValueError: If the specified provider is not supported.
        RuntimeError: If the API key is missing or the provider is unreachable.
    """
    selected_provider = provider or os.getenv("LLM_PROVIDER", "gemini")
    
    if selected_provider not in _PROVIDERS:
        raise ValueError(
            f"Unsupported LLM provider: '{selected_provider}'. "
            f"Supported: {', '.join(_PROVIDERS.keys())}"
        )
    
    generate_fn = _PROVIDERS[selected_provider]
    result = await generate_fn(question, schema_tables, dialect)
    result["provider_used"] = selected_provider
    
    return result


async def explain_sql(sql: str, dialect: str = "postgresql", provider: str | None = None) -> str:
    """Generate a plain-English explanation of a SQL query.
    
    Used when the user wants to understand what a query does
    before executing it.
    
    Args:
        sql: The SQL query to explain.
        dialect: SQL dialect for context.
        provider: Override the default LLM provider.
    
    Returns:
        Plain-English explanation string.
    """
    selected_provider = provider or os.getenv("LLM_PROVIDER", "gemini")
    
    explain_prompt = f"""Explain the following {dialect} SQL query in plain English. 
Be concise but thorough. Mention:
1. What data it retrieves or modifies
2. Any JOINs and their purpose
3. Filter conditions (WHERE)
4. Aggregations or grouping
5. Any potential performance concerns

SQL Query:
```sql
{sql}
```

Provide your explanation as a clear, readable paragraph."""
    
    if selected_provider == "gemini":
        from google import genai
        from google.genai import types
        
        api_key = os.getenv("GEMINI_API_KEY")
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash-lite"),
            contents=explain_prompt,
            config=types.GenerateContentConfig(
                temperature=0.2,
                max_output_tokens=1024,
            ),
        )
        return response.text
    
    elif selected_provider == "ollama":
        import httpx
        
        ollama_url = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                f"{ollama_url}/api/generate",
                json={
                    "model": os.getenv("OLLAMA_MODEL", "llama3"),
                    "prompt": explain_prompt,
                    "stream": False,
                },
            )
            response.raise_for_status()
            return response.json().get("response", "")
    
    elif selected_provider == "openai":
        from openai import AsyncOpenAI
        
        client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))
        response = await client.chat.completions.create(
            model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
            messages=[{"role": "user", "content": explain_prompt}],
            temperature=0.2,
            max_tokens=1024,
        )
        return response.choices[0].message.content or ""

    elif selected_provider == "grok":
        from openai import AsyncOpenAI

        api_key = os.getenv("XAI_API_KEY")
        if not api_key:
            raise RuntimeError("XAI_API_KEY is not set in environment variables.")
        client = AsyncOpenAI(api_key=api_key, base_url="https://api.x.ai/v1")
        response = await client.chat.completions.create(
            model="grok-3-mini",
            messages=[{"role": "user", "content": explain_prompt}],
            temperature=0.2,
            max_tokens=1024,
        )
        return response.choices[0].message.content or ""
    
    else:
        raise ValueError(f"Unsupported provider: {selected_provider}")


# ─── Generic LLM Call (for non-SQL tasks like chart insights) ────────────────


async def call_llm(prompt: str, system_prompt: str = "", provider: str | None = None) -> str:
    """Send a simple text prompt to the active LLM provider and return raw text.

    Unlike generate_sql(), this function does NOT parse JSON or build schema
    context. It sends the prompt as-is and returns the raw text response.
    Used for lightweight tasks like chart title/insight generation.

    Args:
        prompt: The user prompt to send to the LLM.
        system_prompt: Optional system instruction.
        provider: Override the default LLM provider. If None, uses LLM_PROVIDER env var.

    Returns:
        Raw text response from the LLM.

    Raises:
        ValueError: If the specified provider is not supported.
        RuntimeError: If the API key is missing or the provider is unreachable.
    """
    selected_provider = provider or os.getenv("LLM_PROVIDER", "gemini")

    if selected_provider == "gemini":
        from google import genai
        from google.genai import types

        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            raise RuntimeError("GEMINI_API_KEY is not set in environment variables.")

        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash-lite"),
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt if system_prompt else None,
                temperature=0.2,
                max_output_tokens=256,
            ),
        )
        return response.text

    elif selected_provider == "ollama":
        import httpx

        ollama_url = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
        full_prompt = f"{system_prompt}\n\n{prompt}" if system_prompt else prompt

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"{ollama_url}/api/generate",
                json={
                    "model": os.getenv("OLLAMA_MODEL", "llama3"),
                    "prompt": full_prompt,
                    "stream": False,
                    "options": {"temperature": 0.2, "num_predict": 256},
                },
            )
            response.raise_for_status()
            return response.json().get("response", "")

    elif selected_provider == "openai":
        from openai import AsyncOpenAI

        api_key = os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise RuntimeError("OPENAI_API_KEY is not set in environment variables.")

        client = AsyncOpenAI(api_key=api_key)
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})

        response = await client.chat.completions.create(
            model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
            messages=messages,
            temperature=0.2,
            max_tokens=256,
        )
        return response.choices[0].message.content or ""

    elif selected_provider == "grok":
        from openai import AsyncOpenAI

        api_key = os.getenv("XAI_API_KEY")
        if not api_key:
            raise RuntimeError("XAI_API_KEY is not set in environment variables.")

        client = AsyncOpenAI(
            api_key=api_key,
            base_url="https://api.x.ai/v1",
        )
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})

        response = await client.chat.completions.create(
            model="grok-3-mini",
            messages=messages,
            temperature=0.2,
            max_tokens=256,
        )
        return response.choices[0].message.content or ""

    else:
        raise ValueError(
            f"Unsupported LLM provider for call_llm: '{selected_provider}'. "
            f"Supported: gemini, ollama, openai, grok"
        )
