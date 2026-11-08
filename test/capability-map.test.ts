import { describe, expect, it } from 'bun:test';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const ROOT = resolve(import.meta.dir, '..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');
type Edge = { caller: string; when: string; input: string; output: string; return_to_parent: string };
type Capability = {
  name: string; status: 'available' | 'planned' | 'archived'; owner: string; purpose: string;
  invocation: { mode: 'implicit' | 'explicit-only' | 'implicit-on-cue'; cue?: string };
  automatic_edges: Edge[];
};
const { capabilities } = JSON.parse(read('skills/wstack/references/capabilities.json')) as { capabilities: Capability[] };
const available = capabilities.filter(entry => entry.status === 'available');
const pack = JSON.parse(read('skillpack.json'));
const manifest = JSON.parse(read('skills/manifest.json'));

describe('owned capability catalog', () => {
  it('drives both catalogs, retaining improve as a separate submodule', () => {
    const names = capabilities.map(entry => entry.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual([...names].sort());
    expect(new Set(available.map(entry => entry.owner)).size).toBe(available.length);
    expect([...manifest.skills].sort((a, b) => a.name.localeCompare(b.name))).toEqual(available.map(entry => ({ name: entry.name, path: entry.owner.replace(/^skills\//, '') })));
    const packaged = available.filter(entry => entry.name !== 'improve');
    expect([...pack.skills].sort()).toEqual(packaged.map(entry => dirname(entry.owner)));
    expect([...pack.routing_evals].sort()).toEqual(packaged.map(entry => join(dirname(entry.owner), 'routing-eval.jsonl')));
    expect(manifest.skills.find((entry: { name: string }) => entry.name === 'improve').path).toBe('improve/skills/improve/SKILL.md');
    expect(existsSync(join(ROOT, 'skills/conventions/SKILL.md'))).toBe(false);
  });

  it('only exposes available owners and every owner exists with its declared name', () => {
    const archived = new Set(capabilities.filter(entry => entry.status === 'archived').map(entry => entry.name));
    const localNames = readdirSync(join(ROOT, 'skills')).filter(name => name !== 'improve' && !archived.has(name) && existsSync(join(ROOT, 'skills', name, 'SKILL.md'))).sort();
    expect(localNames).toEqual(available.map(entry => entry.name).filter(name => name !== 'improve'));
    for (const entry of capabilities.filter(entry => entry.status === 'archived')) {
      expect(existsSync(join(ROOT, entry.owner))).toBe(true);
      expect(entry.automatic_edges).toEqual([]);
      expect((entry as any).archived.route_to === null || available.some(item => item.name === (entry as any).archived.route_to)).toBe(true);
    }
    for (const entry of available) expect(entry.automatic_edges.every(edge => !archived.has(edge.caller))).toBe(true);
    for (const entry of available) {
      expect(entry.owner).toMatch(/^skills\/[a-z0-9/-]+\/SKILL\.md$/);
      expect(read(entry.owner).split('\n---\n')[0]).toContain(`\nname: ${entry.name}\n`);
    }
    for (const entry of capabilities.filter(entry => entry.status !== 'available')) {
      expect(manifest.skills.some((item: { name: string }) => item.name === entry.name)).toBe(false);
      expect(pack.skills).not.toContain(dirname(entry.owner));
    }
  });

  it('matches implicit invocation metadata, including helpers eligible only on a cue', () => {
    for (const entry of available) {
      const fm = read(entry.owner).split('\n---\n')[0];
      const disabled = /^disable-model-invocation:\s*true\s*$/m.test(fm);
      expect(disabled).toBe(entry.invocation.mode === 'explicit-only');
      const ui = join(dirname(entry.owner), 'agents/openai.yaml');
      if (existsSync(join(ROOT, ui))) {
        const implicit = read(ui).match(/^\s+allow_implicit_invocation:\s*(true|false)\s*$/m)?.[1] !== 'false';
        expect(implicit).toBe(entry.invocation.mode !== 'explicit-only');
      }
      if (entry.invocation.mode === 'implicit-on-cue') expect(entry.invocation.cue?.trim().length).toBeGreaterThan(0);
    }
    for (const name of ['wait-what', 'look-at-this-tweet']) {
      expect(available.find(entry => entry.name === name)?.invocation.mode).toBe('implicit-on-cue');
    }
  });

  it('gives every automatic call a known caller, input, result and return boundary', () => {
    const names = new Set(['host', ...capabilities.map(entry => entry.name)]);
    for (const entry of capabilities) {
      expect(['available', 'planned', 'archived']).toContain(entry.status);
      expect(['implicit', 'explicit-only', 'implicit-on-cue']).toContain(entry.invocation.mode);
      expect(entry.purpose.trim().length).toBeGreaterThan(0);
      for (const edge of entry.automatic_edges) {
        expect(names.has(edge.caller)).toBe(true);
        for (const field of ['when', 'input', 'output', 'return_to_parent'] as const) expect(edge[field].trim().length).toBeGreaterThan(0);
      }
    }
    expect(capabilities.find(entry => entry.name === 'auto-council')?.automatic_edges.some(edge => edge.caller === 'interrogate')).toBe(false);
    expect(capabilities.find(entry => entry.name === 'interrogate')?.automatic_edges.some(edge => edge.caller === 'auto-council')).toBe(false);
  });

  it('generates help from the actual map from another working directory', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'wstack-help-'));
    try {
      const result = spawnSync('node', [join(ROOT, 'skills/wstack/scripts/help.mjs')], { cwd: scratch, encoding: 'utf8' });
      expect(result.status).toBe(0);
      for (const entry of capabilities) expect(result.stdout).toContain(`| ${entry.name} | ${entry.status} |`);
    } finally { rmSync(scratch, { recursive: true, force: true }); }
  });
});

describe('communication helper cue fixtures', () => {
  for (const name of ['wait-what', 'look-at-this-tweet']) {
    it(`${name} has positive and negative cases that match its own triggers`, () => {
      const source = read(`skills/${name}/SKILL.md`).split('\n---\n')[0];
      const list = source.split('\ntriggers:\n')[1].split('\nmutating:')[0];
      const triggers = [...list.matchAll(/^  - "(.+)"$/gm)].map(match => JSON.parse(`"${match[1]}"`));
      const normalize = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
      const fixtures = read(`skills/${name}/routing-eval.jsonl`).split('\n').filter(line => line.trim() && !line.startsWith('//')).map(line => JSON.parse(line));
      expect(fixtures.filter(fixture => fixture.expected_skill === name).length).toBeGreaterThanOrEqual(5);
      expect(fixtures.some(fixture => fixture.expected_skill === null)).toBe(true);
      for (const fixture of fixtures) {
        expect([name, null]).toContain(fixture.expected_skill);
        expect(triggers.some(trigger => normalize(fixture.intent).includes(normalize(trigger)))).toBe(fixture.expected_skill === name);
      }
    });
  }
});
