"""
QueryMind — Demo Database Router

Endpoints:
    POST /api/demo/setup           — Create a demo schema with sample data
    GET  /api/demo/schema          — Get the demo schema structure
    POST /api/demo/query           — Execute a query against the demo schema
    POST /api/demo/generate        — Generate + execute SQL from natural language (demo)
    DELETE /api/demo/reset         — Delete and recreate the demo schema

All endpoints require authentication (Bearer token).
The demo uses the same Railway PostgreSQL database but with isolated schemas.
"""

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel

from routers.auth import get_current_user
from utils.database import get_db
from utils.rate_limiter import limiter
from services.demo_service import (
    create_demo_schema,
    get_demo_schema_tables,
    execute_demo_query,
    delete_demo_schema,
)
from services.ai_service import generate_sql
from services.query_service import validate_sql, assess_risk, log_query_history, log_audit

router = APIRouter()


# ─── Request/Response Models ──────────────────────────────────────────────────


class DemoQueryRequest(BaseModel):
    """Request to execute a SQL query against the demo database."""
    sql: str


class DemoGenerateRequest(BaseModel):
    """Request to generate and execute SQL from natural language."""
    question: str
    auto_execute: bool = True


# ─── Endpoints ────────────────────────────────────────────────────────────────


@router.post("/setup")
async def setup_demo(
    user: dict = Depends(get_current_user),
):
    """Create a demo schema with sample data for the current user.
    
    Creates 4 tables (departments, employees, projects, assignments)
    with realistic sample data. If a demo schema already exists,
    it is dropped and recreated (fresh start).
    """
    result = await create_demo_schema(user["id"])
    return {
        "message": "Demo database created successfully!",
        **result,
    }


@router.get("/schema")
async def get_demo_schema_endpoint(
    user: dict = Depends(get_current_user),
):
    """Get the schema structure of the user's demo database.
    
    Returns table names and column structures, identical to the
    format used for real database connections.
    """
    tables = await get_demo_schema_tables(user["id"])
    
    if not tables:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Demo schema not found. Call POST /api/demo/setup first.",
        )
    
    return {
        "tables": tables,
        "table_count": len(tables),
    }


@router.post("/query")
@limiter.limit("10/5minutes")
async def query_demo(
    request: Request,
    req: DemoQueryRequest,
    user: dict = Depends(get_current_user),
    db=Depends(get_db),
):
    """Execute a SQL query against the user's demo schema.
    
    The query runs in the user's isolated schema — no access to
    other users' data or the main QueryMind metadata tables.
    """
    # Validate SQL syntax
    validation = validate_sql(req.sql, "postgresql")
    if not validation["valid"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"SQL validation failed: {'; '.join(validation['errors'])}",
        )
    
    risk_level = assess_risk(req.sql)
    
    try:
        result = await execute_demo_query(user["id"], req.sql)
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
    
    return {
        "columns": result["columns"],
        "rows": result["rows"],
        "row_count": result["row_count"],
        "exec_time_ms": result["exec_time_ms"],
        "risk_level": risk_level,
    }


@router.post("/generate")
@limiter.limit("5/5minutes")
async def generate_demo_query(
    request: Request,
    req: DemoGenerateRequest,
    user: dict = Depends(get_current_user),
    db=Depends(get_db),
):
    """Generate SQL from natural language and optionally execute against demo.
    
    Full pipeline for the demo database:
        1. Fetch demo schema structure
        2. Generate SQL via AI
        3. Validate with sqlglot
        4. Optionally execute if safe
    """
    # Get demo schema
    schema_tables = await get_demo_schema_tables(user["id"])
    
    if not schema_tables:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Demo schema not found. Call POST /api/demo/setup first.",
        )
    
    # Generate SQL
    ai_result = await generate_sql(
        question=req.question,
        schema_tables=schema_tables,
        dialect="postgresql",
    )
    
    generated_sql = ai_result["sql"]
    
    # Validate
    validation = validate_sql(generated_sql, "postgresql")
    risk_level = assess_risk(generated_sql)
    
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
    
    # Auto-execute if requested and safe
    if req.auto_execute and validation["valid"] and risk_level == "safe":
        try:
            exec_result = await execute_demo_query(user["id"], generated_sql)
            response["executed"] = True
            response["result"] = exec_result
        except Exception as e:
            response["result"] = {"error": str(e)}
    
    return response


@router.delete("/reset")
async def reset_demo(
    user: dict = Depends(get_current_user),
):
    """Delete the demo schema and recreate it with fresh sample data.
    
    Equivalent to calling DELETE + POST /setup.
    """
    await delete_demo_schema(user["id"])
    result = await create_demo_schema(user["id"])
    return {
        "message": "Demo database reset successfully!",
        **result,
    }
