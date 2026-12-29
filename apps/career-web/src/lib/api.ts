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
  migration_target?: string;
  sync_endpoint?: string;
  postgres?: string;
  pgvector?: string;
  redis?: string;
  [k: string]: unknown;
};

export type SyncStatusResponse = {
  status: string;
  human_submit_required: boolean;
  postgres?: {
    status?: string;
    pgvector?: { status?: string; version?: string };
    migration_level?: string;
    counts?: {
      applications: number;
      career_artifact: number;
      opportunity_queue: number;
      legacy_queue?: number;
      synthetic_artifacts?: number;
      search_profile: number;
      search_watchlist: number;
    };
  };
  redis?: { status?: string; active_intake_locks?: number };
  litellm?: { status?: string; models?: Record<string, string> };
  nodered?: { status?: string; webhooks?: Record<string, string> };
  hermes?: { last_search_runner_at?: string | null; last_apply_runner_at?: string | null; cron_source?: string };
  timestamp?: string;
};

export type JobPreviewResponse = {
  ok: boolean;
  status: "extracted" | "blocked" | "expired";
  source?: string;
  reason?: string;
  blocked_signal?: string | null;
  normalized_url?: string | null;
  message?: string;
  human_submit_required: boolean;
  extracted?: {
    company: string;
    role_title: string;
    location: string;
    work_mode: "Remote" | "Hybrid" | "Onsite";
    salary_min: number | null;
    salary_max: number | null;
    travel_pct: number;
    jd_text: string;
  };
};

export const api = {
  health: () => apiFetch<HealthResponse>("/healthz"),
  syncStatus: () => apiFetch<SyncStatusResponse>("/v1/system/sync-status"),
  previewJobUrl: (payload: { url?: string; jd_text?: string }) =>
    apiFetch<JobPreviewResponse>("/v1/jobs/preview-url", { method: "POST", body: JSON.stringify(payload) }),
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
