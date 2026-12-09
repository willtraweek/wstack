import { afterEach, describe, expect, it } from 'bun:test';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..');
const temporary: string[] = [];
afterEach(() => temporary.splice(0).forEach(path => rmSync(path, { recursive: true, force: true })));

function fixture() {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'skillpack-update-')));
  temporary.push(dir);
  const upstream = join(dir, 'upstream');
  const repo = join(dir, 'installed pack');
  const target = join(dir, 'agent-skills');
  const env = {
    ...process.env,
    GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com',
    GIT_ALLOW_PROTOCOL: 'file', SKILLPACK_TARGETS: target,
    HOME: join(dir, 'home'), WSTACK_HOME: join(dir, 'home/.wstack'),
  };
  const git = (cwd: string, ...args: string[]) => {
    const p = spawnSync('git', args, { cwd, env, encoding: 'utf8' });
    if (p.status !== 0) throw new Error(`git ${args.join(' ')}: ${p.stderr}`);
    return p.stdout.trim();
  };
  mkdirSync(upstream);
  git(upstream, 'init', '-b', 'trunk');
  mkdirSync(join(upstream, 'scripts'));
  copyFileSync(join(ROOT, 'scripts/skillpack-update.py'), join(upstream, 'scripts/skillpack-update.py'));
  copyFileSync(join(ROOT, 'scripts/link-skills.sh'), join(upstream, 'scripts/link-skills.sh'));
  copyFileSync(join(ROOT, 'scripts/wstack-setup.py'), join(upstream, 'scripts/wstack-setup.py'));
  const skills = (names: string[]) => {
    mkdirSync(join(upstream, 'skills'), { recursive: true });
    for (const name of names) {
      mkdirSync(join(upstream, 'skills', name), { recursive: true });
      writeFileSync(join(upstream, 'skills', name, 'SKILL.md'), `---\nname: ${name}\n---\n`);
    }
    writeFileSync(join(upstream, 'skills/manifest.json'), JSON.stringify({
      skills: names.map(name => ({ name, path: `${name}/SKILL.md` })),
    }));
  };
  skills(['old-skill']);
  writeFileSync(join(upstream, 'skillpack.json'), '{"name":"skillpack","version":"1.0.0"}');
  const commit = (cwd = upstream) => {
    git(cwd, 'add', '.');
    git(cwd, 'commit', '-m', 'change');
    return git(cwd, 'rev-parse', 'HEAD');
  };
  const original = commit();
  git(dir, 'clone', upstream, repo);
  const command = (args: string[], overrides = {}, script = join(repo, 'scripts/skillpack-update.py')) => {
    // Invoke from a different directory: the script must update its own install.
    const p = spawnSync('python3', [script, ...args], { cwd: dir, env: { ...env, ...overrides }, encoding: 'utf8' });
    if (!p.stdout.trim()) throw new Error(`updater: ${p.stderr}`);
    return { code: p.status, ...JSON.parse(p.stdout) };
  };
  const statePath = join(repo, '.git/skillpack-update/state.json');
  const state = () => JSON.parse(readFileSync(statePath, 'utf8'));
  const advance = () => {
    writeFileSync(join(upstream, 'change.txt'), Math.random().toString());
    return commit();
  };
  return { dir, upstream, repo, target, env, git, skills, commit, original, command, statePath, state, advance };
}

describe('skillpack updater (real local Git remotes)', () => {
  it('routes the updater intent fixtures to its own skill without competing triggers', () => {
    const fixtures = readFileSync(join(ROOT, 'skills/skillpack-update/routing-eval.jsonl'), 'utf8')
      .trim().split('\n').map(line => JSON.parse(line));
    const pack = JSON.parse(readFileSync(join(ROOT, 'skillpack.json'), 'utf8'));
    const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const catalog = pack.skills.map((path: string) => {
      const frontmatter = readFileSync(join(ROOT, path, 'SKILL.md'), 'utf8').split('---')[1];
      const name = frontmatter.match(/^name:\s*(.+)$/m)![1].trim();
      const triggers = frontmatter.match(/^triggers:\n((?:[ \t]+.*\n)*)/m)?.[1] ?? '';
      return { name, triggers: [...triggers.matchAll(/^\s+-\s+"(.+)"\s*$/gm)].map(match => normalize(match[1])) };
    });
    for (const { intent, expected_skill } of fixtures) {
      const matches = catalog.filter(({ triggers }) => triggers.some(trigger => normalize(intent).includes(trigger)));
      expect(matches.map(({ name }) => name)).toEqual([expected_skill]);
    }
  });

  it('keeps the wstack bootstrap, direct updater and managed leaf-skill update preambles aligned', () => {
    const f = fixture();
    const linked = spawnSync('bash', [join(ROOT, 'scripts/link-skills.sh')], { env: f.env });
    expect(linked.status).toBe(0);
    const synced = spawnSync('python3', [join(ROOT, 'scripts/sync-update-preamble.py'), '--check'], { encoding: 'utf8' });
    expect(synced.status, synced.stderr).toBe(0);
    const manifest = JSON.parse(readFileSync(join(ROOT, 'skills/manifest.json'), 'utf8'));
    for (const { name } of manifest.skills) {
      if (name === 'improve') continue; // Independently maintained submodule.
      const skill = readFileSync(join(f.target, name, 'SKILL.md'), 'utf8');
      const reference = skill.match(/\]\(([^)]+start\.md)\)/)?.[1];
      if (name === 'wstack' || name === 'skillpack-update') {
        expect(reference).toBeDefined();
        expect(realpathSync(resolve(f.target, name, reference!))).toBe(
          join(ROOT, 'skills/skillpack-update/references/start.md'));
        expect(skill).not.toContain('<!-- wstack:update-check:begin -->');
      } else {
        // Leaf skills carry the managed update-check fallback without cross-skill markdown links
        // that would bloat remote GBrain MCP delivery bundles.
        expect(reference).toBeUndefined();
        expect(skill).toContain('<!-- wstack:update-check:begin -->');
        expect(skill).toContain('<!-- wstack:update-check:end -->');
        expect(skill).toContain('wstack-update:');
        expect(skill).toContain('wstack-setup.py" update session');
      }
    }
    const bootstrap = readFileSync(join(f.target, 'wstack/SKILL.md'), 'utf8');
    expect(bootstrap).toContain('Once per **interactive session**');
    expect(bootstrap).toContain('wstack-update:');
    expect(bootstrap).toContain('SessionStart');
    expect(bootstrap).toContain('Skip it for delegated/subagent runs, MCP-only consumers');
  });

  it('asks by default, caches checks, and notices commits without a version bump', () => {
    const f = fixture();
    const latest = f.advance();
    expect(f.command(['session'])).toMatchObject({ status: 'UPDATE_AVAILABLE', mode: 'ask', commits: 1, latest });
    expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(f.original);
    expect(existsSync(f.target)).toBe(false);
    // Break the remote without changing its identity: cached checks stay fast.
    const config = readFileSync(join(f.upstream, '.git/config'), 'utf8');
    writeFileSync(join(f.upstream, '.git/config'), 'invalid git configuration');
    expect(f.command(['session']).status).toBe('UPDATE_AVAILABLE');
    expect(f.command(['check', '--force'])).toMatchObject({ status: 'ERROR', code: 1 });
    writeFileSync(join(f.upstream, '.git/config'), config);
    // A changed local HEAD invalidates the cache immediately.
    f.git(f.repo, 'merge', '--ff-only', 'origin/trunk');
    expect(f.command(['session']).status).toBe('UP_TO_DATE');
  });

  // Extended by /ship coverage audit.
  // Value: protects=updates refresh skill links without running the checkout's post-merge hook;
  // fails_when=the updater allows post-merge hooks to run before setup completes;
  // why_new=the update success fixture previously had no installed Git hook;
  // seam=none; no_claim=other Git hook types or host-agent behavior.
  it('saves opt-in, fast-forwards, and refreshes additions/removals without touching foreign links', () => {
    const f = fixture();
    spawnSync('bash', [join(f.repo, 'scripts/link-skills.sh')], { env: f.env });
    mkdirSync(join(f.target, 'foreign'));
    writeFileSync(join(f.target, 'foreign', 'keep'), 'mine');
    f.skills(['new-skill']);
    const latest = f.commit();
    const hook = join(f.repo, '.git/hooks/post-merge');
    const hookMarker = join(f.dir, 'post-merge-ran');
    writeFileSync(hook, '#!/bin/sh\nprintf ran > "$TEST_HOOK_MARKER"\n');
    chmodSync(hook, 0o755);
    expect(f.command(['config', 'auto'])).toMatchObject({ status: 'CONFIG', mode: 'auto' });
    const alias = join(f.dir, 'update-alias.py');
    symlinkSync(join(f.repo, 'scripts/skillpack-update.py'), alias);
    expect(f.command(['session'], { TEST_HOOK_MARKER: hookMarker }, alias)).toMatchObject({ status: 'UPDATED', previous: f.original, latest });
    expect(existsSync(hookMarker)).toBe(false);
    expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(latest);
    expect(readlinkSync(join(f.target, 'new-skill'))).toBe(join(f.repo, 'skills/new-skill'));
    expect(existsSync(join(f.target, 'old-skill'))).toBe(false);
    expect(readFileSync(join(f.target, 'foreign/keep'), 'utf8')).toBe('mine');
    expect(f.command(['config']).mode).toBe('auto');
    expect(f.command(['session']).status).toBe('UP_TO_DATE');
    expect(f.git(f.repo, 'status', '--porcelain')).toBe('');
  });

  it('an update-once does not enable automatic installation', () => {
    const f = fixture();
    const latest = f.advance();
    expect(f.command(['update'])).toMatchObject({ status: 'UPDATED', latest });
    expect(f.command(['config']).mode).toBe('ask');
    f.advance();
    expect(f.command(['check', '--force']).status).toBe('UPDATE_AVAILABLE');
    expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(latest);
  });

  it('setup/update and the legacy command share saved consent, snooze, cache and update recovery', () => {
    const f = fixture();
    const setup = join(f.repo, 'scripts/wstack-setup.py');
    expect(f.command(['update', 'config', 'off'], {}, setup)).toMatchObject({ status: 'CONFIG', mode: 'off' });
    expect(f.command(['config']).mode).toBe('off');
    const saved = readFileSync(f.statePath, 'utf8');
    expect(f.command(['update', 'session'], {}, setup).status).toBe('DISABLED');
    expect(readFileSync(f.statePath, 'utf8')).toBe(saved);
    const latest = f.advance();
    expect(f.command(['update', 'check', '--force'], {}, setup)).toMatchObject({ status: 'UPDATE_AVAILABLE', latest });
    expect(f.command(['session']).status).toBe('DISABLED');
    expect(f.command(['update'], {}, setup)).toMatchObject({ status: 'UPDATED', latest });
    expect(f.command(['config']).mode).toBe('off');
    expect(f.command(['update', 'snooze'], {}, setup)).toMatchObject({ status: 'SNOOZED', hours: 24 });
    expect(f.state().snooze_count).toBe(1);
    expect(existsSync(join(f.env.WSTACK_HOME, 'install.json'))).toBe(false);
  });

  it('completes a routine update with named collision warnings while preserving foreign registrations', () => {
    const f = fixture();
    const occupied = join(f.target, 'gstack-ship');
    mkdirSync(occupied, { recursive: true });
    const bytes = '---\nname: ship\n---\nforeign instructions';
    writeFileSync(join(occupied, 'SKILL.md'), bytes);
    f.skills(['ship']);
    const latest = f.commit();
    const outcome = f.command(['update']);
    expect(outcome).toMatchObject({ status: 'UPDATED', code: 0, latest, wiring_status: 'COLLISIONS' });
    expect(outcome.warnings.join(' ')).toContain('ship');
    expect(readFileSync(join(occupied, 'SKILL.md'), 'utf8')).toBe(bytes);
    expect(f.state().pending).toBeUndefined();
    expect(f.command(['config']).mode).toBe('ask');
  });

  it('refreshes setup metadata and managed references through the existing updater without dirtying the clone', () => {
    const f = fixture();
    f.skills(['old-skill', 'wstack']);
    mkdirSync(join(f.upstream, 'skills/conventions'));
    writeFileSync(join(f.upstream, 'skills/conventions/policy.md'), '# Common policy');
    f.commit();
    expect(f.command(['update']).status).toBe('UPDATED');
    const setup = spawnSync('python3', [join(f.repo, 'scripts/wstack-setup.py'), 'setup'], {
      env: { ...f.env, SKILLPACK_TARGETS: '' }, encoding: 'utf8',
    });
    expect(setup.status).toBe(0);
    f.command(['config', 'off']);
    const latest = f.advance();
    expect(f.command(['update'], { SKILLPACK_TARGETS: '' })).toMatchObject({ status: 'UPDATED', latest });
    const install = JSON.parse(readFileSync(join(f.env.WSTACK_HOME, 'install.json'), 'utf8'));
    expect(install.source.revision).toBe(latest);
    expect(readFileSync(join(f.env.HOME, '.codex/AGENTS.md'), 'utf8')).toContain(latest);
    expect(f.command(['config']).mode).toBe('off');
    expect(f.git(f.repo, 'status', '--porcelain')).toBe('');
  });

  it('snoozes with escalating backoff; force checks bypass but do not erase a snooze', () => {
    const f = fixture();
    f.advance();
    for (const hours of [24, 48, 168, 168]) {
      expect(f.command(['snooze'])).toMatchObject({ status: 'SNOOZED', hours });
      expect(f.command(['session']).status).toBe('SNOOZED');
    }
    expect(f.command(['check', '--force']).status).toBe('UPDATE_AVAILABLE');
    expect(f.command(['session']).status).toBe('SNOOZED');
    const state = f.state();
    state.snooze_until = Date.now() / 1000 - 1;
    writeFileSync(f.statePath, JSON.stringify(state));
    expect(f.command(['session']).status).toBe('UPDATE_AVAILABLE');
    expect(f.command(['update']).status).toBe('UPDATED');
    expect(f.state().snooze_count).toBe(0);
  });

  it('off suppresses all network checks; explicit update keeps that preference', () => {
    const f = fixture();
    f.command(['config', 'auto']);
    f.command(['config', 'off']);
    f.git(f.repo, 'remote', 'set-url', 'origin', join(f.dir, 'missing'));
    expect(f.command(['session']).status).toBe('DISABLED');
    expect(f.command(['check']).status).toBe('DISABLED');
    expect(f.command(['check', '--force'])).toMatchObject({ status: 'ERROR', code: 1 });
    f.git(f.repo, 'remote', 'set-url', 'origin', f.upstream);
    f.advance();
    expect(f.command(['update']).status).toBe('UPDATED');
    expect(f.command(['config']).mode).toBe('off');
    f.command(['config', 'ask']);
    expect(f.command(['session']).status).toBe('UP_TO_DATE');
  });

  it('checks again after the hourly cache expires or the origin changes', () => {
    const f = fixture();
    expect(f.command(['session']).status).toBe('UP_TO_DATE');
    f.advance();
    expect(f.command(['session']).status).toBe('UP_TO_DATE');
    const state = f.state();
    state.cache.at -= 3601;
    writeFileSync(f.statePath, JSON.stringify(state));
    expect(f.command(['session']).status).toBe('UPDATE_AVAILABLE');
    f.git(f.repo, 'remote', 'set-url', 'origin', join(f.dir, 'missing'));
    expect(f.command(['session'])).toMatchObject({ status: 'ERROR', code: 1 });
  });

  for (const change of ['tracked', 'staged', 'untracked', 'ahead', 'diverged', 'detached', 'branch', 'operation']) {
    it(`preserves ${change} local work`, () => {
      const f = fixture();
      f.command(['config', 'auto']);
      if (change === 'tracked' || change === 'staged') {
        writeFileSync(join(f.repo, 'skillpack.json'), 'local edits');
        if (change === 'staged') f.git(f.repo, 'add', 'skillpack.json');
      } else if (change === 'untracked') {
        writeFileSync(join(f.repo, 'local.txt'), 'local edits');
      } else if (change === 'ahead' || change === 'diverged') {
        writeFileSync(join(f.repo, 'local.txt'), 'local edits');
        f.commit(f.repo);
      } else if (change === 'detached') {
        f.git(f.repo, 'checkout', '--detach');
      } else if (change === 'branch') {
        f.git(f.repo, 'checkout', '-b', 'development');
      } else {
        writeFileSync(join(f.repo, '.git/CHERRY_PICK_HEAD'), f.original);
      }
      if (change !== 'ahead') f.advance();
      const beforeHead = f.git(f.repo, 'rev-parse', 'HEAD');
      const beforeStatus = f.git(f.repo, 'status', '--porcelain');
      for (const cmd of ['session', 'update']) {
        expect(f.command([cmd]).status).toBe('BLOCKED');
        expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(beforeHead);
        expect(f.git(f.repo, 'status', '--porcelain')).toBe(beforeStatus);
      }
      expect(existsSync(f.target)).toBe(false);
    });
  }

  it('skips development worktrees and non-Git copies', () => {
    const f = fixture();
    const worktree = join(f.dir, 'worktree');
    f.git(f.repo, 'worktree', 'add', '-b', 'feature', worktree);
    f.advance();
    expect(f.command(['update'], {}, join(worktree, 'scripts/skillpack-update.py')).status).toBe('SKIPPED');
    const copy = join(f.dir, 'copy/scripts');
    mkdirSync(copy, { recursive: true });
    copyFileSync(join(ROOT, 'scripts/skillpack-update.py'), join(copy, 'skillpack-update.py'));
    expect(f.command(['session'], {}, join(copy, 'skillpack-update.py')).status).toBe('SKIPPED');
    expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(f.original);
  });

  it('preserves edits made while the fetch is in flight', () => {
    const f = fixture();
    f.advance();
    const bin = join(f.dir, 'bin');
    mkdirSync(bin);
    const wrapper = join(bin, 'git');
    writeFileSync(wrapper, '#!/bin/bash\nif [ "$1" = fetch ]; then printf local > "$TEST_INSTALL/late.txt"; fi\nexec "$TEST_REAL_GIT" "$@"\n');
    chmodSync(wrapper, 0o755);
    expect(f.command(['update'], {
      PATH: `${bin}:${process.env.PATH}`, TEST_INSTALL: f.repo, TEST_REAL_GIT: Bun.which('git'),
    }).status).toBe('BLOCKED');
    expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(f.original);
    expect(readFileSync(join(f.repo, 'late.txt'), 'utf8')).toBe('local');
    expect(existsSync(f.target)).toBe(false);
  });

  it('updates submodules to pinned revisions, never their latest remote commit', () => {
    const f = fixture();
    const dependency = join(f.dir, 'dependency');
    mkdirSync(dependency);
    f.git(dependency, 'init', '-b', 'trunk');
    writeFileSync(join(dependency, 'SKILL.md'), 'pinned');
    const pinned = f.commit(dependency);
    f.git(f.upstream, 'submodule', 'add', dependency, 'skills/dependency');
    const latest = f.commit();
    writeFileSync(join(dependency, 'SKILL.md'), 'unreviewed upstream');
    f.commit(dependency);
    expect(f.command(['update'])).toMatchObject({ status: 'UPDATED', latest });
    const installed = join(f.repo, 'skills/dependency');
    expect(f.git(installed, 'rev-parse', 'HEAD')).toBe(pinned);
    expect(readFileSync(join(installed, 'SKILL.md'), 'utf8')).toBe('pinned');
    f.advance();
    writeFileSync(join(installed, 'SKILL.md'), 'local submodule edits');
    expect(f.command(['update']).status).toBe('BLOCKED');
    expect(readFileSync(join(installed, 'SKILL.md'), 'utf8')).toBe('local submodule edits');
    f.commit(installed);
    expect(f.command(['update']).status).toBe('BLOCKED');
    expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(latest);
  });

  // Extended by /ship coverage audit.
  // Value: protects=incomplete setup recovery preserves edits made after the checkout advanced;
  // fails_when=a pending automatic retry runs setup despite new local files;
  // why_new=the recovery fixture covered changed branches but not post-failure user edits;
  // seam=none; no_claim=crash recovery between state persistence and Git branch advancement.
  it('reports and retries setup failure after advancing, without claiming success or rolling back', () => {
    const f = fixture();
    const linker = join(f.upstream, 'scripts/link-skills.sh');
    writeFileSync(linker, '#!/bin/bash\n[ "${TEST_FAIL_LINK:-}" != 1 ] || exit 1\n' + readFileSync(linker, 'utf8'));
    const latest = f.commit();
    f.command(['config', 'auto']);
    expect(f.command(['session'], { TEST_FAIL_LINK: '1' })).toMatchObject({ status: 'UPDATE_INCOMPLETE', code: 1, latest });
    expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(latest);
    expect(f.state().pending.latest).toBe(latest);
    expect(f.command(['check', '--force']).status).toBe('UPDATE_INCOMPLETE');
    f.command(['snooze']);
    expect(f.command(['session']).status).toBe('SNOOZED');
    f.command(['config', 'auto']);
    f.git(f.repo, 'checkout', '-b', 'local-development');
    expect(f.command(['session']).status).toBe('UPDATE_INCOMPLETE');
    f.git(f.repo, 'checkout', 'trunk');
    const localFile = join(f.repo, 'after-incomplete.txt');
    writeFileSync(localFile, 'preserve my new work');
    expect(f.command(['session'])).toMatchObject({ status: 'UPDATE_INCOMPLETE', code: 1, latest });
    expect(readFileSync(localFile, 'utf8')).toBe('preserve my new work');
    expect(f.state().pending.latest).toBe(latest);
    expect(existsSync(f.target)).toBe(false);
    rmSync(localFile);
    expect(f.command(['session'])).toMatchObject({ status: 'UPDATED', latest });
    expect(f.state().pending).toBeUndefined();
    expect(existsSync(join(f.target, 'old-skill'))).toBe(true);
  });

  it('caches offline failures and allows an explicit retry after connectivity returns', () => {
    const f = fixture();
    f.advance();
    const configPath = join(f.upstream, '.git/config');
    const config = readFileSync(configPath, 'utf8');
    writeFileSync(configPath, 'invalid git configuration');
    expect(f.command(['session'])).toMatchObject({ status: 'ERROR', code: 1 });
    writeFileSync(configPath, config);
    expect(f.command(['session'])).toMatchObject({ status: 'ERROR', code: 1 });
    expect(f.command(['check', '--force']).status).toBe('UPDATE_AVAILABLE');
  });

  it('records failed submodule setup without advancing to an unpinned dependency', () => {
    const f = fixture();
    const dependency = join(f.dir, 'dependency');
    mkdirSync(dependency);
    f.git(dependency, 'init', '-b', 'trunk');
    writeFileSync(join(dependency, 'SKILL.md'), 'dependency');
    const pin = f.commit(dependency);
    f.git(f.upstream, 'submodule', 'add', dependency, 'skills/dependency');
    const latest = f.commit();
    const configPath = join(dependency, '.git/config');
    const config = readFileSync(configPath, 'utf8');
    writeFileSync(configPath, 'invalid git configuration');
    expect(f.command(['update'])).toMatchObject({ status: 'UPDATE_INCOMPLETE', code: 1, latest });
    expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(latest);
    expect(existsSync(f.target)).toBe(false);
    writeFileSync(configPath, config);
    expect(f.command(['update']).status).toBe('UPDATED');
    expect(f.git(join(f.repo, 'skills/dependency'), 'rev-parse', 'HEAD')).toBe(pin);
  });

  // Value: protects=retry completes an initialized submodule pin bump without erasing later local work;
  // fails_when=the old pin wedges recovery or recovery overwrites edits, staged gitlinks, or local commits;
  // why_new=the earlier setup-failure case only covers a never-initialized submodule;
  // seam=none; no_claim=all concurrent external Git operations.
  it('retries an initialized submodule pin bump while preserving work made after failure', () => {
    const f = fixture();
    const dependency = join(f.dir, 'dependency');
    mkdirSync(dependency);
    f.git(dependency, 'init', '-b', 'trunk');
    writeFileSync(join(dependency, 'SKILL.md'), 'old pin');
    const oldPin = f.commit(dependency);
    f.git(f.upstream, 'submodule', 'add', dependency, 'skills/dependency');
    f.commit();
    expect(f.command(['update']).status).toBe('UPDATED');
    const installed = join(f.repo, 'skills/dependency');
    writeFileSync(join(dependency, 'SKILL.md'), 'new pin');
    const newPin = f.commit(dependency);
    f.git(join(f.upstream, 'skills/dependency'), 'fetch', 'origin');
    f.git(join(f.upstream, 'skills/dependency'), 'checkout', newPin);
    const latest = f.commit();
    const configPath = join(dependency, '.git/config');
    const config = readFileSync(configPath, 'utf8');
    writeFileSync(configPath, 'invalid git configuration');
    f.command(['config', 'auto']);
    expect(f.command(['session'])).toMatchObject({ status: 'UPDATE_INCOMPLETE', latest });
    expect(f.git(installed, 'rev-parse', 'HEAD')).toBe(oldPin);
    writeFileSync(configPath, config);

    writeFileSync(join(installed, 'SKILL.md'), 'my later edit');
    expect(f.command(['session']).status).toBe('UPDATE_INCOMPLETE');
    expect(readFileSync(join(installed, 'SKILL.md'), 'utf8')).toBe('my later edit');
    f.git(installed, 'restore', 'SKILL.md');
    writeFileSync(join(installed, 'local.txt'), 'keep untracked work');
    expect(f.command(['session']).status).toBe('UPDATE_INCOMPLETE');
    expect(readFileSync(join(installed, 'local.txt'), 'utf8')).toBe('keep untracked work');
    const localPin = f.commit(installed);
    expect(f.command(['session']).status).toBe('UPDATE_INCOMPLETE');
    expect(f.git(installed, 'rev-parse', 'HEAD')).toBe(localPin);
    f.git(installed, 'checkout', oldPin);
    f.git(f.repo, 'add', 'skills/dependency');
    expect(f.command(['session']).status).toBe('UPDATE_INCOMPLETE');
    expect(f.git(f.repo, 'rev-parse', ':skills/dependency')).toBe(oldPin);
    f.git(f.repo, 'restore', '--staged', 'skills/dependency');

    expect(f.command(['session'])).toMatchObject({ status: 'UPDATED', latest });
    expect(f.git(installed, 'rev-parse', 'HEAD')).toBe(newPin);
    expect(readFileSync(join(installed, 'SKILL.md'), 'utf8')).toBe('new pin');
    expect(f.state().pending).toBeUndefined();
    expect(f.git(f.repo, 'status', '--porcelain')).toBe('');
  }, 20000);

  // Value: protects=recursive recovery recognizes old nested pins while preserving later Git operations;
  // fails_when=partial recursive setup wedges or overwrites a nested local commit, staged pin, or active bisect;
  // why_new=the direct pin-bump case cannot exercise mixed old/new commits at different depths;
  // seam=none; no_claim=submodule renames or arbitrary topology changes during failure.
  it('recovers a nested pin bump after the outer submodule has already advanced', () => {
    const f = fixture();
    const leaf = join(f.dir, 'leaf');
    const outer = join(f.dir, 'outer');
    for (const repo of [leaf, outer]) {
      mkdirSync(repo);
      f.git(repo, 'init', '-b', 'trunk');
      writeFileSync(join(repo, 'SKILL.md'), 'original');
      f.commit(repo);
    }
    const oldLeaf = f.git(leaf, 'rev-parse', 'HEAD');
    f.git(outer, 'submodule', 'add', leaf, 'nested');
    f.commit(outer);
    f.git(f.upstream, 'submodule', 'add', outer, 'skills/outer');
    f.commit();
    expect(f.command(['update']).status).toBe('UPDATED');
    writeFileSync(join(leaf, 'SKILL.md'), 'latest nested skill');
    const newLeaf = f.commit(leaf);
    f.git(join(outer, 'nested'), 'fetch', 'origin');
    f.git(join(outer, 'nested'), 'checkout', newLeaf);
    const newOuter = f.commit(outer);
    f.git(join(f.upstream, 'skills/outer'), 'fetch', 'origin');
    f.git(join(f.upstream, 'skills/outer'), 'checkout', newOuter);
    const latest = f.commit();
    const configPath = join(leaf, '.git/config');
    const config = readFileSync(configPath, 'utf8');
    writeFileSync(configPath, 'invalid git configuration');
    expect(f.command(['update'])).toMatchObject({ status: 'UPDATE_INCOMPLETE', latest });
    const installedOuter = join(f.repo, 'skills/outer');
    const installedLeaf = join(installedOuter, 'nested');
    expect(f.git(installedOuter, 'rev-parse', 'HEAD')).toBe(newOuter);
    expect(f.git(installedLeaf, 'rev-parse', 'HEAD')).toBe(oldLeaf);
    writeFileSync(configPath, config);
    f.git(installedLeaf, 'bisect', 'start');
    const bisectLog = resolve(installedLeaf, f.git(installedLeaf, 'rev-parse', '--git-path', 'BISECT_LOG'));
    const bisectBefore = readFileSync(bisectLog, 'utf8');
    expect(f.command(['update']).status).toBe('UPDATE_INCOMPLETE');
    expect(f.git(installedLeaf, 'rev-parse', 'HEAD')).toBe(oldLeaf);
    expect(readFileSync(bisectLog, 'utf8')).toBe(bisectBefore);
    f.git(installedLeaf, 'bisect', 'reset');
    writeFileSync(join(installedLeaf, 'local.txt'), 'local nested commit');
    const localPin = f.commit(installedLeaf);
    expect(f.command(['update']).status).toBe('UPDATE_INCOMPLETE');
    expect(f.git(installedLeaf, 'rev-parse', 'HEAD')).toBe(localPin);
    f.git(installedLeaf, 'checkout', oldLeaf);
    f.git(installedOuter, 'add', 'nested');
    expect(f.command(['update']).status).toBe('UPDATE_INCOMPLETE');
    expect(f.git(installedOuter, 'rev-parse', ':nested')).toBe(oldLeaf);
    f.git(installedOuter, 'restore', '--staged', 'nested');
    expect(f.command(['update'])).toMatchObject({ status: 'UPDATED', latest });
    expect(f.git(installedLeaf, 'rev-parse', 'HEAD')).toBe(newLeaf);
    expect(f.state().pending).toBeUndefined();
    expect(f.git(f.repo, 'status', '--porcelain')).toBe('');
  }, 20000);

  // Value: protects=a clean submodule bisect keeps its selected revision and operation state;
  // fails_when=automatic update moves the pinned bisect step outside its search interval;
  // why_new=dirty-file and root-operation tests cannot catch a clean submodule with an active operation;
  // seam=none; no_claim=every Git operation command or concurrent external process.
  it('preserves a clean active bisect inside a submodule', () => {
    const f = fixture();
    const dependency = join(f.dir, 'dependency');
    mkdirSync(dependency);
    f.git(dependency, 'init', '-b', 'trunk');
    const revisions = [1, 2, 3, 4].map(version => {
      writeFileSync(join(dependency, 'SKILL.md'), `version ${version}`);
      return f.commit(dependency);
    });
    f.git(f.upstream, 'submodule', 'add', dependency, 'skills/dependency');
    f.git(join(f.upstream, 'skills/dependency'), 'checkout', revisions[1]);
    const before = f.commit();
    expect(f.command(['update']).status).toBe('UPDATED');
    f.git(join(f.upstream, 'skills/dependency'), 'checkout', revisions[3]);
    const latest = f.commit();
    const installed = join(f.repo, 'skills/dependency');
    f.git(installed, 'bisect', 'start', revisions[2], revisions[0]);
    expect(f.git(installed, 'rev-parse', 'HEAD')).toBe(revisions[1]);
    expect(f.git(f.repo, 'status', '--porcelain')).toBe('');
    const bisectLog = resolve(installed, f.git(installed, 'rev-parse', '--git-path', 'BISECT_LOG'));
    const bisectBefore = readFileSync(bisectLog, 'utf8');
    f.command(['config', 'auto']);
    for (const command of [['session'], ['check', '--force'], ['update']]) {
      expect(f.command(command).status).toBe('BLOCKED');
      expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(before);
      expect(f.git(installed, 'rev-parse', 'HEAD')).toBe(revisions[1]);
      expect(readFileSync(bisectLog, 'utf8')).toBe(bisectBefore);
    }
    f.git(installed, 'bisect', 'reset');
    expect(f.command(['session'])).toMatchObject({ status: 'UPDATED', latest });
    expect(f.git(installed, 'rev-parse', 'HEAD')).toBe(revisions[3]);
  }, 20000);

  // Extended by /ship coverage audit.
  // Value: protects=invalid persisted preferences fail closed and preserve the user's consent file;
  // fails_when=invalid modes, negative or boolean snoozes, or non-object state bypass validation;
  // why_new=the existing fixture covered malformed JSON but no valid-JSON schema errors;
  // seam=none; no_claim=exhaustive corruption cases or disk-failure atomicity.
  it('malformed preferences never silently enable updates or replace the consent file', () => {
    const f = fixture();
    f.command(['config', 'auto']);
    f.advance();
    const invalidStates = [
      '{invalid', '[]', '{"mode":"unsupported"}',
      '{"mode":"auto","snooze_until":-1}', '{"mode":"auto","snooze_count":true}',
      '{"mode":"auto","cache":[]}', '{"mode":"auto","pending":[]}',
    ];
    for (const contents of invalidStates) {
      writeFileSync(f.statePath, contents);
      expect(f.command(['session'])).toMatchObject({ status: 'ERROR', code: 1 });
      expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(f.original);
      expect(readFileSync(f.statePath, 'utf8')).toBe(contents);
      expect(existsSync(f.target)).toBe(false);
    }
  });

  // Added by /ship coverage audit.
  // Value: protects=a failed fast-forward leaves the checkout intact and allows retry after Git recovers;
  // fails_when=merge failure leaves a false pending update or reports successful installation;
  // why_new=setup-failure tests begin after HEAD advances and cannot catch pre-merge recovery bugs;
  // seam=none; no_claim=merge interruption after HEAD advances or filesystem durability.
  it('retries a failed fast-forward without leaving a false pending installation', () => {
    const f = fixture();
    const latest = f.advance();
    const indexLock = join(f.repo, '.git/index.lock');
    writeFileSync(indexLock, 'another Git operation owns this lock');
    expect(f.command(['update'])).toMatchObject({
      status: 'UPDATE_INCOMPLETE', code: 1, previous: f.original, latest,
    });
    expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(f.original);
    expect(f.state().pending).toBeUndefined();
    expect(readFileSync(indexLock, 'utf8')).toBe('another Git operation owns this lock');
    expect(existsSync(f.target)).toBe(false);
    rmSync(indexLock);
    expect(f.command(['update'])).toMatchObject({ status: 'UPDATED', latest });
    expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(latest);
    expect(f.command(['config']).mode).toBe('ask');
  });

  // Value: protects=ignored local files survive an upstream commit that begins tracking their path;
  // fails_when=Git's default ignored-file overwrite replaces uncommitted local bytes;
  // why_new=ordinary untracked-file tests do not include files hidden by Git ignore rules;
  // seam=none; no_claim=all filesystem races.
  it('preserves ignored local files when upstream starts tracking the same path', () => {
    const f = fixture();
    writeFileSync(join(f.repo, '.git/info/exclude'), 'private.txt\n');
    writeFileSync(join(f.repo, 'private.txt'), 'my private work');
    writeFileSync(join(f.upstream, 'private.txt'), 'upstream version');
    f.commit();
    expect(f.git(f.repo, 'status', '--porcelain')).toBe('');
    expect(f.command(['update'])).toMatchObject({ status: 'UPDATE_INCOMPLETE', code: 1 });
    expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(f.original);
    expect(readFileSync(join(f.repo, 'private.txt'), 'utf8')).toBe('my private work');
    expect(f.state().pending).toBeUndefined();
  });

  // Value: protects=ignored local submodule files survive a changed pinned dependency revision;
  // fails_when=submodule checkout overwrites ignored work absent from porcelain status;
  // why_new=the existing pinned-submodule fixture only covers tracked edits and local commits;
  // seam=none; no_claim=concurrent external writes after preflight.
  it('preserves ignored local files inside pinned submodules', () => {
    const f = fixture();
    const dependency = join(f.dir, 'dependency');
    mkdirSync(dependency);
    f.git(dependency, 'init', '-b', 'trunk');
    writeFileSync(join(dependency, 'SKILL.md'), 'dependency');
    const pin = f.commit(dependency);
    f.git(f.upstream, 'submodule', 'add', dependency, 'skills/dependency');
    const installedHead = f.commit();
    expect(f.command(['update']).status).toBe('UPDATED');
    const installed = join(f.repo, 'skills/dependency');
    const excludes = join(f.dir, 'dependency-excludes');
    writeFileSync(excludes, 'private.txt\n');
    f.git(installed, 'config', 'core.excludesFile', excludes);
    writeFileSync(join(installed, 'private.txt'), 'my private work');
    writeFileSync(join(dependency, 'private.txt'), 'upstream version');
    f.commit(dependency);
    f.git(join(f.upstream, 'skills/dependency'), 'pull', '--ff-only');
    f.commit();
    expect(f.git(f.repo, 'status', '--porcelain')).toBe('');
    expect(f.command(['update']).status).toBe('BLOCKED');
    expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(installedHead);
    expect(f.git(installed, 'rev-parse', 'HEAD')).toBe(pin);
    expect(readFileSync(join(installed, 'private.txt'), 'utf8')).toBe('my private work');
  });

  // Value: protects=an update interrupted after pending is saved but before merge can safely retry;
  // fails_when=the previous HEAD is mistaken for unrelated work and pending remains stuck forever;
  // why_new=ordinary merge failure runs cleanup that a killed process cannot execute;
  // seam=none; no_claim=power-loss durability or interruption inside Git's own index update.
  it('recovers after interruption before the pending fast-forward starts', () => {
    const f = fixture();
    const latest = f.advance();
    const bin = join(f.dir, 'bin');
    mkdirSync(bin);
    const wrapper = join(bin, 'git');
    writeFileSync(wrapper, '#!/bin/bash\nif [ "$1" = -c ] && [ "$3" = merge ]; then kill -KILL "$PPID"; exit 0; fi\nexec "$TEST_REAL_GIT" "$@"\n');
    chmodSync(wrapper, 0o755);
    const interrupted = spawnSync('python3', [join(f.repo, 'scripts/skillpack-update.py'), 'update'], {
      env: { ...f.env, PATH: `${bin}:${process.env.PATH}`, TEST_REAL_GIT: Bun.which('git')! },
    });
    expect(interrupted.signal).toBe('SIGKILL');
    expect(f.state().pending).toMatchObject({ previous: f.original, latest });
    expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(f.original);
    writeFileSync(join(f.repo, 'local.txt'), 'preserve work created after interruption');
    expect(f.command(['update']).status).toBe('UPDATE_INCOMPLETE');
    expect(readFileSync(join(f.repo, 'local.txt'), 'utf8')).toBe('preserve work created after interruption');
    rmSync(join(f.repo, 'local.txt'));
    expect(f.command(['update'])).toMatchObject({ status: 'UPDATED', latest });
    expect(f.state().pending).toBeUndefined();
  });

  // Value: protects=cancelling the updater stops its active child before another update acquires the lock;
  // fails_when=SIGTERM exits the parent while a detached Git command continues running;
  // why_new=the lock test covers normal holder exit rather than cancellation with a live child;
  // seam=none; no_claim=uncatchable SIGKILL or descendants that deliberately escape the process group.
  it('reaps the active command on cancellation before releasing its update lock', async () => {
    const f = fixture();
    const latest = f.advance();
    const bin = join(f.dir, 'bin');
    mkdirSync(bin);
    const marker = join(f.dir, 'child-pid');
    const sleeper = join(f.dir, 'sleep.py');
    writeFileSync(sleeper, 'import os,time\nfrom pathlib import Path\nPath(os.environ["TEST_CHILD_PID"]).write_text(str(os.getpid()))\ntime.sleep(60)\n');
    const wrapper = join(bin, 'git');
    writeFileSync(wrapper, '#!/bin/bash\nif [ "$1" = fetch ]; then exec python3 "$TEST_SLEEPER"; fi\nexec "$TEST_REAL_GIT" "$@"\n');
    chmodSync(wrapper, 0o755);
    const updater = spawn('python3', [join(f.repo, 'scripts/skillpack-update.py'), 'update'], {
      env: { ...f.env, PATH: `${bin}:${process.env.PATH}`, TEST_REAL_GIT: Bun.which('git')!, TEST_SLEEPER: sleeper, TEST_CHILD_PID: marker },
    });
    const closed = new Promise<void>(resolve => updater.once('close', () => resolve()));
    let childPid: number | undefined;
    try {
      const deadline = Date.now() + 3000;
      while (!existsSync(marker) && updater.exitCode === null && Date.now() < deadline) await Bun.sleep(10);
      expect(existsSync(marker)).toBe(true);
      childPid = Number(readFileSync(marker, 'utf8'));
      updater.kill('SIGTERM');
      await closed;
      expect(() => process.kill(childPid!, 0)).toThrow();
      expect(f.command(['update'])).toMatchObject({ status: 'UPDATED', latest });
    } finally {
      if (childPid) { try { process.kill(-childPid, 'SIGKILL'); } catch {} }
      if (updater.exitCode === null && updater.signalCode === null) updater.kill('SIGKILL');
      await closed;
    }
  });

  it('does not race another updater; the OS releases the lock on process exit', async () => {
    const f = fixture();
    f.command(['config', 'auto']);
    f.advance();
    const lock = join(f.repo, '.git/skillpack-update/lock');
    const holder = spawn('python3', ['-c',
      'import fcntl,sys; f=open(sys.argv[1],"a"); fcntl.flock(f,fcntl.LOCK_EX); print("ready",flush=True); sys.stdin.read()', lock]);
    try {
      await new Promise<void>((resolve, reject) => {
        holder.stdout.once('data', () => resolve());
        holder.once('error', reject);
        holder.once('exit', code => reject(new Error(`lock holder exited ${code}`)));
      });
      expect(f.command(['session']).status).toBe('BUSY');
      expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(f.original);
    } finally {
      await new Promise<void>(resolve => { holder.once('exit', () => resolve()); holder.stdin.end(); });
    }
    expect(f.command(['session']).status).toBe('UPDATED');
  });

  it('hook is silent in ask mode, reports disabled/snoozed without network, and updates/caches in auto mode', () => {
    const f = fixture();
    const hook = (extra: string[] = [], overrides = {}, script = join(f.repo, 'scripts/wstack-setup.py')) =>
      spawnSync('python3', [script, ...(script.endsWith('wstack-setup.py') ? ['update'] : []), 'hook', ...extra], {
        cwd: f.dir, env: { ...f.env, ...overrides }, encoding: 'utf8',
      });

    // Break upstream config to prove ask/off/snooze paths do zero network I/O.
    const configPath = join(f.upstream, '.git/config');
    const savedConfig = readFileSync(configPath, 'utf8');
    writeFileSync(configPath, 'invalid git configuration');

    // ask mode (default): silent exit 0, no network, no state created.
    const ask = hook();
    expect(ask.status).toBe(0);
    expect(ask.stdout).toBe('');
    expect(ask.stderr).toBe('');

    // off mode: single disabled line, exit 0, no network.
    expect(f.command(['config', 'off']).status).toBe('CONFIG');
    const off = hook();
    expect(off.status).toBe(0);
    expect(off.stdout.trim()).toBe('wstack-update: disabled');

    // auto mode + snoozed: single snoozed line, exit 0, no network.
    expect(f.command(['config', 'auto']).status).toBe('CONFIG');
    expect(f.command(['snooze']).status).toBe('SNOOZED');
    const snoozed = hook();
    expect(snoozed.status).toBe(0);
    expect(snoozed.stdout.trim()).toBe('wstack-update: snoozed');

    // Restore upstream and clear snooze via config auto: up-to-date prints checked (<sha>).
    writeFileSync(configPath, savedConfig);
    expect(f.command(['config', 'auto']).status).toBe('CONFIG');
    const upToDate = hook();
    expect(upToDate.status).toBe(0);
    expect(upToDate.stdout.trim()).toBe(`wstack-update: checked (${f.original.slice(0, 7)})`);

    // Cached hit works even with broken upstream.
    writeFileSync(configPath, 'invalid git configuration');
    const cached = hook();
    expect(cached.status).toBe(0);
    expect(cached.stdout.trim()).toBe(`wstack-update: checked (${f.original.slice(0, 7)})`);

    // Expire cache, advance upstream, verify hook fast-forwards and announces old -> new.
    writeFileSync(configPath, savedConfig);
    const latest = f.advance();
    const st = f.state();
    st.cache.at -= 7200;
    writeFileSync(f.statePath, JSON.stringify(st));
    const updated = hook();
    expect(updated.status).toBe(0);
    expect(updated.stdout.trim()).toBe(`wstack-update: updated ${f.original.slice(0, 7)} -> ${latest.slice(0, 7)}`);
    expect(f.git(f.repo, 'rev-parse', 'HEAD')).toBe(latest);

    // Subsequent hook run hits the refreshed cache and announces checked (<latest>).
    const after = hook();
    expect(after.status).toBe(0);
    expect(after.stdout.trim()).toBe(`wstack-update: checked (${latest.slice(0, 7)})`);
  });

  it('hook always fails open (exit 0) on errors, corrupt state, busy locks, worktrees, and timeouts', async () => {
    const f = fixture();
    const hook = (extra: string[] = [], overrides = {}, script = join(f.repo, 'scripts/skillpack-update.py')) =>
      spawnSync('python3', [script, 'hook', ...extra], {
        cwd: f.dir, env: { ...f.env, ...overrides }, encoding: 'utf8',
      });

    // Linked worktree: silent exit 0.
    const wt = join(f.dir, 'linked-wt');
    f.git(f.repo, 'worktree', 'add', '-b', 'wt-branch', wt);
    const wtRes = hook([], {}, join(wt, 'scripts/skillpack-update.py'));
    expect(wtRes.status).toBe(0);
    expect(wtRes.stdout).toBe('');

    // Dirty tree in auto mode: skipped line, exit 0.
    expect(f.command(['config', 'auto']).status).toBe('CONFIG');
    writeFileSync(join(f.repo, 'dirty.txt'), 'uncommitted');
    const dirty = hook();
    expect(dirty.status).toBe(0);
    expect(dirty.stdout.trim()).toMatch(/^wstack-update: skipped \(/);
    rmSync(join(f.repo, 'dirty.txt'));

    // Busy lock: busy line, exit 0.
    const lock = join(f.repo, '.git/skillpack-update/lock');
    const holder = spawn('python3', ['-c',
      'import fcntl,sys; f=open(sys.argv[1],"a"); fcntl.flock(f,fcntl.LOCK_EX); print("ready",flush=True); sys.stdin.read()', lock]);
    try {
      await new Promise<void>((resolve, reject) => {
        holder.stdout.once('data', () => resolve());
        holder.once('error', reject);
        holder.once('exit', code => reject(new Error(`lock holder exited ${code}`)));
      });
      const busy = hook();
      expect(busy.status).toBe(0);
      expect(busy.stdout.trim()).toBe('wstack-update: busy');
    } finally {
      await new Promise<void>(resolve => { holder.once('exit', () => resolve()); holder.stdin.end(); });
    }

    // Slow preflight rev-parse (even in ask mode) and slow ls-remote stay within --timeout.
    const bin = join(f.dir, 'slow-bin');
    mkdirSync(bin);
    writeFileSync(join(bin, 'git'), '#!/bin/bash\nif [ "$1" = rev-parse ] || [ "$1" = ls-remote ]; then sleep 10; fi\nexec "$TEST_REAL_GIT" "$@"\n', { mode: 0o755 });
    expect(f.command(['config', 'ask']).status).toBe('CONFIG');
    const preStart = Date.now();
    const preTimedOut = hook(['--timeout', '0.4'], { PATH: `${bin}:${process.env.PATH}`, TEST_REAL_GIT: Bun.which('git')! });
    expect(preTimedOut.status).toBe(0);
    expect(preTimedOut.stdout.trim()).toMatch(/^wstack-update: skipped \(.*timed out/);
    expect(Date.now() - preStart).toBeLessThan(3000);

    expect(f.command(['config', 'auto']).status).toBe('CONFIG');
    writeFileSync(join(bin, 'git'), '#!/bin/bash\nif [ "$1" = ls-remote ]; then sleep 10; fi\nexec "$TEST_REAL_GIT" "$@"\n', { mode: 0o755 });
    const start = Date.now();
    const timedOut = hook(['--timeout', '0.4'], { PATH: `${bin}:${process.env.PATH}`, TEST_REAL_GIT: Bun.which('git')! });
    const elapsed = Date.now() - start;
    expect(timedOut.status).toBe(0);
    expect(timedOut.stdout.trim()).toMatch(/^wstack-update: skipped \(.*timed out/);
    expect(elapsed).toBeLessThan(3000);

    // Corrupt state.json: fail-open exit 0.
    writeFileSync(f.statePath, '{corrupt json');
    const corrupt = hook();
    expect(corrupt.status).toBe(0);
    expect(corrupt.stdout.trim()).toMatch(/^wstack-update: skipped \(/);
  });
});
