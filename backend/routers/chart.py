"""
QueryMind — Chart Insight Router

Endpoint:
    POST /api/query/chart-insight  — Generate AI chart title and insight

Provides a concise title and one-line insight for SQL query results,
used by the frontend ChartView component. Falls back gracefully if
the AI call fails for any reason.
"""

import json
import re

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from utils.rate_limiter import limiter
from routers.auth import get_current_user
from services.ai_service import call_llm

router = APIRouter()


# ─── Request/Response Models ──────────────────────────────────────────────────


class ChartInsightRequest(BaseModel):
    """Request body for chart insight generation."""
    sql: str
    columns: list[str]
    row_count: int


class ChartInsightResponse(BaseModel):
    """Response with AI-generated chart title and insight."""
    title: str
    insight: str


# ─── Helpers ──────────────────────────────────────────────────────────────────


def _extract_table_name(sql: str) -> str:
    """Extract the first table name from a SQL FROM clause for fallback title."""
    match = re.search(r"\bFROM\s+(\w+)", sql, re.IGNORECASE)
    return match.group(1) if match else "Query Results"


def _fallback_insight(sql: str, row_count: int) -> ChartInsightResponse:
    """Generate fallback title/insight when the AI call fails."""
    table_name = _extract_table_name(sql)
    return ChartInsightResponse(
        title=table_name,
        insight=f"{row_count} rows returned",
    )


# ─── Chart Insight Endpoint ──────────────────────────────────────────────────


CHART_SYSTEM_PROMPT = """You are a data analyst. Given a SQL query and its result \
metadata, return a JSON object with exactly two keys:

title: a concise chart title, maximum 8 words
insight: one sentence describing the most interesting pattern in this data

Return ONLY valid JSON. No markdown. No explanation."""


@router.post("/chart-insight", response_model=ChartInsightResponse)
@limiter.limit("5/5minutes")
async def chart_insight(
    request: Request,
    req: ChartInsightRequest,
    user: dict = Depends(get_current_user),
):
    """Generate an AI chart title and one-line insight for query results.

    Uses the active LLM provider (set by LLM_PROVIDER env var).
    Falls back silently to a table-name-based title if the AI call fails.
    """
    user_prompt = (
        f"SQL: {req.sql}\n"
        f"Result: {req.row_count} rows with columns: {', '.join(req.columns)}"
    )

    try:
        raw = await call_llm(prompt=user_prompt, system_prompt=CHART_SYSTEM_PROMPT)

        # Strip markdown code fences if present
        text = raw.strip()
        json_match = re.search(r"```(?:json)?\s*\n?(.*?)\n?```", text, re.DOTALL)
        if json_match:
            text = json_match.group(1).strip()

        parsed = json.loads(text)

        title = str(parsed.get("title", "")).strip()
        insight = str(parsed.get("insight", "")).strip()

        if not title or not insight:
            return _fallback_insight(req.sql, req.row_count)

        # Enforce max 8 words for title
        title_words = title.split()
        if len(title_words) > 8:
            title = " ".join(title_words[:8])

        return ChartInsightResponse(title=title, insight=insight)

    except Exception:
        # Any failure (API error, JSON parse error, network timeout) → fallback
        return _fallback_insight(req.sql, req.row_count)
