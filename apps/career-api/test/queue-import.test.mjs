import assert from 'node:assert/strict';
import test from 'node:test';
import { createCareerApiRouter } from '../src/handlers.mjs';
import { deriveCompanyName, normalizeJobUrl, parseImportInput } from '../src/url-import.mjs';

test('normalizeJobUrl strips tracking params, sorts query, strips hash and trailing slash', () => {
  const res = normalizeJobUrl('HTTPS://Boards.Greenhouse.io/Acme/Jobs/123/?z=2&utm_source=li&gh_src=abc&a=1#apply');
  assert.deepEqual(res, {
    ok: true,
    url: 'https://boards.greenhouse.io/Acme/Jobs/123?a=1&z=2'
  });
  assert.deepEqual(normalizeJobUrl('ftp://bad.example/job'), { ok: false, reason: 'UNSUPPORTED_PROTOCOL' });
  assert.deepEqual(normalizeJobUrl('not-a-url'), { ok: false, reason: 'INVALID_URL' });
});

test('deriveCompanyName extracts ATS slug or clean hostname', () => {
  assert.equal(deriveCompanyName('https://boards.greenhouse.io/acme-corp/jobs/123'), 'acme corp');
  assert.equal(deriveCompanyName('https://jobs.lever.co/beta/456'), 'beta');
  assert.equal(deriveCompanyName('https://jobs.ashbyhq.com/gamma-ai/789'), 'gamma ai');
  assert.equal(deriveCompanyName('https://www.example.com/careers/1'), 'example.com');
});

test('parseImportInput combines url, urls, and raw_text', () => {
  const out = parseImportInput({
    url: ' https://a.com/1 ',
    urls: ['https://b.com/2', ''],
    raw_text: "https://c.com/3\nhttps://d.com/4"
  });
  assert.deepEqual(out, ['https://a.com/1', 'https://b.com/2', 'https://c.com/3', 'https://d.com/4']);
});

test('POST /v1/queue/import requires Bearer authentication', async () => {
  const router = createCareerApiRouter({ pool: {}, tokenEntries: [['tok-1', 't1']] });
  const res = await router.handle({
    method: 'POST',
    path: '/v1/queue/import',
    headers: {},
    body: { url: 'https://example.com/job/1' }
  });
  assert.equal(res.status, 401);
  assert.equal(res.body.human_submit_required, true);
});

test('POST /v1/queue/import imports, deduplicates, flags invalid, and persists notes/raw_jd', async () => {
  const existing = new Set();
  const captured = [];
  const fakeClient = {
    async query(sql, params) {
      if (sql.includes('INSERT INTO ops.opportunity_queue')) {
        const [tenantId, dedupeKey, companyName, roleTitle, workMode, sourceChannel, postingUrl, postingText, auditSummary] = params;
        if (existing.has(`${tenantId}:${dedupeKey}`)) {
          return { rows: [] };
        }
        existing.add(`${tenantId}:${dedupeKey}`);
        captured.push({ tenantId, dedupeKey, companyName, roleTitle, workMode, sourceChannel, postingUrl, postingText, auditSummary: JSON.parse(auditSummary) });
        return {
          rows: [{
            queue_id: '00000000-0000-4000-8000-000000000001',
            posting_url: postingUrl,
            company_name: companyName,
            role_title: roleTitle,
            queue_state: 'discovered',
            dedupe_key: dedupeKey
          }]
        };
      }
      return { rows: [] };
    }
  };

  const router = createCareerApiRouter({
    pool: {},
    tokenEntries: [['tok-1', 'tenant-alpha']],
    withTenantTx: async (_pool, _tenantId, fn) => fn(fakeClient)
  });

  const first = await router.handle({
    method: 'POST',
    path: '/v1/queue/import',
    headers: { authorization: 'Bearer tok-1' },
    body: {
      urls: [
        'https://boards.greenhouse.io/acme/jobs/123?utm_source=linkedin',
        'https://boards.greenhouse.io/acme/jobs/123?ref=dup',
        'ftp://invalid.example/job'
      ],
      notes: 'Referred by Alex',
      raw_jd: 'Full job description text'
    }
  });

  assert.equal(first.status, 201);
  assert.deepEqual(first.body.counts, { imported: 1, duplicates: 1, invalid: 1 });
  assert.equal(first.body.human_submit_required, true);
  assert.equal(captured[0].postingText, 'Full job description text');
  assert.equal(captured[0].auditSummary.import_notes, 'Referred by Alex');

  const second = await router.handle({
    method: 'POST',
    path: '/v1/queue/import',
    headers: { authorization: 'Bearer tok-1' },
    body: { url: 'https://boards.greenhouse.io/acme/jobs/123' }
  });
  assert.equal(second.status, 200);
  assert.deepEqual(second.body.counts, { imported: 0, duplicates: 1, invalid: 0 });
});