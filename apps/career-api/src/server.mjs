import http from 'node:http';

const DEFAULT_MAX_BODY_BYTES = 65_536;
const ALLOWED_METHODS = ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'];

function firstHeaderValue(value) {
  if (typeof value !== 'string') return '';
  return value.split(',')[0].trim();
}

export function resolveRequestOrigin(headers = {}, trustProxy = false) {
  const rawHost =
    (trustProxy && firstHeaderValue(headers['x-forwarded-host'])) ||
    firstHeaderValue(headers.host) ||
    'localhost';
  const rawProto = (trustProxy && firstHeaderValue(headers['x-forwarded-proto'])) || 'http';
  const proto = rawProto === 'https' ? 'https' : 'http';
  return `${proto}://${rawHost}`;
}

export function buildCorsHeaders(requestOrigin, allowedOrigins = []) {
  if (!requestOrigin || !Array.isArray(allowedOrigins) || allowedOrigins.length === 0) {
    return {};
  }
  const normalized = requestOrigin.replace(/\/+$/, '');
  const allowAny = allowedOrigins.includes('*');
  const isAllowed = allowAny || allowedOrigins.includes(normalized);
  if (!isAllowed) return {};

  return {
    'access-control-allow-origin': allowAny ? '*' : normalized,
    'access-control-allow-methods': ALLOWED_METHODS.join(', '),
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-max-age': '600',
    vary: 'Origin'
  };
}

export function createCareerApiServer(
  router,
  { maxBodyBytes = DEFAULT_MAX_BODY_BYTES, corsAllowedOrigins = [], trustProxy = false } = {}
) {
  return http.createServer(async (req, res) => {
    const corsHeaders = buildCorsHeaders(req.headers.origin, corsAllowedOrigins);
    const reply = (status, payload) => {
      res.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
        ...corsHeaders
      });
      res.end(payload === undefined ? undefined : JSON.stringify(payload));
    };

    try {
      const method = (req.method ?? 'GET').toUpperCase();
      if (method === 'OPTIONS') {
        res.writeHead(204, {
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
          ...corsHeaders
        });
        res.end();
        return;
      }

      if (!['GET', 'POST', 'PUT', 'DELETE'].includes(method)) {
        reply(405, { error: 'METHOD_NOT_ALLOWED', human_submit_required: true });
        return;
      }

      const baseOrigin = resolveRequestOrigin(req.headers, trustProxy);
      const parsedUrl = new URL(req.url ?? '/', baseOrigin);
      if (parsedUrl.pathname === '/healthz' && method !== 'GET') {
        reply(405, { error: 'METHOD_NOT_ALLOWED', human_submit_required: true });
        return;
      }

      const chunks = [];
      let totalBytes = 0;
      for await (const chunk of req) {
        totalBytes += chunk.length;
        if (totalBytes > maxBodyBytes) {
          reply(413, { error: 'BODY_TOO_LARGE', human_submit_required: true });
          return;
        }
        chunks.push(chunk);
      }

      let body;
      if (chunks.length > 0) {
        try {
          body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch {
          reply(400, { error: 'INVALID_JSON', human_submit_required: true });
          return;
        }
      }

      const result = await router.handle({
        method,
        path: parsedUrl.pathname,
        searchParams: parsedUrl.searchParams,
        headers: req.headers,
        body,
        origin: baseOrigin
      });
      reply(result.status, result.body);
    } catch {
      reply(500, { error: 'REQUEST_FAILURE', human_submit_required: true });
    }
  });
}
