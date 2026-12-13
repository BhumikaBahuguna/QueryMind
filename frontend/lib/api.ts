import axios, { type AxiosInstance, type AxiosError } from "axios";

/* ─── Axios Instance ──────────────────────────────────────────────────────── */

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000, // 60s — AI generation can take time
  headers: { "Content-Type": "application/json" },
});

/* ─── Request Interceptor — attach JWT ────────────────────────────────────── */

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("qm_access_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

/* ─── Response Interceptor — handle errors ────────────────────────────────── */

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ detail?: string }>) => {
    if (error.response?.status === 401) {
      // Token expired or invalid — clear and redirect to login
      if (typeof window !== "undefined") {
        localStorage.removeItem("qm_access_token");
        localStorage.removeItem("qm_refresh_token");
        localStorage.removeItem("qm_user");
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

/* ─── Auth API ────────────────────────────────────────────────────────────── */

export interface User {
  id: number;
  email: string;
  name: string;
  role: string;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}

export const authApi = {
  register: async (name: string, email: string, password: string) => {
    const { data } = await api.post<AuthResponse>("/api/auth/register", {
      name,
      email,
      password,
    });
    return data;
  },

  login: async (email: string, password: string) => {
    const params = new URLSearchParams();
    params.append("username", email);
    params.append("password", password);
    const { data } = await api.post<AuthResponse>("/api/auth/login", params, {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
    return data;
  },

  getMe: async () => {
    const { data } = await api.get<User>("/api/auth/me");
    return data;
  },
};

/* ─── Connections API ─────────────────────────────────────────────────────── */

export interface Connection {
  id: number;
  name: string;
  dialect: string;
  created_at: string;
  schema_cached?: boolean;
}

export interface ConnectionCreate {
  name: string;
  db_type?: string;
  connection_string: string;
}

export const connectionsApi = {
  list: async () => {
    const { data } = await api.get<Connection[]>("/api/connections/");
    return data;
  },

  create: async (payload: ConnectionCreate) => {
    const { data } = await api.post<{
      connection: Connection;
      schema?: { tables_cached?: number; warning?: string };
    }>("/api/connections/", {
      name: payload.name,
      connection_string: payload.connection_string,
    });
    return {
      ...data.connection,
      schema_cached: (data.schema?.tables_cached ?? 0) > 0,
    };
  },

  test: async (connectionString: string) => {
    const { data } = await api.post<{ success: boolean; message: string }>(
      "/api/connections/test",
      { connection_string: connectionString }
    );
    return data;
  },

  getSchema: async (connectionId: number) => {
    const { data } = await api.get<{
      tables: Array<{
        table_name: string;
        columns: Array<{
          name: string;
          type: string;
          is_pk: boolean;
          is_fk: boolean;
        }>;
      }>;
    }>(`/api/connections/${connectionId}/schema`);
    return data;
  },

  delete: async (connectionId: number) => {
    await api.delete(`/api/connections/${connectionId}`);
  },
};

/* ─── Query API ───────────────────────────────────────────────────────────── */

export interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
  row_count: number;
  exec_time_ms: number;
  risk_level?: string;
}

export interface GenerateResponse {
  question: string;
  sql: string;
  explanation: string;
  risk_level: string;
  suggestions: string[];
  validation: { valid: boolean; errors: string[]; parsed_type: string };
  provider_used: string;
  executed: boolean;
  result: QueryResult | null;
}

export const queryApi = {
  generate: async (question: string, connectionId: number) => {
    const { data } = await api.post<GenerateResponse>("/api/query/generate", {
      question,
      connection_id: connectionId,
    });
    return data;
  },

  execute: async (sql: string, connectionId: number) => {
    const { data } = await api.post<QueryResult>("/api/query/execute", {
      sql,
      connection_id: connectionId,
    });
    return data;
  },

  explain: async (sql: string) => {
    const { data } = await api.post<{ explanation: string }>(
      "/api/query/explain",
      { sql }
    );
    return data;
  },

  fullPipeline: async (
    question: string,
    connectionId: number,
    autoExecute: boolean = false
  ) => {
    const { data } = await api.post<GenerateResponse>("/api/query/full", {
      question,
      connection_id: connectionId,
      auto_execute: autoExecute,
    });
    return data;
  },

  chartInsight: async (sql: string, columns: string[], rowCount: number) => {
    const { data } = await api.post<{ title: string; insight: string }>(
      "/api/query/chart-insight",
      { sql, columns, row_count: rowCount }
    );
    return data;
  },
};

/* ─── Demo API ────────────────────────────────────────────────────────────── */

export interface DemoSetupResponse {
  message: string;
  schema_name: string;
  tables_created: number;
  rows_inserted: Record<string, number>;
}

export const demoApi = {
  setup: async () => {
    const { data } = await api.post<DemoSetupResponse>("/api/demo/setup");
    return data;
  },

  getSchema: async () => {
    const { data } = await api.get<{
      tables: Array<{
        table_name: string;
        columns: Array<{
          name: string;
          type: string;
          is_pk: boolean;
          is_fk: boolean;
        }>;
      }>;
      table_count: number;
    }>("/api/demo/schema");
    return data;
  },

  query: async (sql: string) => {
    const { data } = await api.post<
      QueryResult & { risk_level: string }
    >("/api/demo/query", { sql });
    return data;
  },

  generate: async (question: string, autoExecute: boolean = true) => {
    const { data } = await api.post<GenerateResponse>("/api/demo/generate", {
      question,
      auto_execute: autoExecute,
    });
    return data;
  },

  reset: async () => {
    const { data } = await api.post<DemoSetupResponse>("/api/demo/reset");
    return data;
  },
};

/* ─── History API ─────────────────────────────────────────────────────────── */

export interface HistoryEntry {
  id: number;
  sql_text: string;
  row_count: number | null;
  exec_time_ms: number | null;
  risk_level: string;
  connection_name?: string;
  created_at: string;
  question?: string;
  generated_sql?: string;
  execution_status?: string;
}

export const historyApi = {
  list: async (connectionId?: number) => {
    const params = connectionId ? `?connection_id=${connectionId}` : "";
    const { data } = await api.get<
      HistoryEntry[] | { history?: HistoryEntry[] }
    >(`/api/history/${params}`);
    return Array.isArray(data) ? data : (data.history ?? []);
  },

  get: async (historyId: number) => {
    const { data } = await api.get<HistoryEntry>(`/api/history/${historyId}`);
    return data;
  },
};

/* ─── Error Helper ────────────────────────────────────────────────────────── */

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (error.response?.status === 429) return "Rate limit exceeded. Please wait.";
    if (error.response?.status === 413) return "Request too large.";
    return error.message || "An unexpected error occurred.";
  }
  if (error instanceof Error) return error.message;
  return "An unexpected error occurred.";
}

export default api;
