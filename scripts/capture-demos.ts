import { chromium, type BrowserContext } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';

const BASE_URL = (process.env.DEMO_BASE_URL ?? 'http://127.0.0.1:8080').replace(/\/$/, '');
const AUTH_TOKEN = (process.env.CAREER_TALLY_DEMO_TOKEN ?? process.env.DEMO_AUTH_TOKEN ?? '').trim();
const OUT_DIR = path.resolve(process.cwd(), 'docs/assets/demos');
const VIEWPORT = { width: 1440, height: 900 };

const TARGETS = [
  { name: 'dashboard', route: '/' },
  { name: 'applications', route: '/applications' },
  { name: 'ingest', route: '/ingest' },
  { name: 'resumes', route: '/resumes' },
  { name: 'audits', route: '/audits' },
  { name: 'search-preferences', route: '/search-preferences' },
];

function getGitSha(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function sha256File(filePath: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

async function seedDemoSession(context: BrowserContext): Promise<void> {
  if (!AUTH_TOKEN) return;
  await context.addInitScript((token: string) => {
    window.sessionStorage.setItem('career_tally_token', token);
    window.localStorage.setItem('ct-theme', 'dark');
  }, AUTH_TOKEN);
}

async function main(): Promise<void> {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const assets: Record<string, { file: string; route: string; sha256: string }> = {};

  try {
    const context = await browser.newContext({
      viewport: VIEWPORT,
      colorScheme: 'dark',
      deviceScaleFactor: 2,
    });
    await seedDemoSession(context);
    const page = await context.newPage();
    if (AUTH_TOKEN) {
      await page.addInitScript((token: string) => {
        window.sessionStorage.setItem('career_tally_token', token);
        window.localStorage.setItem('ct-theme', 'dark');
      }, AUTH_TOKEN);
    }

    for (const target of TARGETS) {
      await page.goto(`${BASE_URL}${target.route}`, { waitUntil: 'networkidle', timeout: 30_000 });
      await page.waitForTimeout(800);

      const fileName = `${target.name}.png`;
      const outPath = path.join(OUT_DIR, fileName);
      await page.screenshot({ path: outPath, fullPage: false });
      const size = fs.statSync(outPath).size;
      console.log(`CAPTURED ${target.route} -> ${fileName} (${size} bytes)`);

      assets[target.name] = {
        file: `docs/assets/demos/${fileName}`,
        route: target.route,
        sha256: sha256File(outPath),
      };
    }

    // Capture AI & Docker Sync Status drawer
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle', timeout: 30_000 });
    const statusBtn = page.getByRole('button', { name: /Human Gate active\. Open system status/i });
    if (await statusBtn.isVisible().catch(() => false)) {
      await statusBtn.click();
      await page.waitForTimeout(800);
      const syncFile = 'sync-status.png';
      const syncOut = path.join(OUT_DIR, syncFile);
      await page.screenshot({ path: syncOut, fullPage: false });
      console.log(`CAPTURED [drawer] -> ${syncFile} (${fs.statSync(syncOut).size} bytes)`);
      assets['sync-status'] = {
        file: `docs/assets/demos/${syncFile}`,
        route: '/ [AI & Docker Sync Status drawer]',
        sha256: sha256File(syncOut),
      };
    }
    await context.close();

    const videoTempDir = path.join(OUT_DIR, '.tmp-video');
    fs.mkdirSync(videoTempDir, { recursive: true });
    const videoContext = await browser.newContext({
      viewport: VIEWPORT,
      colorScheme: 'dark',
      recordVideo: { dir: videoTempDir, size: VIEWPORT },
    });
    await seedDemoSession(videoContext);
    const videoPage = await videoContext.newPage();

    for (const route of ['/', '/applications', '/audits']) {
      await videoPage.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle', timeout: 30_000 });
      await videoPage.waitForTimeout(1800);
    }

    const rawVideoPath = await videoPage.video()?.path();
    await videoContext.close();

    if (rawVideoPath && fs.existsSync(rawVideoPath)) {
      const finalVideoName = 'docker-ui-walkthrough.webm';
      const finalVideoPath = path.join(OUT_DIR, finalVideoName);
      fs.renameSync(rawVideoPath, finalVideoPath);
      fs.rmSync(videoTempDir, { recursive: true, force: true });
      console.log(`VIDEO ${finalVideoName} (${fs.statSync(finalVideoPath).size} bytes)`);

      assets['docker-ui-walkthrough'] = {
        file: `docs/assets/demos/${finalVideoName}`,
        route: '/ -> /applications -> /audits',
        sha256: sha256File(finalVideoPath),
      };
    }

    const manifestPath = path.join(OUT_DIR, 'manifest.json');
    fs.writeFileSync(
      manifestPath,
      JSON.stringify(
        {
          gitSha: getGitSha(),
          generatedAt: new Date().toISOString(),
          viewport: `${VIEWPORT.width}x${VIEWPORT.height}`,
          theme: 'obsidian-telemetry-dark',
          authenticated: Boolean(AUTH_TOKEN),
          assets,
        },
        null,
        2
      ) + '\n',
      'utf8'
    );
    console.log(`MANIFEST ${manifestPath}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('Demo capture failed:', err);
  process.exit(1);
});
