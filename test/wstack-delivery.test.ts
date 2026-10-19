import { describe, expect, it } from 'bun:test';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { declarationPath, generateDeclaration, materialize } from '../skills/wstack/scripts/publication.mjs';

const ROOT = resolve(import.meta.dir, '..');
const SCRIPT = join(ROOT, 'skills/wstack/scripts/publication.mjs');
type File = { source_path?: string; path: string; file_class: string; audience: string[]; depends_on: string[]; content: string; encoding: string };

describe('wstack GBrain v2 bundle declaration', () => {
  it('emits a complete same-checkout closure through a provider symlink', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'wstack-delivery-'));
    try {
      symlinkSync(join(ROOT, 'skills/wstack'), join(scratch, 'registered-wstack'));
      const result = spawnSync('node', [join(scratch, 'registered-wstack/scripts/publication.mjs')], { cwd: scratch, encoding: 'utf8' });
      expect(result.status).toBe(0);
      const payload = JSON.parse(result.stdout) as { name: string; files: File[] };
      expect(payload.name).toBe('wstack');
      const declaration = generateDeclaration(ROOT, 'wstack');
      const sources = new Map(declaration.files.map((file: any) => [file.path, file]));
      const byPath = new Map(payload.files.map(file => [file.path, file]));
      expect(byPath.size).toBe(payload.files.length);
      expect(byPath.has('skills/conventions/policy.md')).toBe(true);
      expect(byPath.has('skills/conventions/delegation.md')).toBe(true);
      const visited = new Set<string>();
      function walk(path: string, ancestors: Set<string>) {
        expect(ancestors.has(path)).toBe(false);
        if (visited.has(path)) return;
        const file = byPath.get(path)!;
        expect(file).toBeDefined();
        visited.add(path);
        expect(file.file_class).toBe(sources.get(path)!.file_class);
        expect(file.audience).toEqual(['readers']);
        expect(file.encoding).toBe('base64');
        expect(Buffer.from(file.content, 'base64')).toEqual(readFileSync(join(ROOT, sources.get(path)!.source_path ?? path)));
        expect(path).toMatch(/^skills\/(wstack|conventions)\//);
        expect(path).not.toMatch(/preferences\.md|config\.json/);
        for (const dependency of file.depends_on) walk(dependency, new Set([...ancestors, path]));
      }
      walk('skills/wstack/SKILL.md', new Set());
      expect(visited.size).toBe(payload.files.length);
      const entry = Buffer.from(byPath.get('skills/wstack/SKILL.md')!.content, 'base64').toString('utf8');
      const required = [...entry.matchAll(/`(skills\/(?:conventions|wstack)\/[^`]+\.(?:md|json))`/g)].map(match => match[1]);
      for (const path of required) expect([...sources.values()].some((file: any) => (file.source_path ?? file.path) === path)).toBe(true);
    } finally { rmSync(scratch, { recursive: true, force: true }); }
  });

  it('refuses an asset symlink that leaves the resolved checkout', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'wstack-delivery-escape-'));
    try {
      const fixture = join(scratch, 'checkout');
      const script = join(fixture, 'skills/wstack/scripts/publication.mjs');
      mkdirSync(dirname(script), { recursive: true });
      mkdirSync(join(fixture, 'skills/wstack/references'), { recursive: true });
      mkdirSync(join(fixture, 'skills/conventions'), { recursive: true });
      copyFileSync(SCRIPT, script);
      writeFileSync(join(fixture, 'skills/manifest.json'), JSON.stringify({ skills: [{ name: 'wstack', path: 'wstack/SKILL.md' }] }));
      const outside = join(scratch, 'private.md');
      writeFileSync(outside, 'do not publish');
      symlinkSync(outside, join(fixture, 'skills/conventions/policy.md'));
      writeFileSync(join(fixture, 'skills/wstack/references/gbrain-files.json'), JSON.stringify({ name: 'wstack', files: [{ path: 'skills/conventions/policy.md', depends_on: [] }] }));
      const result = spawnSync('node', [script], { cwd: scratch, encoding: 'utf8' });
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain('Asset leaves the checkout');
      expect(result.stdout).toBe('');
    } finally { rmSync(scratch, { recursive: true, force: true }); }
  });
});


describe('generated leaf delivery declarations', () => {
  const catalog = JSON.parse(readFileSync(join(ROOT, 'skills/manifest.json'), 'utf8')).skills;
  it('keeps every catalog declaration current, including the read-only submodule override', () => {
    for (const { name } of catalog) {
      const expected = JSON.stringify(generateDeclaration(ROOT, name), null, 2) + '\n';
      expect(readFileSync(join(ROOT, declarationPath(name)), 'utf8'), name).toBe(expected);
    }
    const result = spawnSync('node', [SCRIPT, '--check'], { cwd: tmpdir(), encoding: 'utf8' });
    expect(result.status, result.stderr).toBe(0);
  });

  it('materializes all complete closures using only API fields and canonical source bytes', () => {
    const apiFields = ['path', 'file_class', 'audience', 'media_type', 'depends_on', 'encoding', 'content'].sort();
    for (const { name } of catalog) {
      const declaration = generateDeclaration(ROOT, name);
      const payload = materialize(ROOT, declaration);
      const main = `skills/${name}/SKILL.md`;
      expect(payload.files.length).toBeLessThanOrEqual(64);
      expect(new Set(payload.files.map((file: File) => file.path)).size).toBe(payload.files.length);
      const entry = payload.files.find((file: File) => file.path === main)!;
      expect(entry.file_class).toBe('prose');
      expect(entry.depends_on.sort()).toEqual(payload.files.map((file: File) => file.path).filter((path: string) => path !== main).sort());
      if (name !== 'improve') expect(entry.depends_on).toContain('skills/conventions/policy.md');
      for (let i = 0; i < payload.files.length; i++) {
        const file = payload.files[i];
        expect(Object.keys(file).sort()).toEqual(apiFields);
        expect(file.path.startsWith(`skills/${name}/`) || file.path.startsWith('skills/conventions/')).toBe(true);
        expect(Buffer.from(file.content, 'base64')).toEqual(readFileSync(join(ROOT, declaration.files[i].source_path ?? file.path)));
      }
    }
  });

  it('delivers moved council, teaching and shared forensic assets at valid per-skill aliases', () => {
    for (const [name, source] of [
      ['auto-council', 'skills/adversarial-thinking/references/method.md'],
      ['arena', 'skills/architect/references/prototype.md'],
      ['maintain-verification-skill', 'skills/create-verification-skill/references/visual-parity.md'],
      ['why', 'skills/how/references/runtime-forensics.md'],
      ['why', 'skills/how/references/trace-forensics.md'],
      ['tdd', 'skills/codebase-design/references/refactoring.md'],
    ]) {
      const file = generateDeclaration(ROOT, name).files.find((file: any) => file.source_path === source)!;
      expect(file.path).toBe(`skills/${name}/references/shared/${source.slice('skills/'.length)}`);
    }
    expect(generateDeclaration(ROOT, 'show-me-your-work').files.some((file: File) => file.path === 'skills/conventions/scripts/wstack-state.mjs')).toBe(true);
    for (const [name, path] of [['teach', 'references/graph-operations.md'], ['longform-digest', 'references/source-digest.md'], ['brain-deep-research', 'references/research.md']]) {
      expect(generateDeclaration(ROOT, name).files.some((file: any) => file.path === `skills/${name}/${path}`)).toBe(true);
    }
  });

  it('detects added runtime assets and newly loaded convention references', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'wstack-declaration-currency-'));
    try {
      mkdirSync(join(scratch, 'skills/example/references'), { recursive: true });
      mkdirSync(join(scratch, 'skills/conventions'), { recursive: true });
      writeFileSync(join(scratch, 'skills/manifest.json'), JSON.stringify({ skills: [{ name: 'example', path: 'example/SKILL.md' }] }));
      writeFileSync(join(scratch, 'skills/example/SKILL.md'), '# Example');
      const before = generateDeclaration(scratch, 'example');
      writeFileSync(join(scratch, 'skills/conventions/policy.md'), '# Shared policy');
      writeFileSync(join(scratch, 'skills/example/references/new.md'), 'Load `skills/conventions/policy.md`.');
      const after = generateDeclaration(scratch, 'example');
      expect(after).not.toEqual(before);
      expect(after.files.map((file: File) => file.path)).toContain('skills/conventions/policy.md');
      expect(after.files.map((file: File) => file.path)).toContain('skills/example/references/new.md');
    } finally { rmSync(scratch, { recursive: true, force: true }); }
  });
});
