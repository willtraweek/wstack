import { describe, expect, it } from 'bun:test';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

  it('preserves eligible reviews across non-behavioral cleanup and clean rebases, but invalidates changed callers', () => {
    const opusReceipt = receipt();
    opusReceipt.reviews[0].model = 'claude-opus-5-5';
    const commentCleanup = {
      ...current(), head: 'head-2', diff: 'diff-2',
      changedFiles: ['src/helper.mjs'], changesComplete: true,
      changesFrom: { revision: 'head-1', diff: 'diff-1' },
      nonBehavioralOnly: true,
    };
    const cleanupResult = reusableEvidence(opusReceipt, commentCleanup);
    expect(cleanupResult[0]).toMatchObject({ kind: 'checks', reusable: false, reason: 'covered inputs changed' });
    expect(cleanupResult[1]).toMatchObject({ kind: 'reviews', reusable: true, reason: 'non-behavioral cleanup only' });

    const cleanRebase = {
      ...current(), base: 'base-2', head: 'head-2', diff: 'diff-2',
      rebaseVerified: {
        fromBase: 'base-1', toBase: 'base-2', fromRevision: 'head-1', fromDiff: 'diff-1',
        toRevision: 'head-2', toDiff: 'diff-2',
        diffUnchanged: true, dependenciesUnchanged: true,
      },
    };
    const rebaseResult = reusableEvidence(opusReceipt, cleanRebase);
    expect(rebaseResult[0]).toMatchObject({ kind: 'checks', reusable: false, reason: 'base changed' });
    expect(rebaseResult[1]).toMatchObject({ kind: 'reviews', reusable: true, reason: 'rebased with unchanged diff and dependencies' });

    expect(reusableEvidence(opusReceipt, { ...cleanRebase, base: 'base-3' })[1]).toMatchObject({
      kind: 'reviews', reusable: false, reason: 'base changed',
    });

    const rebaseThenCoveredEdit = {
      ...cleanRebase,
      diff: 'diff-2-dirty',
      changedFiles: ['src/helper.mjs'],
      changesComplete: true,
      changesFrom: { revision: 'head-1', diff: 'diff-1' },
    };
    expect(reusableEvidence(opusReceipt, rebaseThenCoveredEdit)[1]).toMatchObject({ kind: 'reviews', reusable: false, reason: 'base changed' });

    const rebaseWithCoveredChangedFiles = {
      ...cleanRebase,
      changedFiles: ['src/helper.mjs'],
      changesComplete: true,
      changesFrom: { revision: 'head-1', diff: 'diff-1' },
    };
    expect(reusableEvidence(opusReceipt, rebaseWithCoveredChangedFiles)[1]).toMatchObject({ kind: 'reviews', reusable: false, reason: 'covered inputs changed' });

    expect(reusableEvidence(opusReceipt, {
      ...rebaseWithCoveredChangedFiles, changesComplete: false, nonBehavioralOnly: true,
    })[1]).toMatchObject({ kind: 'reviews', reusable: false, reason: 'changed inputs unknown' });

    expect(reusableEvidence(opusReceipt, {
      ...rebaseWithCoveredChangedFiles, changesFrom: { revision: 'other', diff: 'diff-1' }, nonBehavioralOnly: true,
    })[1]).toMatchObject({ kind: 'reviews', reusable: false, reason: 'changed inputs unknown' });

    const callerChangedRebase = {
      ...cleanRebase,
      rebaseVerified: { ...cleanRebase.rebaseVerified, dependenciesUnchanged: false },
    };
    expect(reusableEvidence(opusReceipt, callerChangedRebase)[1]).toMatchObject({ kind: 'reviews', reusable: false, reason: 'base changed' });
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

  it('reuses state-helper identities on a cold machine and invalidates changed inputs', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wstack-state-receipt-'));
    const workspace = join(dir, 'repo');
    const env = { ...process.env, HOME: dir, WSTACK_HOME: join(dir, 'absent-state'),
      GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1',
      GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com' };
    const command = (args: string[], cwd = dir) => {
      const result = spawnSync(args[0], args.slice(1), { cwd, env, encoding: 'utf8' });
      if (result.status !== 0) throw new Error(result.stderr);
      return result.stdout.trim();
    };
    const snapshot = () => JSON.parse(command(['node',
      join(import.meta.dir, '../skills/conventions/scripts/wstack-state.mjs'), 'snapshot', '--workspace', workspace]));
    try {
      command(['git', 'init', '-q', workspace]);
      writeFileSync(join(workspace, 'code.mjs'), 'export const value = 1;\n');
      command(['git', 'add', '.'], workspace);
      command(['git', 'commit', '-qm', 'baseline'], workspace);
      const base = command(['git', 'rev-parse', 'HEAD'], workspace);
      writeFileSync(join(workspace, 'code.mjs'), 'export const value = 2;\n');
      const before = snapshot();
      const identity = { base, head: before.head, diff: before.working_diff.sha256,
        environment: `node=${process.version};platform=${process.platform};deps=none` };
      const saved = receipt();
      Object.assign(saved, identity);
      for (const item of [...saved.checks, ...saved.reviews]) {
        Object.assign(item, { base, revision: identity.head, diff: identity.diff,
          environment: identity.environment, scope: ['code.mjs'] });
      }
      Object.assign(saved.reviews[0], { reviewer: 'independent-session-42', model: 'catalog-model',
        evidence: 'accessible-review-artifact', coverage: 'code.mjs and callers' });
      const body = join(dir, 'pr.md');
      const parsed = join(dir, 'receipt.json');
      const currentFile = join(dir, 'current.json');
      const helper = join(import.meta.dir, '../skills/ship/scripts/receipt.mjs');
      writeFileSync(body, updateReceipt('Human PR body', saved));
      writeFileSync(parsed, command(['node', helper, 'parse', body]));
      const reuse = () => {
        const fresh = snapshot();
        writeFileSync(currentFile, JSON.stringify({ ...identity, head: fresh.head, diff: fresh.working_diff.sha256 }));
        return JSON.parse(command(['node', helper, 'reuse', parsed, currentFile]));
      };
      expect(reuse().map(item => item.reusable)).toEqual([true, true]);
      expect(existsSync(env.WSTACK_HOME)).toBe(false);
      // Same HEAD, changed bytes: neither checks nor review may be reused.
      writeFileSync(join(workspace, 'code.mjs'), 'export const value = 3;\n');
      expect(reuse().map(item => item.reusable)).toEqual([false, false]);
      expect(existsSync(env.WSTACK_HOME)).toBe(false);
    } finally { rmSync(dir, { recursive: true, force: true }); }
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
