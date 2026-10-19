import { describe, expect, it } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { applyRelease, detectSources, planRelease } from '../skills/ship/scripts/release.mjs';

function repository(files: Record<string, string>, run: (f: any) => void) {
  const repo = mkdtempSync(join(tmpdir(), 'wstack-repo-release-'));
  const write = (path: string, content: string) => {
    mkdirSync(join(repo, path, '..'), { recursive: true }); writeFileSync(join(repo, path), content);
  };
  const read = (path: string) => readFileSync(join(repo, path), 'utf8');
  const git = (...args: string[]) => {
    const result = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', '-C', repo, ...args], {
      encoding: 'utf8', env: { ...process.env, HOME: repo, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' },
    });
    if (result.status) throw new Error(result.stderr); return result.stdout.trim();
  };
  try {
    git('init', '-b', 'main'); git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid');
    for (const [path, content] of Object.entries(files)) write(path, content);
    git('add', '.'); git('commit', '-m', 'release policy fixture'); git('switch', '-c', 'acceptance');
    run({ repo, read, write, git });
  } finally { rmSync(repo, { recursive: true, force: true }); }
}

const dated = '# Changelog\n\nRelease notes for users.\n\n## [0.60.94.1] - 2026-10-06\n\n**Existing release.**\nKeep these bytes.\n';
const json = '{\r\n\t"version" : "0.60.94.1", "other": [1e+04, "0.60.94.1"]\r\n}';
const gbrain = {
  VERSION: '0.60.94.1\n', 'package.json': json, 'openclaw.plugin.json': json,
  '.codex-plugin/plugin.json': json, '.claude-plugin/plugin.json': json,
  'BOOTSTRAP_FOR_AGENTS.md': '<!-- gbrain-runbook-stamp: 0.60.94.1 -->\r\n# Instructions\r\nHistorical 0.60.94.1 remains.\r\n',
  'CHANGELOG.md': dated,
  'templates/bootstrap/template-repo/VERSION': '0.60.94.1\n',
  'plugin/.claude-plugin/plugin.json': json,
};
const intent = (level = 'patch') => ({ id: 'repo-shape', date: '2026-10-18', summary: 'Read the new release safely.',
  targets: [{ path: 'VERSION', level }, ...['package.json', 'openclaw.plugin.json', '.codex-plugin/plugin.json',
    '.claude-plugin/plugin.json'].map(path => ({ path, syncWith: 'VERSION' }))],
  changelog: { path: 'CHANGELOG.md', target: 'VERSION' } });

function resume(repo: string, release: any, first: any) {
  for (let i = 0; i < 2; i++) {
    const next = planRelease({ repo, base: 'main', intent: release, previous: first });
    expect(next.targets.map((t: any) => t.to)).toEqual(first.targets.map((t: any) => t.to));
    expect(applyRelease({ repo, plan: next }).changed).toEqual([]);
  }
}

describe('release shapes from real repositories', () => {
  it('keeps catalog-ops VERSION and web package in step without editing dynamic Python metadata', () => repository({
    VERSION: '2.11.0\n', 'web/package.json': '{"version":"2.11.0","private":true}\n',
    'pyproject.toml': '[project]\ndynamic = ["version"]\n[tool.hatch.version]\npath = "VERSION"\n',
    'CHANGELOG.md': '# Changelog\n\n## [Unreleased]\n\n- Queued work.\n\n## [2.11.0] - 2026-10-15\n\n- Old release.\n',
    'unrelated/package.json': '{"version":"7.0.0"}\n',
  }, ({ repo, read }) => {
    expect(detectSources(repo).suggested).toEqual({ primary: 'VERSION', companions: [{ path: 'web/package.json', syncWith: 'VERSION' }] });
    const release = { id: 'catalog-ops', date: '2026-10-18', summary: 'Fix a catalog command.',
      targets: [{ path: 'web/package.json', syncWith: 'VERSION' }, { path: 'VERSION', level: 'patch' }],
      changelog: { path: 'CHANGELOG.md', target: 'VERSION' } };
    const before = read('pyproject.toml');
    const plan = planRelease({ repo, base: 'main', intent: release });
    expect(applyRelease({ repo, plan }).changed).toEqual(['web/package.json', 'VERSION', 'CHANGELOG.md']);
    expect(read('VERSION')).toBe('2.11.1\n'); expect(read('web/package.json')).toBe('{"version":"2.11.1","private":true}\n');
    expect(read('pyproject.toml')).toBe(before); expect(read('unrelated/package.json')).toContain('7.0.0');
    expect(read('CHANGELOG.md')).toContain('- Queued work.'); resume(repo, release, plan);
  }));

  for (const newline of ['\n', '\r\n']) {
    it(`inserts exactly one blank line before dated history (${JSON.stringify(newline)})`, () => repository({
      VERSION: '1.2.3\n',
      'CHANGELOG.md': ('# Changelog\n\n## [Unreleased]\n\n- Queued work.\n\n## [1.2.3] - 2026-10-01\n\n- Old release.\n').replaceAll('\n', newline),
    }, ({ repo, read }) => {
      const release = { ...intent(), targets: [{ path: 'VERSION', level: 'patch' }] };
      const plan = planRelease({ repo, base: 'main', intent: release });
      applyRelease({ repo, plan });
      const changelog = read('CHANGELOG.md').replaceAll('\r\n', '\n');
      expect(changelog).toContain('<!-- wstack-release:repo-shape -->\n\n## [1.2.3]');
      expect(changelog).not.toContain('\n\n\n');
      expect(changelog).toContain('- Queued work.');
      resume(repo, release, plan);
    }));
  }

  for (const [level, version] of [['micro', '0.60.94.2'], ['patch', '0.60.95.0'], ['minor', '0.61.0.0'], ['major', '1.0.0.0']]) {
    it(`preserves the gbrain four-part shape with a ${level} increment and explicit companions`, () => repository(gbrain, ({ repo, read }) => {
      const detected = detectSources(repo);
      expect(detected.supported.find((s: any) => s.path === 'CHANGELOG.md')?.kind).toBe('changelog');
      expect(detected.suggested.companions).toHaveLength(4);
      const plan = planRelease({ repo, base: 'main', intent: intent(level) });
      expect(plan.targets.every((t: any) => t.to === version)).toBe(true);
      expect(applyRelease({ repo, plan }).changed).toHaveLength(6);
      expect(read('package.json')).toBe(json.replace('"0.60.94.1"', `"${version}"`));
      expect(read('BOOTSTRAP_FOR_AGENTS.md')).toBe(gbrain['BOOTSTRAP_FOR_AGENTS.md']);
      expect(read('CHANGELOG.md')).toStartWith(dated.split('## [')[0] + `## [${version}] - 2026-10-18`);
      expect(read('CHANGELOG.md')).toEndWith(dated.slice(dated.indexOf('## [')));
      expect(read('CHANGELOG.md')).not.toContain('Unreleased');
      expect(read('templates/bootstrap/template-repo/VERSION')).toBe('0.60.94.1\n');
      expect(read('plugin/.claude-plugin/plugin.json')).toBe(json);
      resume(repo, intent(level), plan);
    }));
  }

  it('releases vibe-starter root files while excluding templates, fixtures and examples from detection', () => repository({
    VERSION: '0.2.1\n', 'CHANGELOG.md': '# Changelog\n\nTemplate releases.\n\n## [0.2.1] - 2026-10-04\n\n### Added\n- Old entry.\n',
    'template/skeleton/VERSION': '0.0.0\n', 'template/skeleton/CHANGELOG.md': '# Changelog\n\n## [Unreleased]\n',
    'tests/fixtures/package.json': '{"version":"0.2.1"}\n', 'examples/basic/VERSION': '0.2.1\n',
  }, ({ repo, read }) => {
    expect(detectSources(repo).supported.map((s: any) => s.path).sort()).toEqual(['CHANGELOG.md', 'VERSION']);
    expect(detectSources(repo).excluded).toHaveLength(4);
    expect(detectSources(repo, { includeCopies: true }).supported).toHaveLength(6);
    const release = { ...intent(), targets: [{ path: 'VERSION', level: 'patch' }] };
    const plan = planRelease({ repo, base: 'main', intent: release });
    applyRelease({ repo, plan }); expect(read('VERSION')).toBe('0.2.2\n');
    expect(read('template/skeleton/VERSION')).toBe('0.0.0\n');
    expect(read('template/skeleton/CHANGELOG.md')).toBe('# Changelog\n\n## [Unreleased]\n');
    resume(repo, release, plan);
  }));

  it('reconciles a consumed four-part version across all companions and retains competing notes', () => repository(gbrain, ({ repo, git, read, write }) => {
    const first = planRelease({ repo, base: 'main', intent: intent('micro') });
    applyRelease({ repo, plan: first }); git('add', '.'); git('commit', '-m', 'first candidate');
    const ours = read('CHANGELOG.md');
    git('switch', 'main');
    for (const target of first.targets) write(target.path, read(target.path).replace('0.60.94.1', '0.60.94.2'));
    const competing = '## [0.60.94.2] - 2026-10-17\n\n- Competing release.\n\n';
    write('CHANGELOG.md', dated.replace('## [0.60.94.1]', competing + '## [0.60.94.1]'));
    git('add', '.'); git('commit', '-m', 'competing release'); git('switch', 'acceptance');
    git('merge', '-s', 'ours', 'main', '-m', 'integrated fixture base');
    write('CHANGELOG.md', ours.replace('## [0.60.94.2] - 2026-10-18', '## [0.60.94.2] - 2026-10-17')
      .replace('### Added\n', '### Added\n- Competing release.\n'));
    const next = planRelease({ repo, base: 'main', intent: intent('micro'), previous: first });
    expect(next.reconciled).toBe(true); expect(next.targets.every((t: any) => t.to === '0.60.94.3')).toBe(true);
    applyRelease({ repo, plan: next });
    expect(read('CHANGELOG.md')).toContain(competing.split('\n')[0]);
    expect(read('CHANGELOG.md')).toContain('- Competing release.');
    expect(read('CHANGELOG.md').match(/wstack-release:repo-shape/g)).toHaveLength(1);
    resume(repo, intent('micro'), next);
  }));

  it('resumes partial companion updates and preserves a chosen category in a CRLF dated-only changelog', () => repository(gbrain, ({ repo, read, write }) => {
    write('CHANGELOG.md', dated.replaceAll('\n', '\r\n'));
    const plan = planRelease({ repo, base: 'main', intent: intent() });
    write('VERSION', '0.60.95.0\n'); write('package.json', json.replace('"0.60.94.1"', '"0.60.95.0"'));
    expect(applyRelease({ repo, plan }).changed).toHaveLength(4);
    write('CHANGELOG.md', read('CHANGELOG.md').replace('### Added', '### Fixed'));
    const before = read('CHANGELOG.md'); resume(repo, intent(), plan);
    expect(read('CHANGELOG.md')).toBe(before); expect(before.replaceAll('\r\n', '')).not.toContain('\n');
  }));

  it('fails before writes for base companion drift, invalid sync declarations, and silent format changes', () => repository(gbrain, ({ repo, git, read, write }) => {
    for (const target of [{ path: 'package.json', syncWith: 'missing' }, { path: 'package.json', syncWith: 'VERSION', level: 'micro' },
      { path: 'package.json', syncWith: 'package.json' }]) {
      expect(() => planRelease({ repo, base: 'main', intent: { ...intent(), targets: [{ path: 'VERSION', level: 'patch' }, target] } })).toThrow('synchronized target');
    }
    const first = planRelease({ repo, base: 'main', intent: intent() });
    const altered = { ...first, targets: first.targets.map((t: any) => t.path === 'package.json' ? { ...t, to: '9.0.0.0' } : t) };
    expect(() => applyRelease({ repo, plan: altered })).toThrow('Synchronized plan versions differ');
    expect(read('VERSION')).toBe('0.60.94.1\n');
    write('VERSION', '0.60.94\n');
    expect(() => planRelease({ repo, base: 'main', intent: intent() })).toThrow('Version shape changed');
    write('VERSION', '0.60.94.1\n'); write('package.json', '{"version":"0.60.90.0"}');
    git('add', '.'); git('commit', '-m', 'drifted base'); git('branch', '-f', 'main', 'HEAD');
    expect(() => planRelease({ repo, base: 'main', intent: intent() })).toThrow('differs from VERSION on base');
  }));

  it('requires an explicit release destination for dated-only logs and rejects unsupported formats', () => repository(gbrain, ({ repo, write, read }) => {
    expect(() => planRelease({ repo, base: 'main', intent: { ...intent(), changelog: { path: 'CHANGELOG.md' } } })).toThrow('explicit changelog target');
    write('CHANGELOG.md', '# Changelog\n\n## Release October\n');
    expect(() => planRelease({ repo, base: 'main', intent: intent() })).toThrow('dated [version]');
    expect(read('VERSION')).toBe('0.60.94.1\n');
  }));

  it('leaves custom runbook stamps to the repository release command and rejects helper enrollment', () => repository(gbrain, ({ repo, read }) => {
    const detected = detectSources(repo);
    expect(detected.unsupported.find((source: any) => source.path === 'BOOTSTRAP_FOR_AGENTS.md')).toBeDefined();
    expect(detected.suggested.companions.some((source: any) => source.path === 'BOOTSTRAP_FOR_AGENTS.md')).toBe(false);
    const custom = { ...intent(), targets: [...intent().targets, { path: 'BOOTSTRAP_FOR_AGENTS.md', syncWith: 'VERSION' }] };
    expect(() => planRelease({ repo, base: 'main', intent: custom })).toThrow('Unsupported version source');
    expect(read('VERSION')).toBe('0.60.94.1\n');
    expect(read('BOOTSTRAP_FOR_AGENTS.md')).toBe(gbrain['BOOTSTRAP_FOR_AGENTS.md']);
  }));

  it('reads a changelog larger than the default Git-output buffer and preserves the published history', () => {
    const history = dated + '- Historical user-facing release detail.\n'.repeat(30_000);
    repository({ ...gbrain, 'CHANGELOG.md': history }, ({ repo, read }) => {
      const plan = planRelease({ repo, base: 'main', intent: intent() });
      applyRelease({ repo, plan });
      expect(read('CHANGELOG.md')).toEndWith(history.slice(history.indexOf('## [')));
      resume(repo, intent(), plan);
    });
  });

  it('refuses micro increments on three-part policies and unsafe numeric components', () => repository({ VERSION: '1.2.3\n' }, ({ repo, write, git }) => {
    const release = { ...intent('micro'), targets: [{ path: 'VERSION', level: 'micro' }], changelog: undefined };
    expect(() => planRelease({ repo, base: 'main', intent: release })).toThrow('Unsupported increment micro');
    write('VERSION', '1.2.3.9007199254740991\n'); git('add', '.'); git('commit', '-m', 'component limit'); git('branch', '-f', 'main', 'HEAD');
    expect(() => planRelease({ repo, base: 'main', intent: release })).toThrow('safe integer range');
  }));
});
