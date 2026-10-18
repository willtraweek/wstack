import { describe, expect, it } from 'bun:test';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const ROOT = resolve(import.meta.dir, '..');
const SCRIPT = join(ROOT, 'skills/wstack/scripts/publication.mjs');
type File = { path: string; file_class: string; audience: string[]; depends_on: string[]; content: string; encoding: string };

describe('wstack GBrain v2 bundle declaration', () => {
  it('emits a complete same-checkout closure through a provider symlink', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'wstack-delivery-'));
    try {
      symlinkSync(join(ROOT, 'skills/wstack'), join(scratch, 'registered-wstack'));
      const result = spawnSync('node', [join(scratch, 'registered-wstack/scripts/publication.mjs')], { cwd: scratch, encoding: 'utf8' });
      expect(result.status).toBe(0);
      const payload = JSON.parse(result.stdout) as { name: string; files: File[] };
      expect(payload.name).toBe('wstack');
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
        expect(file.file_class).toBe(path === 'skills/wstack/SKILL.md' ? 'prose' : 'reference');
        expect(file.audience).toEqual(['readers']);
        expect(file.encoding).toBe('base64');
        expect(Buffer.from(file.content, 'base64')).toEqual(readFileSync(join(ROOT, path)));
        expect(path).toMatch(/^skills\/(wstack|conventions)\//);
        expect(path).not.toMatch(/preferences\.md|config\.json/);
        for (const dependency of file.depends_on) walk(dependency, new Set([...ancestors, path]));
      }
      walk('skills/wstack/SKILL.md', new Set());
      expect(visited.size).toBe(payload.files.length);
      const entry = Buffer.from(byPath.get('skills/wstack/SKILL.md')!.content, 'base64').toString('utf8');
      const required = [...entry.matchAll(/`(skills\/(?:conventions|wstack)\/[^`]+\.(?:md|json))`/g)].map(match => match[1]);
      for (const path of required) expect(byPath.has(path)).toBe(true);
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
