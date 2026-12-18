// Every call to the DocGuard API goes through this file, so the address,
// the login token and error handling live in one place.

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const TOKEN_KEY = "docguard_token";

export type User = { id: number; email: string; created_at: string };
export type Role = "owner" | "member" | "viewer";
export type Team = { id: number; name: string; created_at: string; my_role: Role };
export type Member = { user_id: number; email: string; role: Role };
export type TeamDetail = Team & { members: Member[] };
export type Visibility = "team" | "restricted";
export type Doc = {
  id: number;
  team_id: number;
  filename: string;
  size_bytes: number;
  visibility: Visibility;
  uploaded_by: number;
};
export type DocDetail = Doc & { content: string };
export type Citation = {
  number: number;
  document_id: number;
  filename: string;
  chunk_index: number;
  text: string;
  score: number;
};
export type AskResult = { answer: string; citations: Citation[] };
export type AuditEntry = {
  id: number;
  user_email: string;
  question: string;
  sources: { document_id: number; filename: string }[];
  created_at: string;
};

/** An error from the API, with its HTTP status (401, 404, 409, 422...). */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// The login token is kept in the browser's localStorage so you stay logged in after a refresh.
// (Simple and common for learning projects; production apps often use secure cookies instead.)
export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_URL}${path}`, { ...options, headers });

  if (!response.ok) {
    // FastAPI sends {"detail": "message"}, or a list of problems for validation errors (422).
    const body = await response.json().catch(() => ({}));
    const detail = typeof body.detail === "string" ? body.detail : body.detail?.[0]?.msg;
    throw new ApiError(response.status, detail ?? `Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}

export const api = {
  register: (email: string, password: string) =>
    request<User>("/auth/register", { method: "POST", body: JSON.stringify({ email, password }) }),

  login: async (email: string, password: string) => {
    const result = await request<{ access_token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setToken(result.access_token);
  },

  me: () => request<User>("/auth/me"),

  // ---------- teams ----------
  listTeams: () => request<Team[]>("/teams"),

  createTeam: (name: string) =>
    request<Team>("/teams", { method: "POST", body: JSON.stringify({ name }) }),

  getTeam: (teamId: number) => request<TeamDetail>(`/teams/${teamId}`),

  addMember: (teamId: number, email: string, role: Role) =>
    request<Member>(`/teams/${teamId}/members`, {
      method: "POST",
      body: JSON.stringify({ email, role }),
    }),

  changeRole: (teamId: number, userId: number, role: Role) =>
    request<Member>(`/teams/${teamId}/members/${userId}`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }),

  // ---------- documents ----------
  listDocuments: (teamId: number) => request<Doc[]>(`/teams/${teamId}/documents`),

  // Files are sent as FormData (multipart), not JSON. request() leaves Content-Type
  // unset for FormData so the browser can add the right boundary itself.
  uploadDocument: (teamId: number, file: File, visibility: Visibility) => {
    const form = new FormData();
    form.append("file", file);
    form.append("visibility", visibility);
    return request<Doc>(`/teams/${teamId}/documents`, { method: "POST", body: form });
  },

  getDocument: (documentId: number) => request<DocDetail>(`/documents/${documentId}`),

  grantAccess: (documentId: number, email: string) =>
    request<{ access: string }>(`/documents/${documentId}/access`, {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  // ---------- audit log (owners only) ----------
  getAudit: (teamId: number) => request<AuditEntry[]>(`/teams/${teamId}/audit`),

  // ---------- ask ----------
  ask: (teamId: number, question: string) =>
    request<AskResult>(`/teams/${teamId}/ask`, {
      method: "POST",
      body: JSON.stringify({ question }),
    }),
};

/** Turn any caught error into a message we can show the user. */
export function errorMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : "Can't reach the server. Is the API running?";
}
