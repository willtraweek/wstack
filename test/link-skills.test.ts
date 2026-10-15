import { describe, expect, it } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const REPO = resolve(import.meta.dir, '..');
const SCRIPT = join(REPO, 'scripts', 'link-skills.sh');

describe('scripts/link-skills.sh', () => {
  it('links skills to specified target directories and cleans up with --unlink', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'skillpack-link-test-'));
    const target1 = join(tmp, 'target1');
    const target2 = join(tmp, 'target2');

    try {
      mkdirSync(target1, { recursive: true });

      // 1. Dry run creates nothing and works without HOME when SKILLPACK_TARGETS is set
      const envWithoutHome = { ...process.env, SKILLPACK_TARGETS: `${target1} ${target2}` };
      delete envWithoutHome.HOME;
      const dryRun = spawnSync('bash', [SCRIPT, '--dry-run'], {
        env: envWithoutHome,
        encoding: 'utf8',
      });
      expect(dryRun.status).toBe(0);
      expect(dryRun.stdout).toContain(`would link ${join(target1, 'tdd')} ->`);
      expect(dryRun.stdout).toContain(`would link ${join(target2, 'tdd')} ->`);
      expect(existsSync(join(target1, 'tdd'))).toBe(false);
      expect(existsSync(target2)).toBe(false);

      // 2. Link run creates symlinks for manifest skills in both targets
      const linkRun = spawnSync('bash', [SCRIPT], {
        env: envWithoutHome,
        encoding: 'utf8',
      });
      expect(linkRun.status).toBe(0);
      expect(lstatSync(join(target1, 'tdd')).isSymbolicLink()).toBe(true);
      expect(readlinkSync(join(target1, 'tdd'))).toBe(join(REPO, 'skills', 'tdd'));
      expect(lstatSync(join(target2, 'improve')).isSymbolicLink()).toBe(true);
      expect(readlinkSync(join(target2, 'improve'))).toBe(join(REPO, 'skills', 'improve', 'skills', 'improve'));

      // 3. Foreign files/links in target are never clobbered
      const foreignFile = join(target1, 'foreign-skill');
      writeFileSync(foreignFile, 'keep me');
      const idempotentRun = spawnSync('bash', [SCRIPT], {
        env: { ...process.env, SKILLPACK_TARGETS: `${target1}` },
        encoding: 'utf8',
      });
      expect(idempotentRun.status).toBe(0);
      expect(existsSync(foreignFile)).toBe(true);

      // 4. --unlink removes repo links and leaves foreign entries intact
      const unlinkRun = spawnSync('bash', [SCRIPT, '--unlink'], {
        env: { ...process.env, SKILLPACK_TARGETS: `${target1}` },
        encoding: 'utf8',
      });
      expect(unlinkRun.status).toBe(0);
      expect(existsSync(join(target1, 'tdd'))).toBe(false);
      expect(existsSync(foreignFile)).toBe(true);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('links into ~/.gemini/antigravity-cli/skills when ~/.gemini/antigravity-cli exists (even with spaces in HOME)', () => {
    const tmpRoot = mkdtempSync(join(tmpdir(), 'skillpack-ag-home-'));
    const fakeHome = join(tmpRoot, 'home with spaces');
    const antigravityDir = join(fakeHome, '.gemini', 'antigravity-cli');
    const antigravitySkills = join(antigravityDir, 'skills');
    mkdirSync(antigravityDir, { recursive: true });

    try {
      // Dry run reports would-link lines for ~/.gemini/antigravity-cli/skills even before skills/ exists
      const dryRun = spawnSync('bash', [SCRIPT, '--dry-run'], {
        env: { ...process.env, HOME: fakeHome, SKILLPACK_TARGETS: '' },
        encoding: 'utf8',
      });
      expect(dryRun.status).toBe(0);
      expect(dryRun.stdout).toContain(`would link ${join(antigravitySkills, 'tdd')} ->`);
      expect(existsSync(antigravitySkills)).toBe(false);

      // Actual run creates ~/.gemini/antigravity-cli/skills and links manifest skills
      const linkRun = spawnSync('bash', [SCRIPT], {
        env: { ...process.env, HOME: fakeHome, SKILLPACK_TARGETS: '' },
        encoding: 'utf8',
      });
      expect(linkRun.status).toBe(0);
      expect(lstatSync(join(antigravitySkills, 'tdd')).isSymbolicLink()).toBe(true);
      expect(readlinkSync(join(antigravitySkills, 'tdd'))).toBe(join(REPO, 'skills', 'tdd'));
    } finally {
      rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('skips ~/.gemini/antigravity-cli/skills when ~/.gemini/antigravity-cli is absent', () => {
    const fakeHome = mkdtempSync(join(tmpdir(), 'skillpack-no-ag-'));

    try {
      const res = spawnSync('bash', [SCRIPT, '--dry-run'], {
        env: { ...process.env, HOME: fakeHome, SKILLPACK_TARGETS: '' },
        encoding: 'utf8',
      });
      expect(res.status).toBe(0);
      expect(res.stdout).not.toContain('.gemini/antigravity-cli/skills');
      expect(existsSync(join(fakeHome, '.gemini', 'antigravity-cli', 'skills'))).toBe(false);
    } finally {
      rmSync(fakeHome, { recursive: true, force: true });
    }
  });

  it('documents Antigravity target support across README.md, runbooks/bootstrap.md, skillpack.json, and CHANGELOG.md', () => {
    const readme = readFileSync(join(REPO, 'README.md'), 'utf8');
    const bootstrap = readFileSync(join(REPO, 'runbooks/bootstrap.md'), 'utf8');
    const skillpackJson = readFileSync(join(REPO, 'skillpack.json'), 'utf8');
    const changelog = readFileSync(join(REPO, 'CHANGELOG.md'), 'utf8');

    expect(readme).toContain('~/.gemini/antigravity-cli/skills');
    expect(bootstrap).toContain('~/.gemini/antigravity-cli/skills/');
    expect(skillpackJson).toContain('Antigravity');
    expect(changelog).toContain('~/.gemini/antigravity-cli/skills');
  });

  it('documents that Muse reads the ~/.claude/skills links (no target of its own)', () => {
    const readme = readFileSync(join(REPO, 'README.md'), 'utf8');
    const bootstrap = readFileSync(join(REPO, 'runbooks/bootstrap.md'), 'utf8');
    const skillpackJson = readFileSync(join(REPO, 'skillpack.json'), 'utf8');

    expect(readme).toMatch(/\*\*Muse\*\*[^\n]*~\/\.claude\/skills/);
    expect(bootstrap).toContain('Grok and Muse need no extra step');
    expect(skillpackJson).toContain('Muse');
  });
});
