#!/usr/bin/env node
/**
 * Sanitized, reusable private-material ingestion script for Career Tally.
 *
 * Reads a local directory passed via --source-dir (e.g. an offline Obsidian export
 * or fixtures/synthetic/) and ingests applications, resumes, and cover letters
 * strictly through career-api (POST /v1/queue/import and POST /v1/artifacts/draft)
 * using Bearer authentication + tenant_id.
 *
 * Zero direct database bypass. Zero private files committed to Git.
 *
 * Usage:
 *   node scripts/sync_private_materials.mjs --source-dir ./fixtures/synthetic --dry-run
 *   CAREER_API_URL=http://127.0.0.1:3055 CAREER_API_TOKEN=... \
 *     node scripts/sync_private_materials.mjs --source-dir /path/to/Career_Data --tenant-id default
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const opts = {
    sourceDir: '',
    apiUrl: (process.env.CAREER_API_URL || '').replace(/\/+$/, ''),
    token: process.env.CAREER_API_TOKEN || '',
    tenantId: process.env.CAREER_DEFAULT_TENANT || 'default',
    dryRun: false
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--source-dir' && argv[i + 1]) {
      opts.sourceDir = argv[++i];
    } else if (arg === '--api-url' && argv[i + 1]) {
      opts.apiUrl = argv[++i].replace(/\/+$/, '');
    } else if (arg === '--tenant-id' && argv[i + 1]) {
      opts.tenantId = argv[++i];
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node scripts/sync_private_materials.mjs --source-dir <dir> [--api-url <url>] [--tenant-id <id>] [--dry-run]'
      );
      process.exit(0);
    }
  }
  return opts;
}

function walkFiles(rootDir) {
  const results = [];
  const stack = [rootDir];
  while (stack.length > 0) {
    const current = stack.pop();
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile()) {
        results.push(fullPath);
      }
    }
  }
  return results.sort();
}

function sha256File(filePath) {
  const data = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(data).digest('hex');
}

function classifyFile(relPath) {
  const lower = relPath.toLowerCase();
  const ext = path.extname(lower);
  if (!['.json', '.md', '.txt', '.pdf', '.sql'].includes(ext)) return null;

  if (lower.includes('resume') || lower.includes('cv')) {
    return 'resume';
  }
  if (lower.includes('cover') && lower.includes('letter')) {
    return 'cover_letter';
  }
  if (lower.includes('application') || lower.includes('queue') || lower.includes('job') || ext === '.url') {
    return 'application';
  }
  if (ext === '.json' || ext === '.md') {
    return 'evidence_note';
  }
  return null;
}

function extractUrls(text) {
  const matches = text.match(/https?:\/\/[^\s"'<>)]+/g);
  return matches ? [...new Set(matches)] : [];
}

async function postJson(url, token, payload) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`
    },
    body: JSON.stringify(payload)
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { raw: text };
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}: ${body?.error || text}`);
  }
  return body;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.sourceDir) {
    console.error('ERROR: --source-dir is required.');
    process.exit(2);
  }
  const resolvedRoot = path.resolve(opts.sourceDir);
  if (!fs.existsSync(resolvedRoot) || !fs.statSync(resolvedRoot).isDirectory()) {
    console.error(`ERROR: source directory not found: ${resolvedRoot}`);
    process.exit(2);
  }

  if (!opts.dryRun && (!opts.apiUrl || !opts.token)) {
    console.error('ERROR: CAREER_API_URL (--api-url) and CAREER_API_TOKEN are required when not using --dry-run.');
    process.exit(2);
  }

  const allFiles = walkFiles(resolvedRoot);
  const items = [];
  for (const fullPath of allFiles) {
    const relPath = path.relative(resolvedRoot, fullPath).replaceAll('\\', '/');
    const kind = classifyFile(relPath);
    if (!kind) continue;
    const size = fs.statSync(fullPath).size;
    const digest = sha256File(fullPath);
    let urls = [];
    if (size <= 512_000 && ['.json', '.md', '.txt'].includes(path.extname(relPath).toLowerCase())) {
      urls = extractUrls(fs.readFileSync(fullPath, 'utf8'));
    }
    items.push({ kind, relPath, fullPath, size, sha256: digest, urls });
  }

  const summary = {
    source_dir: resolvedRoot,
    tenant_id: opts.tenantId,
    dry_run: opts.dryRun,
    human_submit_required: true,
    counts: {
      resume: items.filter((i) => i.kind === 'resume').length,
      cover_letter: items.filter((i) => i.kind === 'cover_letter').length,
      application: items.filter((i) => i.kind === 'application').length,
      evidence_note: items.filter((i) => i.kind === 'evidence_note').length,
      total: items.length
    }
  };

  console.log(JSON.stringify(summary, null, 2));
  for (const item of items) {
    console.log(
      `  [${item.kind.toUpperCase()}] ${item.relPath} (${item.size}B, sha256=${item.sha256.slice(0, 12)}, urls=${item.urls.length})`
    );
  }

  if (opts.dryRun) {
    console.log('DRY_RUN=OK (no writes performed)');
    return;
  }

  let synced = 0;
  for (const item of items) {
    if (item.kind === 'application' && item.urls.length > 0) {
      await postJson(`${opts.apiUrl}/v1/queue/import`, opts.token, {
        urls: item.urls,
        notes: `Imported via sync_private_materials (${item.relPath})`,
        tenant_id: opts.tenantId,
        human_submit_required: true
      });
      synced += 1;
    } else if (item.kind === 'resume' || item.kind === 'cover_letter') {
      const content = fs.readFileSync(item.fullPath, 'utf8');
      await postJson(`${opts.apiUrl}/v1/artifacts/draft`, opts.token, {
        artifact_type: item.kind,
        title: path.basename(item.relPath),
        content_sha256: item.sha256,
        content,
        metadata: {
          source_file: item.relPath,
          tenant_id: opts.tenantId,
          imported_by: 'sync_private_materials'
        },
        human_submit_required: true
      });
      synced += 1;
    }
  }

  console.log(`SYNC_COMPLETE synced=${synced} total_candidates=${items.length}`);
}

main().catch((err) => {
  console.error(`SYNC_FAILED: ${err.message}`);
  process.exit(1);
});
