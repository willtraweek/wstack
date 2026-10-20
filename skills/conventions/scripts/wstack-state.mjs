#!/usr/bin/env node
// Local wstack evidence store. Node standard library only; importing has no side effects.
// TSV format/sanitation adapted from Lauren Tan's PStack (MIT); see ../../show-me-your-work/LICENSE.md.
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { homedir, hostname } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HEADER = 'ts\tphase\tdecision\twhy\tevidence\tresult';
const SELF = fileURLToPath(import.meta.url);
const MACHINE = createHash('sha256').update(hostname()).digest('hex').slice(0, 12);
const RUN_ID = /^\d{4}-\d{2}-\d{2}-[a-f0-9-]{36}$/;
const now = () => new Date().toISOString();
const hash = value => createHash('sha256').update(value).digest('hex');
const pause = ms => new Promise(done => setTimeout(done, ms));
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);

export function stateRoot(env = process.env) {
  return resolve(env.WSTACK_HOME || join(env.HOME || homedir(), '.wstack'));
}

async function json(path) { return JSON.parse(await fs.readFile(path, 'utf8')); }
async function exists(path) {
  try { await fs.access(path); return true; }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}

export async function atomicWrite(path, value) {
  const temporary = join(dirname(path), `.${basename(path)}.${randomUUID()}.tmp`);
  let handle;
  try {
    handle = await fs.open(temporary, 'wx', 0o600);
    await handle.writeFile(value);
    await handle.sync();
    await handle.close();
    handle = null;
    await fs.rename(temporary, path);
    // Persist the rename where the filesystem supports directory fsync.
    const directory = await fs.open(dirname(path), 'r');
    try { await directory.sync(); }
    catch (error) { if (!['EINVAL', 'ENOTSUP', 'EBADF'].includes(error.code)) throw error; }
    finally { await directory.close(); }
  } finally {
    await handle?.close();
    await fs.rm(temporary, { force: true });
  }
}
const writeJSON = (path, value) => atomicWrite(path, `${JSON.stringify(value, null, 2)}\n`);

// A local-filesystem bakery lock: each contender owns a unique, PID-tagged file.
// Choosing entries block readers until their ticket is published; equal tickets
// use the filename as a tie breaker. Dead entries can be removed without ever
// unlinking another contender's newly acquired lock (unlike stale mkdir locks).
async function withLock(directory, action) {
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  const name = `${MACHINE}-${process.pid}-${randomUUID()}`;
  const entry = join(directory, name);
  const handle = await fs.open(entry, 'wx', 0o600);
  await handle.close();
  const deadline = Date.now() + 15000;
  async function entries() {
    const result = [];
    for (const candidate of await fs.readdir(directory)) {
      const match = candidate.match(/^([a-f0-9]{12})-(\d+)-[a-f0-9-]{36}$/);
      if (!match) {
        if (/^[a-f0-9]{12}(?:-|$)/i.test(candidate)) throw new Error(`Malformed lock ticket: ${join(directory, candidate)}`);
        continue; // Finder metadata and unrelated files are not lock contenders.
      }
      if (match[1] === MACHINE) {
        try { process.kill(Number(match[2]), 0); }
        catch (error) {
          if (error.code !== 'ESRCH') throw error;
          await fs.rm(join(directory, candidate), { force: true });
          continue;
        }
      }
      let number;
      try {
        const text = await fs.readFile(join(directory, candidate), 'utf8');
        number = /^\d+$/.test(text) ? Number(text) : null;
      } catch (error) { if (error.code === 'ENOENT') continue; throw error; }
      result.push({ name: candidate, number });
    }
    return result;
  }
  try {
    const number = Math.max(0, ...(await entries()).map(item => item.number || 0)) + 1;
    await fs.writeFile(entry, String(number), { mode: 0o600 });
    while ((await entries()).some(item => item.name !== name &&
      (item.number === null || item.number < number || (item.number === number && item.name < name)))) {
      if (Date.now() > deadline) throw new Error(`State is busy; lock timed out: ${directory}`);
      await pause(15 + Math.floor(Math.random() * 15));
    }
    return await action();
  } finally { await fs.rm(entry, { force: true }); }
}

function git(workspace, args, optional = false) {
  const result = spawnSync('git', ['-C', workspace, ...args], {
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' }, maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status !== 0) {
    if (optional && !result.error) return null;
    throw new Error(`git ${args[0]} failed: ${result.error?.message || result.stderr?.toString().trim()}`);
  }
  return result.stdout;
}
const gitText = (workspace, args, optional = false) => git(workspace, args, optional)?.toString().trim() ?? null;

export async function normalizeOrigin(origin, workspace) {
  let remote = origin.trim();
  if (remote.startsWith('file://')) remote = fileURLToPath(remote);
  if (/^(?:[^/@:]+@)?[^/:]+:(?!\/\/)/.test(remote)) remote = `ssh://${remote.replace(':', '/')}`;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(remote)) {
    const url = new URL(remote);
    // Userinfo, tokens, query and fragments are deliberately never persisted.
    const host = url.hostname.toLowerCase();
    const defaultPort = { 'ssh:': '22', 'https:': '443', 'http:': '80', 'git:': '9418' }[url.protocol];
    const port = url.port && url.port !== defaultPort ? `:${url.port}` : '';
    let path = url.pathname.replace(/\/+$/, '').replace(/\.git$/, '');
    if (host === 'github.com') path = path.toLowerCase();
    return `${host}${port}${path}`;
  }
  const local = resolve(workspace, remote);
  const canonical = await fs.realpath(local).catch(error => {
    if (error.code === 'ENOENT') return local;
    throw error;
  });
  return `file:${canonical.replace(/\/+$/, '').replace(/\.git$/, '')}`;
}

async function repository(workspace) {
  const root = await fs.realpath(gitText(resolve(workspace), ['rev-parse', '--show-toplevel']));
  const common = await fs.realpath(resolve(root, gitText(root, ['rev-parse', '--git-common-dir'])));
  const origin = gitText(root, ['config', '--get', 'remote.origin.url'], true);
  const roots = gitText(root, ['rev-list', '--max-parents=0', 'HEAD'], true)?.split('\n').sort();
  const strategy = origin ? 'origin' : roots?.length ? 'root-commits' : 'git-common-dir';
  const primary = git(root, ['worktree', 'list', '--porcelain', '-z']).toString().split('\0')[0].slice('worktree '.length);
  const value = origin ? await normalizeOrigin(origin, primary) : roots?.join(',') || common;
  const identity = { strategy, value };
  const id = hash(`${strategy}\n${value}`).slice(0, 24);
  const label = origin ? value.split('/').at(-1) : basename(dirname(common));
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'project';
  return { root, common, identity, id, slug };
}

export async function project({ workspace = process.cwd(), env = process.env } = {}) {
  const repo = await repository(workspace);
  const home = stateRoot(env);
  const projects = join(home, 'projects');
  await fs.mkdir(projects, { recursive: true, mode: 0o700 });
  return withLock(join(projects, '.lock'), async () => {
    const matches = (await fs.readdir(projects)).filter(name => name.endsWith(`-${repo.id}`));
    if (matches.length > 1) throw new Error(`Duplicate project identity: ${repo.id}`);
    const directory = join(projects, matches[0] || `${repo.slug}-${repo.id}`);
    await fs.mkdir(join(directory, 'runs'), { recursive: true, mode: 0o700 });
    const path = join(directory, 'project.json');
    const timestamp = now();
    const record = await exists(path) ? await json(path) : {
      schema_version: 1, id: repo.id, slug: repo.slug, identity: repo.identity,
      created_at: timestamp, workspaces: [],
    };
    if (record.id !== repo.id || JSON.stringify(record.identity) !== JSON.stringify(repo.identity)) {
      throw new Error(`Project identity mismatch: ${path}`);
    }
    const seen = record.workspaces.find(item => item.path === repo.root);
    if (seen) seen.last_seen = timestamp;
    else record.workspaces.push({ path: repo.root, first_seen: timestamp, last_seen: timestamp });
    record.updated_at = timestamp;
    await writeJSON(path, record);
    return { home, directory, project_directory: directory, workspace: repo.root, record };
  });
}

async function fileHash(path) {
  const digest = createHash('sha256');
  for await (const chunk of createReadStream(path)) digest.update(chunk);
  return digest.digest('hex');
}

async function untrackedHash(path) {
  const info = await fs.lstat(path);
  const digest = createHash('sha256').update(String(info.mode & 0o111)).update('\0');
  if (info.isSymbolicLink()) digest.update('symlink\0').update(await fs.readlink(path));
  else if (info.isFile()) digest.update('file\0').update(await fileHash(path));
  else if (info.isDirectory()) {
    // Git reports an embedded untracked repository as one directory even with
    // --untracked-files=all. Hash its working files, not its private Git store.
    digest.update('directory\0');
    for (const name of (await fs.readdir(path)).sort()) {
      if (name !== '.git') digest.update(name).update('\0').update(await untrackedHash(join(path, name)));
    }
  } else throw new Error(`Cannot fingerprint special untracked file: ${path}`);
  return digest.digest('hex');
}

async function workspaceSnapshot(workspace) {
  const head = gitText(workspace, ['rev-parse', '--verify', 'HEAD'], true);
  const status = git(workspace, ['status', '--porcelain=v1', '-z', '--untracked-files=all']);
  const digest = createHash('sha256').update(status);
  for (const args of [
    ['diff', '--no-ext-diff', '--no-textconv', '--binary', ...(head ? ['HEAD'] : []), '--'],
    ['diff', '--cached', '--no-ext-diff', '--no-textconv', '--binary', '--'],
  ]) digest.update(git(workspace, args));
  let untracked = 0;
  const entries = status.toString().split('\0');
  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index];
    if (/^[RC]|^.[RC]/.test(entry)) { index++; continue; } // porcelain -z rename/copy source
    if (!entry.startsWith('?? ')) continue;
    const path = join(workspace, entry.slice(3));
    digest.update(entry).update(await untrackedHash(path));
    untracked++;
  }
  return {
    path: workspace, branch: gitText(workspace, ['symbolic-ref', '--short', '-q', 'HEAD'], true), head,
    working_diff: { dirty: status.length > 0, sha256: digest.digest('hex'), untracked_files: untracked },
    captured_at: now(),
  };
}

// Observe Git state without resolving/creating a project or run.
export async function snapshot({ workspace = process.cwd() } = {}) {
  const root = await fs.realpath(gitText(resolve(workspace), ['rev-parse', '--show-toplevel']));
  return workspaceSnapshot(root);
}

async function skillRevision(name) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) throw new Error('Invalid skill name');
  let root = dirname(SELF);
  while (!(await exists(join(root, 'skillpack.json')))) {
    if (dirname(root) === root) throw new Error('Cannot locate installed skillpack source');
    root = dirname(root);
  }
  const source = await fs.realpath(join(root, 'skills', name));
  const digest = createHash('sha256');
  async function walk(directory, prefix = '') {
    for (const entry of (await fs.readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      const relative = `${prefix}${entry.name}`;
      if (entry.isDirectory()) await walk(join(directory, entry.name), `${relative}/`);
      else digest.update(relative).update('\0').update(entry.isSymbolicLink()
        ? await fs.readlink(join(directory, entry.name)) : await fileHash(join(directory, entry.name)));
    }
  }
  await walk(source);
  return {
    name, source, revision: {
      pack_head: gitText(root, ['rev-parse', 'HEAD']), skill_sha256: digest.digest('hex'),
      helper_sha256: await fileHash(SELF),
      dirty: Boolean(gitText(root, ['status', '--porcelain', '--', `skills/${name}`, 'skills/conventions/scripts'])),
    },
  };
}

export function hostIdentity(options = {}, env = process.env) {
  if (options.host || options.threadId) {
    if (!options.host || !options.threadId) throw new Error('--host and --thread-id must be supplied together');
    return { host: options.host, thread_id: options.threadId, ...(options.agentId ? { agent_id: options.agentId } : {}) };
  }
  for (const [host, threadKey, sessionKey] of [
    ['t3-code', 'T3_THREAD_ID', 'T3_SESSION_ID'],
    ['codex', 'CODEX_THREAD_ID', 'CODEX_SESSION_ID'],
    ['claude-code', 'CLAUDE_CODE_SESSION_ID', 'CLAUDE_CODE_SESSION_ID'],
  ]) {
    if (env[threadKey]) return {
      host, thread_id: env[threadKey], ...(env[sessionKey] ? { session_id: env[sessionKey] } : {}),
      ...(options.agentId ? { agent_id: options.agentId } : {}),
    };
  }
  if (options.agentId) throw new Error('--agent-id requires a host/thread identity');
  return null;
}

function runDirectory(proj, id) {
  if (!RUN_ID.test(id)) throw new Error('Invalid run ID; use the full date-UUID returned by start');
  return join(proj.project_directory || proj.directory, 'runs', id);
}
async function loadRun(proj, id) {
  const directory = runDirectory(proj, id);
  const run = await json(join(directory, 'run.json'));
  if (run.id !== id || run.project_id !== proj.record.id) throw new Error('Run identity mismatch');
  return { directory, run };
}
async function allRuns(proj) {
  const runs = [];
  for (const id of await fs.readdir(join(proj.project_directory || proj.directory, 'runs'))) {
    if (!RUN_ID.test(id)) continue;
    if (!(await exists(join(runDirectory(proj, id), 'run.json')))) continue;
    runs.push(await loadRun(proj, id));
  }
  return runs;
}
function associationMatches(run, proj, options, identity, conversation = false) {
  if (run.workspace.path !== proj.workspace) return false;
  if (options.taskId && run.task_id !== options.taskId) return false;
  if (!options.taskId && options.task && run.task !== options.task) return false;
  if (conversation && !identity) return false;
  if (identity) {
    if (run.host?.host !== identity.host || run.host?.thread_id !== identity.thread_id) return false;
    if ((run.host.agent_id || null) !== (identity.agent_id || null)) return false;
  }
  return true;
}

export async function resolveRun(options = {}) {
  const proj = await project(options);
  if (options.run) return { ...proj, ...await loadRun(proj, options.run) };
  const identity = hostIdentity(options, options.env || process.env);
  if (!identity && !options.taskId) throw new Error('Use --run or a host/thread or task/workspace association');
  const matches = (await allRuns(proj)).filter(({ run }) => associationMatches(run, proj, options, identity));
  if (matches.length !== 1) throw new Error(`Run association matched ${matches.length} runs; supply --run explicitly`);
  return { ...proj, ...matches[0] };
}

function handoffText(run, snapshot, trailRows = 0) {
  const lines = value => (Array.isArray(value) ? value : [value]).map(item => `- ${item}`).join('\n');
  return `<!-- wstack-run: ${run.id}; updated: ${run.updated_at}; trail-rows: ${trailRows} -->\n# Handoff\n\n` +
    `Task: ${snapshot.task || run.task}\nRun: ${run.id}\n\n` +
    `## Known decisions\n${lines(snapshot.decisions?.length ? snapshot.decisions : ['No decisions recorded yet.'])}\n\n` +
    `## State\n${snapshot.state}\n\n## Next useful action\n${snapshot.next_action}\n\n` +
    `## Evidence\n${lines(snapshot.evidence?.length ? snapshot.evidence : ['decisions.tsv (read recent rows first)'])}\n\n` +
    `## Blockers\n${lines(snapshot.blockers?.length ? snapshot.blockers : ['None recorded.'])}\n`;
}

export async function startRun(options = {}) {
  if (options.run && options.predecessor) throw new Error('Choose --run reuse or --predecessor successor');
  if (options.run) return { ...await resolveRun(options), reused: true };
  const proj = await project(options);
  const identity = hostIdentity(options, options.env || process.env);
  return withLock(join(proj.directory, '.lock'), async () => {
    const runs = await allRuns(proj);
    if (!options.predecessor && identity) {
      const matches = runs.filter(({ run }) => associationMatches(run, proj, options, identity, true));
      if (matches.length > 1) throw new Error('Ambiguous conversation; supply --run or --predecessor explicitly');
      if (matches.length === 1) return { ...proj, ...matches[0], reused: true };
    }
    let predecessor = options.predecessor || null;
    if (predecessor) await loadRun(proj, predecessor);
    else if (options.taskId) {
      const related = runs.filter(({ run }) => run.task_id === options.taskId && run.workspace.path === proj.workspace);
      if (related.length > 1) throw new Error('Multiple related runs; supply --predecessor explicitly');
      if (related.length === 1) predecessor = related[0].run.id;
    }
    if (!options.task?.trim()) throw new Error('A new run needs --task with a plain-language goal');
    const timestamp = now();
    const id = `${timestamp.slice(0, 10)}-${randomUUID()}`;
    const directory = runDirectory(proj, id);
    const run = {
      schema_version: 1, id, project_id: proj.record.id, task: options.task,
      task_id: options.taskId || null, host: identity,
      workspace: await workspaceSnapshot(proj.workspace),
      skill: await skillRevision(options.skill || 'show-me-your-work'), status: 'active', predecessor,
      created_at: timestamp, updated_at: timestamp, state: {},
    };
    await fs.mkdir(join(directory, 'artifacts'), { recursive: true, mode: 0o700 });
    await atomicWrite(join(directory, 'decisions.tsv'), `${HEADER}\n`);
    await atomicWrite(join(directory, 'handoff.md'), handoffText(run, {
      state: 'Run initialized; work has not been verified.', next_action: 'Carry out the task and checkpoint meaningful progress.',
    }));
    // Publish run.json last so association lookup cannot reuse an incomplete run.
    await writeJSON(join(directory, 'run.json'), run);
    return { ...proj, directory, run, reused: false };
  });
}

export async function updateRun(options = {}) {
  const found = await resolveRun(options);
  return withLock(join(found.directory, '.lock'), async () => {
    const { run } = await loadRun(found, found.run.id);
    if (options.status) {
      if (!['active', 'paused', 'blocked', 'completed', 'failed'].includes(options.status)) throw new Error('Invalid status');
      run.status = options.status;
    }
    if (options.namespace || options.data !== undefined) {
      if (!/^[a-z][a-z0-9_-]*$/.test(options.namespace || '') || ['__proto__', 'constructor', 'prototype'].includes(options.namespace)) {
        throw new Error('Supply a valid --namespace for skill state');
      }
      if (!object(options.data)) throw new Error('Namespace --json must be an object');
      run.state[options.namespace] = { ...(run.state[options.namespace] || {}), ...options.data };
    }
    run.workspace = await workspaceSnapshot(found.workspace);
    run.updated_at = new Date(Math.max(Date.now(), Date.parse(run.updated_at) + 1)).toISOString();
    await writeJSON(join(found.directory, 'run.json'), run);
    return { ...found, run };
  });
}

export async function writeHandoff(options = {}) {
  const found = await resolveRun(options);
  if (!object(options.data) || typeof options.data.state !== 'string' || typeof options.data.next_action !== 'string') {
    throw new Error('Handoff --json needs state and next_action strings');
  }
  for (const key of ['decisions', 'evidence', 'blockers']) {
    if (options.data[key] !== undefined && (!Array.isArray(options.data[key]) || options.data[key].some(item => typeof item !== 'string'))) {
      throw new Error(`Handoff ${key} must be a list of strings`);
    }
  }
  return withLock(join(found.directory, '.lock'), async () => {
    const { run } = await loadRun(found, found.run.id);
    const trail = await fs.readFile(join(found.directory, 'decisions.tsv'), 'utf8');
    const rows = trail.endsWith('\n') ? trail.split('\n').length - 2 : trail.split('\n').length - 1;
    await atomicWrite(join(found.directory, 'handoff.md'), handoffText(run, options.data, rows));
    return { ...found, run };
  });
}

export function sanitizeCell(value) {
  const cell = String(value ?? '').replace(/[\t\n\r]/g, ' ');
  return /^[=+\-@]/.test(cell) ? `'${cell}` : cell;
}

// Also exported for a caller holding a run path: both header creation and writes
// use the same lock. Ordinary agents should call log with a resolved run ID.
export async function appendDecision(directory, row, { supersedes } = {}) {
  return withLock(join(directory, '.lock'), async () => {
    const path = join(directory, 'decisions.tsv');
    let text = await exists(path) ? await fs.readFile(path, 'utf8') : '';
    if (!text) {
      await atomicWrite(path, `${HEADER}\n`);
      text = `${HEADER}\n`;
    }
    if (!text.startsWith(`${HEADER}\n`)) throw new Error('Invalid trail header; preserve it and repair with evidence');
    if (!text.endsWith('\n')) throw new Error('Interrupted trail row; preserve it as evidence before recovery');
    const lines = text.slice(0, -1).split('\n');
    if (lines.slice(1).some(line => line === HEADER || line.split('\t').length !== 6)) {
      throw new Error('Malformed trail row; preserve it as evidence before recovery');
    }
    const count = lines.length - 1;
    let decision = row.decision;
    if (supersedes !== undefined) {
      if (!Number.isInteger(supersedes) || supersedes < 1 || supersedes > count) throw new Error('Correction must name an existing 1-based data row');
      decision = `Supersedes row ${supersedes}: ${decision}`;
    }
    const values = [now(), row.phase, decision, row.why, row.evidence, row.result].map(sanitizeCell);
    const handle = await fs.open(path, 'a', 0o600);
    try { await handle.writeFile(`${values.join('\t')}\n`); await handle.sync(); }
    finally { await handle.close(); }
    return { row: count + 1, cells: values };
  });
}

export async function logDecision(options = {}) {
  const found = await resolveRun(options);
  for (const field of ['phase', 'decision', 'why', 'evidence', 'result']) {
    if (typeof options[field] !== 'string') throw new Error(`Missing --${field}`);
  }
  return { run_id: found.run.id, directory: found.directory, ...await appendDecision(found.directory, options, options) };
}

export async function readRun(options = {}) {
  const found = await resolveRun(options);
  return withLock(join(found.directory, '.lock'), async () => {
    const { run } = await loadRun(found, found.run.id);
    const handoff = await fs.readFile(join(found.directory, 'handoff.md'), 'utf8');
    const trail = await fs.readFile(join(found.directory, 'decisions.tsv'), 'utf8');
    const rows = (trail.endsWith('\n') ? trail.slice(0, -1) : trail).split('\n').slice(1)
      .map((line, index) => ({ row: index + 1, cells: line.split('\t') }));
    const tail = options.tail ?? 12;
    if (!Number.isInteger(tail) || tail < 1 || tail > 1000) throw new Error('--tail must be 1..1000');
    const pending = (await fs.readdir(found.directory)).filter(name => /^\.(run\.json|handoff\.md|decisions\.tsv)\..+\.tmp$/.test(name));
    return {
      directory: found.directory, run, handoff, recent_decisions: rows.slice(-tail),
      handoff_current: handoff.startsWith(`<!-- wstack-run: ${run.id}; updated: ${run.updated_at}; trail-rows: ${rows.length} -->`),
      incomplete_checkpoints: pending,
      trail_complete: trail.startsWith(`${HEADER}\n`) && trail.endsWith('\n') && rows.every(row => row.cells.length === 6 && row.cells.join('\t') !== HEADER),
    };
  });
}

const COMMANDS = { snapshot, project, start: startRun, resolve: resolveRun, update: updateRun, handoff: writeHandoff, log: logDecision, read: readRun };
const FLAGS = new Set(['workspace', 'run', 'task', 'task-id', 'host', 'thread-id', 'agent-id', 'skill', 'predecessor',
  'namespace', 'json', 'status', 'phase', 'decision', 'why', 'evidence', 'result', 'supersedes', 'tail']);
export async function main(args = process.argv.slice(2)) {
  const [command, ...flags] = args;
  if (!Object.hasOwn(COMMANDS, command)) throw new Error('Usage: wstack-state.mjs snapshot|project|start|resolve|update|handoff|log|read [--flag value]');
  const options = {};
  for (let index = 0; index < flags.length; index += 2) {
    const key = flags[index].replace(/^--/, '');
    if (!flags[index].startsWith('--') || !FLAGS.has(key) || flags[index + 1] === undefined) throw new Error(`Invalid option: ${flags[index]}`);
    const property = key.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    const value = flags[index + 1];
    options[property === 'json' ? 'data' : property] = key === 'json'
      ? JSON.parse(value.startsWith('@') ? await fs.readFile(value.slice(1), 'utf8') : value)
      : ['supersedes', 'tail'].includes(key) ? Number(value) : value;
  }
  return COMMANDS[command](options);
}

if (process.argv[1] && await fs.realpath(process.argv[1]).catch(() => null) === SELF) {
  try { console.log(JSON.stringify(await main(), null, 2)); }
  catch (error) { console.error(JSON.stringify({ error: error.message })); process.exitCode = 1; }
}
