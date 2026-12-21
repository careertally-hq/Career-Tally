const TRACKING_EXACT = new Set([
  'gh_src',
  'ref',
  'trk',
  'fbclid',
  'gclid',
  'mc_cid',
  'mc_eid',
  'li_fat_id'
]);

const ATS_SLUG_HOSTS = new Set([
  'boards.greenhouse.io',
  'job-boards.greenhouse.io',
  'jobs.lever.co',
  'jobs.ashbyhq.com'
]);

export function normalizeJobUrl(raw) {
  if (typeof raw !== 'string') {
    return { ok: false, reason: 'INVALID_URL' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, reason: 'EMPTY_URL' };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: 'INVALID_URL' };
  }

  const protocol = parsed.protocol.toLowerCase();
  if (protocol !== 'http:' && protocol !== 'https:') {
    return { ok: false, reason: 'UNSUPPORTED_PROTOCOL' };
  }

  parsed.protocol = protocol;
  parsed.hostname = parsed.hostname.toLowerCase();
  parsed.hash = '';

  const kept = [];
  for (const [key, value] of parsed.searchParams.entries()) {
    const lowerKey = key.toLowerCase();
    if (lowerKey.startsWith('utm_') || TRACKING_EXACT.has(lowerKey)) {
      continue;
    }
    kept.push([key, value]);
  }
  kept.sort((a, b) => (a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0])));

  const nextParams = new URLSearchParams();
  for (const [key, value] of kept) {
    nextParams.append(key, value);
  }
  const query = nextParams.toString();
  parsed.search = query ? `?${query}` : '';

  if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
    parsed.pathname = parsed.pathname.replace(/\/+$/, '') || '/';
  }

  return { ok: true, url: parsed.toString() };
}

export function deriveCompanyName(normalizedUrl) {
  try {
    const parsed = new URL(normalizedUrl);
    const host = parsed.hostname.toLowerCase();
    if (ATS_SLUG_HOSTS.has(host)) {
      const slug = parsed.pathname.split('/').filter(Boolean)[0];
      if (slug) {
        return slug.replace(/[-_]+/g, ' ').trim();
      }
    }
    return host.replace(/^www\./, '');
  } catch {
    return 'unknown';
  }
}

export function parseImportInput(body) {
  const candidates = [];
  if (typeof body.url === 'string' && body.url.trim()) {
    candidates.push(body.url.trim());
  }
  if (Array.isArray(body.urls)) {
    for (const item of body.urls) {
      if (typeof item === 'string' && item.trim()) {
        candidates.push(item.trim());
      }
    }
  }
  if (typeof body.raw_text === 'string' && body.raw_text.trim()) {
    for (const token of body.raw_text.split(/[\r\n\s]+/)) {
      const cleaned = token.trim();
      if (cleaned) {
        candidates.push(cleaned);
      }
    }
  }
  return candidates;
}