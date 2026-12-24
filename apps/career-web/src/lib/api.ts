const TOKEN_KEY = "career_tally_token";

function getBaseUrl(): string {
  const cfg = (window as unknown as { __CAREER_TALLY_CONFIG__?: { apiBaseUrl?: string } }).__CAREER_TALLY_CONFIG__;
  return (cfg?.apiBaseUrl ?? "").replace(/\/$/, "");
}

export function getToken(): string {
  try {
    return sessionStorage.getItem(TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
}

export async function apiFetch<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  const res = await fetch(`${getBaseUrl()}${path}`, { ...init, headers });
  if (res.status === 401) {
    window.dispatchEvent(new Event("ct-signout"));
    throw new Error("Unauthorized (401). Please sign in again.");
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    throw new Error(data?.error || data?.message || `HTTP ${res.status}`);
  }
  return data as T;
}

export type HealthResponse = {
  status?: string;
  postgres?: string;
  pgvector?: string;
  redis?: string;
  [k: string]: unknown;
};

export const api = {
  health: () => apiFetch<HealthResponse>("/healthz"),
  listQueue: (params?: { state?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.state) qs.set("state", params.state);
    if (params?.limit) qs.set("limit", String(params.limit));
    const q = qs.toString();
    return apiFetch<{ items?: unknown[]; queue?: unknown[] }>(`/v1/queue${q ? `?${q}` : ""}`);
  },
  getQueueItem: (id: string) => apiFetch(`/v1/queue/${encodeURIComponent(id)}`),
  importQueue: (payload: Record<string, unknown>) =>
    apiFetch("/v1/queue/import", { method: "POST", body: JSON.stringify(payload) }),
  transitionQueue: (id: string, payload: Record<string, unknown>) =>
    apiFetch(`/v1/queue/${encodeURIComponent(id)}/transition`, { method: "POST", body: JSON.stringify(payload) }),
  listDispatches: () => apiFetch("/v1/dispatches"),
  listFeedback: () => apiFetch("/v1/feedback"),
  createFeedback: (payload: Record<string, unknown>) =>
    apiFetch("/v1/feedback", { method: "POST", body: JSON.stringify(payload) }),
};
