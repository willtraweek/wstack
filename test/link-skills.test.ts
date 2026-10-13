import { describe, expect, it } from 'bun:test';
import { existsSync, mkdirSync, readFileSync, readlinkSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const REPO = resolve(import.meta.dir, '..');
const SCRIPT = join(REPO, 'scripts', 'link-skills.sh');

describe('scripts/link-skills.sh', () => {
  it('links skills to specified target directories and cleans up with --unlink', () => {
    const testDir = join(tmpdir(), `skillpack-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    const target1 = join(testDir, 'target1');
    const target2 = join(testDir, 'target2');
    mkdirSync(target1, { recursive: true });
    mkdirSync(target2, { recursive: true });

    try {
      // 1. Dry run creates nothing
      const dryRun = spawnSync(SCRIPT, ['--dry-run'], {
        env: { ...process.env, SKILLPACK_TARGETS: `${target1} ${target2}` },
        encoding: 'utf8',
      });
      expect(dryRun.status).toBe(0);
      expect(existsSync(join(target1, 'tdd'))).toBe(false);

      // 2. Link creates symlinks in both targets
      const linkRun = spawnSync(SCRIPT, [], {
        env: { ...process.env, SKILLPACK_TARGETS: `${target1} ${target2}` },
        encoding: 'utf8',
      });
      expect(linkRun.status).toBe(0);
      expect(existsSync(join(target1, 'tdd'))).toBe(true);
      expect(readlinkSync(join(target1, 'tdd'))).toContain('skills/tdd');
      expect(existsSync(join(target2, 'teach'))).toBe(true);
      expect(readlinkSync(join(target2, 'teach'))).toContain('skills/teach');

      // 3. Foreign files are preserved / skipped
      const foreignFile = join(target1, 'other-file');
      writeFileSync(foreignFile, 'hello');
      const foreignLink = join(target1, 'gstack-browse');
      // Create a dummy link pointing elsewhere
      spawnSync('ln', ['-s', '/tmp', foreignLink]);

      const relinkRun = spawnSync(SCRIPT, [], {
        env: { ...process.env, SKILLPACK_TARGETS: `${target1}` },
        encoding: 'utf8',
      });
      expect(relinkRun.status).toBe(0);
      expect(readFileSync(foreignFile, 'utf8')).toBe('hello');
      expect(readlinkSync(foreignLink)).toBe('/tmp');

      // 4. Unlink removes only skillpack links, leaves foreign items
      const unlinkRun = spawnSync(SCRIPT, ['--unlink'], {
        env: { ...process.env, SKILLPACK_TARGETS: `${target1}` },
        encoding: 'utf8',
      });
      expect(unlinkRun.status).toBe(0);
      expect(existsSync(join(target1, 'tdd'))).toBe(false);
      expect(existsSync(foreignFile)).toBe(true);
      expect(existsSync(foreignLink)).toBe(true);
    } finally {
      rmSync(testDir, { recursive: true, force: true });
    }
  });

  it('detects antigravity target when ~/.gemini/antigravity-cli is present in HOME', () => {
    const fakeHome = join(tmpdir(), `fake-home-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    mkdirSync(join(fakeHome, '.gemini', 'antigravity-cli'), { recursive: true });

    try {
      const dryRun = spawnSync(SCRIPT, ['--dry-run'], {
        env: { ...process.env, HOME: fakeHome, SKILLPACK_TARGETS: '' },
        encoding: 'utf8',
      });
      expect(dryRun.status).toBe(0);
      expect(dryRun.stdout).toContain(join(fakeHome, '.gemini', 'antigravity-cli', 'skills'));
    } finally {
      rmSync(fakeHome, { recursive: true, force: true });
    }
  });
});
