import { describe, expect, it } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// gbrain's MCP skill catalog (mcp.skills_dir = ~/skillpack/skills) reads
// skills/manifest.json explicitly once it exists, instead of deriving entries
// from skills/*/SKILL.md. improve is a git submodule whose SKILL.md sits at
// improve/skills/improve/SKILL.md, so the manifest is required — and must list
// every local skill too, or a newly added skill silently disappears from MCP.
const SKILLS = resolve(import.meta.dir, '..', 'skills');
const manifest = JSON.parse(readFileSync(join(SKILLS, 'manifest.json'), 'utf8')) as { skills: { name: string; path: string }[] };
// Archived skills keep their directories in git but leave every catalog.
const archived = new Set((JSON.parse(readFileSync(join(SKILLS, 'wstack/references/capabilities.json'), 'utf8')).capabilities as { name: string; status: string }[]).filter(c => c.status === 'archived').map(c => c.name));

describe('skills/manifest.json (gbrain MCP catalog)', () => {
  it('lists every local skill directory', () => {
    const local = readdirSync(SKILLS).filter(n => n !== 'improve' && !archived.has(n) && existsSync(join(SKILLS, n, 'SKILL.md'))).sort();
    const listed = manifest.skills.map(s => s.name).filter(n => n !== 'improve').sort();
    expect(listed).toEqual(local);
  });
  it('every entry points at an existing SKILL.md inside skills/', () => {
    for (const { name, path } of manifest.skills) {
      expect(path.includes('..')).toBe(false);
      expect(path.endsWith('SKILL.md')).toBe(true);
      expect(existsSync(join(SKILLS, path))).toBe(true); // fails if the improve submodule is not initialized
      expect(readFileSync(join(SKILLS, path), 'utf8')).toContain(`name: ${name}`);
    }
  });
});
