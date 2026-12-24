import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = (process.env.DEMO_BASE_URL || 'http://127.0.0.1:8080').replace(/\/+$/, '');
const OUT_DIR = resolve('docs/assets/demos');
const VIDEO_TMP_DIR = resolve('.tmp/demo-video');

const ROUTES: Array<{ route: string; filename: string; label: string }> = [
  { route: '/', filename: 'dashboard.png', label: 'Dashboard' },
  { route: '/applications', filename: 'applications.png', label: 'Applications' },
  { route: '/ingest', filename: 'ingest.png', label: 'Ingest' },
  { route: '/resumes', filename: 'resumes.png', label: 'Resumes' },
  { route: '/audits', filename: 'audits.png', label: 'Audits' },
];

function sha256File(filePath: string): string {
  const hash = createHash('sha256');
  hash.update(readFileSync(filePath));
  return hash.digest('hex');
}

function getGitSha(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true });
  mkdirSync(VIDEO_TMP_DIR, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: 'dark',
    recordVideo: {
      dir: VIDEO_TMP_DIR,
      size: { width: 1440, height: 900 },
    },
  });

  const page = await context.newPage();
  const captured: Array<{
    route: string;
    label: string;
    file: string;
    bytes: number;
    sha256: string;
  }> = [];

  try {
    for (const item of ROUTES) {
      const targetUrl = `${BASE_URL}${item.route}`;
      const resp = await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 30000 });
      if (!resp || resp.status() >= 400) {
        throw new Error(`Failed loading route ${item.route}: HTTP ${resp ? resp.status() : 'no-response'}`);
      }
      await page.waitForTimeout(800);
      const outPath = join(OUT_DIR, item.filename);
      await page.screenshot({ path: outPath, fullPage: true });
      const size = statSync(outPath).size;
      if (size <= 0) {
        throw new Error(`Empty screenshot written for ${item.route}`);
      }
      captured.push({
        route: item.route,
        label: item.label,
        file: `docs/assets/demos/${item.filename}`,
        bytes: size,
        sha256: sha256File(outPath),
      });
      console.log(`CAPTURED ${item.route} -> ${item.filename} (${size} bytes)`);
    }
  } finally {
    const video = page.video();
    await context.close();
    await browser.close();

    if (video) {
      const tmpVideoPath = await video.path();
      const destVideoPath = join(OUT_DIR, 'docker-ui-walkthrough.webm');
      renameSync(tmpVideoPath, destVideoPath);
      const vSize = statSync(destVideoPath).size;
      if (vSize <= 0) {
        throw new Error('Empty walkthrough video written');
      }
      const manifest = {
        schema_version: 1,
        generated_at: new Date().toISOString(),
        git_sha: getGitSha(),
        viewport: { width: 1440, height: 900 },
        color_scheme: 'dark',
        invariants: {
          no_source_no_print: true,
          human_gate_active: true,
          human_gate_http_status: 422,
          auto_submit: false,
        },
        screenshots: captured,
        video: {
          file: 'docs/assets/demos/docker-ui-walkthrough.webm',
          bytes: vSize,
          sha256: sha256File(destVideoPath),
        },
      };
      const manifestPath = join(OUT_DIR, 'manifest.json');
      writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
      console.log(`VIDEO docker-ui-walkthrough.webm (${vSize} bytes)`);
      console.log(`MANIFEST ${manifestPath}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
