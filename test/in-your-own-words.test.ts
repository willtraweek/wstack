import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..');

// Quoted repo paths are what gstack-pregate's import graph uses to pick a lane.
const TOUCHED = [
  'CHANGELOG.md',
  'README.md',
  'docs/WORKFLOW.md',
  'skillpack.json',
  'skills/_vendored.json',
  'skills/manifest.json',
  'skills/in-your-own-words/SKILL.md',
  'skills/in-your-own-words/LICENSE.md',
  'skills/in-your-own-words/routing-eval.jsonl',
  'skills/in-your-own-words/agents/openai.yaml',
] as const;

const SKILL = 'in-your-own-words';
const PIN = 'c86f349b102feb91f1966f8a6a60882a4e601b50';

function read(rel: string): string {
  return readFileSync(join(ROOT, rel), 'utf8');
}

function frontmatter(source: string): string {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return match?.[1] ?? '';
}

function field(fm: string, key: string): string {
  const match = fm.match(new RegExp(`^${key}:\\s*"?([^"\\n]+)"?\\s*$`, 'm'));
  return match?.[1]?.trim() ?? '';
}

function triggersOf(source: string): string[] {
  const lines = frontmatter(source).split('\n');
  const triggers: string[] = [];
  let inList = false;
  for (const line of lines) {
    if (/^triggers:\s*$/.test(line)) {
      inList = true;
      continue;
    }
    if (!inList) continue;
    if (/^\S/.test(line)) break;
    const item = line.match(/^\s+-\s+(?:"([^"]*)"|'([^']*)'|(\S.*?))\s*$/);
    const value = item?.[1] ?? item?.[2] ?? item?.[3];
    if (value) triggers.push(value);
  }
  return triggers;
}

function normalize(text: string, mode: 'space' | 'delete'): string {
  const stripped = mode === 'space'
    ? text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')
    : text.toLowerCase().replace(/[^\p{L}\p{N}\s]+/gu, '');
  return stripped.replace(/\s+/g, ' ').trim();
}

function matchingSkills(intent: string, catalog: Map<string, string[]>, mode: 'space' | 'delete'): string[] {
  const normalized = normalize(intent, mode);
  const hits = new Set<string>();
  for (const [name, triggers] of catalog) {
    if (triggers.some(trigger => {
      const needle = normalize(trigger, mode);
      return needle.length > 0 && normalized.includes(needle);
    })) hits.add(name);
  }
  return [...hits].sort();
}

describe('in-your-own-words vendoring', () => {
  const files = Object.fromEntries(TOUCHED.map(path => [path, read(path)])) as Record<(typeof TOUCHED)[number], string>;

  it('is listed in the pack, the catalog, and the vendored pin', () => {
    const pack = JSON.parse(files['skillpack.json']) as { skills: string[]; routing_evals: string[] };
    expect(pack.skills).toContain(`skills/${SKILL}`);
    expect(pack.routing_evals).toContain(`skills/${SKILL}/routing-eval.jsonl`);

    const manifest = JSON.parse(files['skills/manifest.json']) as { skills: { name: string; path: string }[] };
    expect(manifest.skills).toContainEqual({ name: SKILL, path: `${SKILL}/SKILL.md` });

    const vendored = JSON.parse(files['skills/_vendored.json']) as {
      skills: { name: string; pinned_commit: string; local_only: string[]; files: Record<string, string> }[];
    };
    const entry = vendored.skills.find(skill => skill.name === SKILL);
    expect(entry?.pinned_commit).toBe(PIN);
    expect(entry?.local_only).toContain('routing-eval.jsonl');
    expect(entry?.local_only).toContain('agents/openai.yaml');
    expect(files['skills/in-your-own-words/agents/openai.yaml']).toContain('allow_implicit_invocation: true');
    expect(entry?.files['pstack/LICENSE']).toBe('LICENSE.md');
  });

  it('keeps the upstream playback sentence and the pstack license', () => {
    const skill = files['skills/in-your-own-words/SKILL.md'];
    const fm = frontmatter(skill);
    expect(field(fm, 'name')).toBe(SKILL);
    expect(fm).not.toContain('disable-model-invocation: true');
    expect(skill).toContain("Restate in your own words what you think the user's goals are and what problem they're trying to solve.");
    expect(files['skills/in-your-own-words/LICENSE.md']).toContain('Copyright (c) 2026 Lauren Tan');
    expect(files['CHANGELOG.md']).toContain(SKILL);
    expect(files['README.md']).toContain(`\`${SKILL}\``);
    expect(files['docs/WORKFLOW.md']).toContain(`\`${SKILL}\``);
  });

  it('routes only on its own triggers under both punctuation normalizers', () => {
    const pack = JSON.parse(files['skillpack.json']) as { skills: string[] };
    const catalog = new Map<string, string[]>();
    for (const dir of pack.skills) {
      const source = read(`${dir}/SKILL.md`);
      const name = field(frontmatter(source), 'name');
      catalog.set(name, triggersOf(source));
    }

    const ownTriggers = catalog.get(SKILL) ?? [];
    expect(ownTriggers.length).toBeGreaterThan(0);

    const fixtures = files['skills/in-your-own-words/routing-eval.jsonl']
      .split('\n')
      .map(line => line.trim())
      .filter(line => line && !line.startsWith('//') && !line.startsWith('#'))
      .map(line => JSON.parse(line) as { intent: string; expected_skill: string | null });

    expect(fixtures.filter(fixture => fixture.expected_skill === SKILL).length).toBeGreaterThanOrEqual(5);
    expect(fixtures.some(fixture => fixture.expected_skill === null)).toBe(true);
    for (const fixture of fixtures) {
      expect([SKILL, null]).toContain(fixture.expected_skill);
      for (const mode of ['space', 'delete'] as const) {
        const normalized = normalize(fixture.intent, mode);
        expect(ownTriggers.some(trigger => normalize(trigger, mode) === normalized)).toBe(false);
        expect(matchingSkills(fixture.intent, catalog, mode)).toEqual(fixture.expected_skill === null ? [] : [SKILL]);
      }
    }
  });
});
