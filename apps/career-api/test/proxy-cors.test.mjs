import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCorsHeaders, createCareerApiServer, resolveRequestOrigin } from '../src/server.mjs';

test('resolveRequestOrigin honors forwarded headers only when trustProxy is true', () => {
  const headers = {
    host: 'career-api:8000',
    'x-forwarded-host': 'career.porterdojo.duckdns.org:1443, internal',
    'x-forwarded-proto': 'https, http'
  };
  assert.equal(resolveRequestOrigin(headers, false), 'http://career-api:8000');
  assert.equal(resolveRequestOrigin(headers, true), 'https://career.porterdojo.duckdns.org:1443');
});

test('buildCorsHeaders allows configured origins and blocks others', () => {
  const allowed = buildCorsHeaders('https://career.example.com', ['https://career.example.com']);
  assert.equal(allowed['access-control-allow-origin'], 'https://career.example.com');
  assert.equal(allowed.vary, 'Origin');

  const blocked = buildCorsHeaders('https://evil.example.com', ['https://career.example.com']);
  assert.deepEqual(blocked, {});
});

test('OPTIONS preflight returns 204 with CORS headers', async () => {
  let lastOrigin = null;
  const server = createCareerApiServer(
    {
      handle: async (req) => {
        lastOrigin = req.origin;
        return { status: 200, body: { ok: true } };
      }
    },
    { corsAllowedOrigins: ['https://app.example.com'], trustProxy: true }
  );

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const preflight = await fetch(`http://127.0.0.1:${port}/v1/queue`, {
      method: 'OPTIONS',
      headers: { origin: 'https://app.example.com' }
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), 'https://app.example.com');

    const res = await fetch(`http://127.0.0.1:${port}/healthz`, {
      headers: {
        origin: 'https://app.example.com',
        'x-forwarded-proto': 'https',
        'x-forwarded-host': 'beta.example.com'
      }
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), 'https://app.example.com');
    assert.equal(lastOrigin, 'https://beta.example.com');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
