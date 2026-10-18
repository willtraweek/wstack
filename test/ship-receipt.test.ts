import { describe, expect, it } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { END, START, parseReceipt, renderReceipt, reusableEvidence, updateReceipt } from '../skills/ship/scripts/receipt.mjs';

const receipt = () => ({
  schema: 1, base: 'base-1', head: 'head-1', diff: 'diff-1',
  release: { id: 'task-8', targets: [{ path: 'skillpack.json', level: 'minor', to: '0.6.0' }] },
  checks: [{ id: 'tests', base: 'base-1', revision: 'head-1', diff: 'diff-1',
    scope: ['src/', 'test/', 'package.json'], environment: 'bun-1', result: 'pass' }],
  reviews: [{ id: 'independent-review', base: 'base-1', revision: 'head-1', diff: 'diff-1',
    scope: ['src/'], environment: 'bun-1', result: 'pass', model: 'live-catalog-model' }],
  unresolved: [{ claim: 'external approval', disposition: 'waiting', missing: 'owner review' }],
  skipped: [{ step: 'browser', source: 'task: docs-only waiver', scope: 'docs change', reason: 'explicit waiver' }],
});
const current = () => ({ base: 'base-1', head: 'head-1', diff: 'diff-1', environment: 'bun-1' });

describe('wstack-ship receipt', () => {
  it('round trips and updates only its marked block, preserving surrounding bytes', () => {
    const original = receipt();
    const prefix = 'Human-authored PR\r\n\n## Why\nKeep this.\n\n';
    const suffix = '\n\nReviewer details\r\n';
    const body = prefix + renderReceipt(original) + suffix;
    const updated = { ...original, head: 'head-2' };
    expect(updateReceipt(body, updated)).toBe(prefix + renderReceipt(updated) + suffix);
    expect(parseReceipt(updateReceipt(body, updated))).toEqual(updated);
    expect(parseReceipt(renderReceipt(original).replaceAll('\n', '\r\n'))).toEqual(original);
    expect(updateReceipt(updateReceipt('Body', original), original)).toBe(updateReceipt('Body', original));
  });

  it('rejects ambiguous/incomplete blocks and escapes marker-like data', () => {
    expect(parseReceipt('no receipt')).toBeNull();
    for (const body of [START, END, END + START, renderReceipt(receipt()) + renderReceipt(receipt())]) {
      expect(() => updateReceipt(body, receipt())).toThrow();
    }
    const data = receipt();
    data.unresolved[0].claim = START + END;
    expect(parseReceipt(renderReceipt(data))).toEqual(data);
  });

  it('reuses the same revision and scopes changed content without converting results', () => {
    expect(reusableEvidence(receipt(), current()).every(item => item.reusable)).toBe(true);
    const docsOnly = { ...current(), head: 'head-2', diff: 'diff-2', changedFiles: ['README.md'], changesComplete: true,
      changesFrom: { revision: 'head-1', diff: 'diff-1' } };
    expect(reusableEvidence(receipt(), docsOnly).every(item => item.reusable)).toBe(true);
    const codeChange = { ...docsOnly, changedFiles: ['src/helper.mjs'] };
    expect(reusableEvidence(receipt(), codeChange).every(item => !item.reusable)).toBe(true);
    const failed = receipt();
    failed.checks[0].result = 'fail';
    expect(reusableEvidence(failed, current())[0]).toMatchObject({ result: 'fail', reusable: true });
    const mixed = receipt(); mixed.reviews[0].revision = 'older-head';
    expect(reusableEvidence(mixed, docsOnly)[1].reusable).toBe(false);
  });

  it('invalidates environment, base, working diff and unknown dependency coverage', () => {
    for (const overrides of [{ environment: 'bun-2' }, { base: 'base-2' }, { diff: 'uncommitted-edit' }]) {
      expect(reusableEvidence(receipt(), { ...current(), ...overrides }).every(item => !item.reusable)).toBe(true);
    }
    const unknown = receipt(); unknown.checks[0].scope = [];
    expect(reusableEvidence(unknown, current())[0].reusable).toBe(false);
    expect(() => reusableEvidence(receipt(), { ...current(), changedFiles: ['../escape'] })).toThrow();
    expect(() => reusableEvidence(receipt(), { ...current(), changedFiles: ['./src/file.mjs'] })).toThrow();
    const dotted = receipt(); dotted.checks[0].scope = ['./src/'];
    expect(() => reusableEvidence(dotted, current())).toThrow();
    const invalidSkip = receipt(); invalidSkip.skipped[0].source = '';
    expect(() => renderReceipt(invalidSkip)).toThrow();
  });

  it('cold resumes through the CLI from a PR body with no local run folder', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wstack-cold-receipt-'));
    try {
      writeFileSync(join(dir, 'pr.md'), updateReceipt('Human body', receipt()));
      const proc = spawnSync('node', [join(import.meta.dir, '../skills/ship/scripts/receipt.mjs'), 'parse', join(dir, 'pr.md')],
        { encoding: 'utf8', env: { ...process.env, HOME: dir, WSTACK_HOME: join(dir, 'absent-state') } });
      expect(proc.status).toBe(0);
      const recovered = JSON.parse(proc.stdout);
      expect(recovered.release.id).toBe('task-8');
      expect(reusableEvidence(recovered, current())[0].reusable).toBe(true);
      expect(readFileSync(join(dir, 'pr.md'), 'utf8')).toContain('Human body');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
