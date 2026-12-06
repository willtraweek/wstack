import { describe, expect, it } from 'bun:test';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

function runAsync(cmd: string, args: string[], timeoutMs = 45_000): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolveDone, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (c) => (stdout += c.toString('utf8')));
    child.stderr.on('data', (c) => (stderr += c.toString('utf8')));
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`Timed out after ${timeoutMs}ms: ${cmd} ${args.join(' ')}`));
    }, timeoutMs);
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (status) => {
      clearTimeout(timer);
      resolveDone({ status, stdout, stderr });
    });
  });
}

const ROOT = resolve(import.meta.dir, '..');
const SKILL_DIR = join(ROOT, 'skills/extract-taste');
const MEASURE = join(SKILL_DIR, 'measure.mjs');
const CANVAS_JS = join(SKILL_DIR, 'canvas/canvas.js');

function hasChrome(): boolean {
  const home = homedir();
  const candidates = [
    process.env.CHROME_PATH,
    ...['Google Chrome', 'Chromium', 'Microsoft Edge', 'Brave Browser', 'Google Chrome Canary'].flatMap((n) => [
      `/Applications/${n}.app/Contents/MacOS/${n}`,
      `${home}/Applications/${n}.app/Contents/MacOS/${n}`,
    ]),
    ...['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser'].flatMap((n) => [
      `/usr/bin/${n}`,
      `/snap/bin/${n}`,
      `/usr/local/bin/${n}`,
    ]),
  ];
  return candidates.some((p) => Boolean(p && existsSync(p)));
}

function makeCanvas(dir: string, {
  title = 'Taste · Source Sans Studio',
  headerExtra = '',
  canvasCss = ':root { --canvas: #e9e9ec; --canvas-ink: #6e6e73; }',
  ground = 'oklch(0.98 0.002 90)',
  ink = '#111111',
  extraTemplates = '',
  includeTypePieces = true,
  secondHeadline = 'Crafted for focus',
  firstHeadline = 'Design   systems',
}: {
  title?: string;
  headerExtra?: string;
  canvasCss?: string;
  ground?: string;
  ink?: string;
  extraTemplates?: string;
  includeTypePieces?: boolean;
  secondHeadline?: string;
  firstHeadline?: string;
} = {}) {
  copyFileSync(CANVAS_JS, join(dir, 'canvas.js'));
  const typeTemplates = includeTypePieces ? `
<template id="fonts" data-name="Fonts · system sans, two weights" data-w="520">
  <style>:host { display: block; background: var(--taste-ground); color: var(--taste-ink); font-family: var(--taste-sans); } .wrap { padding: 24px; }</style>
  <div class="wrap"><div style="font-size: 40px; font-weight: 500">Aa</div><div>System sans 400 and 500</div></div>
</template>
<template id="type-scale" data-name="Type scale · display to caption" data-w="600">
  <style>:host { display: block; background: var(--taste-ground); color: var(--taste-ink); font-family: var(--taste-sans); } .wrap { padding: 24px; }</style>
  <div class="wrap"><div style="font-size: 36px; font-weight: 500">${secondHeadline}</div><div>Body copy at 15/24</div></div>
</template>` : `
<template id="mark-grain" data-name="Mark · warm paper grain" data-w="420">
  <style>:host { display: block; background: var(--taste-ground); color: var(--taste-ink); font-family: var(--taste-sans); } .wrap { padding: 24px; } .tile { height: 96px; border-radius: 6px; background: linear-gradient(135deg, #d6ccc2, #edede9); }</style>
  <div class="wrap"><div class="tile"></div></div>
</template>
<template id="mark-frame" data-name="Mark · border crop ratio" data-w="420">
  <style>:host { display: block; background: var(--taste-ground); color: var(--taste-ink); font-family: var(--taste-sans); } .wrap { padding: 24px; } .tile { height: 96px; border: 1px solid var(--taste-line); }</style>
  <div class="wrap"><div class="tile"></div></div>
</template>`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<style>
  ${canvasCss}
  :root {
    --taste-ground: ${ground};
    --taste-ink: ${ink};
    --taste-ink-soft: #57534e;
    --taste-line: #d6d3d1;
    --taste-sans: system-ui, sans-serif;
    --taste-ease: cubic-bezier(.2,.8,.2,1);
  }
</style>
<script src="canvas.js"></script>
</head>
<body>
<!--
TASTE · OPEN SOURCE STUDIO
Source:   Source Sans showcase · captured 2026-12-06
Feels:    quiet and crisp, high contrast ink on warm stone
Rules:    - Ink #111111 on #fafaf9 with 1px hairlines at #d6d3d1
          - Headings 500 at 36/40, tracking -0.02em; body 15/24 at 400
          - Single column ≈ 48% of viewport width; section gaps 3x inner spacing
Swaps:    Source Sans -> system-ui
Avoid:    heavy drop shadows, saturated neon accents
${headerExtra}
-->
<template id="palette" data-name="Palette · stone ground and ink" data-w="520">
  <style>:host { display: block; background: var(--taste-ground); color: var(--taste-ink); font: 13px/18px var(--taste-sans); } .wrap { padding: 24px; } .strip { display: flex; height: 64px; }</style>
  <div class="wrap"><div class="strip"><div style="flex:75;background:#fafaf9"></div><div style="flex:25;background:#111111"></div></div><div>#fafaf9 ground · #111111 ink</div></div>
</template>
${typeTemplates}
<template id="signature" data-name="Signature · editorial hero band" data-w="720">
  <style>:host { display: block; background: var(--taste-ground); color: var(--taste-ink); font-family: var(--taste-sans); } .wrap { padding: 32px; } h2 { margin: 0; font-size: 36px; font-weight: 500; }</style>
  <div class="wrap"><h2>${firstHeadline}</h2></div>
</template>
<template id="button" data-name="Button · primary and hover" data-w="420">
  <style>
    :host { display: block; background: var(--taste-ground); color: var(--taste-ink); font-family: var(--taste-sans); }
    .wrap { padding: 24px; }
    button { font: 500 14px/1 var(--taste-sans); padding: 10px 16px; border: 0; border-radius: 6px; background: #111; color: #fff; transition: opacity 120ms var(--taste-ease); }
    button:focus-visible { outline: 2px solid #111; outline-offset: 2px; }
    @media (prefers-reduced-motion: reduce) { button { transition: none; } }
  </style>
  <div class="wrap"><button type="button">Continue</button></div>
</template>
<template id="application" data-name="Application · settings card" data-w="480">
  <style>:host { display: block; background: var(--taste-ground); color: var(--taste-ink); font-family: var(--taste-sans); } .wrap { padding: 24px; } .card { border: 1px solid var(--taste-line); border-radius: 8px; padding: 16px; }</style>
  <div class="wrap"><div class="card">Workspace preferences and alerts</div></div>
</template>
${extraTemplates}
</body>
</html>`;
  const indexPath = join(dir, 'index.html');
  writeFileSync(indexPath, html);
  return indexPath;
}

describe('extract-taste measure.mjs', () => {
  it('prints usage and exits 0 with no arguments', () => {
    const res = spawnSync('node', [MEASURE], { encoding: 'utf8' });
    expect(res.status).toBe(0);
    expect(res.stdout).toContain('check <index.html>');
    expect(res.stdout).toContain('--no-text');
  });

  it('fails fast without hanging when CHROME_PATH is non-executable or exits immediately, without leaking a profile dir', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'extract-taste-badchrome-'));
    const tempBase = mkdtempSync(join(tmpdir(), 'extract-taste-tmp-'));
    try {
      const index = makeCanvas(scratch);
      const nonExec = join(scratch, 'not-executable');
      writeFileSync(nonExec, '#!/bin/sh\nexit 0\n');
      chmodSync(nonExec, 0o644);
      for (const chromePath of ['/usr/bin/false', nonExec]) {
        const res = spawnSync('node', [MEASURE, 'check', index, join(scratch, 'out')], {
          encoding: 'utf8',
          timeout: 15_000,
          env: { ...process.env, CHROME_PATH: chromePath, TMPDIR: tempBase },
        });
        expect(res.status, chromePath).toBe(1);
        expect(res.stderr, chromePath).toMatch(/Chrome exited unexpectedly|Failed to start Chrome|Chrome CDP pipe error/);
        expect(res.stderr, chromePath).not.toContain('Unhandled');
        expect(readdirSync(tempBase).filter((n) => n.startsWith('taste-'))).toEqual([]);
      }
    } finally {
      rmSync(scratch, { recursive: true, force: true });
      rmSync(tempBase, { recursive: true, force: true });
    }
  });

  const chromeAvailable = hasChrome();

  it.skipIf(!chromeAvailable)('passes check on a clean oklch canvas without false-positiving on real words like SOURCE', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'extract-taste-pass-'));
    try {
      const index = makeCanvas(scratch);
      const outDir = join(scratch, 'shots');
      const res = spawnSync('node', [MEASURE, 'check', index, outDir], { encoding: 'utf8', timeout: 45_000 });
      expect(res.status, `${res.stdout}\n${res.stderr}`).toBe(0);
      expect(res.stdout).toContain('No problems.');
      expect(existsSync(join(outDir, 'palette.png'))).toBe(true);
      expect(existsSync(join(outDir, 'signature.png'))).toBe(true);
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }, 45_000);

  it.skipIf(!chromeAvailable)('catches duplicate large headlines after whitespace collapsing (not stripping the letter s)', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'extract-taste-dup-'));
    try {
      const index = makeCanvas(scratch, {
        firstHeadline: 'Design   systems',
        secondHeadline: 'Design systems',
      });
      const res = spawnSync('node', [MEASURE, 'check', index, join(scratch, 'shots')], { encoding: 'utf8', timeout: 45_000 });
      expect(res.status).toBe(1);
      expect(res.stdout).toContain('“design systems” is a large line in');
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }, 45_000);

  it.skipIf(!chromeAvailable)('catches source.* leaks (including unquoted srcset and reordered attrs) and negated or commented .gitignore rules', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'extract-taste-leak-'));
    try {
      writeFileSync(join(scratch, 'source.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
      writeFileSync(join(scratch, '.gitignore'), 'source.*\n!*.png\n');
      const index = makeCanvas(scratch, {
        extraTemplates: `
<template data-name="Card · pricing tier" id="pricing-card" data-w="400">
  <style>:host { display: block; background: var(--taste-ground); color: var(--taste-ink); font-family: var(--taste-sans); } .wrap { padding: 24px; }</style>
  <div class="wrap"><img srcset=source.png alt="leaked reference" width="120" height="80"></div>
</template>`,
      });
      const res = spawnSync('node', [MEASURE, 'check', index, join(scratch, 'shots')], { encoding: 'utf8', timeout: 45_000 });
      expect(res.status).toBe(1);
      expect(res.stdout).toContain('pricing-card uses source.png');
      expect(res.stdout).toContain('Add a .gitignore beside the canvas with “source.*”');
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }, 45_000);

  it.skipIf(!chromeAvailable)('fails check when canvas.js is missing so a blank canvas never passes', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'extract-taste-blank-'));
    try {
      const index = makeCanvas(scratch);
      rmSync(join(scratch, 'canvas.js'));
      const res = spawnSync('node', [MEASURE, 'check', index, join(scratch, 'shots')], { encoding: 'utf8', timeout: 45_000 });
      expect(res.status).toBe(1);
      expect(res.stdout).toContain('Only 0 of 6 template items mounted in the canvas');
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }, 45_000);

  it.skipIf(!chromeAvailable)('fails shot on an unreachable loopback URL and never clicks unrelated Accept buttons in site', async () => {
    const scratch = mkdtempSync(join(tmpdir(), 'extract-taste-net-'));
    let clicked = false;
    const server = createServer((req, res) => {
      if (req.url === '/clicked') {
        clicked = true;
        res.writeHead(200).end('ok');
        return;
      }
      res.writeHead(200, { 'content-type': 'text/html' }).end(
        '<!doctype html><html><body style="padding:40px"><div role="dialog" aria-modal="true" style="position:fixed;inset:40px"><h1>Team Invite</h1><p>Read our privacy policy before joining.</p><button onclick="fetch(\'/clicked\')">Accept invitation</button></div></body></html>',
      );
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as { port: number }).port;
    try {
      const siteRes = await runAsync('node', [MEASURE, 'site', `http://127.0.0.1:${port}/`, join(scratch, 'site')], 45_000);
      expect(siteRes.status, siteRes.stderr).toBe(0);
      expect(clicked).toBe(false);
      expect(siteRes.stdout).not.toContain('Clicked "Accept invitation"');
    } finally {
      server.close();
    }
    try {
      const shotOut = join(scratch, 'unreachable.png');
      const shotRes = await runAsync('node', [MEASURE, 'shot', `http://127.0.0.1:${port}/`, shotOut], 30_000);
      expect(shotRes.status).toBe(1);
      expect(shotRes.stderr).toContain('Navigation failed');
      expect(existsSync(shotOut)).toBe(false);
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }, 60_000);

  it.skipIf(!chromeAvailable)('allows textless canvases via --no-text and warns when dark pieces sit on a light canvas', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'extract-taste-dark-'));
    try {
      const index = makeCanvas(scratch, {
        includeTypePieces: false,
        ground: '#0b0b0c',
        ink: '#ededed',
      });
      const res = spawnSync('node', [MEASURE, 'check', index, join(scratch, 'shots'), '--no-text'], { encoding: 'utf8', timeout: 45_000 });
      expect(res.status, `${res.stdout}\n${res.stderr}`).toBe(0);
      expect(res.stdout).toContain('No problems.');
      expect(res.stdout).toContain('Most pieces use a dark ground, but the canvas background is still light');
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }, 45_000);
});
