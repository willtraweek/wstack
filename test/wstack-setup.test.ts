import { afterEach, describe, expect, it } from 'bun:test';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..');
const temporary: string[] = [];
afterEach(() => temporary.splice(0).forEach(path => rmSync(path, { recursive: true, force: true })));

function fixture() {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'wstack-setup-')));
  temporary.push(dir);
  const repo = join(dir, 'installed pack');
  const home = join(dir, 'home with spaces');
  const state = join(home, '.wstack');
  const env = { ...process.env, HOME: home, WSTACK_HOME: state, SKILLPACK_TARGETS: '',
    PYTHONDONTWRITEBYTECODE: '1',
    GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_ALLOW_PROTOCOL: 'file',
    GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com' };
  mkdirSync(join(repo, 'scripts'), { recursive: true });
  mkdirSync(home);
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'pgrep'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  env.PATH = `${bin}:${process.env.PATH}`;
  for (const name of ['wstack-setup.py', 'link-skills.sh', 'skillpack-update.py']) copyFileSync(join(ROOT, 'scripts', name), join(repo, 'scripts', name));
  const git = (cwd: string, ...args: string[]) => {
    const p = spawnSync('git', args, { cwd, env, encoding: 'utf8' });
    if (p.status) throw new Error(`git ${args}: ${p.stderr}`);
    return p.stdout.trim();
  };
  git(repo, 'init', '-b', 'main');
  git(repo, 'remote', 'add', 'origin', 'https://github.com/willtraweek/skillpack.git');
  git(repo, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main');
  for (const name of ['ship', 'tdd', 'wstack']) {
    mkdirSync(join(repo, 'skills', name), { recursive: true });
    writeFileSync(join(repo, 'skills', name, 'SKILL.md'), `---\nname: ${name}\n---\n`);
  }
  mkdirSync(join(repo, 'skills/conventions'));
  writeFileSync(join(repo, 'skills/conventions/policy.md'), '# Common policy');
  writeFileSync(join(repo, 'skills/manifest.json'), JSON.stringify({ skills: ['ship', 'tdd', 'wstack'].map(name => ({ name, path: `${name}/SKILL.md` })) }));
  writeFileSync(join(repo, 'skillpack.json'), '{"name":"skillpack"}');
  const commit = () => { git(repo, 'add', '.'); git(repo, 'commit', '-m', 'fixture'); return git(repo, 'rev-parse', 'HEAD'); };
  const original = commit();
  const command = (args: string[], overrides = {}, root = repo) => spawnSync('python3', [join(root, 'scripts/wstack-setup.py'), ...args], { cwd: dir, env: { ...env, ...overrides }, encoding: 'utf8' });
  const link = (args: string[] = []) => spawnSync('bash', [join(repo, 'scripts/link-skills.sh'), ...args], { cwd: dir, env, encoding: 'utf8' });
  const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
  const occupied = (name = 'ship', root = join(home, '.claude/skills'), declared = 'ship') => {
    const path = join(root, name);
    mkdirSync(path, { recursive: true });
    writeFileSync(join(path, 'SKILL.md'), `---\nname: ${declared}\n---\nforeign bytes\n`);
    return path;
  };
  const backup = (stdout: string) => stdout.match(/^BACKUP (.+)$/m)![1];
  return { dir, repo, home, state, env, git, commit, original, command, link, json, occupied, backup };
}

function injected(f: ReturnType<typeof fixture>, code: string, ...args: string[]) {
  const load = "import importlib.util,sys\ns=importlib.util.spec_from_file_location('install',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\n";
  return spawnSync('python3', ['-c', load + code, join(f.repo, 'scripts/wstack-setup.py'), ...args], { env: f.env, encoding: 'utf8' });
}

function contents(path: string): unknown {
  const s = lstatSync(path);
  if (s.isSymbolicLink()) return ['link', readlinkSync(path)];
  if (s.isDirectory()) return ['dir', s.mode & 0o777, readdirSync(path).sort().map(name => [name, contents(join(path, name))])];
  return ['file', s.mode & 0o777, readFileSync(path).toString('base64')];
}

function retirementFixture() {
  const f = fixture();
  const roots = ['.claude/skills', '.codex/skills', '.gemini/antigravity-cli/skills', '.agents/skills', '.grok/skills', '.hermes/skills', '.muse/skills'].map(p => join(f.home, p));
  for (const root of roots) mkdirSync(root, { recursive: true });
  const install = join(roots[0], 'gstack');
  for (const path of ['bin', 'hosts/claude/hooks', '.agents/skills/gstack-ship', '.agy/skills/gstack-ship']) mkdirSync(join(install, path), { recursive: true });
  writeFileSync(join(install, 'package.json'), '{"name":"gstack"}');
  writeFileSync(join(install, 'bin/gstack-session-update'), 'fixture renderer');
  writeFileSync(join(install, 'SKILL.md'), '---\nname: gstack\n---\n');
  for (const host of ['.agents', '.agy']) writeFileSync(join(install, host, 'skills/gstack-ship/SKILL.md'), '---\nname: ship\n---\n');
  symlinkSync('package.json', join(install, 'relative-link'));
  const owned = [install];
  for (const [name, declared] of [['ship', 'ship'], ['investigate', 'investigate'], ['_gstack-command', '_gstack-command']]) {
    const path = f.occupied(name, roots[0], declared);
    writeFileSync(join(path, '.gstack-owned'), 'upstream-owned\n');
    chmodSync(join(path, '.gstack-owned'), 0o640);
    owned.push(path);
  }
  for (const [index, host] of [[1, '.agents'], [2, '.agy']] as const) {
    const copy = join(roots[index], 'gstack');
    mkdirSync(join(copy, 'bin'), { recursive: true });
    writeFileSync(join(copy, 'SKILL.md'), '---\nname: gstack\n---\n');
    writeFileSync(join(copy, '.source-path'), install + '\n');
    const alias = join(roots[index], 'gstack-ship');
    symlinkSync(join(install, host, 'skills/gstack-ship'), alias);
    owned.push(copy, alias);
  }
  for (const root of roots.slice(3)) {
    const alias = join(root, 'legacy-router');
    symlinkSync(install, alias);
    owned.push(alias);
  }
  const unrelated = f.occupied('gstack-lookalike', roots[0], 'unrelated');
  const synced = f.occupied('synced', roots[0], 'synced');
  mkdirSync(join(f.home, '.gstack/history'), { recursive: true });
  writeFileSync(join(f.home, '.gstack/history/keep'), 'analytics, learnings and brain sync stay');
  const settings = join(f.home, '.claude/settings.json');
  const hooks = {
    SessionStart: [{ hooks: [{ type: 'command', command: `"${install}/bin/gstack-session-update"` }], _gstack_source: 'session' }],
    PreToolUse: [{ matcher: 'AskUserQuestion|mcp__.*__AskUserQuestion', hooks: [
      { type: 'command', command: `"${install}/hosts/claude/hooks/question-preference-hook"`, timeout: 5 },
      { type: 'command', command: '/usr/bin/true', timeout: 2 },
    ], extra: 'preserve group metadata' }],
    PostToolUse: [{ hooks: [{ type: 'command', command: `"${install}/hosts/claude/hooks/question-log-hook"` }] }],
    Stop: [{ hooks: [{ type: 'command', command: `"${install}/hosts/claude/hooks/timeline-stop-hook"` }] },
      { hooks: [{ type: 'command', command: '/usr/bin/true' }], custom: true }],
  };
  const settingsObject = { permissions: { allow: ['Read'] }, userSetting: [1, 2], hooks };
  writeFileSync(settings, JSON.stringify(settingsObject, null, 4).replace(/\n/g, '\r\n') + '\r\n');
  chmodSync(settings, 0o640);
  const script = join(f.home, '.gbrain/will-gstack-pull.sh');
  mkdirSync(join(script, '..'), { recursive: true });
  writeFileSync(script, '#!/bin/bash\n[ -e "$HOME/.gbrain/will-gstack-pull-disabled" ] && exit 0\nexit 1\n');
  const agent = join(f.home, 'Library/LaunchAgents/com.gbrain.will-gstack-pull.plist');
  mkdirSync(join(agent, '..'), { recursive: true });
  writeFileSync(agent, `<?xml version="1.0"?><plist version="1.0"><dict><key>Label</key><string>com.gbrain.will-gstack-pull</string><key>ProgramArguments</key><array><string>${script}</string></array></dict></plist>`);
  const disable = join(f.home, '.gbrain/will-gstack-pull-disabled');
  const preserved = () => [unrelated, synced, join(f.home, '.gstack'), script, agent].map(p => contents(p));
  const providerState = () => [roots.map(p => contents(p)), contents(settings), preserved()];
  return { ...f, roots, install, owned, settings, settingsObject, disable, preserved, providerState };
}

describe('complete GStack retirement (isolated real-layout fixtures)', () => {

  for (const updater of ['gstack-session-update', 'gstack-ff-update']) it(`lists and blocks a running ${updater} before checkpointing`, () => {
    const f = retirementFixture();
    expect(f.command(['setup']).status).toBe(0);
    writeFileSync(join(f.dir, 'bin/pgrep'), `#!/bin/sh\n[ "$1" = -fl ] && [ "$2" = 'gstack-session-update|gstack-ff-update' ] || exit 2\nprintf '%s\\n' '123 ${updater}'\n`);
    const before = f.providerState();
    const install = readFileSync(join(f.state, 'install.json'));
    const plan = f.command(['retire-gstack']);
    expect(plan.status).toBe(0);
    expect(JSON.parse(plan.stdout).updater_processes).toEqual([`123 ${updater}`]);
    const p = f.command(['retire-gstack', '--apply']);
    expect(p.status).toBe(1);
    expect(p.stderr).toContain(`RETIREMENT_BLOCKED: GStack background updater is running (123 ${updater}); wait for it to finish, then rerun; nothing was retired`);
    expect(p.stdout).not.toContain('BACKUP');
    expect(existsSync(join(f.state, 'backups/cutovers'))).toBe(false);
    expect(f.providerState()).toEqual(before);
    expect(readFileSync(join(f.state, 'install.json'))).toEqual(install);
  });

  for (const problem of ['exit 2', 'missing executable']) it(`warns without crashing when the updater check has ${problem}`, () => {
    const f = retirementFixture();
    expect(f.command(['setup']).status).toBe(0);
    if (problem === 'exit 2') writeFileSync(join(f.dir, 'bin/pgrep'), '#!/bin/sh\necho unexpected pgrep failure >&2\nexit 2\n');
    const result = problem === 'exit 2' ? f.command(['retire-gstack']) : injected(f, `original=m.subprocess.run
def missing(command,**kwargs):
 if command[0]=='pgrep': raise FileNotFoundError('injected missing pgrep')
 return original(command,**kwargs)
m.subprocess.run=missing
sys.argv=[sys.argv[1],'retire-gstack']
m.main()
`);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain('WARNING cannot check GStack background updaters:');
    expect(JSON.parse(result.stdout).updater_processes).toEqual([]);
    if (problem === 'exit 2') expect(f.command(['retire-gstack', '--apply']).status).toBe(0);
  });

  for (const failure of ['OSError', 'KeyboardInterrupt']) it(`cleans partial checkpoint copies on ${failure} without changing targets`, () => {
    const f = retirementFixture();
    expect(f.command(['setup']).status).toBe(0);
    const before = f.providerState();
    const p = injected(f, `def fail(source,destination,**kwargs):
 destination.mkdir()
 (destination/'partial').write_text('interrupted copy')
 raise ${failure}('injected copy failure')
m.shutil.copytree=fail
sys.argv=[sys.argv[1],'retire-gstack','--apply']
m.main()
`);
    expect(p.status).not.toBe(0);
    expect(p.stderr).toContain('injected copy failure');
    expect(p.stdout).not.toContain('BACKUP');
    expect(readdirSync(join(f.state, 'backups/cutovers'))).toEqual([]);
    expect(f.providerState()).toEqual(before);
    expect(f.command(['retire-gstack', '--apply']).status).toBe(0);
  });

  it('atomically restores regular files without an absent settings window', () => {
    const f = retirementFixture();
    expect(f.command(['setup']).status).toBe(0);
    const original = contents(f.settings);
    const result = f.command(['retire-gstack', '--apply']);
    expect(result.status).toBe(0);
    const p = injected(f, `original=m.os.replace
settings=m.Path(sys.argv[3])
def replace(source,destination):
 if destination==settings:
  assert settings.is_file(), 'settings disappeared before replacement'
  print('SETTINGS_ATOMIC_REPLACE')
 return original(source,destination)
m.os.replace=replace
original_unlink=m.Path.unlink
def unlink(path,*args,**kwargs):
 assert path!=settings, 'settings unlinked during rollback'
 return original_unlink(path,*args,**kwargs)
m.Path.unlink=unlink
m.rollback(sys.argv[2])
`, f.backup(result.stdout), f.settings);
    expect(p.status).toBe(0);
    expect(p.stdout).toContain('SETTINGS_ATOMIC_REPLACE');
    expect(contents(f.settings)).toEqual(original);
  });
  it('plans exactly evidenced registrations and hooks without creating state or changing anything', () => {
    const f = retirementFixture();
    const before = contents(f.home);
    const p = f.command(['retire-gstack']);
    expect(p.status).toBe(0);
    const plan = JSON.parse(p.stdout);
    expect(plan.registrations.map((r: any) => r.path).sort()).toEqual(f.owned.sort());
    expect(plan.hooks).toHaveLength(4);
    expect(plan.errors).toEqual([]);
    expect(plan.ambiguous.map((r: any) => r.path)).toEqual([join(f.roots[0], 'gstack-lookalike')]);
    expect(contents(f.home)).toEqual(before);
  });

  it('treats evidenced legacy collisions as information until retirement, then restores all original objects exactly', () => {
    const f = retirementFixture();
    const setup = f.command(['setup']);
    expect(setup.status).toBe(0);
    expect(setup.stderr).toContain('INFO GSTACK_COLLISION ship:');
    expect(f.command(['doctor']).stdout).toContain('DOCTOR_OK');
    const before = f.providerState();
    const installBytes = readFileSync(join(f.state, 'install.json'));
    const originalInodes = f.owned.map(p => lstatSync(p).ino);
    const p = f.command(['retire-gstack', '--apply']);
    expect(p.stderr).not.toContain('FAIL ');
    expect(p.status).toBe(0);
    expect(p.stdout).toContain('GSTACK_RETIRED');
    const backup = f.backup(p.stdout);
    const receipt = f.json(join(backup, 'rollback.json'));
    expect(receipt.operation).toBe('retire-gstack');
    for (const original of f.owned) {
      const item = receipt.entries.find((r: any) => r.path === original);
      expect(lstatSync(item.moved).ino).toBe(originalInodes[f.owned.indexOf(original)]);
      expect(contents(item.moved)).toEqual(contents(item.backup));
    }
    for (const root of f.roots.slice(0, 3)) expect(readlinkSync(join(root, 'ship'))).toBe(join(f.repo, 'skills/ship'));
    for (const p of f.owned.filter(p => p !== join(f.roots[0], 'ship'))) expect(existsSync(p)).toBe(false);
    const settings = f.json(f.settings);
    expect(settings.permissions).toEqual(f.settingsObject.permissions);
    expect(settings.userSetting).toEqual(f.settingsObject.userSetting);
    expect(settings.hooks.PreToolUse).toEqual([{ ...f.settingsObject.hooks.PreToolUse[0], hooks: [{ type: 'command', command: '/usr/bin/true', timeout: 2 }] }]);
    expect(settings.hooks.Stop).toEqual([f.settingsObject.hooks.Stop[1]]);
    expect(existsSync(f.disable)).toBe(true);
    expect(f.preserved()).toEqual(before[2]);
    expect(f.command(['doctor']).status).toBe(0);
    const after = contents(f.home);
    const repeated = f.command(['retire-gstack', '--apply']);
    expect(repeated.status).toBe(0);
    expect(repeated.stdout).toContain('GSTACK_ALREADY_RETIRED');
    expect(contents(f.home)).toEqual(after);
    expect(f.command(['rollback', backup.split('/').at(-1)!]).status).toBe(0);
    expect(f.providerState()).toEqual(before);
    expect(f.owned.map(p => lstatSync(p).ino)).toEqual(originalInodes);
    expect(readFileSync(join(f.state, 'install.json'))).toEqual(installBytes);
    expect(existsSync(f.disable)).toBe(false);
    expect(f.command(['rollback', backup]).status).toBe(0);
  });

  it('preserves a disable marker that existed before retirement and rollback', () => {
    const f = retirementFixture();
    writeFileSync(f.disable, 'disabled deliberately before migration\n');
    chmodSync(f.disable, 0o640);
    const old = contents(f.disable);
    expect(f.command(['setup']).status).toBe(0);
    const p = f.command(['retire-gstack', '--apply']);
    expect(p.status).toBe(0);
    expect(contents(f.disable)).toEqual(old);
    expect(f.command(['rollback', f.backup(p.stdout)]).status).toBe(0);
    expect(contents(f.disable)).toEqual(old);
  });

  for (const problem of ['missing setup', 'broken owned link', 'foreign collision', 'ambiguous hook', 'invalid settings', 'unverified job']) {
    it(`refuses ${problem} before any retirement changes`, () => {
      const f = retirementFixture();
      if (problem !== 'missing setup') expect(f.command(['setup']).status).toBe(0);
      if (problem === 'broken owned link') rmSync(join(f.roots[0], 'tdd'));
      if (problem === 'foreign collision') f.occupied('foreign-tdd', f.roots[0], 'tdd');
      if (problem === 'ambiguous hook') {
        const data = f.json(f.settings);
        data.hooks.Stop.push({ hooks: [{ type: 'command', command: `/bin/sh -c '"${f.install}/bin/gstack-session-update"'` }] });
        writeFileSync(f.settings, JSON.stringify(data));
      }
      if (problem === 'invalid settings') writeFileSync(f.settings, '{invalid');
      if (problem === 'unverified job') writeFileSync(join(f.home, '.gbrain/will-gstack-pull.sh'), '#!/bin/bash\nexit 0\n');
      const before = contents(f.home);
      const result = f.command(['retire-gstack', '--apply']);
      expect(result.status).toBe(1);
      expect(contents(f.home)).toEqual(before);
    });
  }

  for (const regression of ['registration', 'broken alias', 'hook', 'pull job']) {
    it(`names a returning ${regression} as a post-retirement doctor failure`, () => {
      const f = retirementFixture();
      expect(f.command(['setup']).status).toBe(0);
      expect(f.command(['retire-gstack', '--apply']).status).toBe(0);
      if (regression === 'registration') {
        const p = f.occupied('regenerated', f.roots[0], 'regenerated');
        writeFileSync(join(p, '.gstack-owned'), 'rendered again');
      }
      if (regression === 'broken alias') symlinkSync(join(f.install, '.agents/skills/gstack-ship'), join(f.roots[1], 'gstack-returned'));
      if (regression === 'hook') {
        const data = f.json(f.settings);
        data.hooks.SessionStart = f.settingsObject.hooks.SessionStart;
        writeFileSync(f.settings, JSON.stringify(data));
      }
      if (regression === 'pull job') rmSync(f.disable);
      const result = f.command(['doctor']);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(regression === 'hook' ? 'GSTACK_HOOK_REMAINING' : regression === 'pull job' ? 'GSTACK_PULL_JOB_ENABLED' : 'GSTACK_REGISTRATION_REMAINING');
    });
  }

  for (const stage of ['move', 'settings', 'relink']) it(`rolls back an interruption during ${stage} without losing original metadata`, () => {
    const f = retirementFixture();
    expect(f.command(['setup']).status).toBe(0);
    const before = f.providerState();
    const injection = stage === 'move'
      ? "original=m.os.rename\ncount=0\ndef fail(*args):\n global count\n count+=1\n if count==3: raise OSError('injected move interruption')\n return original(*args)\nm.os.rename=fail\n"
      : `original=m.apply\ndef fail(path,desired):\n original(path,desired)\n if path.name=='${stage === 'settings' ? 'settings.json' : 'ship'}': raise OSError('injected ${stage} interruption')\nm.apply=fail\n`;
    const code = "import importlib.util,sys\ns=importlib.util.spec_from_file_location('install',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\n" + injection + "sys.argv=[sys.argv[1],'retire-gstack','--apply']\nm.main()\n";
    const p = spawnSync('python3', ['-c', code, join(f.repo, 'scripts/wstack-setup.py')], { env: f.env, encoding: 'utf8' });
    expect(p.status).toBe(1);
    const backup = f.backup(p.stdout);
    expect(f.json(join(backup, 'rollback.json')).status).toBe('incomplete');
    expect(f.command(['retire-gstack', '--apply']).status).toBe(1);
    expect(f.command(['rollback', backup]).status).toBe(0);
    expect(f.providerState()).toEqual(before);
    expect(existsSync(f.disable)).toBe(false);
  });

  it('recovers a process death after a write whose completion was not checkpointed', () => {
    const f = retirementFixture();
    expect(f.command(['setup']).status).toBe(0);
    const before = f.providerState();
    const code = "import importlib.util,sys\ns=importlib.util.spec_from_file_location('install',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\noriginal=m.apply\ndef die(path,desired):\n original(path,desired)\n if path.name=='settings.json': m.os._exit(23)\nm.apply=die\nsys.argv=[sys.argv[1],'retire-gstack','--apply']\nm.main()\n";
    const p = spawnSync('python3', ['-c', code, join(f.repo, 'scripts/wstack-setup.py')], { env: f.env, encoding: 'utf8' });
    expect(p.status).toBe(23);
    const backup = f.backup(p.stdout);
    const receipt = f.json(join(backup, 'rollback.json'));
    expect(receipt.status).toBe('applying');
    expect(receipt.entries.find((entry: any) => entry.path === f.settings).mutation).toBe('applying');
    expect(f.command(['rollback', backup]).status).toBe(0);
    expect(f.providerState()).toEqual(before);
    expect(f.command(['retire-gstack', '--apply']).status).toBe(0);
  });

  it('aborts a pre-mutation outside edit without blocking a fresh retirement', () => {
    const f = retirementFixture();
    expect(f.command(['setup']).status).toBe(0);
    const before = f.providerState();
    const code = "import importlib.util,sys\ns=importlib.util.spec_from_file_location('install',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\noriginal=m.checkpoint\ndef changed(*args,**kwargs):\n result=original(*args,**kwargs)\n path=m.Path(result[1]['entries'][0]['path'])/'SKILL.md'\n path.write_bytes(path.read_bytes()+b'\\nexternal edit\\n')\n return result\nm.checkpoint=changed\nsys.argv=[sys.argv[1],'retire-gstack','--apply']\nm.main()\n";
    const p = spawnSync('python3', ['-c', code, join(f.repo, 'scripts/wstack-setup.py')], { env: f.env, encoding: 'utf8' });
    expect(p.status).toBe(1);
    expect(p.stderr).toContain('RETIREMENT_ABORTED');
    const backup = f.backup(p.stdout);
    const receipt = f.json(join(backup, 'rollback.json'));
    expect(receipt.status).toBe('aborted');
    expect(receipt.entries.every((entry: any) => entry.mutation === 'pending')).toBe(true);
    expect(f.providerState()[1]).toEqual(before[1]);
    const edited = readFileSync(join(receipt.entries[0].path, 'SKILL.md'));
    // No rollback or receipt hand edit is needed before a fresh attempt.
    const retry = f.command(['retire-gstack', '--apply']);
    expect(retry.status).toBe(0);
    expect(f.command(['rollback', f.backup(retry.stdout)]).status).toBe(0);
    expect(readFileSync(join(receipt.entries[0].path, 'SKILL.md'))).toEqual(edited);
    expect(f.command(['rollback', backup]).status).toBe(0);
    expect(readFileSync(join(receipt.entries[0].path, 'SKILL.md'))).toEqual(edited);
  });

  it('rolls back moved registrations while preserving an unapplied outside settings edit', () => {
    const f = retirementFixture();
    expect(f.command(['setup']).status).toBe(0);
    const before = f.providerState();
    const installBytes = readFileSync(join(f.state, 'install.json'));
    const settingsBytes = Buffer.concat([readFileSync(f.settings), Buffer.from(' ')]);
    const code = "import importlib.util,sys\ns=importlib.util.spec_from_file_location('install',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\noriginal=m.os.rename\nchanged=False\ndef rename(*args):\n global changed\n original(*args)\n if not changed:\n  changed=True\n  path=m.Path(sys.argv[2])\n  path.write_bytes(path.read_bytes()+b' ')\nm.os.rename=rename\nm.retire_gstack(m.install_source(),m.catalog())\n";
    const p = spawnSync('python3', ['-c', code, join(f.repo, 'scripts/wstack-setup.py'), f.settings], { env: f.env, encoding: 'utf8' });
    expect(p.status).toBe(1);
    const backup = f.backup(p.stdout);
    expect(f.json(join(backup, 'rollback.json')).status).toBe('incomplete');
    expect(readFileSync(f.settings)).toEqual(settingsBytes);
    expect(f.command(['rollback', backup]).status).toBe(0);
    const restored = f.providerState();
    expect(restored[0]).toEqual(before[0]);
    expect(restored[2]).toEqual(before[2]);
    expect(readFileSync(f.settings)).toEqual(settingsBytes);
    expect(readFileSync(join(f.state, 'install.json'))).toEqual(installBytes);
    expect(f.command(['retire-gstack', '--apply']).status).toBe(0);
  });

  it('refuses rollback after later settings edits before restoring any registrations', () => {
    const f = retirementFixture();
    expect(f.command(['setup']).status).toBe(0);
    const p = f.command(['retire-gstack', '--apply']);
    expect(p.status).toBe(0);
    writeFileSync(f.settings, readFileSync(f.settings, 'utf8') + ' ');
    const before = f.providerState();
    expect(f.command(['rollback', f.backup(p.stdout)]).status).toBe(1);
    expect(f.providerState()).toEqual(before);
  });

  for (const change of ['new path', 'changed target']) it(`reports a ${change} catalog change during relink with the supported rollback handle`, () => {
    const f = retirementFixture();
    expect(f.command(['setup']).status).toBe(0);
    const before = f.providerState();
    const mutation = change === 'new path'
      ? " skill=m.ROOT/'skills/late'\n skill.mkdir()\n (skill/'SKILL.md').write_text('---\\nname: late\\n---\\n')\n data['skills'].append({'name':'late','path':'late/SKILL.md'})\n"
      : " m.shutil.copytree(m.ROOT/'skills/ship',m.ROOT/'skills/ship2')\n next(entry for entry in data['skills'] if entry['name']=='ship')['path']='ship2/SKILL.md'\n";
    const code = "import importlib.util,sys,json\ns=importlib.util.spec_from_file_location('install',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\noriginal=m.link\ndef changed(args,apply_change=None):\n manifest=m.ROOT/'skills/manifest.json'\n data=json.loads(manifest.read_text())\n" + mutation + " manifest.write_text(json.dumps(data))\n return original(args,apply_change=apply_change)\nm.link=changed\nsys.argv=[sys.argv[1],'retire-gstack','--apply']\nm.main()\n";
    const p = spawnSync('python3', ['-c', code, join(f.repo, 'scripts/wstack-setup.py')], { env: f.env, encoding: 'utf8' });
    expect(p.status).toBe(1);
    const backup = f.backup(p.stdout);
    expect(f.json(join(backup, 'rollback.json')).status).toBe('incomplete');
    expect(f.command(['rollback', backup]).status).toBe(0);
    expect(p.stderr).toContain('RETIREMENT_INCOMPLETE: Registration roots changed during retirement; rollback before retrying');
    expect(f.providerState()).toEqual(before);
  });
});

describe('wstack setup, doctor and explicit cutover (isolated user state)', () => {
  it('creates defaults, registration metadata, thin references, and passes doctor without enabling updates', () => {
    const f = fixture();
    mkdirSync(join(f.home, '.grok'));
    mkdirSync(join(f.home, '.hermes'));
    mkdirSync(join(f.home, '.gemini/antigravity-cli'), { recursive: true });
    mkdirSync(join(f.home, '.gbrain'));
    writeFileSync(join(f.home, '.gbrain/config.json'), JSON.stringify({ mcp: { skills_dir: '/existing/skills', publish_skills: true }, api_key: 'do-not-copy' }));
    const p = f.command(['setup']);
    expect(p.stderr).toBe('');
    expect(p.status).toBe(0);
    expect(p.stdout).toContain('DOCTOR_OK');
    expect(f.json(join(f.state, 'config.json'))).toEqual({ schema_version: 1, model_roles: {} });
    for (const dir of ['projects', 'tmp', 'cache', 'logs']) expect(existsSync(join(f.state, dir))).toBe(true);
    expect(existsSync(join(f.state, '.git'))).toBe(false);
    const install = f.json(join(f.state, 'install.json'));
    expect(install.source).toMatchObject({ path: f.repo, default_branch: 'main', revision: f.original });
    expect(install.catalog.skills).toEqual(['ship', 'tdd', 'wstack']);
    expect(install.updater_state_dir).toBe(join(f.repo, '.git/skillpack-update'));
    expect(install.gbrain).toMatchObject({ skills_dir: '/existing/skills', publish_skills: true, delivery_verified: false });
    expect(JSON.stringify(install)).not.toContain('do-not-copy');
    expect(install.unsupported_instruction_bindings.join(' ')).toContain('muse');
    expect(existsSync(join(f.repo, '.git/skillpack-update/state.json'))).toBe(false);
    expect(install.targets).toEqual(['.claude/skills', '.codex/skills', '.gemini/antigravity-cli/skills'].map(path => join(f.home, path)));
    expect(install.instruction_providers).toEqual(['claude', 'codex']);
    for (const rel of ['.claude/CLAUDE.md', '.codex/AGENTS.md']) {
      const text = readFileSync(join(f.home, rel), 'utf8');
      expect(text).toContain(`${f.repo}/skills/wstack/SKILL.md`);
      expect(text).toContain(f.original);
      expect(text).not.toContain('# Common policy');
    }
    for (const rel of ['.grok/skills', '.hermes/skills', '.grok/rules/wstack.md', '.hermes/SOUL.md']) expect(existsSync(join(f.home, rel))).toBe(false);
    for (const provider of ['grok', 'hermes']) {
      const binding = install.host_bindings.find((binding: any) => binding.provider === provider);
      expect(binding.skill_roots).toContain(join(f.home, `.${provider}/skills`));
      expect(binding.instruction_surfaces).toEqual([]);
    }
    expect(f.command(['doctor']).status).toBe(0);
  });

  it('ordinary relinks leave Grok and Hermes native homes untouched', () => {
    const f = fixture();
    for (const provider of ['grok', 'hermes']) mkdirSync(join(f.home, `.${provider}/skills`), { recursive: true });
    const before = ['grok', 'hermes'].map(provider => contents(join(f.home, `.${provider}`)));
    expect(f.link().status).toBe(0);
    expect(['grok', 'hermes'].map(provider => contents(join(f.home, `.${provider}`)))).toEqual(before);
  });

  it('preserves foreign names outside the catalog syntax while linking and checking owned skills', () => {
    const f = fixture();
    const foreign = f.occupied('_gstack-command', join(f.home, '.claude/skills'), '_gstack-command');
    const before = contents(foreign);
    expect(f.link().status).toBe(0);
    expect(f.command(['setup']).status).toBe(0);
    expect(f.command(['doctor']).status).toBe(0);
    expect(contents(foreign)).toEqual(before);
    expect(readlinkSync(join(f.home, '.claude/skills/ship'))).toBe(join(f.repo, 'skills/ship'));
  });

  for (const kind of ['broken link', 'non-UTF8']) it(`reports an unreadable foreign skill (${kind}) without blocking owned links`, () => {
    const f = fixture();
    const foreign = f.occupied('unrelated');
    const skill = join(foreign, 'SKILL.md');
    if (kind === 'broken link') {
      rmSync(skill);
      symlinkSync('missing-skill', skill);
    } else writeFileSync(skill, Buffer.from([0xff]));
    const before = contents(foreign);
    const result = f.link();
    expect(result.status).toBe(0);
    if (kind === 'broken link') expect(result.stderr).toContain('WARNING unreadable foreign skill');
    expect(readlinkSync(join(f.home, '.claude/skills/ship'))).toBe(join(f.repo, 'skills/ship'));
    expect(contents(foreign)).toEqual(before);
  });

  it('detects foreign effective-name collisions despite invalid UTF-8 and can explicitly replace them', () => {
    const f = fixture();
    const foreign = f.occupied('my-ship');
    const skill = join(foreign, 'SKILL.md');
    writeFileSync(skill, Buffer.concat([readFileSync(skill), Buffer.from([0xe9])]));
    expect(f.link().status).toBe(3);
    expect(f.command(['setup']).status).toBe(1);
    expect(f.command(['doctor']).status).toBe(1);
    expect(f.command(['cutover', '--replace', foreign]).status).toBe(0);
    expect(f.command(['doctor']).status).toBe(0);
  });

  it('keeps owned catalog decoding strict when foreign scans accept replacement characters', () => {
    const f = fixture();
    const skill = join(f.repo, 'skills/ship/SKILL.md');
    writeFileSync(skill, Buffer.concat([readFileSync(skill), Buffer.from([0xe9])]));
    expect(f.link().status).toBe(1);
  });

  it('refuses target-only isolation before state-writing commands can touch the real home', () => {
    const f = fixture();
    const env: Record<string, string | undefined> = { ...f.env, SKILLPACK_TARGETS: JSON.stringify(join(f.dir, 'custom targets')) };
    delete env.WSTACK_HOME;
    // Stand in for the account home without allowing any test write to the real account.
    const code = "import importlib.util,sys,os,types\n" +
      "s=importlib.util.spec_from_file_location('install',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\n" +
      "m.pwd.getpwuid=lambda uid:types.SimpleNamespace(pw_dir=os.environ['HOME'])\n" +
      "sys.argv=sys.argv[1:]\n" +
      "try: sys.exit(m.main())\nexcept m.InstallError as error: print(str(error),file=sys.stderr);sys.exit(1)\n";
    for (const args of [['setup'], ['cutover'], ['instructions', 'write'], ['instructions', 'remove'], ['rollback', join(f.dir, 'missing-backup')]]) {
      const result = spawnSync('python3', ['-c', code, join(f.repo, 'scripts/wstack-setup.py'), ...args], { cwd: f.dir, env, encoding: 'utf8' });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('SKILLPACK_TARGETS changes registration targets only');
      expect(existsSync(f.state)).toBe(false);
      expect(existsSync(join(f.dir, 'custom targets'))).toBe(false);
      expect(existsSync(join(f.home, '.claude'))).toBe(false);
    }
  });

  for (const provider of ['grok', 'hermes', 'agents']) it(`still detects foreign effective names in the inspection-only ${provider} root`, () => {
    const f = fixture();
    const registration = f.occupied('foreign-alias', join(f.home, `.${provider}/skills`));
    const before = contents(registration);
    const result = f.link();
    expect(result.status).toBe(3);
    expect(result.stderr).toContain(`COLLISION ship: ${registration}`);
    expect(contents(registration)).toEqual(before);
    expect(existsSync(join(f.home, '.claude/skills/ship'))).toBe(false);
  });

  it('registers native Grok and Hermes targets when explicitly selected', () => {
    const f = fixture();
    const paths = ['grok', 'hermes'].map(provider => join(f.home, `.${provider}/skills`));
    const overrides = { SKILLPACK_TARGETS: paths.map(path => JSON.stringify(path)).join(' ') };
    expect(f.command(['setup'], overrides).status).toBe(0);
    for (const path of paths) expect(readlinkSync(join(path, 'ship'))).toBe(join(f.repo, 'skills/ship'));
    expect(f.json(join(f.state, 'install.json')).targets).toEqual(paths);
    expect(f.command(['doctor'], overrides).status).toBe(0);
    expect(existsSync(join(f.home, '.claude'))).toBe(false);
  });

  it('leaves only registrations in provider roots and creates no state just for relink locks', () => {
    const f = fixture();
    const target = join(f.home, '.claude/skills');
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, 'user-file'), 'preserved');
    for (let run = 0; run < 2; run++) {
      expect(f.link().status).toBe(0);
      expect(readdirSync(target).sort()).toEqual(['ship', 'tdd', 'user-file', 'wstack']);
      expect(readdirSync(join(f.home, '.codex/skills')).sort()).toEqual(['ship', 'tdd', 'wstack']);
      expect(existsSync(f.state)).toBe(false);
    }
    expect(f.link(['--unlink']).status).toBe(0);
    expect(readdirSync(target)).toEqual(['user-file']);
  });

  it('serializes different clones, state homes and temp roots on the same resolved target lock', async () => {
    const f = fixture();
    const second = join(f.dir, 'another-clone');
    f.git(f.dir, 'clone', f.repo, second);
    const target = join(f.dir, 'registrations'), alias = join(f.dir, 'alias');
    mkdirSync(target);
    symlinkSync(target, alias);
    const machineTemp = join(f.dir, 'machine-temp');
    mkdirSync(machineTemp);
    const sandboxTemp = join(f.dir, 'sandbox-temp');
    mkdirSync(sandboxTemp);
    const load = "import importlib.util,sys\ns=importlib.util.spec_from_file_location('install',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\n";
    const holder = spawn('python3', ['-u', '-c', load + "with m.target_locks():\n print('locked',flush=True)\n sys.stdin.read()\n", join(f.repo, 'scripts/wstack-setup.py')],
      { env: { ...f.env, TMPDIR: machineTemp, SKILLPACK_TARGETS: JSON.stringify(target) } });
    try {
      await new Promise<void>((done, fail) => {
        const timer = setTimeout(() => fail(new Error('Writer did not acquire its lock')), 2000);
        holder.stdout.once('data', () => { clearTimeout(timer); done(); });
        holder.once('error', error => { clearTimeout(timer); fail(error); });
        holder.once('exit', code => { clearTimeout(timer); fail(new Error(`Writer exited early: ${code}`)); });
      });
      const probe = spawnSync('python3', ['-c', load + "flock=m.fcntl.flock\nm.fcntl.flock=lambda stream,mode:flock(stream,mode|m.fcntl.LOCK_NB)\ntry:\n with m.target_locks(): print('unserialized')\nexcept BlockingIOError: print('blocked')\n", join(second, 'scripts/wstack-setup.py')],
        { env: { ...f.env, TMPDIR: sandboxTemp, WSTACK_HOME: join(f.dir, 'different-state'), SKILLPACK_TARGETS: JSON.stringify(alias) }, encoding: 'utf8' });
      expect(probe.stderr).toBe('');
      expect(probe.status).toBe(0);
      expect(probe.stdout.trim()).toBe('blocked');
      expect(readdirSync(target)).toEqual([]);
    } finally {
      const exited = new Promise<void>(done => holder.once('exit', () => done()));
      holder.stdin.end();
      await exited;
    }
  });

  it('cleans temporary registration symlinks if atomic replacement fails', () => {
    const f = fixture();
    const target = join(f.dir, 'registration-target');
    const program = "import importlib.util,sys\ns=importlib.util.spec_from_file_location('install',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\ndef fail(*args): raise OSError('injected rename failure')\nm.os.replace=fail\ntry: m.apply(m.Path(sys.argv[2])/'ship',{'kind':'symlink','target':'missing'})\nexcept OSError: pass\n";
    const result = spawnSync('python3', ['-c', program, join(f.repo, 'scripts/wstack-setup.py'), target], { env: f.env, encoding: 'utf8' });
    expect(result.status).toBe(0);
    expect(readdirSync(target)).toEqual([]);
  });

  for (const kind of ['mode', 'owner', 'symlink']) it(`refuses an unsafe shared lock directory (${kind}) before taking target locks`, () => {
    const f = fixture();
    const scratch = join(f.dir, 'lock-root');
    mkdirSync(scratch);
    const code = "import importlib.util,sys,os\nfrom pathlib import Path\n" +
      "s=importlib.util.spec_from_file_location('install',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\n" +
      "root=Path(sys.argv[2]);kind=sys.argv[3];uid=os.getuid()\n" +
      "if kind=='owner': m.os.getuid=lambda:uid+1\n" +
      "directory=root/('wstack-link-locks-'+str(m.os.getuid()))\n" +
      "if kind=='symlink':\n outside=root/'outside';outside.mkdir();directory.symlink_to(outside,target_is_directory=True)\n" +
      "else:\n directory.mkdir();directory.chmod(0o755 if kind=='mode' else 0o700)\n" +
      "m.Path=lambda value:root if str(value)=='/tmp' else Path(value)\n" +
      "try:\n with m.target_locks(): pass\nexcept m.InstallError as error: print(str(error),file=sys.stderr);sys.exit(1)\n";
    const result = spawnSync('python3', ['-c', code, join(f.repo, 'scripts/wstack-setup.py'), scratch, kind],
      { env: { ...f.env, SKILLPACK_TARGETS: JSON.stringify(join(f.dir, 'target')) }, encoding: 'utf8' });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Unsafe registration lock directory');
  });

  it('refuses a symlink lock without creating its destination', () => {
    const f = fixture();
    const path = join(f.dir, 'foreign.lock'), destination = join(f.dir, 'unintended-file');
    symlinkSync(destination, path);
    const code = "import importlib.util,sys\nfrom pathlib import Path\n" +
      "s=importlib.util.spec_from_file_location('install',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\n" +
      "try:\n with m.lock(Path(sys.argv[2])): pass\nexcept OSError: sys.exit(1)\n";
    const result = spawnSync('python3', ['-c', code, join(f.repo, 'scripts/wstack-setup.py'), path], { env: f.env });
    expect(result.status).toBe(1);
    expect(existsSync(destination)).toBe(false);
  });

  for (const command of ['setup', 'instructions']) for (const provider of ['grok', 'hermes']) {
    it(`opts in to ${provider} instructions through ${command} and retains that choice for setup and relink`, () => {
      const f = fixture();
      mkdirSync(join(f.home, '.grok'));
      mkdirSync(join(f.home, '.hermes'));
      expect(f.command(['setup']).status).toBe(0);
      const paths = { grok: join(f.home, '.grok/rules/wstack.md'), hermes: join(f.home, '.hermes/SOUL.md') };
      const args = command === 'setup' ? ['setup'] : ['instructions', 'write'];
      const result = f.command([...args, '--enable-instructions', provider]);
      expect(result.stderr).toBe('');
      expect(result.status).toBe(0);
      expect(readFileSync(paths[provider], 'utf8')).toContain('<!-- wstack:begin -->');
      expect(existsSync(paths[provider === 'grok' ? 'hermes' : 'grok'])).toBe(false);
      const install = f.json(join(f.state, 'install.json'));
      expect(install.instruction_providers).toEqual(['claude', 'codex', provider]);
      expect(install.host_bindings.find((binding: any) => binding.provider === provider).instruction_surfaces).toEqual([paths[provider]]);
      expect(f.command(['doctor']).status).toBe(0);
      writeFileSync(join(f.repo, 'revision.txt'), 'new revision');
      const revision = f.commit();
      expect(f.link().status).toBe(0);
      expect(readFileSync(paths[provider], 'utf8')).toContain(revision);
      expect(f.command(['setup']).status).toBe(0);
      expect(f.json(join(f.state, 'install.json')).instruction_providers).toEqual(['claude', 'codex', provider]);
      rmSync(paths[provider]);
      const doctor = f.command(['doctor']);
      expect(doctor.status).toBe(1);
      expect(doctor.stderr).toContain(`managed instruction reference missing or stale: ${paths[provider]}`);
    });
  }

  it('ignores disabled instruction surfaces in setup, instruction updates and doctor', () => {
    const f = fixture();
    const paths = ['.grok/rules/wstack.md', '.hermes/SOUL.md'].map(path => join(f.home, path));
    const content = 'user content\r\n<!-- wstack:begin -->\nwithout an end marker';
    for (const path of paths) { mkdirSync(join(path, '..'), { recursive: true }); writeFileSync(path, content); }
    expect(f.command(['setup']).status).toBe(0);
    expect(f.command(['instructions', 'write']).status).toBe(0);
    expect(f.command(['doctor']).status).toBe(0);
    for (const path of paths) expect(readFileSync(path, 'utf8')).toBe(content);
  });

  it('accepts repeated instruction opt-ins and removes those blocks without disturbing user text', () => {
    const f = fixture();
    const path = join(f.home, '.hermes/SOUL.md');
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, 'Hermes persona\r\n');
    expect(f.command(['setup', '--enable-instructions', 'grok', '--enable-instructions', 'hermes']).status).toBe(0);
    expect(f.json(join(f.state, 'install.json')).instruction_providers).toEqual(['claude', 'codex', 'grok', 'hermes']);
    expect(f.command(['instructions', 'remove']).status).toBe(0);
    expect(readFileSync(path, 'utf8')).toBe('Hermes persona\r\n');
    expect(existsSync(join(f.home, '.grok/rules/wstack.md'))).toBe(false);
  });

  it('reruns preserve deliberate preferences, unknown config/history and updater consent while repairing broken owned links', () => {
    const f = fixture();
    expect(f.command(['setup']).status).toBe(0);
    const config = { schema_version: 5, model_roles: { reviewer: 'chosen' }, future: { keep: true } };
    writeFileSync(join(f.state, 'config.json'), JSON.stringify(config));
    writeFileSync(join(f.state, 'preferences.md'), 'user adopted preference\n');
    writeFileSync(join(f.state, 'projects/history.txt'), 'old task evidence');
    const log = readFileSync(join(f.state, 'logs/setup.log'), 'utf8');
    const consent = '{"mode":"off","snooze_until":2000000000,"snooze_count":2,"pending":{}}\n';
    mkdirSync(join(f.repo, '.git/skillpack-update'));
    writeFileSync(join(f.repo, '.git/skillpack-update/state.json'), consent);
    const link = join(f.home, '.claude/skills/ship');
    rmSync(link);
    symlinkSync(join(f.repo, 'skills/missing-old-name'), link);
    expect(f.command(['doctor']).status).toBe(1);
    expect(f.command(['setup']).status).toBe(0);
    expect(readlinkSync(link)).toBe(join(f.repo, 'skills/ship'));
    expect(f.json(join(f.state, 'config.json'))).toEqual(config);
    expect(readFileSync(join(f.state, 'preferences.md'), 'utf8')).toBe('user adopted preference\n');
    expect(readFileSync(join(f.state, 'projects/history.txt'), 'utf8')).toBe('old task evidence');
    expect(readFileSync(join(f.state, 'logs/setup.log'), 'utf8').startsWith(log)).toBe(true);
    expect(readFileSync(join(f.repo, '.git/skillpack-update/state.json'), 'utf8')).toBe(consent);
  });

  it('reports missing dependencies and corrupt updater settings without overwriting them', () => {
    const f = fixture();
    expect(f.command(['setup']).status).toBe(0);
    rmSync(join(f.repo, 'skills/conventions/policy.md'));
    expect(f.command(['doctor']).stderr).toContain('common policy dependency missing');
    mkdirSync(join(f.repo, '.git/skillpack-update'));
    const path = join(f.repo, '.git/skillpack-update/state.json');
    writeFileSync(path, '{"mode":"unsafe"}');
    expect(f.command(['setup']).status).toBe(1);
    expect(readFileSync(path, 'utf8')).toBe('{"mode":"unsafe"}');
  });

  it('refuses global registration from linked worktrees and temporary regular clones before target writes', () => {
    const f = fixture();
    const worktree = join(f.dir, 'development');
    f.git(f.repo, 'worktree', 'add', '-b', 'feature', worktree);
    // Simulate the OS account home in-process; every real path stays temporary.
    for (const root of [worktree, f.repo]) {
      const program = `import importlib.util,pwd,sys,types\ns=importlib.util.spec_from_file_location('install',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\nfake_home=sys.argv[2]\npwd.getpwuid=lambda uid:types.SimpleNamespace(pw_dir=fake_home)\nsys.argv=[sys.argv[1],'link']\nsys.exit(m.main())`;
      const p = spawnSync('python3', ['-c', program, join(root, 'scripts/wstack-setup.py'), f.home], { env: f.env, encoding: 'utf8' });
      expect(p.status).toBe(1);
      expect(p.stderr).toContain(root === worktree ? 'linked worktrees' : 'temporary checkout');
      expect(existsSync(join(f.home, '.claude'))).toBe(false);
    }
    expect(f.command(['setup'], {}, worktree).status).toBe(0); // Isolated HOME remains supported.
  });

  it('detects effective-name aliases across provider search priority and returns explicit collision status', () => {
    const f = fixture();
    const path = f.occupied('gstack-ship', join(f.home, '.agents/skills'));
    const before = contents(path);
    const p = f.link();
    expect(p.status).toBe(3);
    expect(p.stderr).toContain(`COLLISION ship: ${path}`);
    expect(p.stderr).toContain('codex');
    expect(p.stderr).toContain('muse');
    expect(contents(path)).toEqual(before);
    expect(f.command(['setup']).status).toBe(1);
  });

  it('backs up and replaces selected real directories and aliases, then restores registrations and instruction bytes exactly', () => {
    const f = fixture();
    const occupied = f.occupied();
    writeFileSync(join(occupied, '.gstack-owned'), 'owned upstream\n');
    chmodSync(join(occupied, '.gstack-owned'), 0o640);
    symlinkSync('SKILL.md', join(occupied, 'relative-link'));
    const alias = f.occupied('gstack-ship', join(f.home, '.codex/skills'));
    const unrelated = f.occupied('unrelated', join(f.home, '.claude/skills'), 'unrelated');
    const old = contents(occupied), oldAlias = contents(alias), oldUnrelated = contents(unrelated);
    const instruction = join(f.home, '.claude/CLAUDE.md');
    const user = 'user instructions\r\nwith no trailing newline';
    writeFileSync(instruction, user);
    const p = f.command(['cutover', '--replace', occupied, '--replace', alias]);
    expect(p.status).toBe(0);
    expect(readlinkSync(occupied)).toBe(join(f.repo, 'skills/ship'));
    expect(existsSync(alias)).toBe(false);
    expect(contents(unrelated)).toEqual(oldUnrelated);
    const backup = f.backup(p.stdout);
    const receipt = f.json(join(backup, 'rollback.json'));
    expect(receipt.restore_source.revision).toBe(f.original);
    expect(receipt).toHaveProperty('dependency_pins');
    expect(f.command(['rollback', backup]).status).toBe(0);
    expect(contents(occupied)).toEqual(old);
    expect(contents(alias)).toEqual(oldAlias);
    expect(contents(unrelated)).toEqual(oldUnrelated);
    expect(readFileSync(instruction, 'utf8')).toBe(user);
    expect(existsSync(join(f.home, '.codex/AGENTS.md'))).toBe(false);
    expect(existsSync(join(f.state, 'install.json'))).toBe(false);
    expect(existsSync(join(backup, 'rollback.json'))).toBe(true);
    expect(f.command(['rollback', backup]).status).toBe(0);
  });

  it('a skipped required-name collision fails cutover before altering provider content', () => {
    const f = fixture();
    const occupied = f.occupied('gstack-ship');
    const before = contents(occupied);
    const p = f.command(['cutover']);
    expect(p.status).toBe(1);
    expect(p.stderr).toContain('CUTOVER_BLOCKED');
    expect(p.stderr).toContain('ship');
    expect(contents(occupied)).toEqual(before);
    expect(existsSync(join(f.home, '.claude/CLAUDE.md'))).toBe(false);
    expect(existsSync(join(f.home, '.claude/skills/tdd'))).toBe(false);
    expect(existsSync(join(f.state, 'backups/instructions'))).toBe(false);
  });

  it('retains an already-correct canonical link when the same cutover selection is repeated', () => {
    const f = fixture();
    const occupied = f.occupied();
    const before = contents(occupied);
    const first = f.command(['cutover', '--replace', occupied]);
    expect(first.status).toBe(0);
    const second = f.command(['cutover', '--replace', occupied]);
    expect(second.status).toBe(0);
    expect(readlinkSync(occupied)).toBe(join(f.repo, 'skills/ship'));
    expect(f.command(['doctor']).status).toBe(0);
    expect(f.command(['rollback', f.backup(second.stdout)]).status).toBe(0);
    expect(readlinkSync(occupied)).toBe(join(f.repo, 'skills/ship'));
    expect(f.command(['rollback', f.backup(first.stdout)]).status).toBe(0);
    expect(contents(occupied)).toEqual(before);
  });

  it('keeps a cutover rollback usable after a no-op relink and setup rerun', async () => {
    const f = fixture();
    const occupied = f.occupied();
    const before = contents(occupied);
    const result = f.command(['cutover', '--replace', occupied]);
    expect(result.status).toBe(0);
    const installed = readFileSync(join(f.state, 'install.json'), 'utf8');
    await Bun.sleep(1100); // Cross the setup log's one-second timestamp resolution.
    expect(f.link(['--install-hook']).status).toBe(0);
    expect(f.command(['setup']).status).toBe(0);
    expect(readFileSync(join(f.state, 'install.json'), 'utf8')).toBe(installed);
    expect(f.command(['rollback', f.backup(result.stdout)]).status).toBe(0);
    expect(contents(occupied)).toEqual(before);
  });

  it('preserves a later source update when an older cutover rollback is requested', () => {
    const f = fixture();
    const occupied = f.occupied();
    const result = f.command(['cutover', '--replace', occupied]);
    expect(result.status).toBe(0);
    writeFileSync(join(f.repo, 'new-source.txt'), 'later authorized source update');
    const updated = f.commit();
    expect(f.link().status).toBe(0);
    const rollback = f.command(['rollback', f.backup(result.stdout)]);
    expect(rollback.status).toBe(1);
    expect(rollback.stderr).toContain('Rollback refuses changed registration/instructions');
    expect(readlinkSync(occupied)).toBe(join(f.repo, 'skills/ship'));
    expect(f.json(join(f.state, 'install.json')).source.revision).toBe(updated);
  });

  it('restores cutover wiring after a source update without reverting metadata the cutover left unchanged', () => {
    const f = fixture();
    const occupied = f.occupied();
    const before = contents(occupied);
    expect(f.command(['setup']).status).toBe(1); // Records the collision without replacing it.
    const result = f.command(['cutover', '--replace', occupied]);
    expect(result.status).toBe(0);
    const backup = f.backup(result.stdout);
    const entry = f.json(join(backup, 'rollback.json')).entries.find((item: any) => item.path === join(f.state, 'install.json'));
    expect(entry.before).toEqual(entry.after);
    writeFileSync(join(f.repo, 'new-source.txt'), 'later authorized source update');
    const updated = f.commit();
    expect(f.link().status).toBe(0);
    expect(f.command(['rollback', backup]).status).toBe(0);
    expect(contents(occupied)).toEqual(before);
    expect(f.json(join(f.state, 'install.json')).source.revision).toBe(updated);
    expect(readFileSync(join(f.home, '.claude/CLAUDE.md'), 'utf8')).toContain(updated);
  });

  it('rollback remains usable when the current checkout has missing catalog dependencies', () => {
    const f = fixture();
    const path = f.occupied();
    const before = contents(path);
    const p = f.command(['cutover', '--replace', path]);
    expect(p.status).toBe(0);
    rmSync(join(f.repo, 'skills/ship/SKILL.md'));
    rmSync(join(f.repo, 'skills/conventions/policy.md'));
    expect(f.command(['rollback', f.backup(p.stdout)]).status).toBe(0);
    expect(contents(path)).toEqual(before);
  });

  it('rollback refuses later user edits without partially restoring other entries', () => {
    const f = fixture();
    const occupied = f.occupied();
    const p = f.command(['cutover', '--replace', occupied]);
    expect(p.status).toBe(0);
    const instruction = join(f.home, '.claude/CLAUDE.md');
    const installed = readFileSync(instruction, 'utf8');
    writeFileSync(instruction, installed + 'new user work');
    const backup = f.backup(p.stdout);
    expect(f.command(['rollback', backup]).status).toBe(1);
    expect(readlinkSync(occupied)).toBe(join(f.repo, 'skills/ship'));
    expect(readFileSync(instruction, 'utf8')).toContain('new user work');
    writeFileSync(instruction, installed);
    expect(f.command(['rollback', backup]).status).toBe(0);
  });

  it('converges older same-repository clone links while preserving different repositories', () => {
    const f = fixture();
    const old = join(f.dir, 'old-clone');
    f.git(f.dir, 'clone', f.repo, old);
    f.git(old, 'remote', 'set-url', 'origin', 'git@github.com:willtraweek/skillpack.git');
    const target = join(f.home, '.claude/skills');
    mkdirSync(target, { recursive: true });
    symlinkSync(join(old, 'skills/ship'), join(target, 'ship'));
    expect(f.link().status).toBe(0);
    expect(readlinkSync(join(target, 'ship'))).toBe(join(f.repo, 'skills/ship'));
    expect(f.git(old, 'status', '--porcelain')).toBe('');
    expect(f.git(old, 'rev-parse', 'HEAD')).toBe(f.original);
    rmSync(join(target, 'ship'));
    f.git(old, 'remote', 'set-url', 'origin', 'https://github.com/somebody/other.git');
    symlinkSync(join(old, 'skills/ship'), join(target, 'ship'));
    expect(f.link().status).toBe(3);
    expect(readlinkSync(join(target, 'ship'))).toBe(join(old, 'skills/ship'));
  });

  it('requires deliberate same-repository adoption to move the designated install clone', () => {
    const f = fixture();
    expect(f.command(['setup']).status).toBe(0);
    const next = join(f.dir, 'next durable clone');
    f.git(f.dir, 'clone', f.repo, next);
    f.git(next, 'remote', 'set-url', 'origin', 'git@github.com:willtraweek/skillpack.git');
    expect(f.command(['setup'], {}, next).status).toBe(1);
    expect(f.command(['setup', '--adopt'], {}, next).status).toBe(0);
    expect(f.json(join(f.state, 'install.json')).source.path).toBe(next);
    expect(readlinkSync(join(f.home, '.claude/skills/ship'))).toBe(join(next, 'skills/ship'));
    expect(f.link().status).toBe(1); // The old clone cannot silently take it back.
    expect(f.git(f.repo, 'status', '--porcelain')).toBe('');
  });

  it('refuses a provider root symlink into a source clone before even creating a lock there', () => {
    const f = fixture();
    mkdirSync(join(f.home, '.claude'));
    symlinkSync(join(f.repo, 'skills'), join(f.home, '.claude/skills'));
    const p = f.link();
    expect(p.status).toBe(1);
    expect(p.stderr).toContain('Registration root points into a skillpack source tree');
    expect(existsSync(join(f.repo, 'skills/.wstack-link.lock'))).toBe(false);
    expect(f.git(f.repo, 'status', '--porcelain')).toBe('');
  });

  it('isolates quoted custom targets and does not write provider instruction surfaces', () => {
    const f = fixture();
    const target = join(f.dir, 'isolated target with spaces');
    const env = { SKILLPACK_TARGETS: `"${target}"` };
    expect(f.command(['setup'], env).status).toBe(0);
    expect(readlinkSync(join(target, 'ship'))).toBe(join(f.repo, 'skills/ship'));
    expect(existsSync(join(f.home, '.claude'))).toBe(false);
    expect(f.command(['doctor'], env).status).toBe(0);
  });

  it('inspects configured Hermes external roots without modifying their source checkout', () => {
    const f = fixture();
    mkdirSync(join(f.home, '.hermes'));
    const config = join(f.home, '.hermes/config.yaml');
    writeFileSync(config, `skills:\n  external_dirs:\n    - ${join(f.repo, 'skills')}\n  template_vars: true\n`);
    expect(f.command(['setup']).status).toBe(0); // Canonical source is an equivalent registration.
    expect(f.git(f.repo, 'status', '--porcelain')).toBe('');
    const external = join(f.dir, 'external skills');
    const collision = f.occupied('other-ship', external);
    const before = contents(collision);
    writeFileSync(config, `skills:\n  external_dirs:\n    - '${external}'\n`);
    const p = f.command(['doctor']);
    expect(p.status).toBe(1);
    expect(p.stderr).toContain(collision);
    expect(f.command(['cutover', '--replace', collision]).status).toBe(1);
    expect(contents(collision)).toEqual(before);
    expect(existsSync(join(external, '.wstack-link.lock'))).toBe(false);
  });

  it('managed block insert/update/remove preserves surrounding bytes and keeps its first backup', () => {
    const f = fixture();
    const path = join(f.home, '.claude/CLAUDE.md');
    mkdirSync(join(f.home, '.claude'));
    const prefix = 'instructions before without newline';
    writeFileSync(path, prefix);
    expect(f.command(['setup']).status).toBe(0);
    const first = readFileSync(path, 'utf8');
    writeFileSync(path, first + 'user suffix\r\n');
    writeFileSync(join(f.repo, 'new.txt'), 'revision');
    const latest = f.commit();
    expect(f.command(['instructions', 'write']).status).toBe(0);
    expect(f.command(['instructions', 'write']).status).toBe(0);
    const updated = readFileSync(path, 'utf8');
    expect(updated).toContain(latest);
    expect(updated.match(/<!-- wstack:begin -->/g)).toHaveLength(1);
    expect(updated.startsWith(prefix)).toBe(true);
    expect(updated.endsWith('user suffix\r\n')).toBe(true);
    expect(f.command(['instructions', 'remove']).status).toBe(0);
    expect(readFileSync(path, 'utf8')).toBe(prefix + 'user suffix\r\n');
    const backups = join(f.state, 'backups/instructions');
    expect(readdirSync(backups).map(p => join(backups, p, 'before')).filter(p => existsSync(p)).map(p => readFileSync(p, 'utf8'))).toEqual([prefix]);
  });

  it('ordinary relinks refresh an existing designated install and instruction revision without changing consent', () => {
    const f = fixture();
    expect(f.command(['setup']).status).toBe(0);
    writeFileSync(join(f.repo, 'change.txt'), 'new revision');
    const latest = f.commit();
    expect(f.command(['doctor']).status).toBe(1);
    expect(f.link().status).toBe(0);
    expect(f.json(join(f.state, 'install.json')).source.revision).toBe(latest);
    expect(readFileSync(join(f.home, '.codex/AGENTS.md'), 'utf8')).toContain(latest);
    expect(f.command(['doctor']).status).toBe(0);
  });

  it('owned post-merge hooks surface collisions without failing routine pulls and preserve foreign hooks', () => {
    const f = fixture();
    expect(f.link(['--install-hook']).status).toBe(0);
    const hook = join(f.repo, '.git/hooks/post-merge');
    const text = readFileSync(hook, 'utf8');
    expect(text).not.toContain('|| true');
    f.occupied('gstack-ship', join(f.home, '.agents/skills'));
    const p = spawnSync('sh', [hook], { cwd: f.repo, env: f.env, encoding: 'utf8' });
    expect(p.status).toBe(0);
    expect(p.stderr).toContain('unresolved skill-name collisions');
    writeFileSync(hook, '#!/bin/sh\necho user-hook\n');
    expect(f.link(['--install-hook']).status).toBe(3);
    expect(readFileSync(hook, 'utf8')).toBe('#!/bin/sh\necho user-hook\n');
  });

  it('refuses malformed managed blocks and symlink instruction surfaces without changing user content', () => {
    const f = fixture();
    mkdirSync(join(f.home, '.claude'));
    const path = join(f.home, '.claude/CLAUDE.md');
    const invalid = 'prefix\n<!-- wstack:begin -->\nmissing end';
    writeFileSync(path, invalid);
    expect(f.command(['setup']).status).toBe(1);
    expect(readFileSync(path, 'utf8')).toBe(invalid);
    rmSync(path);
    const actual = join(f.dir, 'shared-instructions');
    writeFileSync(actual, 'shared');
    symlinkSync(actual, path);
    expect(f.command(['setup']).status).toBe(1);
    expect(readFileSync(actual, 'utf8')).toBe('shared');
  });

  for (const failAt of [1, 2]) it(`recovers cutover interrupted at apply ${failAt}, including after moving a real registration`, () => {
    const f = fixture();
    const occupied = f.occupied();
    const before = contents(occupied);
    const program = `import importlib.util,sys\ns=importlib.util.spec_from_file_location('install',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\napply=m.apply\ncount=0\ndef fail(path,desired):\n global count\n count+=1\n if count==${failAt}: raise m.InstallError('injected interruption')\n apply(path,desired)\nm.apply=fail\nsys.argv=[sys.argv[1],'cutover','--replace',sys.argv[2]]\nm.main()`;
    const p = spawnSync('python3', ['-c', program, join(f.repo, 'scripts/wstack-setup.py'), occupied], { env: f.env, encoding: 'utf8' });
    expect(p.status).toBe(1);
    expect(f.command(['rollback', f.backup(p.stdout)]).status).toBe(0);
    expect(contents(occupied)).toEqual(before);
    expect(existsSync(join(f.home, '.codex/skills/tdd'))).toBe(false);
  });
});


describe('ship repair regressions', () => {
  for (const mode of ['setup', 'link', 'unlink', 'prune']) for (const kind of ['directory', 'file']) {
    it(`refuses a real ${kind} racing ${mode}, preserving all user data`, () => {
      const f = fixture();
      const victim = join(f.home, '.claude/skills/ship');
      if (mode === 'unlink' || mode === 'prune') expect(f.link().status).toBe(0);
      if (mode === 'prune') writeFileSync(join(f.repo, 'skills/manifest.json'), JSON.stringify({
        skills: ['tdd', 'wstack'].map(name => ({ name, path: `${name}/SKILL.md` })),
      }));
      const args = mode === 'setup' ? ['setup'] : mode === 'unlink' ? ['link', '--unlink'] : ['link'];
      const p = injected(f, `original=m.apply
victim=m.Path(sys.argv[2])
kind=sys.argv[3]
def race(path,desired):
 if path==victim:
  if path.is_symlink(): path.unlink()
  path.parent.mkdir(parents=True,exist_ok=True)
  if kind=='directory':
   path.mkdir()
   (path/'SKILL.md').write_bytes(b'foreign registration')
   (path/'user-notes.md').write_bytes(b'irreplaceable user data\\x00\\xff')
  else:
   path.write_bytes(b'irreplaceable user data\\x00\\xff')
 return original(path,desired)
m.apply=race
sys.argv=[sys.argv[1],*sys.argv[4:]]
m.main()
`, victim, kind, ...args);
      expect(p.status).toBe(1);
      expect(p.stderr).toContain(`Registration became a real entry after planning: ${victim}; rerun`);
      expect(lstatSync(victim).isSymbolicLink()).toBe(false);
      if (kind === 'directory') expect(readFileSync(join(victim, 'SKILL.md'), 'utf8')).toBe('foreign registration');
      expect(readFileSync(kind === 'directory' ? join(victim, 'user-notes.md') : victim)).toEqual(Buffer.from('irreplaceable user data\0\xff', 'latin1'));
      expect(readdirSync(join(victim, '..')).some(name => name.startsWith('.wstack-link-'))).toBe(false);
      expect(existsSync(join(f.state, 'backups/cutovers'))).toBe(false);
    });
  }

  it('creates new instruction surfaces with the marker at byte zero', () => {
    const f = fixture();
    expect(f.command(['setup']).status).toBe(0);
    for (const rel of ['.claude/CLAUDE.md', '.codex/AGENTS.md']) {
      expect(readFileSync(join(f.home, rel), 'utf8').startsWith('<!-- wstack:begin -->\n')).toBe(true);
    }
    const generated = readFileSync(join(f.home, '.claude/CLAUDE.md'));
    expect(f.command(['doctor']).status).toBe(0);
    expect(f.command(['instructions', 'remove']).status).toBe(0);
    expect(existsSync(join(f.home, '.claude/CLAUDE.md'))).toBe(false);
    const backups = join(f.state, 'backups/instructions');
    const removed = readdirSync(backups).flatMap(name => readdirSync(join(backups, name))
      .filter(file => file.startsWith('removed-')).map(file => readFileSync(join(backups, name, file))));
    expect(removed).toHaveLength(2);
    expect(removed.every(bytes => bytes.equals(generated))).toBe(true);
  });

  for (const format of ['trimmed', 'old leading newline']) for (const operation of ['setup', 'doctor', 'instructions write', 'link']) {
    it(`accepts ${format} instruction blocks in ${operation} and removes them without changing user bytes`, () => {
      const f = fixture();
      expect(f.command(['setup']).status).toBe(0);
      const path = join(f.home, '.claude/CLAUDE.md');
      const block = readFileSync(path, 'utf8').replace(/^\n/, '');
      const suffix = Buffer.from('user suffix\r\n\0\xff', 'latin1');
      writeFileSync(path, Buffer.concat([Buffer.from((format === 'old leading newline' ? '\n' : '') + block), suffix]));
      if (operation !== 'doctor') {
        writeFileSync(join(f.repo, 'new-revision'), 'refresh the managed block');
        f.commit();
      }
      const result = operation === 'link' ? f.link() : f.command(operation.split(' '));
      expect(result.status).toBe(0);
      expect(readFileSync(path, 'utf8').match(/<!-- wstack:begin -->/g)).toHaveLength(1);
      if (operation !== 'instructions write') expect(f.command(['doctor']).status).toBe(0);
      expect(f.command(['instructions', 'remove']).status).toBe(0);
      expect(readFileSync(path)).toEqual(suffix);
    });
  }

  it('fast-forwards with the documented fetch/merge sequence and refuses ignored-file overwrite', () => {
    const f = fixture();
    const origin = join(f.dir, 'origin');
    const clone = join(f.dir, 'clone');
    mkdirSync(origin);
    f.git(origin, 'init', '-b', 'master');
    writeFileSync(join(origin, 'base'), 'base');
    f.git(origin, 'add', '.');
    f.git(origin, 'commit', '-m', 'base');
    f.git(f.dir, 'clone', origin, clone);
    writeFileSync(join(origin, 'incoming'), 'upstream bytes');
    f.git(origin, 'add', '.');
    f.git(origin, 'commit', '-m', 'advance');
    const fetch = ['-c', 'core.hooksPath=/dev/null', 'fetch', 'origin', 'master'];
    const merge = ['-c', 'core.hooksPath=/dev/null', 'merge', '--ff-only', '--no-autostash', '--no-overwrite-ignore', 'origin/master'];
    writeFileSync(join(clone, '.git/info/exclude'), 'incoming\n');
    writeFileSync(join(clone, 'incoming'), 'local ignored bytes');
    f.git(clone, ...fetch);
    const blocked = spawnSync('git', merge, { cwd: clone, env: f.env, encoding: 'utf8' });
    expect(blocked.status).not.toBe(0);
    expect(readFileSync(join(clone, 'incoming'), 'utf8')).toBe('local ignored bytes');
    rmSync(join(clone, 'incoming'));
    f.git(clone, ...merge);
    expect(f.git(clone, 'rev-parse', 'HEAD')).toBe(f.git(origin, 'rev-parse', 'HEAD'));
    expect(readFileSync(join(clone, 'incoming'), 'utf8')).toBe('upstream bytes');
  });

  it('installs, preserves, verifies, adopts and removes managed SessionStart hooks for Claude Code and Codex', () => {
    const f = fixture();
    const claudeSettings = join(f.home, '.claude/settings.json');
    const codexHooks = join(f.home, '.codex/hooks.json');
    mkdirSync(join(f.home, '.claude'), { recursive: true });
    mkdirSync(join(f.home, '.codex'), { recursive: true });
    const existingClaude = {
      permissions: { allow: ['Read'] },
      hooks: {
        SessionStart: [{ hooks: [{ type: 'command', command: 'env /usr/local/bin/gbrain hook session-start', timeout: 5 }] }],
        UserPromptSubmit: [{ hooks: [{ type: 'command', command: 'env /usr/local/bin/gbrain hook user-prompt', timeout: 3 }] }],
      },
    };
    const existingCodex = {
      hooks: {
        SessionStart: [{ hooks: [{ type: 'command', command: 'env /usr/local/bin/gbrain hook session-start --harness codex', timeout: 15 }] }],
      },
    };
    writeFileSync(claudeSettings, JSON.stringify(existingClaude, null, 2) + '\n');
    writeFileSync(codexHooks, JSON.stringify(existingCodex, null, 2) + '\n');

    expect(f.command(['setup']).status).toBe(0);
    expect(f.command(['doctor']).status).toBe(0);

    for (const [provider, file] of [['claude', claudeSettings], ['codex', codexHooks]] as const) {
      const data = f.json(file);
      expect(data.hooks.SessionStart).toHaveLength(2);
      expect(data.hooks.SessionStart[0].hooks[0].command).toContain('gbrain hook session-start');
      const managed = data.hooks.SessionStart[1].hooks[0];
      expect(managed.type).toBe('command');
      expect(managed.timeout).toBe(10);
      expect(managed.command).toContain(join(f.repo, 'scripts/wstack-setup.py'));
      expect(managed.command).toContain('update hook');
      const binding = f.json(join(f.state, 'install.json')).host_bindings.find((b: any) => b.provider === provider);
      expect(binding.hook_surfaces).toEqual([file]);
    }
    expect(f.json(claudeSettings).permissions).toEqual({ allow: ['Read'] });
    expect(f.json(claudeSettings).hooks.UserPromptSubmit).toEqual(existingClaude.hooks.UserPromptSubmit);

    // Repeating setup is a byte-exact no-op even if user reformats with CRLF.
    const crlf = readFileSync(claudeSettings, 'utf8').replace(/\n/g, '\r\n');
    writeFileSync(claudeSettings, crlf);
    expect(f.command(['setup']).status).toBe(0);
    expect(readFileSync(claudeSettings, 'utf8')).toBe(crlf);

    // Execute the actual registered hook command via sh -c (verifies quoting with spaces in paths).
    const registeredCmd = f.json(claudeSettings).hooks.SessionStart[1].hooks[0].command;
    const hookRun = spawnSync('sh', ['-c', registeredCmd], { cwd: f.dir, env: f.env, encoding: 'utf8' });
    expect(hookRun.status).toBe(0);
    expect(hookRun.stdout).toBe(''); // default ask mode is silent

    // Removing hooks strips only wstack's entry and leaves gbrain hooks intact.
    expect(f.command(['hooks', 'remove']).status).toBe(0);
    expect(f.json(claudeSettings)).toEqual(existingClaude);
    expect(f.json(codexHooks)).toEqual(existingCodex);
    const missingDoctor = f.command(['doctor']);
    expect(missingDoctor.status).toBe(1);
    expect(missingDoctor.stderr).toContain(`managed SessionStart hook missing or stale: ${claudeSettings}`);
    expect(missingDoctor.stderr).toContain(`managed SessionStart hook missing or stale: ${codexHooks}`);

    // hooks write restores both cleanly.
    expect(f.command(['hooks', 'write']).status).toBe(0);
    expect(f.command(['doctor']).status).toBe(0);

    // Adopting a second clone updates the registered hook command in place with no duplicates.
    const moved = join(f.dir, 'moved pack');
    f.git(f.dir, 'clone', f.repo, moved);
    f.git(moved, 'remote', 'set-url', 'origin', 'https://github.com/willtraweek/skillpack.git');
    f.git(moved, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main');
    expect(f.command(['setup', '--adopt'], {}, moved).status).toBe(0);
    for (const file of [claudeSettings, codexHooks]) {
      const data = f.json(file);
      expect(data.hooks.SessionStart).toHaveLength(2);
      expect(data.hooks.SessionStart[1].hooks[0].command).toContain(join(moved, 'scripts/wstack-setup.py'));
      expect(data.hooks.SessionStart[1].hooks[0].command).not.toContain(f.repo);
    }
  });

  it('removes setup-created empty hook files on hooks remove and refuses symlink or duplicate-key hook files', () => {
    const f = fixture();
    const claudeSettings = join(f.home, '.claude/settings.json');
    const codexHooks = join(f.home, '.codex/hooks.json');
    expect(f.command(['setup']).status).toBe(0);
    expect(existsSync(claudeSettings)).toBe(true);
    expect(existsSync(codexHooks)).toBe(true);
    expect(f.command(['hooks', 'remove']).status).toBe(0);
    expect(existsSync(claudeSettings)).toBe(false);
    expect(existsSync(codexHooks)).toBe(false);

    // Duplicate JSON keys are rejected without overwriting user content.
    mkdirSync(join(f.home, '.claude'), { recursive: true });
    const dup = '{"hooks": {}, "hooks": {}}\n';
    writeFileSync(claudeSettings, dup);
    const badJson = f.command(['hooks', 'write']);
    expect(badJson.status).toBe(1);
    expect(badJson.stderr).toContain('duplicate key');
    expect(readFileSync(claudeSettings, 'utf8')).toBe(dup);

    // Symlink hook surface is rejected without writing through it.
    rmSync(claudeSettings);
    const target = join(f.dir, 'external-settings.json');
    writeFileSync(target, '{"permissions": {}}\n');
    symlinkSync(target, claudeSettings);
    const sym = f.command(['hooks', 'write']);
    expect(sym.status).toBe(1);
    expect(sym.stderr).toContain('Hook surface is a symlink');
    expect(readFileSync(target, 'utf8')).toBe('{"permissions": {}}\n');
  });
});
