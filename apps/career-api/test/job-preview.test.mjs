import assert from 'node:assert/strict';
import test from 'node:test';
import { createCareerApiRouter } from '../src/handlers.mjs';
import { detectBlockedPage, extractJobFieldsDeterministic, isBlockedHost, previewJobPosting } from '../src/job-preview.mjs';

const TOKEN_ENTRIES = [['tok-test', 'default']];

test('POST /v1/jobs/preview-url requires Bearer auth (401)', async () => {
  const router = createCareerApiRouter({
    pool: { dummy: true },
    tokenEntries: TOKEN_ENTRIES
  });
  const res = await router.handle({
    method: 'POST',
    path: '/v1/jobs/preview-url',
    headers: {},
    body: { jd_text: 'Senior Engineer' }
  });
  assert.equal(res.status, 401);
});

test('POST /v1/jobs/preview-url rejects empty payload and invalid protocol (400)', async () => {
  const router = createCareerApiRouter({
    pool: { dummy: true },
    tokenEntries: TOKEN_ENTRIES
  });
  const rEmpty = await router.handle({
    method: 'POST',
    path: '/v1/jobs/preview-url',
    headers: { authorization: 'Bearer tok-test' },
    body: {}
  });
  assert.equal(rEmpty.status, 400);
  assert.equal(rEmpty.body.error, 'INPUT_REQUIRED');

  const rProto = await router.handle({
    method: 'POST',
    path: '/v1/jobs/preview-url',
    headers: { authorization: 'Bearer tok-test' },
    body: { url: 'javascript:alert(1)' }
  });
  assert.equal(rProto.status, 400);
  assert.equal(rProto.body.error, 'UNSUPPORTED_PROTOCOL');
});

test('extractJobFieldsDeterministic extracts all 6 metadata fields from JD text', () => {
  const jd = [
    'Company: Acme Financial',
    'Role: Senior Implementation Manager',
    'Location: Raleigh, NC (Hybrid)',
    'Compensation: $140,000 - $165,000',
    'Up to 20% travel required for enterprise go-lives.'
  ].join('\n');
  const out = extractJobFieldsDeterministic({ url: 'https://jobs.lever.co/acme/123', jdText: jd });
  assert.equal(out.company, 'Acme Financial');
  assert.equal(out.role_title, 'Senior Implementation Manager');
  assert.equal(out.work_mode, 'Hybrid');
  assert.equal(out.location, 'Raleigh, NC (Hybrid)');
  assert.equal(out.salary_min, 140000);
  assert.equal(out.salary_max, 165000);
  assert.equal(out.travel_pct, 20);
});

test('previewJobPosting returns explicit blocked status on CAPTCHA/Turnstile/2FA (no bypass)', async () => {
  assert.equal(detectBlockedPage('Please complete the cf-turnstile check'), 'cloudflare_turnstile');
  const res = await previewJobPosting({
    url: 'https://example.com/jobs/1',
    obscuraBaseUrl: 'http://obscura.test:9222',
    fetchImpl: async () => ({
      ok: true,
      text: async () => '<html><body>Please verify you are human (g-recaptcha)</body></html>'
    })
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, false);
  assert.equal(res.body.status, 'blocked');
  assert.equal(res.body.reason, 'MANUAL_SESSION_REFRESH_REQUIRED');
  assert.equal(res.body.human_submit_required, true);
});

test('previewJobPosting strips fenced JSON from ct-private and fails safe on malformed LLM output', async () => {
  const good = await previewJobPosting({
    url: 'https://jobs.ashbyhq.com/example-co/abc',
    jdText: 'Implementation Lead\nRemote\n$130k - $150k',
    litellmBaseUrl: 'http://litellm.test:4000',
    litellmApiKey: 'dummy',
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: '```json\n{"company":"Example Co","role_title":"Implementation Lead","location":"Remote (US)","work_mode":"Remote","salary_min":135000,"salary_max":155000,"travel_pct":10}\n```'
          }
        }]
      })
    })
  });
  assert.equal(good.body.source, 'jd_text+ct-private');
  assert.equal(good.body.extracted.company, 'Example Co');
  assert.equal(good.body.extracted.salary_min, 135000);
  assert.equal(good.body.extracted.travel_pct, 10);
  assert.equal(good.body.human_submit_required, true);

  const fallback = await previewJobPosting({
    url: 'https://jobs.greenhouse.io/fallback-co/999',
    jdText: 'Company: Fallback Co\nRole: Delivery Manager\nRemote\n$120,000 - $140,000',
    litellmBaseUrl: 'http://litellm.test:4000',
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: '{bad json' } }] })
    })
  });
  assert.equal(fallback.body.source, 'jd_text+deterministic');
  assert.equal(fallback.body.extracted.company, 'Fallback Co');
  assert.equal(fallback.body.extracted.role_title, 'Delivery Manager');
});

test('previewJobPosting blocks private/loopback/link-local/RFC1918 hosts (SSRF 422)', async () => {
  for (const host of ['localhost', '127.0.0.1', '10.0.0.5', '172.16.1.2', '192.168.50.114', '169.254.169.254', '::1']) {
    assert.equal(isBlockedHost(host), true, `expected ${host} blocked`);
  }
  assert.equal(isBlockedHost('jobs.ashbyhq.com'), false);

  const res = await previewJobPosting({ url: 'http://192.168.50.114:3055/healthz' });
  assert.equal(res.status, 422);
  assert.equal(res.body.error, 'SSRF_BLOCKED');
  assert.equal(res.body.human_submit_required, true);
});

test('previewJobPosting returns explicit status=expired on 404/410 or closed posting text', async () => {
  const r404 = await previewJobPosting({
    url: 'https://jobs.ashbyhq.com/example/closed',
    obscuraBaseUrl: 'http://obscura.test:9222',
    fetchImpl: async () => ({ ok: false, status: 404, text: async () => '' })
  });
  assert.equal(r404.status, 200);
  assert.equal(r404.body.status, 'expired');
  assert.equal(r404.body.reason, 'POSTING_EXPIRED_OR_CLOSED');

  const rClosed = await previewJobPosting({
    url: 'https://jobs.ashbyhq.com/example/filled',
    obscuraBaseUrl: 'http://obscura.test:9222',
    fetchImpl: async () => ({ ok: true, status: 200, text: async () => 'This job is no longer available.' })
  });
  assert.equal(rClosed.body.status, 'expired');
  assert.equal(rClosed.body.human_submit_required, true);
});
