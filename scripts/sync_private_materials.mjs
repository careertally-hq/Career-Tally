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
import zlib from 'node:zlib';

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

function extractDocxText(filePath) {
  const buf = fs.readFileSync(filePath);
  let xml = '';
  let offset = 0;
  while (offset + 30 <= buf.length) {
    if (buf.readUInt32LE(offset) !== 0x04034b50) break;
    const method = buf.readUInt16LE(offset + 8);
    const compressedSize = buf.readUInt32LE(offset + 18);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const nameEnd = nameStart + nameLen;
    if (nameEnd > buf.length) break;
    const entryName = buf.subarray(nameStart, nameEnd).toString('utf8');
    const dataStart = nameEnd + extraLen;
    const dataEnd = dataStart + compressedSize;
    if (entryName === 'word/document.xml') {
      const rawData = compressedSize > 0
        ? buf.subarray(dataStart, Math.min(dataEnd, buf.length))
        : buf.subarray(dataStart);
      if (method === 0) {
        xml = rawData.toString('utf8');
      } else if (method === 8) {
        xml = zlib.inflateRawSync(rawData).toString('utf8');
      }
      break;
    }
    if (compressedSize === 0) break;
    offset = dataEnd;
  }

  if (!xml) {
    // Fallback: locate central directory entry if local header used data descriptor (size=0)
    const eocdOffset = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    if (eocdOffset !== -1 && eocdOffset + 20 <= buf.length) {
      let cdOffset = buf.readUInt32LE(eocdOffset + 16);
      const totalEntries = buf.readUInt16LE(eocdOffset + 10);
      for (let i = 0; i < totalEntries && cdOffset + 46 <= buf.length; i += 1) {
        if (buf.readUInt32LE(cdOffset) !== 0x02014b50) break;
        const method = buf.readUInt16LE(cdOffset + 10);
        const compSize = buf.readUInt32LE(cdOffset + 20);
        const nameLen = buf.readUInt16LE(cdOffset + 28);
        const extraLen = buf.readUInt16LE(cdOffset + 30);
        const commentLen = buf.readUInt16LE(cdOffset + 32);
        const localOffset = buf.readUInt32LE(cdOffset + 42);
        const entryName = buf.subarray(cdOffset + 46, cdOffset + 46 + nameLen).toString('utf8');
        if (entryName === 'word/document.xml' && localOffset + 30 <= buf.length) {
          const lNameLen = buf.readUInt16LE(localOffset + 26);
          const lExtraLen = buf.readUInt16LE(localOffset + 28);
          const dataStart = localOffset + 30 + lNameLen + lExtraLen;
          const rawData = buf.subarray(dataStart, dataStart + compSize);
          xml = method === 0 ? rawData.toString('utf8') : zlib.inflateRawSync(rawData).toString('utf8');
          break;
        }
        cdOffset += 46 + nameLen + extraLen + commentLen;
      }
    }
  }

  if (!xml) return '';
  return xml
    .replace(/<w:br[^>]*\/>/gi, '\n')
    .replace(/<\/w:p>/gi, '\n')
    .replace(/<w:tab[^>]*\/>/gi, '\t')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function classifyFile(relPath) {
  const lower = relPath.toLowerCase();
  const ext = path.extname(lower);
  if (!['.json', '.md', '.txt', '.pdf', '.docx', '.sql'].includes(ext)) return null;

  if (lower.includes('cover') && lower.includes('letter')) {
    return 'cover_letter';
  }
  if (lower.includes('resume') || lower.includes('cv')) {
    return 'resume';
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
    const ext = path.extname(relPath).toLowerCase();
    let urls = [];
    let extractedChars = 0;
    if (size <= 512_000 && ['.json', '.md', '.txt'].includes(ext)) {
      const text = fs.readFileSync(fullPath, 'utf8');
      urls = extractUrls(text);
      extractedChars = text.length;
    } else if (ext === '.docx') {
      try {
        const text = extractDocxText(fullPath);
        urls = extractUrls(text);
        extractedChars = text.length;
      } catch {
        extractedChars = 0;
      }
    }
    items.push({ kind, ext, relPath, fullPath, size, sha256: digest, urls, extractedChars });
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
      docx_resumes: items.filter((i) => i.kind === 'resume' && i.ext === '.docx').length,
      docx_cover_letters: items.filter((i) => i.kind === 'cover_letter' && i.ext === '.docx').length,
      total: items.length
    }
  };

  console.log(JSON.stringify(summary, null, 2));
  for (const item of items) {
    console.log(
      `  [${item.kind.toUpperCase()}] ${item.relPath} (${item.size}B, chars=${item.extractedChars}, sha256=${item.sha256.slice(0, 12)}, urls=${item.urls.length})`
    );
  }

  if (opts.dryRun) {
    console.log('DRY_RUN=OK (no writes performed)');
    return;
  }

  let synced = 0;
  let skipped = 0;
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
      let content = '';
      if (item.ext === '.docx') {
        content = extractDocxText(item.fullPath);
      } else if (['.json', '.md', '.txt'].includes(item.ext)) {
        content = fs.readFileSync(item.fullPath, 'utf8');
      }
      if (!content || !content.trim()) {
        skipped += 1;
        continue;
      }
      const trimmedContent = content.slice(0, 50_000);
      await postJson(`${opts.apiUrl}/v1/artifacts/draft`, opts.token, {
        artifact_type: item.kind === 'resume' ? 'RESUME' : 'COVER_LETTER',
        template_id: 'ct:onyx-v1',
        generic_purpose: `private_sync:${path.basename(item.relPath)}`.slice(0, 200),
        object_locator: item.relPath.slice(0, 500),
        content: trimmedContent,
        human_submit_required: true
      });
      synced += 1;
    }
  }

  console.log(`SYNC_COMPLETE synced=${synced} skipped=${skipped} total_candidates=${items.length}`);
}

main().catch((err) => {
  console.error(`SYNC_FAILED: ${err.message}`);
  process.exit(1);
});
