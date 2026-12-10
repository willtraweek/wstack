import { afterEach, describe, expect, it } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..');
const SCRIPT = join(ROOT, 'scripts/sync-vendored-skills.ts');
const BUN = process.execPath;
const temporary: string[] = [];
afterEach(() => temporary.splice(0).forEach(p => rmSync(p, { recursive: true, force: true })));

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'upstream-sync-'));
  temporary.push(dir);
  const upstream = join(dir, 'upstream'), pack = join(dir, 'pack'), home = join(dir, 'home');
  [upstream, pack, home].forEach(p => mkdirSync(p));
  const env = { ...process.env, HOME: home, SKILLPACK_SYNC_ROOT: pack,
    SKILLPACK_UPSTREAM_REPOS: JSON.stringify({ 'fixture/pstack': upstream }), SKILLPACK_BUN: BUN,
    SKILLPACK_STATUS: join(dir, 'status'), GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_AUTHOR_NAME: 'Fixture', GIT_AUTHOR_EMAIL: 'fixture@example.test',
    GIT_COMMITTER_NAME: 'Fixture', GIT_COMMITTER_EMAIL: 'fixture@example.test' };
  const git = (...args: string[]) => {
    const p = spawnSync('git', args, { cwd: upstream, env, encoding: 'utf8' });
    if (p.status !== 0) throw new Error(p.stderr);
    return p.stdout.trim();
  };
  const write = (where: string, file: string, content: string | Buffer) => {
    mkdirSync(join(where, file, '..'), { recursive: true }); writeFileSync(join(where, file), content);
  };
  const up = (file: string, content: string | Buffer) => write(upstream, file, content);
  const local = (file: string, content: string | Buffer) => write(pack, file, content);
  git('init', '-b', 'main');
  const text = '---\nname: tracked\n---\n\nKeep this behavior.\n\nUpstream ending.\n';
  up('pstack/skills/tracked/SKILL.md', text);
  up('pstack/skills/owned/SKILL.md', 'upstream owned behavior\n');
  up('pstack/skills/planned/SKILL.md', 'future capability\n');
  up('pstack/automations/benny/README.md', 'excluded service\n');
  up('pstack/LICENSE', 'MIT fixture license\n');
  const commit = () => { git('add', '.'); git('commit', '--allow-empty', '-m', 'fixture'); return git('rev-parse', 'HEAD'); };
  const pin = commit();
  local('skills/tracked/SKILL.md', text); local('skills/tracked/LICENSE.md', 'MIT fixture license\n');
  local('skills/owned/SKILL.md', 'wstack owns this exact text\n');
  const manifest = {
    skills: [{ name: 'tracked', local_dir: 'skills/tracked', repo: 'fixture/pstack',
      upstream_path: 'pstack/skills/tracked', pinned_commit: pin,
      files: { 'pstack/skills/tracked/SKILL.md': 'SKILL.md', 'pstack/LICENSE': 'LICENSE.md' } as Record<string, string>,
      local_only: ['routing-eval.jsonl', 'agents/openai.yaml'] }],
    packages: [{ name: 'pstack', repo: 'fixture/pstack', pinned_commit: pin,
      license_path: 'pstack/LICENSE', inventory_roots: ['pstack/'], dispositions: [
        { id: 'tracked', path: 'pstack/skills/tracked/', treatment: 'tracked', state: 'active', owners: ['skills/tracked'], reason: 'light adaptation', tracked_skill: 'tracked' },
        { id: 'owned', path: 'pstack/skills/owned/', treatment: 'owned-rewrite', state: 'active', owners: ['skills/owned'], reason: 'owned behavior', last_compared_commit: pin, files: { 'pstack/skills/owned/SKILL.md': 'skills/owned/SKILL.md' } },
        { id: 'planned', path: 'pstack/skills/planned/', treatment: 'owned-rewrite', state: 'planned', owners: ['skills/not-yet-created'], reason: 'later wave', last_compared_commit: pin },
        { id: 'benny', path: 'pstack/automations/benny/', treatment: 'excluded', state: 'active', owners: [], reason: 'deliberately excluded' },
        { id: 'license', path: 'pstack/LICENSE', treatment: 'owned-rewrite', state: 'planned', owners: ['skills/owned'], reason: 'preserve attribution', last_compared_commit: pin },
      ] as any[] }],
  };
  const save = () => local('skills/_vendored.json', JSON.stringify(manifest, null, 2) + '\n');
  save();
  const run = (...args: string[]) => spawnSync(BUN, [SCRIPT, ...args], { cwd: dir, env, encoding: 'utf8' });
  const wrapper = () => {
    const r = spawnSync('bash', [join(ROOT, 'scripts/upstream-check.sh')], { cwd: dir, env, encoding: 'utf8' });
    return { ...r, fields: Object.fromEntries(readFileSync(env.SKILLPACK_STATUS, 'utf8').trim().split('\n').map(l => l.split(/=(.*)/s).slice(0, 2))) };
  };
  return { dir, pack, upstream, env, git, up, local, manifest, save, pin, commit, run, wrapper, text };
}

function expectPending(f: ReturnType<typeof fixture>, status: string) {
  const before = readFileSync(join(f.pack, 'skills/_vendored.json'));
  const r = f.run('check');
  expect(r.status).toBe(1); expect(r.stdout).toContain(`\t${status}`);
  expect(r.stdout).toContain('SYNC_RESULT\tpending');
  const w = f.wrapper();
  expect(w.status).toBe(0); expect(w.fields.result).toBe('pending');
  expect(w.fields.pending.length).toBeGreaterThan(0); expect(w.fields.statuses).toContain(status);
  expect(w.fields.head).toHaveLength(8);
  expect(readFileSync(join(f.pack, 'skills/_vendored.json'))).toEqual(before);
}

describe('ownership-aware vendoring with local Git fixtures (no network)', () => {
  it('acknowledges exclusions and absent planned owners as current; wrapper remains compatible', () => {
    const f = fixture(), r = f.run('check');
    expect(r.status).toBe(0); expect(r.stdout).toContain('\tEXCLUDED'); expect(r.stdout).toContain('\tPLANNED');
    expect(r.stdout).toContain('SYNC_RESULT\tcurrent');
    const w = f.wrapper(); expect(w.status).toBe(0); expect(w.fields.result).toBe('current');
    expect(w.fields.pending).toBe(''); expect(w.fields.head).toBe(f.pin.slice(0, 8));
    expect(w.fields.heads).toContain(`fixture/pstack@${f.pin.slice(0, 8)}`); expect(w.fields.checked).toMatch(/Z$/);
    expect(existsSync(join(f.pack, 'skills/not-yet-created'))).toBe(false);
  });
  it('never applies over owned behavior; comparison acceptance changes only the comparison receipt', () => {
    const f = fixture(); f.up('pstack/skills/owned/SKILL.md', 'new upstream behavior\n'); const sha = f.commit();
    expectPending(f, 'OWNED_DELTA');
    const original = readFileSync(join(f.pack, 'skills/owned/SKILL.md'), 'utf8');
    expect(f.run('apply').status).toBe(1); expect(readFileSync(join(f.pack, 'skills/owned/SKILL.md'), 'utf8')).toBe(original);
    const before = readFileSync(join(f.pack, 'skills/_vendored.json'), 'utf8');
    const preview = f.run('review', 'pstack', 'owned'); expect(preview.status).toBe(0); expect(preview.stdout).toContain('+new upstream behavior');
    expect(readFileSync(join(f.pack, 'skills/_vendored.json'), 'utf8')).toBe(before);
    expect(f.run('review', 'pstack', 'owned', '--accept', f.pin).status).toBe(2);
    expect(f.run('review', 'pstack', 'owned', '--accept', sha).status).toBe(0);
    const m = JSON.parse(readFileSync(join(f.pack, 'skills/_vendored.json'), 'utf8'));
    expect(m.packages[0].pinned_commit).toBe(f.pin);
    expect(m.packages[0].dispositions.find((d: any) => d.id === 'owned').last_compared_commit).toBe(sha);
    expect(readFileSync(join(f.pack, 'skills/owned/SKILL.md'), 'utf8')).toBe(original);
    expect(f.run('check').status).toBe(0);
  });
  it.each(['pstack/skills/brand-new/SKILL.md', 'pstack/agents/new-agent.md', 'pstack/docs/new.md', 'pstack/new-packaging.json'])('discovers unmapped package additions: %s', file => {
    const f = fixture(); f.up(file, 'new upstream resource'); f.commit(); expectPending(f, 'UNMAPPED');
  });
  it('detects additions inside an acknowledged owner rather than silently importing a dependency', () => {
    const f = fixture(); f.up('pstack/skills/planned/references/new.md', 'new dependency'); f.commit(); expectPending(f, 'NEW');
    const head = f.git('rev-parse', 'HEAD');
    expect(f.run('review', 'pstack', 'planned').stdout).toContain('+new dependency');
    expect(f.run('review', 'pstack', 'planned', '--accept', head).status).toBe(0);
    expect(f.run('check').status).toBe(0);
    expect(JSON.parse(readFileSync(join(f.pack, 'skills/_vendored.json'), 'utf8')).packages[0].pinned_commit).toBe(f.pin);
  });
  it('keeps changes in excluded resources acknowledged without copying them', () => {
    const f = fixture(); f.up('pstack/automations/benny/README.md', 'new excluded service'); f.commit();
    expect(f.run('check').status).toBe(0); expect(f.wrapper().fields.result).toBe('current');
    expect(f.run('apply').status).toBe(0); expect(existsSync(join(f.pack, 'automations'))).toBe(false);
  });
  it.each(['tracked', 'owned', 'planned'])('detects upstream removals for %s', name => {
    const f = fixture(); rmSync(join(f.upstream, `pstack/skills/${name}/SKILL.md`)); f.commit(); expectPending(f, 'REMOVED');
    const before = readFileSync(join(f.pack, 'skills/_vendored.json'), 'utf8');
    expect(f.run('apply').status).toBe(1);
    const after = JSON.parse(readFileSync(join(f.pack, 'skills/_vendored.json'), 'utf8'));
    if (name === 'tracked') expect(after.skills[0].pinned_commit).toBe(f.pin);
    expect(JSON.parse(before).packages).toEqual(after.packages);
  });
  it('reports a missing merge-base commit', () => {
    const f = fixture(); f.manifest.skills[0].pinned_commit = '0'.repeat(40); f.save(); expectPending(f, 'NO_BASE');
    expect(f.run('apply').status).toBe(1);
    expect(JSON.parse(readFileSync(join(f.pack, 'skills/_vendored.json'), 'utf8')).skills[0].pinned_commit).toBe('0'.repeat(40));
  });
  it('reports a missing base file instead of treating it as a safe addition', () => {
    const f = fixture(); f.up('pstack/skills/tracked/new.md', 'no base'); f.commit();
    f.manifest.skills[0].files['pstack/skills/tracked/new.md'] = 'new.md'; f.local('skills/tracked/new.md', 'local'); f.save(); expectPending(f, 'NO_BASE');
  });
  it('reports a missing inventory/comparison base', () => {
    const f = fixture(); f.manifest.packages[0].dispositions.find(d => d.id === 'owned').last_compared_commit = '0'.repeat(40); f.save(); expectPending(f, 'NO_BASE');
    f.manifest.packages[0].pinned_commit = '0'.repeat(40); f.save(); expectPending(f, 'NO_BASE');
  });
  it('reports missing mapped local files and never recreates them during apply', () => {
    const f = fixture(); rmSync(join(f.pack, 'skills/tracked/SKILL.md')); expectPending(f, 'MISSING_LOCAL');
    expect(f.run('apply').status).toBe(1); expect(existsSync(join(f.pack, 'skills/tracked/SKILL.md'))).toBe(false);
    expect(f.run('check', 'pstack').status).toBe(1);
    expect(f.run('check', 'pstack').stdout).toContain('\tMISSING_LOCAL');
  });
  it('reports literal local Markdown references that do not resolve', () => {
    const f = fixture(); f.local('skills/tracked/SKILL.md', f.text + '\n[required](references/missing.md)\n'); expectPending(f, 'BROKEN_REF');
  });
  it('checks explicit owned file mappings for missing files, references and conflict markers', () => {
    const f = fixture(); f.local('skills/owned/SKILL.md', '[missing](references/missing.md)\n'); expectPending(f, 'BROKEN_REF');
    f.local('skills/owned/SKILL.md', '<<<<<<< local\nleft\n=======\nright\n>>>>>>> upstream\n'); expectPending(f, 'CONFLICT');
    rmSync(join(f.pack, 'skills/owned/SKILL.md')); expectPending(f, 'MISSING_LOCAL');
  });
  it('ignores Markdown examples and a setext underline when checking local adaptations', () => {
    const f = fixture(); f.local('skills/tracked/SKILL.md', f.text + '\nTitle\n=======\n\n```md\n[example](not-a-dependency.md)\n```\n`[example](also-not-a-dependency.md)`\n');
    expect(f.run('check').status).toBe(0);
  });
  it('detects merge conflicts during read-only check and applies no files or pins for that entry', () => {
    const f = fixture(); f.local('skills/tracked/SKILL.md', f.text.replace('Keep this behavior.', 'Local replacement.'));
    f.up('pstack/skills/tracked/SKILL.md', f.text.replace('Keep this behavior.', 'Upstream replacement.')); f.commit();
    const local = readFileSync(join(f.pack, 'skills/tracked/SKILL.md'));
    expectPending(f, 'CONFLICT'); expect(f.run('apply').status).toBe(1);
    expect(readFileSync(join(f.pack, 'skills/tracked/SKILL.md'))).toEqual(local);
    expect(JSON.parse(readFileSync(join(f.pack, 'skills/_vendored.json'), 'utf8')).skills[0].pinned_commit).toBe(f.pin);
  });
  it('keeps unresolved markers pending even when upstream is unchanged', () => {
    const f = fixture(); f.local('skills/tracked/SKILL.md', '<<<<<<< local\nleft\n=======\nright\n>>>>>>> upstream\n'); expectPending(f, 'CONFLICT');
  });
  it('merges a tracked update while keeping frontmatter edits and local-only metadata', () => {
    const f = fixture(); f.local('skills/tracked/SKILL.md', f.text.replace('name: tracked', 'name: tracked\nmutating: false\ndisable-model-invocation: false'));
    f.local('skills/tracked/agents/openai.yaml', 'policy:\n  allow_implicit_invocation: true\n');
    f.local('skills/tracked/routing-eval.jsonl', '{"intent":"fixture"}\n');
    f.up('pstack/skills/tracked/SKILL.md', f.text.replace('Upstream ending.', 'New upstream ending.')); const sha = f.commit();
    expectPending(f, 'UPDATE'); const r = f.run('apply', 'tracked'); expect(r.status).toBe(0);
    const merged = readFileSync(join(f.pack, 'skills/tracked/SKILL.md'), 'utf8');
    expect(merged).toContain('disable-model-invocation: false'); expect(merged).toContain('New upstream ending.');
    expect(readFileSync(join(f.pack, 'skills/tracked/agents/openai.yaml'), 'utf8')).toContain('true');
    expect(readFileSync(join(f.pack, 'skills/tracked/routing-eval.jsonl'), 'utf8')).toContain('fixture');
    expect(JSON.parse(readFileSync(join(f.pack, 'skills/_vendored.json'), 'utf8')).skills[0].pinned_commit).toBe(sha);
    expect(f.run('check').status).toBe(0);
  });
  it('preserves binary asset bytes during add and fast-forward apply; rejects a binary conflict', () => {
    const f = fixture();
    const before = Buffer.from([0, 0xff, 0x80, 13, 10, 42]), after = Buffer.from([0, 0xfe, 0x81, 10, 13, 43]);
    f.up('pstack/skills/asset/SKILL.md', 'asset skill'); f.up('pstack/skills/asset/image.png', before); f.commit();
    const r = f.run('add', 'fixture/pstack', 'pstack/skills/asset'); expect(r.status).toBe(0);
    expect(readFileSync(join(f.pack, 'skills/asset/image.png'))).toEqual(before);
    const m = JSON.parse(readFileSync(join(f.pack, 'skills/_vendored.json'), 'utf8'));
    expect(m.skills.find((s: any) => s.name === 'asset').files['pstack/LICENSE']).toBe('LICENSE.md');
    f.up('pstack/skills/asset/image.png', after); f.commit();
    expect(f.run('apply', 'asset').status).toBe(0); expect(readFileSync(join(f.pack, 'skills/asset/image.png'))).toEqual(after);
    f.local('skills/asset/image.png', Buffer.from([0, 1, 255])); f.up('pstack/skills/asset/image.png', Buffer.from([0, 2, 255])); f.commit();
    expect(f.run('check', 'asset').stdout).toContain('\tCONFLICT'); expect(f.run('apply', 'asset').status).toBe(1);
    expect(readFileSync(join(f.pack, 'skills/asset/image.png'))).toEqual(Buffer.from([0, 1, 255]));
  });
  it('supports explicit package license paths for generic add', () => {
    const f = fixture(); f.manifest.packages = []; f.save();
    f.up('pstack/skills/extra/SKILL.md', 'extra'); f.commit();
    expect(f.run('add', 'fixture/pstack', 'pstack/skills/extra').status).toBe(2);
    expect(existsSync(join(f.pack, 'skills/extra'))).toBe(false);
    expect(f.run('add', 'fixture/pstack', 'pstack/skills/extra', '--license', 'pstack/LICENSE').status).toBe(0);
    expect(readFileSync(join(f.pack, 'skills/extra/LICENSE.md'), 'utf8')).toContain('MIT fixture license');
  });
  it('reports source/manifest failures as error even when another entry is pending', () => {
    const f = fixture(); f.up('pstack/skills/new/SKILL.md', 'new'); f.commit();
    f.manifest.skills.push({ ...f.manifest.skills[0], name: 'broken-source', repo: 'missing/fixture' }); f.save();
    expect(f.run('check').status).toBe(2); const w = f.wrapper(); expect(w.status).toBe(1); expect(w.fields.result).toBe('error');
    expect(w.fields.pending).toContain('pstack');
  });
  it('does not silently succeed on unknown names, unsafe mappings or concurrent mutations', () => {
    const f = fixture(); expect(f.run('check', 'typo').status).toBe(2);
    f.manifest.skills[0].files['pstack/LICENSE'] = '../escape'; f.save(); expect(f.wrapper().fields.result).toBe('error');
    f.manifest.skills[0].files['pstack/LICENSE'] = 'LICENSE.md'; f.save();
    f.local('skills/_vendored.json.lock', 'another writer\n'); expect(f.run('apply').status).toBe(2);
    expect(readFileSync(join(f.pack, 'skills/_vendored.json.lock'), 'utf8')).toBe('another writer\n');
  });
});

describe('PStack disposition registry', () => {
  const registry = JSON.parse(readFileSync(join(ROOT, 'skills/_vendored.json'), 'utf8'));
  const p = registry.packages.find((p: any) => p.name === 'pstack');
  it('preserves independent provenance and has all 59 skill / 23 playbook dispositions', () => {
    expect(p.pinned_commit).toBe('75fabace38ce507ee044546eaca64167c8c1e21b');
    expect(p.license_path).toBe('pstack/LICENSE'); expect(p.inventory_roots).toContain('pstack/');
    const skills = p.dispositions.filter((d: any) => /^pstack\/(skills\/[^/]+\/|automations\/benny\/skills\/[^/]+\/)$/.test(d.path));
    expect(skills).toHaveLength(59);
    expect(skills.filter((d: any) => d.id.startsWith('principle-'))).toHaveLength(24);
    expect(skills.filter((d: any) => d.treatment === 'excluded')).toHaveLength(4);
    expect(p.dispositions.filter((d: any) => d.path.includes('/playbooks/'))).toHaveLength(23);
    expect(registry.skills.find((s: any) => s.name === 'in-your-own-words').pinned_commit).toBe('c86f349b102feb91f1966f8a6a60882a4e601b50');
    for (const d of p.dispositions) {
      expect(d.reason.length).toBeGreaterThan(0);
      // `review --accept` advances a disposition's comparison receipt without moving the inventory pin.
      if (d.treatment === 'owned-rewrite') expect(d.last_compared_commit).toMatch(/^[0-9a-f]{40}$/);
    }
  });
});
