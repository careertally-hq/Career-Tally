import { deriveCompanyName, normalizeJobUrl } from './url-import.mjs';

const BLOCK_PATTERNS = [
  { signal: 'recaptcha', re: /recaptcha|g-recaptcha/i },
  { signal: 'hcaptcha', re: /hcaptcha|h-captcha/i },
  { signal: 'cloudflare_turnstile', re: /cf-turnstile|turnstile|checking your browser|attention required!\s*\|\s*cloudflare/i },
  { signal: 'human_verification', re: /verify you are human|are you a robot|unusual traffic|bot detection/i },
  { signal: 'auth_2fa_wall', re: /two-factor authentication|enter verification code|sign in to continue|log in to view this job/i }
];

const WORK_MODES = ['Remote', 'Hybrid', 'Onsite'];

const EXPIRED_PATTERNS = [
  /this job (?:is no longer available|has expired|has been closed|is closed)/i,
  /position (?:has been filled|is no longer open|no longer available)/i,
  /job posting (?:not found|has expired|no longer exists)/i,
  /sorry,?\s+we couldn['’]t find (?:that|this) job/i
];

export function isBlockedHost(hostname) {
  if (typeof hostname !== 'string' || !hostname.trim()) return true;
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (h === '::1' || h === '::' || h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) return true;
  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1)
  const v4 = h.startsWith('::ffff:') ? h.slice(7) : h;
  const m = v4.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

export function detectExpiredPage(text) {
  if (typeof text !== 'string' || !text.trim()) return false;
  return EXPIRED_PATTERNS.some((re) => re.test(text));
}

export function detectBlockedPage(text) {
  if (typeof text !== 'string' || !text.trim()) return null;
  for (const item of BLOCK_PATTERNS) {
    if (item.re.test(text)) {
      return item.signal;
    }
  }
  return null;
}

export function stripCodeFences(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  const m = trimmed.match(/^```(?:json)?\s*\r?\n?([\s\S]*?)\r?\n?```$/i);
  return m ? m[1].trim() : trimmed;
}

function parseSalaryValue(rawNum, hasK) {
  const n = Number(String(rawNum).replace(/,/g, ''));
  if (!Number.isFinite(n) || n <= 0) return null;
  const val = hasK || n < 1000 ? Math.round(n * 1000) : Math.round(n);
  return val >= 20000 && val <= 1500000 ? val : null;
}

export function extractJobFieldsDeterministic({ url = '', jdText = '' } = {}) {
  const text = String(jdText || '').trim();
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // 1. Company
  let company = '';
  const compMatch = text.match(/^(?:company|employer|organization)\s*[:\-]\s*(.+)$/im);
  if (compMatch) {
    company = compMatch[1].trim().slice(0, 120);
  } else if (url) {
    const derived = deriveCompanyName(url);
    if (derived && derived !== 'unknown') {
      company = derived.replace(/\b\w/g, (ch) => ch.toUpperCase());
    }
  }

  // 2. Role Title
  let roleTitle = '';
  const roleMatch = text.match(/^(?:role|title|position|job title)\s*[:\-]\s*(.+)$/im);
  if (roleMatch) {
    roleTitle = roleMatch[1].trim().slice(0, 160);
  } else if (lines.length > 0 && lines[0].length <= 120 && !/^http/i.test(lines[0])) {
    roleTitle = lines[0].replace(/^#+\s*/, '').trim().slice(0, 160);
  }

  // 3. Work Mode
  let workMode = 'Remote';
  if (/\b(?:on-?site|in-?office|in-?person)\b/i.test(text) && !/\bhybrid\b/i.test(text)) {
    workMode = 'Onsite';
  } else if (/\bhybrid\b/i.test(text)) {
    workMode = 'Hybrid';
  } else if (/\bremote\b/i.test(text)) {
    workMode = 'Remote';
  }

  // 4. Location
  let location = '';
  const locMatch = text.match(/^(?:location|where|office)\s*[:\-]\s*(.+)$/im);
  if (locMatch) {
    location = locMatch[1].trim().slice(0, 120);
  } else if (workMode === 'Remote') {
    location = 'Remote';
  }

  // 5. Salary Range (USD)
  let salaryMin = null;
  let salaryMax = null;
  const rangeMatch = text.match(/\$\s*([\d,]+(?:\.\d+)?)\s*(k)?\s*(?:-|–|—|to)\s*\$?\s*([\d,]+(?:\.\d+)?)\s*(k)?/i);
  if (rangeMatch) {
    salaryMin = parseSalaryValue(rangeMatch[1], Boolean(rangeMatch[2] || rangeMatch[4]));
    salaryMax = parseSalaryValue(rangeMatch[3], Boolean(rangeMatch[4]));
  } else {
    const singleMatch = text.match(/\$\s*([\d,]+(?:\.\d+)?)\s*(k)?\s*(?:\/yr|per year|annual|base)?/i);
    if (singleMatch) {
      salaryMin = parseSalaryValue(singleMatch[1], Boolean(singleMatch[2]));
      salaryMax = salaryMin;
    }
  }

  // 6. Travel %
  let travelPct = 0;
  const travelMatch = text.match(/(\d{1,3})\s*%\s*travel|travel(?:\s+required|\s+up\s+to)?\s*[:\-]?\s*(?:up\s+to\s+)?(\d{1,3})\s*%/i);
  if (travelMatch) {
    const rawPct = Number(travelMatch[1] || travelMatch[2]);
    if (Number.isFinite(rawPct)) {
      travelPct = Math.min(100, Math.max(0, rawPct));
    }
  }

  return {
    company,
    role_title: roleTitle,
    location,
    work_mode: workMode,
    salary_min: salaryMin,
    salary_max: salaryMax,
    travel_pct: travelPct,
    jd_text: text
  };
}

function mergeExtracted(base, override) {
  if (!override || typeof override !== 'object') return base;
  const workMode = WORK_MODES.includes(override.work_mode) ? override.work_mode : base.work_mode;
  const travel = Number.isFinite(Number(override.travel_pct))
    ? Math.min(100, Math.max(0, Math.round(Number(override.travel_pct))))
    : base.travel_pct;
  const sMin = Number.isFinite(Number(override.salary_min)) && Number(override.salary_min) > 0
    ? Math.round(Number(override.salary_min))
    : base.salary_min;
  const sMax = Number.isFinite(Number(override.salary_max)) && Number(override.salary_max) > 0
    ? Math.round(Number(override.salary_max))
    : base.salary_max;
  return {
    company: typeof override.company === 'string' && override.company.trim() ? override.company.trim().slice(0, 120) : base.company,
    role_title: typeof override.role_title === 'string' && override.role_title.trim() ? override.role_title.trim().slice(0, 160) : base.role_title,
    location: typeof override.location === 'string' && override.location.trim() ? override.location.trim().slice(0, 120) : base.location,
    work_mode: workMode,
    salary_min: sMin,
    salary_max: sMax,
    travel_pct: travel,
    jd_text: base.jd_text
  };
}

export async function previewJobPosting({
  url = '',
  jdText = '',
  obscuraBaseUrl = '',
  litellmBaseUrl = '',
  litellmApiKey = '',
  fetchImpl = globalThis.fetch
} = {}) {
  let normalizedUrl = null;
  if (typeof url === 'string' && url.trim()) {
    const norm = normalizeJobUrl(url);
    if (!norm.ok) {
      return { status: 400, body: { error: norm.reason || 'INVALID_URL', human_submit_required: true } };
    }
    const parsedHost = new URL(norm.url).hostname;
    if (isBlockedHost(parsedHost)) {
      return {
        status: 422,
        body: {
          error: 'SSRF_BLOCKED',
          message: 'Private, loopback, link-local, and internal hostnames are not allowed.',
          human_submit_required: true
        }
      };
    }
    normalizedUrl = norm.url;
  }

  let effectiveText = typeof jdText === 'string' ? jdText.trim() : '';
  let fetchUsed = false;

  // Read-only Obscura fetch when configured and URL provided (never bypasses CAPTCHA/2FA).
  if (normalizedUrl && obscuraBaseUrl && typeof fetchImpl === 'function') {
    try {
      const endpoint = `${obscuraBaseUrl.replace(/\/+$/, '')}/fetch`;
      const resp = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: normalizedUrl, read_only: true }),
        signal: AbortSignal.timeout(15000)
      });
      if (resp.status === 404 || resp.status === 410) {
        return {
          status: 200,
          body: {
            ok: false,
            status: 'expired',
            reason: 'POSTING_EXPIRED_OR_CLOSED',
            http_status: resp.status,
            normalized_url: normalizedUrl,
            message: 'This job posting returned 404/410 and appears closed or expired. Paste a fallback JD if you have one.',
            human_submit_required: true
          }
        };
      }
      if (resp.ok) {
        const raw = await resp.text();
        let fetchedText = raw;
        try {
          const parsed = JSON.parse(raw);
          fetchedText = typeof parsed?.text === 'string' ? parsed.text : (typeof parsed?.content === 'string' ? parsed.content : raw);
        } catch {
          // treat as plain text/HTML
        }
        const blocked = detectBlockedPage(fetchedText);
        if (blocked) {
          return {
            status: 200,
            body: {
              ok: false,
              status: 'blocked',
              reason: 'MANUAL_SESSION_REFRESH_REQUIRED',
              blocked_signal: blocked,
              normalized_url: normalizedUrl,
              message: 'Posting is gated by bot protection or 2FA. Refresh session manually or paste the JD text.',
              human_submit_required: true
            }
          };
        }
        if (detectExpiredPage(fetchedText)) {
          return {
            status: 200,
            body: {
              ok: false,
              status: 'expired',
              reason: 'POSTING_EXPIRED_OR_CLOSED',
              normalized_url: normalizedUrl,
              message: 'This job posting appears closed or expired. Paste a fallback JD if you have one.',
              human_submit_required: true
            }
          };
        }
        if (fetchedText.trim().length > effectiveText.length) {
          effectiveText = fetchedText.trim();
          fetchUsed = true;
        }
      }
    } catch {
      // Fail open to caller-supplied jd_text if Obscura is unreachable.
    }
  }

  // Also check pasted jd_text for accidental CAPTCHA page copy-paste.
  const pastedBlock = !fetchUsed ? detectBlockedPage(effectiveText) : null;
  if (pastedBlock) {
    return {
      status: 200,
      body: {
        ok: false,
        status: 'blocked',
        reason: 'MANUAL_SESSION_REFRESH_REQUIRED',
        blocked_signal: pastedBlock,
        normalized_url: normalizedUrl,
        message: 'Pasted content appears to be a CAPTCHA or login gate. Paste the job description directly.',
        human_submit_required: true
      }
    };
  }

  const base = extractJobFieldsDeterministic({ url: normalizedUrl || '', jdText: effectiveText });
  let extracted = base;
  let llmUsed = false;

  // Local-only ct-private structured extraction (fail-safe to deterministic output).
  if (effectiveText && litellmBaseUrl && typeof fetchImpl === 'function') {
    try {
      const headers = { 'content-type': 'application/json' };
      if (litellmApiKey) headers.authorization = `Bearer ${litellmApiKey}`;
      const resp = await fetchImpl(`${litellmBaseUrl.replace(/\/+$/, '')}/v1/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: 'ct-private',
          temperature: 0,
          max_tokens: 350,
          messages: [
            {
              role: 'system',
              content: 'Extract job metadata as a JSON object with keys: company, role_title, location, work_mode (Remote|Hybrid|Onsite), salary_min (integer|null), salary_max (integer|null), travel_pct (0-100). Return JSON only.'
            },
            { role: 'user', content: effectiveText.slice(0, 6000) }
          ]
        }),
        signal: AbortSignal.timeout(20000)
      });
      if (resp.ok) {
        const data = await resp.json();
        const content = data?.choices?.[0]?.message?.content;
        if (typeof content === 'string' && content.trim()) {
          const parsed = JSON.parse(stripCodeFences(content));
          extracted = mergeExtracted(base, parsed);
          llmUsed = true;
        }
      }
    } catch {
      // Deterministic extraction remains authoritative on any LLM error.
    }
  }

  const origin = fetchUsed ? 'obscura' : 'jd_text';
  const extractor = llmUsed ? 'ct-private' : 'deterministic';

  return {
    status: 200,
    body: {
      ok: true,
      status: 'extracted',
      source: `${origin}+${extractor}`,
      normalized_url: normalizedUrl,
      extracted,
      blocked_signal: null,
      human_submit_required: true
    }
  };
}
