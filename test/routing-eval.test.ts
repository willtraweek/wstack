import { expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const repo = resolve(import.meta.dir, '..');
const gbrain = Bun.which('gbrain');
const debt = JSON.parse(readFileSync(join(import.meta.dir, 'fixtures/routing-baseline-debt.json'), 'utf8'));

// Exercise GBrain's actual phrase resolver and fixture lint, rather than a local
// approximation. Baseline debt can disappear; new or changed failures cannot hide
// behind a total-count allowance (including new matches on an already failing case).
test.skipIf(!gbrain)('GBrain routing has no nonpassing or lint results beyond recorded baseline debt', () => {
  const home = mkdtempSync(join(tmpdir(), 'skillpack-routing-'));
  try {
    const result = spawnSync(gbrain!, ['routing-eval', '--skills-dir', 'skills', '--json'], {
      cwd: repo,
      encoding: 'utf8',
      timeout: 60_000,
      env: {
        ...process.env,
        HOME: home,
        WSTACK_HOME: join(home, 'wstack'),
        GBRAIN_HOME: join(home, 'gbrain'),
        GBRAIN_AUDIT_DIR: join(home, 'audit'),
        GBRAIN_CONFIG: join(home, 'config.yaml'),
        GBRAIN_CONFIG_PATH: join(home, 'config.yaml'),
        XDG_CONFIG_HOME: join(home, 'config'),
        XDG_CACHE_HOME: join(home, 'cache'),
        XDG_STATE_HOME: join(home, 'state'),
        TMPDIR: home,
        OTEL_SDK_DISABLED: 'true',
      },
    });
    expect(result.error).toBeUndefined();
    expect([0, 1], result.stderr).toContain(result.status);
    const output = JSON.parse(result.stdout);
    expect(output.error).toBeNull();
    expect(output.malformedFixtures).toEqual([]);
    expect(output.report.totalCases).toBeGreaterThan(0);
    expect(output.report.details.length).toBe(output.report.totalCases);
    const identity = (entry: any) => ({
      source: relative(repo, entry.fixture.source),
      intent: entry.fixture.intent,
      expected_skill: entry.fixture.expected_skill,
    });
    const nonpassing = output.report.details.filter((entry: any) => entry.outcome !== 'pass')
      .map((entry: any) => ({ ...identity(entry), outcome: entry.outcome, matchedSkills: entry.matchedSkills }));
    const lint = output.lintIssues.map((entry: any) => ({ ...identity(entry), reason: entry.reason }));
    expect(nonpassing.filter((entry: any) => !debt.nonpassing.some((known: any) => JSON.stringify(known) === JSON.stringify(entry))))
      .toEqual([]);
    expect(lint.filter((entry: any) => !debt.lint.some((known: any) => JSON.stringify(known) === JSON.stringify(entry))))
      .toEqual([]);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}, 65_000);
