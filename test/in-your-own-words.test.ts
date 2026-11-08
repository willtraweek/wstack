import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..');
const SKILL = 'in-your-own-words';
const PIN = 'c86f349b102feb91f1966f8a6a60882a4e601b50';
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8');
const frontmatter = (source: string) => source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';

// Archived on 2026-11-08 after the usage audit: the vendored files stay in git at
// their upstream pin, but the skill leaves every catalog and cannot be routed to.
describe('in-your-own-words archive', () => {
  it('is out of both catalogs and routes to wait-what', () => {
    const pack = JSON.parse(read('skillpack.json')) as { skills: string[]; routing_evals: string[] };
    expect(pack.skills).not.toContain(`skills/${SKILL}`);
    expect(pack.routing_evals).not.toContain(`skills/${SKILL}/routing-eval.jsonl`);
    const manifest = JSON.parse(read('skills/manifest.json')) as { skills: { name: string }[] };
    expect(manifest.skills.some(skill => skill.name === SKILL)).toBe(false);
    const { capabilities } = JSON.parse(read('skills/wstack/references/capabilities.json'));
    const entry = capabilities.find((c: { name: string }) => c.name === SKILL);
    expect(entry.status).toBe('archived');
    expect(entry.archived.route_to).toBe('wait-what');
    expect(frontmatter(read(`skills/${SKILL}/SKILL.md`))).toContain('triggers: []');
  });

  it('keeps the vendored pin, the upstream playback sentence and the pstack license', () => {
    const vendored = JSON.parse(read('skills/_vendored.json')) as {
      skills: { name: string; pinned_commit: string; files: Record<string, string> }[];
    };
    const entry = vendored.skills.find(skill => skill.name === SKILL);
    expect(entry?.pinned_commit).toBe(PIN);
    expect(entry?.files['pstack/LICENSE']).toBe('LICENSE.md');
    expect(read(`skills/${SKILL}/SKILL.md`)).toContain("Restate in your own words what you think the user's goals are and what problem they're trying to solve.");
    expect(read(`skills/${SKILL}/LICENSE.md`)).toContain('Copyright (c) 2026 Lauren Tan');
    expect(read('CHANGELOG.md')).toContain(SKILL);
    expect(read('README.md')).toContain(`\`${SKILL}\``);
  });
});
