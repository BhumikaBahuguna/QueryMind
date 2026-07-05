# QueryMind — API Reference

All backend API endpoints are documented here. Updated as each phase adds new endpoints.

---

## Base URL

- **Local Development:** `http://localhost:8000`
- **Production:** *(will be updated after Railway deployment)*

## Authentication

All protected endpoints require a Bearer token in the `Authorization` header:

```
Authorization: Bearer <access_token>
```

---

## Endpoints

> Endpoints will be added here as they are implemented in each phase.

### Auth Endpoints
*(Phase 3)*

#### `POST /api/auth/register`
Creates a new user account and returns JWT tokens.
- **Auth Required:** No
- **Request Body:**
  ```json
  {
    "email": "user@example.com",
    "password": "securepassword",
    "name": "John Doe"
  }
  ```
- **Response (201 Created):**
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

#### `POST /api/auth/login`
Authenticates a user and returns JWT tokens. Compatible with Swagger UI.
- **Auth Required:** No
- **Request Body (form-data):**
  - `username`: "user@example.com"
  - `password`: "securepassword"
- **Response (200 OK):** Same as `/register`.

#### `GET /api/auth/me`
Returns the current authenticated user's profile.
- **Auth Required:** Yes (Bearer token)
- **Response (200 OK):**
  ```json
  {
    "id": 1,
    "email": "user@example.com",
    "name": "John Doe",
    "role": "VIEWER"
  }
  ```

### Connection Endpoints
*(Phase 4)*

### Query Endpoints
*(Phase 6)*

#### `POST /api/query/chart-insight`
Generates a concise AI-powered title and insight for query results.
- **Auth Required:** Yes (Bearer token)
- **Request Body:**
  ```json
  {
    "sql": "SELECT department, COUNT(*) FROM employees GROUP BY department",
    "columns": ["department", "count"],
    "row_count": 5
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "title": "Employee Count by Department",
    "insight": "Engineering represents 45% of total employees."
  }
  ```

### History Endpoints
*(Phase 6)*

---

*This document is updated every time a new endpoint is created.*
