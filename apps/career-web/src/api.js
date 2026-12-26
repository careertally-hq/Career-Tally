import { getRuntimeConfig } from './runtimeConfig.js';

export const QUEUE_STATES = [
  'discovered',
  'audited',
  'queued_for_apply',
  'target_company_learning',
  'apply_prepped',
  'submitted',
  'interview',
  'skipped'
];

export const DISPATCH_STATUSES = [
  'QUEUED',
  'COMPILING',
  'VALIDATED',
  'DISPATCHED',
  'FAILED'
];

export const ARTIFACT_TYPES = [
  'RESUME',
  'CV',
  'COVER_LETTER',
  'AUDIT',
  'APPLICATION_ANSWERS',
  'INTERVIEW',
  'STAR',
  'PROFILE',
  'OTHER'
];

function buildUrl(path) {
  const { apiBaseUrl } = getRuntimeConfig();
  return `${apiBaseUrl}${path}`;
}

async function requestJson(path, { token = '', method = 'GET', body } = {}) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers['content-type'] = 'application/json';

  const res = await fetch(buildUrl(path), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = { error: `HTTP_${res.status}` };
  }

  if (!res.ok) {
    const err = new Error(payload?.message || payload?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.code = payload?.error || `HTTP_${res.status}`;
    err.payload = payload;
    throw err;
  }
  return payload;
}

export const api = {
  getHealth: () => requestJson('/healthz'),
  getQueue: (token, state = '') =>
    requestJson(`/v1/queue${state ? `?state=${encodeURIComponent(state)}` : ''}`, { token }),
  importQueueLinks: (token, payload) =>
    requestJson('/v1/queue/import', {
      token,
      method: 'POST',
      body: payload
    }),
  getQueueDetail: (token, queueId) =>
    requestJson(`/v1/queue/${encodeURIComponent(queueId)}`, { token }),
  transitionQueue: (token, queueId, payload) =>
    requestJson(`/v1/queue/${encodeURIComponent(queueId)}/transition`, {
      token,
      method: 'POST',
      body: payload
    }),
  getDispatches: (token, status = '') =>
    requestJson(`/v1/dispatches${status ? `?status=${encodeURIComponent(status)}` : ''}`, { token }),
  getFeedback: (token) => requestJson('/v1/feedback', { token }),
  submitFeedback: (token, payload) =>
    requestJson('/v1/feedback', { token, method: 'POST', body: payload }),
  createDraft: (token, payload) =>
    requestJson('/v1/artifacts/draft', { token, method: 'POST', body: payload }),
  approveArtifact: (token, payload) =>
    requestJson('/v1/artifacts/approve', { token, method: 'POST', body: payload }),
  checkApproval: (token, artifactId) =>
    requestJson(`/v1/artifacts/${encodeURIComponent(artifactId)}/approval`, { token }),
  getSearchPreferences: (token) =>
    requestJson('/v1/search-preferences', { token }),
  saveSearchPreferences: (token, payload) =>
    requestJson('/v1/search-preferences', { token, method: 'PUT', body: payload }),
  upsertWatchlistItem: (token, payload) =>
    requestJson('/v1/search-preferences/watchlist', { token, method: 'POST', body: payload }),
  deleteWatchlistItem: (token, companyKey) =>
    requestJson(`/v1/search-preferences/watchlist/${encodeURIComponent(companyKey)}`, {
      token,
      method: 'DELETE'
    }),
  previewSearchQueries: (token, payload = {}) =>
    requestJson('/v1/search-preferences/preview-queries', { token, method: 'POST', body: payload })
};
