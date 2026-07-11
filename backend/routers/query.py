"""
QueryMind — Query Router

Endpoints:
    POST /api/query/generate     — Generate SQL from natural language question
    POST /api/query/validate     — Validate SQL syntax without executing
    POST /api/query/execute      — Execute a SQL query against user's database
    POST /api/query/explain      — Get plain-English explanation of a SQL query
    POST /api/query/full         — Full pipeline: generate → validate → execute → log

All endpoints require authentication (Bearer token).
"""

import json

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel

from utils.rate_limiter import limiter

from routers.auth import get_current_user
from utils.database import get_db
from services.ai_service import generate_sql, explain_sql
from services.query_service import (
    validate_sql,
    assess_risk,
    execute_query,
    log_query_history,
    log_audit,
)

router = APIRouter()


# ─── Request/Response Models ──────────────────────────────────────────────────


class GenerateRequest(BaseModel):
    """Request to generate SQL from natural language."""
    question: str
    connection_id: int


class ValidateRequest(BaseModel):
    """Request to validate SQL syntax."""
    sql: str
    dialect: str = "postgresql"


class ExecuteRequest(BaseModel):
    """Request to execute a SQL query."""
    sql: str
    connection_id: int


class ExplainRequest(BaseModel):
    """Request to explain a SQL query in plain English."""
    sql: str
    dialect: str = "postgresql"


class FullPipelineRequest(BaseModel):
    """Request for the full generate → validate → execute pipeline."""
    question: str
    connection_id: int
    auto_execute: bool = False  # If True, execute safe queries automatically


# ─── Endpoints ────────────────────────────────────────────────────────────────


@router.post("/generate")
@limiter.limit("5/5minutes")
async def generate_query(
    request: Request,
    req: GenerateRequest,
    user: dict = Depends(get_current_user),
    db=Depends(get_db),
):
    """Generate a SQL query from a natural language question.
    
    Fetches the cached schema for the specified connection,
    then sends the schema + question to the AI service.
    
    Returns the generated SQL, explanation, risk level, and suggestions.
    """
    # Verify the connection belongs to this user
    conn = await db.fetchrow(
        "SELECT id, dialect FROM user_connections WHERE id = $1 AND user_id = $2",
        req.connection_id,
        user["id"],
    )
    if not conn:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Connection not found",
        )
    
    # Fetch cached schema
    schema_rows = await db.fetch(
        "SELECT table_name, column_data FROM schema_cache WHERE connection_id = $1",
        req.connection_id,
    )
    
    if not schema_rows:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No schema cached for this connection. Use /api/connections/{id}/refresh first.",
        )
    
    # Build schema tables list
    schema_tables = [
        {
            "table_name": row["table_name"],
            "columns": json.loads(row["column_data"])
            if isinstance(row["column_data"], str)
            else row["column_data"],
        }
        for row in schema_rows
    ]
    
    # Generate SQL using AI
    result = await generate_sql(
        question=req.question,
        schema_tables=schema_tables,
        dialect=conn["dialect"],
    )
    
    return result


@router.post("/validate")
async def validate_query(
    req: ValidateRequest,
    user: dict = Depends(get_current_user),
):
    """Validate SQL syntax without executing it.
    
    Uses sqlglot to parse and check the query for syntax errors.
    Also assesses risk level (safe/moderate/dangerous).
    """
    validation = validate_sql(req.sql, req.dialect)
    risk = assess_risk(req.sql)
    
    return {
        **validation,
        "risk_level": risk,
    }


@router.post("/execute")
@limiter.limit("5/5minutes")
async def execute_query_endpoint(
    request: Request,
    req: ExecuteRequest,
    user: dict = Depends(get_current_user),
    db=Depends(get_db),
):
    """Execute a SQL query against the user's connected database.
    
    Flow:
        1. Verify connection ownership
        2. Validate SQL syntax
        3. Assess risk level
        4. Execute against user's database
        5. Log to query history and audit log
        6. Return results (never stored)
    """
    # Verify the connection belongs to this user
    conn = await db.fetchrow(
        "SELECT id, dialect FROM user_connections WHERE id = $1 AND user_id = $2",
        req.connection_id,
        user["id"],
    )
    if not conn:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Connection not found",
        )
    
    # Validate SQL
    validation = validate_sql(req.sql, conn["dialect"])
    if not validation["valid"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"SQL validation failed: {'; '.join(validation['errors'])}",
        )
    
    # Assess risk
    risk_level = assess_risk(req.sql)
    
    # Execute the query
    try:
        result = await execute_query(req.connection_id, req.sql, db)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Query execution failed: {str(e)}",
        )
    
    # Log to history (stores SQL text, NOT result rows)
    history_id = await log_query_history(
        user_id=user["id"],
        connection_id=req.connection_id,
        sql_text=req.sql,
        row_count=result["row_count"],
        exec_time_ms=result["exec_time_ms"],
        risk_level=risk_level,
        db=db,
    )
    
    # Log to audit trail (hashed user_id and query)
    await log_audit(
        user_id=user["id"],
        sql_text=req.sql,
        rows_affected=result["row_count"],
        exec_time_ms=result["exec_time_ms"],
        risk_level=risk_level,
        db=db,
    )
    
    return {
        "columns": result["columns"],
        "rows": result["rows"],
        "row_count": result["row_count"],
        "exec_time_ms": result["exec_time_ms"],
        "risk_level": risk_level,
        "history_id": history_id,
    }


@router.post("/explain")
@limiter.limit("10/5minutes")
async def explain_query(
    request: Request,
    req: ExplainRequest,
    user: dict = Depends(get_current_user),
):
    """Get a plain-English explanation of a SQL query.
    
    Sends the SQL to the AI service for explanation.
    Useful when users want to understand generated queries before executing.
    """
    explanation = await explain_sql(req.sql, req.dialect)
    
    return {
        "sql": req.sql,
        "explanation": explanation,
    }


@router.post("/full")
@limiter.limit("5/5minutes")
async def full_pipeline(
    request: Request,
    req: FullPipelineRequest,
    user: dict = Depends(get_current_user),
    db=Depends(get_db),
):
    """Full pipeline: generate SQL → validate → optionally execute.
    
    This is the main endpoint the frontend uses. It:
        1. Fetches the cached schema
        2. Generates SQL from the natural language question
        3. Validates the generated SQL with sqlglot
        4. Assesses risk level
        5. If auto_execute=True and risk is "safe", executes automatically
        6. Returns everything the frontend needs to display

    If auto_execute is False (default), the SQL is generated and validated
    but NOT executed — the user must explicitly click "Execute" in the UI.
    """
    # Verify the connection belongs to this user
    conn = await db.fetchrow(
        "SELECT id, dialect FROM user_connections WHERE id = $1 AND user_id = $2",
        req.connection_id,
        user["id"],
    )
    if not conn:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Connection not found",
        )
    
    # Fetch cached schema
    schema_rows = await db.fetch(
        "SELECT table_name, column_data FROM schema_cache WHERE connection_id = $1",
        req.connection_id,
    )
    
    if not schema_rows:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No schema cached for this connection. Use /api/connections/{id}/refresh first.",
        )
    
    schema_tables = [
        {
            "table_name": row["table_name"],
            "columns": json.loads(row["column_data"])
            if isinstance(row["column_data"], str)
            else row["column_data"],
        }
        for row in schema_rows
    ]
    
    # Step 1: Generate SQL
    ai_result = await generate_sql(
        question=req.question,
        schema_tables=schema_tables,
        dialect=conn["dialect"],
    )
    
    generated_sql = ai_result["sql"]
    
    # Step 2: Validate
    validation = validate_sql(generated_sql, conn["dialect"])
    
    # Step 3: Assess risk
    risk_level = assess_risk(generated_sql)
    # Override with AI's risk assessment if it's more conservative
    ai_risk = ai_result.get("risk_level", "safe")
    if ai_risk == "dangerous" or risk_level == "dangerous":
        risk_level = "dangerous"
    elif ai_risk == "moderate" or risk_level == "moderate":
        risk_level = "moderate"
    
    response = {
        "question": req.question,
        "sql": generated_sql,
        "explanation": ai_result.get("explanation", ""),
        "risk_level": risk_level,
        "suggestions": ai_result.get("suggestions", []),
        "validation": validation,
        "provider_used": ai_result.get("provider_used", "unknown"),
        "executed": False,
        "result": None,
    }
    
    # Step 4: Auto-execute if requested and safe
    if req.auto_execute and validation["valid"] and risk_level == "safe":
        try:
            exec_result = await execute_query(req.connection_id, generated_sql, db)
            
            # Log to history
            history_id = await log_query_history(
                user_id=user["id"],
                connection_id=req.connection_id,
                sql_text=generated_sql,
                row_count=exec_result["row_count"],
                exec_time_ms=exec_result["exec_time_ms"],
                risk_level=risk_level,
                db=db,
            )
            
            # Log to audit
            await log_audit(
                user_id=user["id"],
                sql_text=generated_sql,
                rows_affected=exec_result["row_count"],
                exec_time_ms=exec_result["exec_time_ms"],
                risk_level=risk_level,
                db=db,
            )
            
            response["executed"] = True
            response["result"] = {
                "columns": exec_result["columns"],
                "rows": exec_result["rows"],
                "row_count": exec_result["row_count"],
                "exec_time_ms": exec_result["exec_time_ms"],
                "history_id": history_id,
            }
        except Exception as e:
            response["result"] = {"error": str(e)}
    
    return response
