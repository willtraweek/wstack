import { afterEach, describe, expect, it } from 'bun:test';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import {
  appendDecision, HEADER, hostIdentity, logDecision, normalizeOrigin, project, readRun,
  resolveRun, startRun, stateRoot, updateRun, writeHandoff,
} from '../skills/conventions/scripts/wstack-state.mjs';

const ROOT = resolve(import.meta.dir, '..');
const HELPER = join(ROOT, 'skills/conventions/scripts/wstack-state.mjs');
const MODULE = pathToFileURL(HELPER).href;
const temporary: string[] = [];
const children = new Set<ChildProcess>();
afterEach(() => {
  for (const child of children) child.kill('SIGKILL');
  children.clear();
  temporary.splice(0).forEach(path => rmSync(path, { recursive: true, force: true }));
});

function fixture() {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'wstack-state-')));
  temporary.push(dir);
  const workspace = join(dir, 'repo');
  const home = join(dir, 'wstack');
  mkdirSync(workspace);
  const env = {
    ...process.env, HOME: dir, WSTACK_HOME: home, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com', GIT_ALLOW_PROTOCOL: 'file',
    T3_THREAD_ID: '', T3_SESSION_ID: '', CODEX_THREAD_ID: '', CODEX_SESSION_ID: '', CLAUDE_SESSION_ID: '', CLAUDE_CODE_SESSION_ID: '',
  };
  const git = (cwd: string, ...args: string[]) => {
    const result = spawnSync('git', args, { cwd, env, encoding: 'utf8' });
    if (result.status !== 0) throw new Error(`git ${args.join(' ')}: ${result.stderr}`);
    return result.stdout.trim();
  };
  git(workspace, 'init', '-b', 'trunk');
  writeFileSync(join(workspace, 'tracked.txt'), randomUUID());
  git(workspace, 'add', '.');
  git(workspace, 'commit', '-m', 'initial');
  const options = { workspace, env, skill: 'show-me-your-work' };
  const start = (extra = {}) => startRun({ ...options, task: 'Repair import', taskId: 'issue-42', ...extra });
  const cli = (args: string[]) => {
    const result = spawnSync('node', [HELPER, ...args, '--workspace', workspace], { cwd: dir, env, encoding: 'utf8' });
    if (result.status !== 0) throw new Error(result.stderr);
    return JSON.parse(result.stdout);
  };
  return { dir, workspace, home, env, git, options, start, cli };
}

async function complete(child: ChildProcess) {
  children.add(child);
  let stderr = '';
  child.stderr?.on('data', data => { stderr += data; });
  await new Promise<void>((done, fail) => {
    child.on('error', fail);
    child.on('close', code => code === 0 ? done() : fail(new Error(`Child exited ${code}: ${stderr}`)));
  });
  children.delete(child);
}

describe('wstack project identity and isolated state root', () => {
  it('uses WSTACK_HOME and works before setup without initializing Git or setup files', async () => {
    const f = fixture();
    expect(stateRoot(f.env)).toBe(f.home);
    expect(stateRoot({ HOME: f.dir })).toBe(join(f.dir, '.wstack'));
    const p = await project(f.options);
    expect(p.directory.startsWith(join(f.home, 'projects'))).toBe(true);
    expect(existsSync(join(f.home, '.git'))).toBe(false);
    expect(readdirSync(f.home)).toEqual(['projects']);
    expect(p.record.identity.strategy).toBe('root-commits');
  });

  it('observes the same snapshot as a run, from a subdirectory, without creating state', async () => {
    const f = fixture();
    mkdirSync(join(f.workspace, 'nested'));
    const observed = JSON.parse(spawnSync('node', [HELPER, 'snapshot', '--workspace', join(f.workspace, 'nested')],
      { env: f.env, encoding: 'utf8' }).stdout);
    expect(existsSync(f.home)).toBe(false);
    const started = await f.start();
    expect(observed.path).toBe(started.run.workspace.path);
    expect(observed.head).toBe(started.run.workspace.head);
    expect(observed.working_diff).toEqual(started.run.workspace.working_diff);
  });

  it('groups two worktrees and a clone, recording each workspace without mixing runs', async () => {
    const f = fixture();
    const worktree = join(f.dir, 'other-worktree');
    const clone = join(f.dir, 'other-clone');
    f.git(f.workspace, 'remote', 'add', 'origin', 'git@github.com:Owner/Example.git');
    f.git(f.workspace, 'worktree', 'add', '-b', 'other', worktree);
    f.git(f.dir, 'clone', f.workspace, clone);
    f.git(clone, 'remote', 'set-url', 'origin', 'https://github.com/owner/example/');
    const projects = await Promise.all([f.workspace, worktree, clone].map(workspace => project({ ...f.options, workspace })));
    expect(new Set(projects.map(p => p.record.id)).size).toBe(1);
    expect(new Set(projects.map(p => p.directory)).size).toBe(1);
    const saved = JSON.parse(readFileSync(join(projects[0].directory, 'project.json'), 'utf8'));
    expect(saved.workspaces.map((w: any) => w.path).sort()).toEqual([f.workspace, worktree, clone].sort());
    const a = await f.start({ host: 'test', threadId: 'a' });
    const b = await f.start({ workspace: worktree, host: 'test', threadId: 'b' });
    expect(a.run.id).not.toBe(b.run.id);
    expect(a.run.project_id).toBe(b.run.project_id);
  });

  it('distinguishes repositories, groups no-origin clones, and supports an unborn fallback', async () => {
    const f = fixture();
    const other = fixture();
    const clone = join(f.dir, 'clone');
    f.git(f.dir, 'clone', f.workspace, clone);
    f.git(clone, 'remote', 'remove', 'origin');
    const p = await project(f.options);
    expect((await project({ ...f.options, workspace: clone })).record.id).toBe(p.record.id);
    expect((await project({ ...f.options, workspace: other.workspace })).record.id).not.toBe(p.record.id);
    const unborn = join(f.dir, 'unborn');
    mkdirSync(unborn);
    f.git(unborn, 'init');
    expect((await project({ ...f.options, workspace: unborn })).record.identity.strategy).toBe('git-common-dir');
    const run = await f.start({ workspace: unborn });
    expect(run.run.workspace.head).toBeNull();
  });

  it('anchors relative local origins consistently across worktrees at different depths', async () => {
    const f = fixture();
    const remote = join(f.dir, 'remote.git');
    mkdirSync(remote);
    f.git(remote, 'init', '--bare');
    f.git(f.workspace, 'remote', 'add', 'origin', '../remote.git');
    const other = join(f.dir, 'deep', 'worktree');
    mkdirSync(join(f.dir, 'deep'));
    f.git(f.workspace, 'worktree', 'add', '-b', 'other', other);
    expect((await project(f.options)).record.id).toBe((await project({ ...f.options, workspace: other })).record.id);
  });

  it('normalizes remote transports and removes credentials without exposing them', async () => {
    const f = fixture();
    const expected = 'github.com/owner/example';
    for (const origin of ['git@github.com:Owner/Example.git', 'github.com:owner/example.git', 'ssh://git@github.com/owner/example.git',
      'https://username:secret@github.com/owner/example.git?token=secret#private']) {
      expect(await normalizeOrigin(origin, f.workspace)).toBe(expected);
    }
    expect(await normalizeOrigin('ssh://git@example.com:2222/Repo.git', f.workspace)).toBe('example.com:2222/Repo');
    await expect(project({ ...f.options, workspace: f.dir })).rejects.toThrow('git rev-parse failed');
  });
});

describe('wstack run association, snapshots and namespaced state', () => {
  it('reuses Claude Code sessions from its verified session variable and keeps explicit ID precedence', async () => {
    const f = fixture();
    f.env.CLAUDE_CODE_SESSION_ID = 'claude-conversation';
    expect(hostIdentity({}, f.env)).toEqual({ host: 'claude-code', thread_id: 'claude-conversation', session_id: 'claude-conversation' });
    expect(hostIdentity({ host: 't3-code', threadId: 'explicit' }, f.env)).toEqual({ host: 't3-code', thread_id: 'explicit' });
    expect(hostIdentity({}, { CLAUDE_SESSION_ID: 'unverified-legacy' })).toBeNull();
    const first = await f.start();
    const second = await f.start();
    expect(second.reused).toBe(true);
    expect(second.run.id).toBe(first.run.id);
    expect((await resolveRun({ ...f.options, taskId: 'issue-42' })).run.id).toBe(first.run.id);
  });

  it('records only known host identities, with explicit IDs taking precedence', () => {
    expect(hostIdentity({}, {})).toBeNull();
    expect(hostIdentity({}, { CODEX_THREAD_ID: 'thread', CODEX_SESSION_ID: 'session', API_KEY: 'private' }))
      .toEqual({ host: 'codex', thread_id: 'thread', session_id: 'session' });
    expect(hostIdentity({ host: 't3-code', threadId: 'actual-t3' }, { CODEX_THREAD_ID: 'codex' }))
      .toEqual({ host: 't3-code', thread_id: 'actual-t3' });
  });

  it('reuses the same conversation and resolves by explicit ID or verified association', async () => {
    const f = fixture();
    const identity = { host: 'test', threadId: 'thread' };
    const a = await f.start(identity);
    const b = await f.start(identity);
    expect(b.reused).toBe(true);
    expect(a.run.id).toBe(b.run.id);
    expect((await resolveRun({ ...f.options, ...identity })).run.id).toBe(a.run.id);
    expect((await resolveRun({ ...f.options, run: a.run.id, host: 'test', threadId: 'unrelated' })).run.id).toBe(a.run.id);
    expect((await resolveRun({ ...f.options, taskId: 'issue-42' })).run.id).toBe(a.run.id);
    expect(a.run.workspace.branch).toBe('trunk');
    expect(a.run.workspace.working_diff.dirty).toBe(false);
    expect(a.run.skill.revision.skill_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(a.run.skill.revision.helper_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(existsSync(join(a.directory, 'artifacts'))).toBe(true);
  });

  it('starts linked successors for new conversations and explicit replacement agents', async () => {
    const f = fixture();
    const a = await f.start({ host: 'test', threadId: 'a' });
    const b = await f.start({ host: 'test', threadId: 'b' });
    expect(b.reused).toBe(false);
    expect(b.run.predecessor).toBe(a.run.id);
    expect((await f.start({ host: 'test', threadId: 'b' })).run.id).toBe(b.run.id);
    const c = await f.start({ host: 'test', threadId: 'b', agentId: 'replacement', predecessor: b.run.id });
    expect(c.run.predecessor).toBe(b.run.id);
    expect(c.run.id).not.toBe(b.run.id);
    expect((await f.start({ host: 'test', threadId: 'b', agentId: 'replacement' })).run.id).toBe(c.run.id);
    await expect(resolveRun({ ...f.options, taskId: 'issue-42' })).rejects.toThrow('matched 3 runs');
  });

  it('never guesses the latest run or infers a conversation from a workspace', async () => {
    const f = fixture();
    const a = await f.start({ taskId: undefined });
    const b = await f.start({ taskId: undefined });
    expect(a.run.id).not.toBe(b.run.id);
    await expect(resolveRun(f.options)).rejects.toThrow('Use --run');
    await expect(resolveRun({ ...f.options, run: '../escape' })).rejects.toThrow('Invalid run ID');
    const first = await f.start({ host: 'test', threadId: 'same', taskId: undefined, task: 'Task one' });
    const second = await f.start({ host: 'test', threadId: 'same', taskId: undefined, task: 'Task two' });
    expect(first.run.id).not.toBe(second.run.id);
    await expect(resolveRun({ ...f.options, host: 'test', threadId: 'same' })).rejects.toThrow('matched 2 runs');
  });

  it('serializes concurrent starts so a conversation has exactly one new run', async () => {
    const f = fixture();
    const script = `import {startRun} from ${JSON.stringify(MODULE)}; await startRun({workspace:process.argv[1],task:'Test',taskId:'race',host:'test',threadId:'race'});`;
    await Promise.all(Array.from({ length: 6 }, () => complete(spawn('node', ['--input-type=module', '-e', script, f.workspace], { env: f.env }))));
    const found = await resolveRun({ ...f.options, host: 'test', threadId: 'race' });
    expect(readdirSync(join(found.project_directory, 'runs'))).toEqual([found.run.id]);
  });

  it('updates namespaced state without lost fields and marks stale handoffs honestly', async () => {
    const f = fixture();
    const { run, directory } = await f.start();
    const options = { ...f.options, run: run.id };
    expect((await readRun(options)).handoff_current).toBe(true);
    await Promise.all([
      updateRun({ ...options, namespace: 'ship', data: { phase: 'verify', receipt: { head: 'abc' } } }),
      updateRun({ ...options, namespace: 'ship', data: { pr: 'pr-42' } }),
      updateRun({ ...options, namespace: 'another', data: { checked: true } }),
    ]);
    const saved = JSON.parse(readFileSync(join(directory, 'run.json'), 'utf8'));
    expect(saved.state.ship).toEqual({ phase: 'verify', receipt: { head: 'abc' }, pr: 'pr-42' });
    expect(saved.state.another).toEqual({ checked: true });
    expect((await readRun(options)).handoff_current).toBe(false);
    await writeHandoff({ ...options, data: { decisions: ['Preserve the API'], state: 'Checks pass at abc', next_action: 'Review', evidence: ['commit abc'], blockers: [] } });
    const read = await readRun(options);
    expect(read.handoff_current).toBe(true);
    expect(read.handoff).toContain('Checks pass at abc');
    await updateRun({ ...options, status: 'completed' });
    expect(existsSync(directory)).toBe(true);
    expect((await resolveRun(options)).run.status).toBe('completed');
  });

  it('changes the working-diff identity when tracked or untracked content changes', async () => {
    const f = fixture();
    const a = await f.start();
    const options = { ...f.options, run: a.run.id };
    writeFileSync(join(f.workspace, 'tracked.txt'), 'new tracked content');
    const b = await updateRun(options);
    expect(b.run.workspace.working_diff.dirty).toBe(true);
    expect(b.run.workspace.working_diff.sha256).not.toBe(a.run.workspace.working_diff.sha256);
    writeFileSync(join(f.workspace, 'untracked.txt'), 'one');
    const c = await updateRun(options);
    writeFileSync(join(f.workspace, 'untracked.txt'), 'two');
    const d = await updateRun(options);
    expect(d.run.workspace.working_diff.untracked_files).toBe(1);
    expect(d.run.workspace.working_diff.sha256).not.toBe(c.run.workspace.working_diff.sha256);
    const nested = join(f.workspace, 'nested');
    mkdirSync(nested);
    f.git(nested, 'init');
    writeFileSync(join(nested, 'file.txt'), 'one');
    const e = await updateRun(options);
    writeFileSync(join(nested, 'file.txt'), 'two');
    const g = await updateRun(options);
    expect(g.run.workspace.working_diff.sha256).not.toBe(e.run.workspace.working_diff.sha256);
  });

  it('supports the CLI, JSON files and reading a bounded recent trail', () => {
    const f = fixture();
    const started = f.cli(['start', '--task', 'CLI task', '--host', 'test', '--thread-id', 'cli']);
    const id = started.run.id;
    const payload = join(f.dir, 'state.json');
    writeFileSync(payload, JSON.stringify({ phase: 'verify' }));
    expect(f.cli(['update', '--run', id, '--namespace', 'ship', '--json', `@${payload}`]).run.state.ship.phase).toBe('verify');
    f.cli(['log', '--run', id, '--phase', 'check', '--decision', 'Ran checks', '--why', 'Verify behavior', '--evidence', 'artifact.txt', '--result', 'Pass']);
    expect(f.cli(['read', '--run', id, '--tail', '1']).recent_decisions[0].row).toBe(1);
    expect(f.cli(['resolve', '--run', id]).run.id).toBe(id);
  });
});

describe('wstack append-only TSV', () => {

  it('ignores stray lock files for project resolution and run appends', async () => {
    const f = fixture();
    const { run, directory } = await f.start();
    const projectLock = join(f.home, 'projects/.lock');
    const runLock = join(directory, '.lock');
    mkdirSync(runLock, { recursive: true });
    for (const lock of [projectLock, runLock]) {
      writeFileSync(join(lock, '.DS_Store'), 'Finder metadata');
      writeFileSync(join(lock, 'notes.txt'), 'unrelated');
    }
    await logDecision({ ...f.options, run: run.id, phase: 'check', decision: 'stray files are ignored', why: 'Do not treat metadata as tickets', evidence: '.DS_Store', result: 'pass' });
    expect((await resolveRun({ ...f.options, run: run.id })).run.id).toBe(run.id);
    expect((await readRun({ ...f.options, run: run.id })).recent_decisions).toHaveLength(1);
    for (const lock of [projectLock, runLock]) expect(readFileSync(join(lock, '.DS_Store'), 'utf8')).toBe('Finder metadata');
  });

  for (const ticket of ['abcdef012345-not-a-pid-bad', 'abcdef012345-123-not-a-uuid']) {
    it(`refuses the malformed ticket-like lock entry ${ticket}`, async () => {
      const f = fixture();
      const { run, directory } = await f.start();
      const lock = join(directory, '.lock');
      mkdirSync(lock, { recursive: true });
      writeFileSync(join(lock, ticket), '1');
      await expect(logDecision({ ...f.options, run: run.id, phase: 'check', decision: 'reject malformed ticket', why: 'Preserve locking', evidence: ticket, result: 'blocked' })).rejects.toThrow('Malformed lock ticket:');
      expect(readdirSync(lock)).toEqual([ticket]);
    });
  }
  it('sanitizes all six columns and appends corrections without changing the original', async () => {
    const f = fixture();
    const { run, directory } = await f.start();
    const options = { ...f.options, run: run.id };
    const row = { phase: '=phase', decision: '+choice\twith\nlines\r', why: '-reason', evidence: '@artifact', result: 'done' };
    await logDecision({ ...options, ...row });
    expect((await readRun(options)).handoff_current).toBe(false);
    const original = readFileSync(join(directory, 'decisions.tsv'), 'utf8');
    const cells = original.trim().split('\n')[1].split('\t');
    expect(cells).toHaveLength(6);
    expect(cells.slice(1)).toEqual(["'=phase", "'+choice with lines ", "'-reason", "'@artifact", 'done']);
    await logDecision({ ...options, ...row, decision: 'Actual choice', supersedes: 1 });
    const corrected = readFileSync(join(directory, 'decisions.tsv'), 'utf8');
    expect(corrected.startsWith(original)).toBe(true);
    expect(corrected).toContain('Supersedes row 1: Actual choice');
    await expect(logDecision({ ...options, ...row, supersedes: 99 })).rejects.toThrow('existing 1-based');
  });

  it('loses no rows and writes one header when first writers race across processes', async () => {
    const f = fixture();
    const directory = join(f.home, 'first-write');
    mkdirSync(directory, { recursive: true });
    const script = `import {appendDecision} from ${JSON.stringify(MODULE)}; for(let row=0;row<15;row++) await appendDecision(process.argv[1], {phase:'race',decision:process.argv[2]+'-'+row,why:'Concurrent append',evidence:'artifact',result:'pass'});`;
    await Promise.all(Array.from({ length: 8 }, (_, index) => complete(spawn('node', ['--input-type=module', '-e', script, directory, String(index)], { env: f.env }))));
    const lines = readFileSync(join(directory, 'decisions.tsv'), 'utf8').trimEnd().split('\n');
    expect(lines.filter(line => line === HEADER)).toHaveLength(1);
    expect(lines).toHaveLength(121);
    expect(lines.every(line => line.split('\t').length === 6)).toBe(true);
    expect(new Set(lines.slice(1).map(line => line.split('\t')[2])).size).toBe(120);
  }, 30000);

  it('reports incomplete rows and refuses to append behind an interrupted write', async () => {
    const f = fixture();
    const { run, directory } = await f.start();
    writeFileSync(join(directory, 'decisions.tsv'), `${HEADER}\npartial`);
    expect((await readRun({ ...f.options, run: run.id })).trail_complete).toBe(false);
    await expect(appendDecision(directory, { phase: 'test' })).rejects.toThrow('Interrupted trail row');
    writeFileSync(join(directory, 'decisions.tsv'), `${HEADER}\npartial\n`);
    await expect(appendDecision(directory, { phase: 'test' })).rejects.toThrow('Malformed trail row');
  });
});

describe('wstack interrupted checkpoints', () => {
  for (const filename of ['run.json', 'handoff.md']) {
    it(`keeps valid ${filename} when killed before rename, then recovers a dead writer lock`, async () => {
      const f = fixture();
      const { run, directory } = await f.start();
      const target = join(directory, filename);
      const previous = readFileSync(target, 'utf8');
      // Intercept the real rename in the child; no test hooks in production code.
      const script = `
        import fs from 'node:fs/promises';
        import {updateRun, writeHandoff} from ${JSON.stringify(MODULE)};
        const original = fs.rename;
        fs.rename = async (from, to) => {
          if (to === process.argv[3]) {
            setInterval(() => {}, 1000);
            process.stdout.write('ready\\n');
            await new Promise(() => {});
          }
          return original(from, to);
        };
        const options = {workspace:process.argv[1],run:process.argv[2]};
        if (process.argv[3].endsWith('run.json')) await updateRun({...options,namespace:'ship',data:{phase:'new'}});
        else await writeHandoff({...options,data:{state:'New state',next_action:'New action'}});
      `;
      const child = spawn('node', ['--input-type=module', '-e', script, f.workspace, run.id, target], { env: f.env });
      children.add(child);
      await new Promise<void>((done, fail) => {
        const timeout = setTimeout(() => fail(new Error('Child did not reach rename')), 10000);
        child.on('error', error => { clearTimeout(timeout); fail(error); });
        child.stdout.on('data', () => { clearTimeout(timeout); done(); });
        child.once('exit', () => { clearTimeout(timeout); fail(new Error('Child exited before rename')); });
      });
      await new Promise<void>(done => { child.once('exit', () => done()); child.kill('SIGKILL'); });
      children.delete(child);
      expect(readFileSync(target, 'utf8')).toBe(previous);
      expect(JSON.parse(readFileSync(join(directory, 'run.json'), 'utf8')).id).toBe(run.id);
      const recovered = await readRun({ ...f.options, run: run.id });
      expect(recovered.incomplete_checkpoints).toHaveLength(1);
      if (filename === 'run.json') {
        const updated = await updateRun({ ...f.options, run: run.id, namespace: 'ship', data: { phase: 'recovered' } });
        expect(updated.run.state.ship.phase).toBe('recovered');
      } else {
        await writeHandoff({ ...f.options, run: run.id, data: { state: 'Recovered', next_action: 'Continue' } });
        expect(readFileSync(target, 'utf8')).toContain('Recovered');
      }
    }, 20000);
  }
});

describe('show-me-your-work routing', () => {
  it('routes its positive and negative fixtures without competing skill triggers', () => {
    const pack = JSON.parse(readFileSync(join(ROOT, 'skillpack.json'), 'utf8'));
    const fixtures = readFileSync(join(ROOT, 'skills/show-me-your-work/routing-eval.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
    for (const mode of ['space', 'delete']) {
      const normalize = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}\s]+/gu, mode === 'space' ? ' ' : '').replace(/\s+/g, ' ').trim();
      const catalog = pack.skills.map((path: string) => {
        const fm = readFileSync(join(ROOT, path, 'SKILL.md'), 'utf8').split('---')[1];
        const triggers = fm.match(/^triggers:\n((?:[ \t]+.*\n)*)/m)?.[1] || '';
        return { name: fm.match(/^name:\s*(.+)$/m)[1].trim(), triggers: [...triggers.matchAll(/^\s+-\s+"(.+)"\s*$/gm)].map(match => normalize(match[1])) };
      });
      for (const { intent, expected_skill } of fixtures) {
        const matches = catalog.filter(({ triggers }: any) => triggers.some((trigger: string) => normalize(intent).includes(trigger)));
        expect(matches.map(({ name }: any) => name)).toEqual(expected_skill ? [expected_skill] : []);
      }
    }
  });
});
