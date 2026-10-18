import { describe, expect, it } from 'bun:test';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { applyRelease, detectSources, planRelease } from '../skills/ship/scripts/release.mjs';

function fixture(run: (f: { repo: string; git: (...args: string[]) => string; write: (p: string, s: string) => void; read: (p: string) => string }) => void) {
  const repo = mkdtempSync(join(tmpdir(), 'wstack-release-'));
  const git = (...args: string[]) => {
    const result = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', '-C', repo, ...args], { encoding: 'utf8',
      env: { ...process.env, HOME: repo, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' } });
    if (result.status !== 0) throw new Error(result.stderr);
    return result.stdout.trim();
  };
  const write = (p: string, s: string) => { mkdirSync(join(repo, p, '..'), { recursive: true }); writeFileSync(join(repo, p), s); };
  const read = (p: string) => readFileSync(join(repo, p), 'utf8');
  try {
    git('init', '-b', 'main'); git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid');
    write('skillpack.json', '{"version":"1.0.0","keep":"unchanged"}\n');
    write('skills/example/SKILL.md', '---\nname: example\nversion: 0.2.0\nmetadata:\n  version: "9.9.9"\n---\nBody\n');
    write('VERSION', '1.0.0\n');
    write('CHANGELOG.md', '# Changelog\n\n## [Unreleased]\n\n### Fixed\n- Unrelated queued fix.\n\n## [1.0.0] - 2026-01-01\n\n### Added\n- Original release.\n');
    git('add', '.'); git('commit', '-m', 'fixture base'); git('switch', '-c', 'feature');
    run({ repo, git, write, read });
  } finally { rmSync(repo, { recursive: true, force: true }); }
}

const intent = () => ({ id: 'task-8', date: '2026-10-18', summary: 'Ship the task.',
  targets: [{ path: 'skillpack.json', level: 'patch' }, { path: 'skills/example/SKILL.md', level: 'minor' }],
  changelog: { path: 'CHANGELOG.md', target: 'skillpack.json' } });

describe('owned release preparation', () => {
  it('keeps helper tests out of the delivered skill bundle', () => {
    expect(readdirSync(join(import.meta.dir, '../skills/ship/scripts')).filter(name => name.endsWith('.test.ts'))).toEqual([]);
  });

  for (const indent of ['    ', '\t']) for (const newline of ['\n', '\r\n']) {
    it(`changes only the top-level JSON version with ${JSON.stringify(indent)} indentation and ${JSON.stringify(newline)} newlines`, () => fixture(({ repo, git, read, write }) => {
      const content = [
        '{',
        `${indent}"name" : "fixture",`,
        `${indent}"nested": [{"version": "8.0.0", "text": "braces { and escaped \\\"version\\\""}],`,
        `${indent}"scripts": {"version": "echo 1.0.0"},`,
        `${indent}"ver\\u0073ion"  :  "1.0.0",`,
        `${indent}"files": ["src", "test"], "number": 1e+04`,
        '}', '',
      ].join(newline);
      write('package.json', content);
      git('add', '.'); git('commit', '-m', 'formatted package'); git('branch', '-f', 'main', 'HEAD');
      const plan = planRelease({ repo, base: 'main', intent: { ...intent(), targets: [{ path: 'package.json', level: 'patch' }], changelog: undefined } });
      expect(applyRelease({ repo, plan }).changed).toEqual(['package.json']);
      expect(read('package.json')).toBe(content.replace('"1.0.0"', '"1.0.1"'));
      expect(applyRelease({ repo, plan }).changed).toEqual([]);
    }));
  }

  it('preserves compact JSON without adding a final newline', () => fixture(({ repo, read, write }) => {
    const before = read('skillpack.json').trimEnd();
    write('skillpack.json', before);
    const plan = planRelease({ repo, base: 'main', intent: intent() });
    applyRelease({ repo, plan });
    expect(read('skillpack.json')).toBe(before.replace('"1.0.0"', '"1.0.1"'));
  }));

  it('refuses duplicate decoded top-level version keys before changing any file', () => fixture(({ repo, write, read }) => {
    const plan = planRelease({ repo, base: 'main', intent: intent() });
    const ambiguous = '{"version":"1.0.0","ver\\u0073ion":"1.0.0"}\n';
    write('skillpack.json', ambiguous);
    const skill = read('skills/example/SKILL.md'), changelog = read('CHANGELOG.md');
    expect(() => applyRelease({ repo, plan })).toThrow('Cannot locate a unique top-level JSON version');
    expect(read('skillpack.json')).toBe(ambiguous);
    expect(read('skills/example/SKILL.md')).toBe(skill);
    expect(read('CHANGELOG.md')).toBe(changelog);
    expect(() => planRelease({ repo, base: 'main', intent: intent() })).toThrow('Cannot locate a unique top-level JSON version');
  }));

  it('explains an unintegrated base during planning and application without changing targets', () => fixture(({ repo, git, read, write }) => {
    git('switch', 'main'); write('base-fix.txt', 'base change\n'); git('add', '.'); git('commit', '-m', 'new base');
    const plan = planRelease({ repo, base: 'main', intent: intent() });
    git('switch', 'feature');
    const before = ['skillpack.json', 'skills/example/SKILL.md', 'CHANGELOG.md'].map(read);
    for (const run of [() => planRelease({ repo, base: 'main', intent: intent() }), () => applyRelease({ repo, plan })]) {
      expect(run).toThrow('Integrate the base into HEAD first; nothing was changed');
      expect(['skillpack.json', 'skills/example/SKILL.md', 'CHANGELOG.md'].map(read)).toEqual(before);
    }
  }));

  it('explains that a new version file needs explicit handling', () => fixture(({ repo, write, read }) => {
    write('package.json', '{"version":"0.1.0"}');
    const before = read('package.json');
    expect(() => planRelease({ repo, base: 'main', intent: { ...intent(), changelog: undefined,
      targets: [{ path: 'package.json', level: 'patch' }] } })).toThrow('Version target package.json is absent from the base; a new version file needs explicit handling; nothing was changed');
    expect(read('package.json')).toBe(before);
  }));

  it('ships first intent, preserves unrelated entries/provenance and no-ops on unchanged and repair resumes', () => fixture(({ repo, git, read, write }) => {
    const first = planRelease({ repo, base: 'main', intent: intent() });
    expect(first.targets.map(t => t.to)).toEqual(['1.0.1', '0.3.0']);
    expect(applyRelease({ repo, plan: first }).changed).toHaveLength(3);
    const changelog = read('CHANGELOG.md');
    expect(changelog).toContain('- Unrelated queued fix.');
    expect(changelog).toContain('## [1.0.1] - 2026-10-18');
    expect(read('skills/example/SKILL.md')).toContain('  version: "9.9.9"');
    expect(applyRelease({ repo, plan: first }).changed).toEqual([]);
    git('add', '.'); git('commit', '-m', 'release candidate');
    write('repair.mjs', 'export const fixed = true;\n');
    git('add', '.'); git('commit', '-m', 'repair failing check');
    const resumed = planRelease({ repo, base: 'main', intent: intent(), previous: first });
    expect(resumed.targets.map(t => t.to)).toEqual(['1.0.1', '0.3.0']);
    expect(applyRelease({ repo, plan: resumed }).changed).toEqual([]);
    expect(read('CHANGELOG.md')).toBe(changelog);
  }));

  it('reconciles a consumed base number once and retains both release entries through two resumes', () => fixture(({ repo, git, write, read }) => {
    const first = planRelease({ repo, base: 'main', intent: intent() });
    applyRelease({ repo, plan: first });
    git('add', '.'); git('commit', '-m', 'first task candidate');
    const ours = read('CHANGELOG.md');
    git('switch', 'main');
    write('skillpack.json', '{"version":"1.0.1","keep":"unchanged"}\n');
    const other = '# Changelog\n\n## [Unreleased]\n\n### Fixed\n- Unrelated queued fix.\n\n## [1.0.1] - 2026-10-17\n\n### Fixed\n- Competing release.\n';
    write('CHANGELOG.md', other);
    git('add', '.'); git('commit', '-m', 'competing release');
    git('switch', 'feature');
    expect(() => planRelease({ repo, base: 'main', intent: intent(), previous: first })).toThrow();
    // Integrate base, resolve the fixture's changelog conflict while keeping both entries.
    git('merge', '-s', 'ours', 'main', '-m', 'fixture integration');
    write('CHANGELOG.md', ours.replace('### Added\n- Ship', '### Fixed\n- Competing release.\n\n### Added\n- Ship'));
    const reconciled = planRelease({ repo, base: 'main', intent: intent(), previous: first });
    expect(reconciled.reconciled).toBe(true);
    expect(reconciled.targets.map(t => t.to)).toEqual(['1.0.2', '0.3.0']);
    applyRelease({ repo, plan: reconciled });
    const changelog = read('CHANGELOG.md');
    expect(changelog).toContain('## [1.0.1]'); expect(changelog).toContain('- Competing release.');
    expect(changelog).toContain('## [1.0.2]'); expect(changelog).toContain('- Unrelated queued fix.');
    expect(changelog.match(/wstack-release:task-8/g)).toHaveLength(1);
    for (let i = 0; i < 2; i++) {
      const resumed = planRelease({ repo, base: 'main', intent: intent(), previous: reconciled });
      expect(resumed.reconciled).toBe(false);
      expect(applyRelease({ repo, plan: resumed }).changed).toEqual([]);
      expect(read('CHANGELOG.md')).toBe(changelog);
    }
  }));

  it('inventories supported sources and reports unsupported formats without bumping provenance', () => fixture(({ repo, write }) => {
    write('pyproject.toml', '[project]\nversion = "1.0.0"\n');
    write('nested/package.json', '{"version":"1.0.0-beta.1"}\n');
    const detected = detectSources(repo);
    expect(detected.supported.map(s => s.kind).sort()).toEqual(['changelog', 'json', 'skill', 'version']);
    expect(detected.unsupported.map(s => s.path).sort()).toEqual(['nested/package.json', 'pyproject.toml']);
  }));

  it('preserves a deliberate changelog category and refuses to re-release an intent already on base', () => fixture(({ repo, git, read, write }) => {
    const plan = planRelease({ repo, base: 'main', intent: intent() });
    applyRelease({ repo, plan });
    write('CHANGELOG.md', read('CHANGELOG.md').replace('### Added\n- Ship', '### Fixed\n- Ship'));
    const content = read('CHANGELOG.md');
    expect(applyRelease({ repo, plan }).changed).toEqual([]);
    expect(read('CHANGELOG.md')).toBe(content);
    git('add', '.'); git('commit', '-m', 'final candidate');
    git('branch', '-f', 'main', 'HEAD');
    expect(() => planRelease({ repo, base: 'main', intent: intent(), previous: plan })).toThrow('already on the base');
  }));

  it('handles VERSION and Unreleased-only intents and rejects unrelated version edits', () => fixture(({ repo, write, read }) => {
    const small = { ...intent(), targets: [{ path: 'VERSION', level: 'patch' }], changelog: { path: 'CHANGELOG.md' } };
    const plan = planRelease({ repo, base: 'main', intent: small });
    applyRelease({ repo, plan });
    expect(read('VERSION')).toBe('1.0.1\n');
    expect(read('CHANGELOG.md').split('## [1.0.0]')[0]).toContain('wstack-release:task-8');
    write('VERSION', '8.0.0\n');
    expect(() => planRelease({ repo, base: 'main', intent: small, previous: plan })).toThrow('Unrelated version edit');
  }));

  it('preserves CRLF changelog entries across first application and a resume', () => fixture(({ repo, read, write }) => {
    write('CHANGELOG.md', read('CHANGELOG.md').replaceAll('\n', '\r\n'));
    const plan = planRelease({ repo, base: 'main', intent: intent() });
    applyRelease({ repo, plan });
    const changelog = read('CHANGELOG.md');
    expect(changelog).toContain('wstack-release:task-8 -->\r\n');
    expect(changelog.replaceAll('\r\n', '').includes('\n')).toBe(false);
    expect(applyRelease({ repo, plan }).changed).toEqual([]);
  }));

  it('releases from an empty Unreleased heading without a final newline', () => fixture(({ repo, read, write }) => {
    write('CHANGELOG.md', '# Changelog\n\n## [Unreleased]');
    const plan = planRelease({ repo, base: 'main', intent: intent() });
    expect(applyRelease({ repo, plan }).changed).toHaveLength(3);
    expect(read('CHANGELOG.md')).toContain('## [1.0.1] - 2026-10-18');
    expect(applyRelease({ repo, plan }).changed).toEqual([]);
  }));

  it('recovers partial application of the saved plan and preflights all writes', () => fixture(({ repo, write, read }) => {
    const plan = planRelease({ repo, base: 'main', intent: intent() });
    write('skillpack.json', '{"version":"1.0.1","keep":"unchanged"}\n');
    expect(applyRelease({ repo, plan }).changed).toEqual(['skills/example/SKILL.md', 'CHANGELOG.md']);
    const next = planRelease({ repo, base: 'main', intent: intent(), previous: plan });
    write('skills/example/SKILL.md', read('skills/example/SKILL.md').replace('version: 0.3.0', 'version: 7.0.0'));
    const before = read('skillpack.json');
    expect(() => applyRelease({ repo, plan: next })).toThrow('Version changed since plan');
    expect(read('skillpack.json')).toBe(before);
  }));

  it('refuses concurrent writers, path escapes and moved-base plans', () => fixture(({ repo, git, write }) => {
    const plan = planRelease({ repo, base: 'main', intent: intent() });
    mkdirSync(join(repo, '.git/wstack-ship-release.lock'));
    expect(() => applyRelease({ repo, plan })).toThrow('busy or interrupted');
    rmSync(join(repo, '.git/wstack-ship-release.lock'), { recursive: true });
    expect(() => planRelease({ repo, base: 'main', intent: { ...intent(), changelog: undefined, targets: [{ path: '../VERSION', level: 'patch' }] } })).toThrow('Unsafe target');
    expect(() => planRelease({ repo, base: 'main', intent: { ...intent(), changelog: undefined, targets: [{ path: './VERSION', level: 'patch' }] } })).toThrow('Unsafe target');
    symlinkSync(join(repo, 'skills'), join(repo, 'aliased-skills'));
    expect(() => planRelease({ repo, base: 'main', intent: { ...intent(), changelog: undefined,
      targets: [{ path: 'aliased-skills/example/SKILL.md', level: 'patch' }] } })).toThrow('Symlink target is unsupported');
    symlinkSync('/tmp', join(repo, 'outside'));
    expect(() => planRelease({ repo, base: 'main', intent: { ...intent(), changelog: undefined, targets: [{ path: 'outside/VERSION', level: 'patch' }] } })).toThrow('Target escapes repository');
    git('switch', 'main'); write('base-fix.txt', 'base moved\n'); git('add', '.'); git('commit', '-m', 'base moved'); git('switch', 'feature');
    expect(() => applyRelease({ repo, plan })).toThrow('Base moved');
  }));

  it('runs detect/plan/apply through the Node CLI without a forge or local state', () => fixture(({ repo, write }) => {
    const cli = join(import.meta.dir, '../skills/ship/scripts/release.mjs');
    const run = (command: string, input: object) => {
      write('input.json', JSON.stringify(input));
      const output = spawnSync('node', [cli, command, join(repo, 'input.json')], { encoding: 'utf8',
        env: { ...process.env, HOME: repo, WSTACK_HOME: join(repo, 'absent-state') } });
      expect(output.stderr).toBe(''); expect(output.status).toBe(0);
      return JSON.parse(output.stdout);
    };
    expect(run('detect', { repo }).supported.length).toBeGreaterThan(0);
    const plan = run('plan', { repo, base: 'main', intent: intent() });
    expect(run('apply', { repo, plan }).changed.length).toBe(3);
    expect(run('apply', { repo, plan }).changed).toEqual([]);
  }));
});
