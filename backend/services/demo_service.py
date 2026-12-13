"""
QueryMind — Demo Database Service (Schema-Per-User Isolation)

Provides a sandboxed demo database experience. Each user gets their own
PostgreSQL schema (e.g., demo_user_42) with pre-populated sample tables.

This allows users to explore QueryMind's features without connecting
their own database. Each schema is fully isolated — users cannot see
or modify other users' demo data.

Sample tables created per user:
    - employees (id, name, department, salary, hire_date)
    - departments (id, name, budget, location)
    - projects (id, name, department_id, start_date, status)
    - assignments (id, employee_id, project_id, role, hours)

SECURITY PROPERTY:
    Each user's demo schema is isolated via PostgreSQL's SET search_path.
    Cross-schema access is prevented by the schema naming convention
    and per-query search_path setting.
"""

import os
import re

import asyncpg
import sqlglot
from sqlglot import exp
from dotenv import load_dotenv

load_dotenv()


async def _get_demo_connection() -> asyncpg.Connection:
    """Get a connection to the demo database (same as metadata DB)."""
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise RuntimeError("DATABASE_URL not set.")
    return await asyncpg.connect(database_url, timeout=10)


def _schema_name(user_id: int) -> str:
    """Generate the schema name for a user's demo database."""
    return f"demo_user_{user_id}"


async def create_demo_schema(user_id: int) -> dict:
    """Create an isolated demo schema with sample tables for a user.
    
    If the schema already exists, it is dropped and recreated
    (fresh start on each call).
    
    Args:
        user_id: The user's ID.
    
    Returns:
        dict with keys: schema_name, tables_created, rows_inserted.
    """
    schema = _schema_name(user_id)
    conn = await _get_demo_connection()
    
    try:
        # Drop existing schema if any (fresh start)
        await conn.execute(f'DROP SCHEMA IF EXISTS "{schema}" CASCADE')
        
        # Create the isolated schema
        await conn.execute(f'CREATE SCHEMA "{schema}"')
        
        # Set search_path to the user's schema
        await conn.execute(f'SET search_path TO "{schema}"')
        
        # Create sample tables
        await conn.execute("""
            CREATE TABLE departments (
                id SERIAL PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                budget DECIMAL(12, 2),
                location VARCHAR(100)
            )
        """)
        
        await conn.execute("""
            CREATE TABLE employees (
                id SERIAL PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                department_id INTEGER REFERENCES departments(id),
                salary DECIMAL(10, 2),
                hire_date DATE,
                email VARCHAR(255)
            )
        """)
        
        await conn.execute("""
            CREATE TABLE projects (
                id SERIAL PRIMARY KEY,
                name VARCHAR(200) NOT NULL,
                department_id INTEGER REFERENCES departments(id),
                start_date DATE,
                end_date DATE,
                status VARCHAR(20) DEFAULT 'active'
            )
        """)
        
        await conn.execute("""
            CREATE TABLE assignments (
                id SERIAL PRIMARY KEY,
                employee_id INTEGER REFERENCES employees(id),
                project_id INTEGER REFERENCES projects(id),
                role VARCHAR(50),
                hours INTEGER
            )
        """)
        
        # Insert sample data — departments
        await conn.execute("""
            INSERT INTO departments (name, budget, location) VALUES
            ('Engineering', 500000.00, 'Building A - Floor 3'),
            ('Marketing', 250000.00, 'Building B - Floor 1'),
            ('Sales', 300000.00, 'Building A - Floor 1'),
            ('Human Resources', 150000.00, 'Building B - Floor 2'),
            ('Finance', 200000.00, 'Building A - Floor 2')
        """)
        
        # Insert sample data — employees
        await conn.execute("""
            INSERT INTO employees (name, department_id, salary, hire_date, email) VALUES
            ('Alice Johnson', 1, 95000.00, '2021-03-15', 'alice.j@company.com'),
            ('Bob Smith', 1, 105000.00, '2020-07-01', 'bob.s@company.com'),
            ('Carol Williams', 2, 78000.00, '2022-01-10', 'carol.w@company.com'),
            ('David Brown', 3, 82000.00, '2021-09-20', 'david.b@company.com'),
            ('Eva Martinez', 1, 110000.00, '2019-11-05', 'eva.m@company.com'),
            ('Frank Lee', 4, 72000.00, '2023-02-14', 'frank.l@company.com'),
            ('Grace Kim', 2, 85000.00, '2020-04-22', 'grace.k@company.com'),
            ('Henry Wilson', 5, 90000.00, '2021-06-30', 'henry.w@company.com'),
            ('Ivy Chen', 3, 76000.00, '2022-08-18', 'ivy.c@company.com'),
            ('Jack Davis', 1, 115000.00, '2018-12-01', 'jack.d@company.com'),
            ('Karen Taylor', 5, 88000.00, '2020-10-15', 'karen.t@company.com'),
            ('Leo Garcia', 3, 79000.00, '2023-01-05', 'leo.g@company.com')
        """)
        
        # Insert sample data — projects
        await conn.execute("""
            INSERT INTO projects (name, department_id, start_date, end_date, status) VALUES
            ('Website Redesign', 1, '2024-01-15', '2024-06-30', 'active'),
            ('Mobile App v2', 1, '2024-03-01', NULL, 'active'),
            ('Q2 Marketing Campaign', 2, '2024-04-01', '2024-06-30', 'active'),
            ('Sales Dashboard', 3, '2024-02-01', '2024-05-15', 'completed'),
            ('HR System Upgrade', 4, '2024-01-01', '2024-12-31', 'active'),
            ('Annual Audit', 5, '2024-06-01', '2024-08-31', 'active'),
            ('AI Chatbot', 1, '2024-05-01', NULL, 'active')
        """)
        
        # Insert sample data — assignments
        await conn.execute("""
            INSERT INTO assignments (employee_id, project_id, role, hours) VALUES
            (1, 1, 'Frontend Developer', 120),
            (2, 1, 'Backend Developer', 150),
            (5, 2, 'Tech Lead', 200),
            (10, 2, 'Senior Developer', 180),
            (1, 7, 'ML Engineer', 80),
            (3, 3, 'Campaign Manager', 160),
            (7, 3, 'Content Creator', 140),
            (4, 4, 'Data Analyst', 100),
            (9, 4, 'Sales Coordinator', 90),
            (6, 5, 'HR Specialist', 200),
            (8, 6, 'Financial Analyst', 120),
            (11, 6, 'Senior Accountant', 130),
            (12, 4, 'Sales Representative', 80)
        """)
        
        return {
            "schema_name": schema,
            "tables_created": 4,
            "rows_inserted": {
                "departments": 5,
                "employees": 12,
                "projects": 7,
                "assignments": 13,
            },
        }
    finally:
        await conn.close()


async def get_demo_schema_tables(user_id: int) -> list[dict]:
    """Get the schema structure for a user's demo database.
    
    Returns the same format as schema_service.extract_schema()
    so it can be used with the AI service for query generation.
    
    Args:
        user_id: The user's ID.
    
    Returns:
        List of table dicts with table_name and columns.
    """
    schema = _schema_name(user_id)
    conn = await _get_demo_connection()
    
    try:
        rows = await conn.fetch("""
            SELECT 
                c.table_name,
                c.column_name,
                c.data_type,
                (pk.column_name IS NOT NULL) AS is_pk,
                (fk.column_name IS NOT NULL) AS is_fk
            FROM information_schema.columns c
            LEFT JOIN (
                SELECT ku.table_name, ku.column_name
                FROM information_schema.table_constraints tc
                JOIN information_schema.key_column_usage ku 
                    ON tc.constraint_name = ku.constraint_name
                    AND tc.table_schema = ku.table_schema
                WHERE tc.constraint_type = 'PRIMARY KEY'
                    AND tc.table_schema = $1
            ) pk ON c.table_name = pk.table_name AND c.column_name = pk.column_name
            LEFT JOIN (
                SELECT ku.table_name, ku.column_name
                FROM information_schema.table_constraints tc
                JOIN information_schema.key_column_usage ku 
                    ON tc.constraint_name = ku.constraint_name
                    AND tc.table_schema = ku.table_schema
                WHERE tc.constraint_type = 'FOREIGN KEY'
                    AND tc.table_schema = $1
            ) fk ON c.table_name = fk.table_name AND c.column_name = fk.column_name
            WHERE c.table_schema = $1
            ORDER BY c.table_name, c.ordinal_position
        """, schema)
        
        # Group columns by table
        tables: dict[str, list] = {}
        for row in rows:
            table_name = row["table_name"]
            if table_name not in tables:
                tables[table_name] = []
            tables[table_name].append({
                "name": row["column_name"],
                "type": row["data_type"],
                "is_pk": row["is_pk"],
                "is_fk": row["is_fk"],
            })
        
        return [
            {"table_name": name, "columns": cols}
            for name, cols in tables.items()
        ]
    finally:
        await conn.close()


def _validate_demo_isolation(sql: str, user_schema: str) -> None:
    """Prevent demo queries from accessing other schemas (e.g., public metadata or other users)."""
    if re.search(r"\b(?:SET|RESET)\s+(?:LOCAL\s+)?search_path\b", sql, re.IGNORECASE):
        raise ValueError("Changing search_path is not allowed in demo mode.")

    try:
        statements = [s for s in sqlglot.parse(sql, dialect="postgres") if s is not None]
    except sqlglot.errors.ParseError as e:
        raise ValueError(f"Invalid SQL: {e}")

    if len(statements) != 1:
        raise ValueError("Only a single SQL statement is allowed per demo query.")

    stmt = statements[0]
    if isinstance(stmt, (exp.Create, exp.Drop, exp.Alter)):
        kind = str(stmt.args.get("kind") or "").upper()
        if kind in ("SCHEMA", "DATABASE"):
            raise ValueError(f"{kind} operations are not allowed in demo mode.")

    uses_info_schema = False
    for table in stmt.find_all(exp.Table):
        schema_name = (table.db or "").lower()
        table_name = (table.name or "").lower()

        if table_name.startswith("pg_") or schema_name == "pg_catalog":
            raise ValueError("Access to system catalogs is not allowed in demo mode.")

        if schema_name == "information_schema":
            uses_info_schema = True
        elif schema_name and schema_name != user_schema.lower():
            raise ValueError(f"Access to schema '{table.db}' is not allowed in demo mode.")

    if uses_info_schema:
        for literal in stmt.find_all(exp.Literal):
            if literal.is_string:
                val = literal.this.lower()
                if val == "public" or (val.startswith("demo_user_") and val != user_schema.lower()):
                    raise ValueError(
                        "Cross-schema metadata access is not allowed in demo mode. "
                        "Use table_schema = current_schema()."
                    )


async def execute_demo_query(user_id: int, sql: str) -> dict:
    """Execute a query against a user's demo schema.
    
    Sets search_path to the user's schema before execution,
    ensuring complete isolation from other users' data.
    
    Args:
        user_id: The user's ID.
        sql: The SQL query to execute.
    
    Returns:
        dict with keys: columns, rows, row_count.
    """
    import time
    
    schema = _schema_name(user_id)
    _validate_demo_isolation(sql, schema)
    conn = await _get_demo_connection()
    
    start_time = time.time()
    
    try:
        # Set search_path to user's schema — isolation enforced here
        await conn.execute(f'SET search_path TO "{schema}"')
        await conn.execute("SET statement_timeout = '30s'")
        
        sql_stripped = re.sub(
            r"^\s*(?:--[^\n]*(?:\n|$)|/\*[\s\S]*?\*/\s*)+", "", sql
        ).strip().upper()
        if sql_stripped.startswith(("SELECT", "WITH", "SHOW", "EXPLAIN", "VALUES")):
            rows = await conn.fetch(sql)
            
            if rows:
                columns = list(rows[0].keys())
                data = [
                    {k: _serialize(v) for k, v in dict(row).items()}
                    for row in rows[:500]
                ]
            else:
                columns = []
                data = []
            
            exec_time_ms = int((time.time() - start_time) * 1000)
            return {
                "columns": columns,
                "rows": data,
                "row_count": len(rows),
                "exec_time_ms": exec_time_ms,
            }
        else:
            result = await conn.execute(sql)
            affected = 0
            if result:
                parts = result.split()
                if len(parts) >= 2 and parts[-1].isdigit():
                    affected = int(parts[-1])
            
            exec_time_ms = int((time.time() - start_time) * 1000)
            return {
                "columns": [],
                "rows": [],
                "row_count": affected,
                "exec_time_ms": exec_time_ms,
            }
    finally:
        await conn.close()


async def delete_demo_schema(user_id: int) -> bool:
    """Delete a user's demo schema and all its data.
    
    Called when a user wants to reset their demo or when
    cleaning up after account deletion.
    """
    schema = _schema_name(user_id)
    conn = await _get_demo_connection()
    
    try:
        await conn.execute(f'DROP SCHEMA IF EXISTS "{schema}" CASCADE')
        return True
    finally:
        await conn.close()


def _serialize(value):
    """Convert database values to JSON-serializable types."""
    if value is None:
        return None
    if isinstance(value, (int, float, str, bool)):
        return value
    if isinstance(value, bytes):
        return value.hex()
    return str(value)
