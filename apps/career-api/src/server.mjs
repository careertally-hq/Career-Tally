import http from 'node:http';

const DEFAULT_MAX_BODY_BYTES = 65_536;

export function createCareerApiServer(router, { maxBodyBytes = DEFAULT_MAX_BODY_BYTES } = {}) {
  return http.createServer(async (req, res) => {
    const reply = (status, payload) => {
      res.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff'
      });
      res.end(JSON.stringify(payload));
    };

    try {
      const method = (req.method ?? 'GET').toUpperCase();
      if (!['GET', 'POST'].includes(method)) {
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

      const parsedUrl = new URL(req.url ?? '/', 'http://localhost');
      const result = await router.handle({
        method,
        path: parsedUrl.pathname,
        searchParams: parsedUrl.searchParams,
        headers: req.headers,
        body
      });
      reply(result.status, result.body);
    } catch {
      reply(500, { error: 'REQUEST_FAILURE', human_submit_required: true });
    }
  });
}
