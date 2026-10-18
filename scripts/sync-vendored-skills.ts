#!/usr/bin/env bun
/**
 * Reviewed upstream sync. check is read-only (0 current, 1 pending, 2 error).
 * apply [skill] merges tracked dependencies only, after a clean dry merge; it
 * never writes owned rewrites, exclusions, missing mappings or conflicts.
 * review <package> <disposition> prints the owned upstream delta. After review,
 * --accept <full-head-sha> advances only that disposition's comparison receipt.
 * add <owner/repo> <upstream-dir> [--name <name>] [--license <repo-relative-file>]
 *
 * A package inventory pin is independent of each skill's merge base. Planned
 * ownership is acknowledged, not claimed as implemented. New files still need
 * explicit disposition review; neither apply nor review advances inventory pins.
 *
 * Fixtures: SKILLPACK_SYNC_ROOT points at an isolated pack;
 * SKILLPACK_UPSTREAM_REPOS is a JSON object mapping owner/repo to local Git
 * repositories. When supplied, it disables network fallback completely.
 * Binary blobs always stay bytes. No third-party dependencies.
 * SECURITY: instructions are executable dependencies. Review before apply;
 * never schedule apply or accept. Mutating commands use an exclusive lock.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(process.env.SKILLPACK_SYNC_ROOT || path.join(import.meta.dir, '..'));
const MANIFEST = path.join(ROOT, 'skills/_vendored.json');
type Treatment = 'tracked' | 'owned-rewrite' | 'excluded';
interface Entry {
  name: string; local_dir: string; repo: string; upstream_path: string;
  pinned_commit: string; files: Record<string, string>; local_only?: string[];
  treatment?: Treatment; last_compared_commit?: string; notes?: string;
}
interface Disposition {
  id: string; path: string; treatment: Treatment; state: 'active' | 'planned';
  owners: string[]; reason: string; last_compared_commit?: string;
  tracked_skill?: string; files?: Record<string, string>;
}
interface Package {
  name: string; repo: string; pinned_commit: string; license_path: string;
  inventory_roots: string[]; dispositions: Disposition[];
}
interface Manifest { skills: Entry[]; packages?: Package[]; [key: string]: unknown }
interface Blob { path: string; oid: string }
let errors = false;
let unresolved = false;
const cache = new Map<string, Promise<unknown>>();
const localRepos: Record<string, string> | undefined = process.env.SKILLPACK_UPSTREAM_REPOS === undefined
  ? undefined : JSON.parse(process.env.SKILLPACK_UPSTREAM_REPOS);

function emit(name: string, status: string, detail: string, isPending = false) {
  console.log(`  ${status.padEnd(16)} ${detail}`);
  console.log(`SYNC_STATUS\t${name}\t${status}`);
  if (isPending) unresolved = true;
}
function memo<T>(key: string, fn: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key) as Promise<T>;
}
function safeRelative(p: string, allowFamily = false) {
  const value = allowFamily ? p.replace(/\/$/, '') : p;
  if (!value || path.isAbsolute(value) || value.split('/').some(x => !x || x === '..' || x === '.') || /[\\\r\n\t\0]/.test(value)) {
    throw new Error(`unsafe relative path: ${p}`);
  }
}
function localPath(p: string): string {
  safeRelative(p);
  const dest = path.join(ROOT, p);
  // Do not follow a fixture or manifest symlink into another checkout/live state.
  let existing = dest;
  while (!fs.existsSync(existing) && existing !== ROOT) {
    if (fs.lstatSync(path.dirname(existing), { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error(`symlink parent: ${p}`);
    existing = path.dirname(existing);
  }
  const realRoot = fs.realpathSync(ROOT);
  const real = fs.realpathSync(existing);
  if (real !== realRoot && !real.startsWith(realRoot + path.sep)) throw new Error(`path leaves pack: ${p}`);
  if (fs.lstatSync(dest, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error(`mapped symlink: ${p}`);
  return dest;
}
function matches(file: string, family: string): boolean { return family.endsWith('/') ? file.startsWith(family) : file === family; }
function dispositionFor(pkg: Package, file: string): Disposition | undefined {
  return pkg.dispositions.filter(d => matches(file, d.path)).sort((a, b) => b.path.length - a.path.length)[0];
}
function load(): Manifest {
  const m = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) as Manifest;
  const names = new Set<string>();
  for (const s of m.skills) {
    if (!/^[\w.-]+$/.test(s.name) || names.has(s.name)) throw new Error(`invalid/duplicate skill: ${s.name}`);
    names.add(s.name); safeRelative(s.local_dir); safeRelative(s.upstream_path);
    if (s.treatment && !['tracked', 'owned-rewrite', 'excluded'].includes(s.treatment)) throw new Error(`unknown treatment: ${s.name}`);
    if (s.treatment === 'owned-rewrite' && !s.last_compared_commit) throw new Error(`owned skill needs last_compared_commit: ${s.name}`);
    const dests = new Set<string>();
    for (const [up, rel] of Object.entries(s.files)) {
      safeRelative(up); safeRelative(rel);
      if (s.local_only?.some(p => matches(rel, p)) || dests.has(rel)) throw new Error(`overlapping/local-only mapping: ${s.name}/${rel}`);
      dests.add(rel); localPath(`${s.local_dir}/${rel}`);
    }
  }
  for (const p of m.packages || []) {
    if (!/^[\w.-]+$/.test(p.name) || names.has(p.name)) throw new Error(`invalid/duplicate package: ${p.name}`);
    names.add(p.name); safeRelative(p.license_path);
    const ids = new Set<string>(), paths = new Set<string>();
    for (const r of p.inventory_roots) safeRelative(r, true);
    for (const d of p.dispositions) {
      safeRelative(d.path, true);
      if (ids.has(d.id) || paths.has(d.path)) throw new Error(`duplicate disposition: ${p.name}/${d.id}`);
      ids.add(d.id); paths.add(d.path);
      if (!['tracked', 'owned-rewrite', 'excluded'].includes(d.treatment) || !['active', 'planned'].includes(d.state)) throw new Error(`invalid disposition: ${d.id}`);
      if (d.treatment === 'owned-rewrite' && !d.last_compared_commit) throw new Error(`missing comparison base: ${d.id}`);
      if (d.treatment === 'tracked' && !m.skills.some(s => s.name === d.tracked_skill && s.repo === p.repo)) throw new Error(`broken tracked_skill: ${d.id}`);
      for (const owner of d.owners) safeRelative(owner);
      for (const [up, local] of Object.entries(d.files || {})) {
        safeRelative(up); localPath(local);
        if (!matches(up, d.path)) throw new Error(`mapping outside disposition: ${up}`);
      }
    }
  }
  return m;
}
function atomicWrite(file: string, bytes: string | Buffer) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(temp, bytes, { flag: 'wx', mode: fs.statSync(file, { throwIfNoEntry: false })?.mode || 0o644 });
    fs.renameSync(temp, file);
  } finally { fs.rmSync(temp, { force: true }); }
}
function save(m: Manifest) { atomicWrite(MANIFEST, JSON.stringify(m, null, 2) + '\n'); }
function git(repo: string, args: string[]) {
  return spawnSync('git', ['-C', repo, ...args], { maxBuffer: 64 * 1024 * 1024 });
}
function fixtureRepo(repo: string): string | undefined {
  if (localRepos === undefined) return undefined;
  if (!localRepos[repo]) throw new Error(`no local fixture for ${repo}; network disabled`);
  return localRepos[repo];
}
async function request(url: string): Promise<Response> {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  const headers: Record<string, string> = { 'User-Agent': 'skillpack-upstream-sync' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
  if (!response.ok && response.status !== 404) throw new Error(`HTTP ${response.status}: ${url}`);
  return response;
}
async function head(repo: string): Promise<string> {
  return memo(`head:${repo}`, async () => {
    const local = fixtureRepo(repo);
    let sha: string;
    if (local) {
      const r = git(local, ['rev-parse', '--verify', 'HEAD^{commit}']);
      if (r.status !== 0) throw new Error(`cannot resolve HEAD of ${repo}: ${r.stderr}`);
      sha = r.stdout.toString().trim();
    } else {
      const r = await request(`https://api.github.com/repos/${repo}/commits?per_page=1`);
      if (!r.ok) throw new Error(`cannot resolve HEAD of ${repo}: HTTP ${r.status}`);
      sha = ((await r.json()) as Array<{ sha: string }>)[0]?.sha;
    }
    if (!/^[0-9a-f]{40,64}$/.test(sha)) throw new Error(`invalid HEAD of ${repo}`);
    console.log(`SYNC_HEAD\t${repo}\t${sha}`);
    return sha;
  });
}
async function tree(repo: string, sha: string): Promise<Blob[] | null> {
  if (!/^[0-9a-f]{40,64}$/.test(sha)) return null;
  return memo(`tree:${repo}:${sha}`, async () => {
    const local = fixtureRepo(repo);
    if (local) {
      if (git(local, ['cat-file', '-e', `${sha}^{commit}`]).status !== 0) return null;
      const r = git(local, ['ls-tree', '-rz', '--full-tree', sha]);
      if (r.status !== 0) throw new Error(`tree failed: ${r.stderr}`);
      return r.stdout.toString().split('\0').filter(Boolean).flatMap(line => {
        const match = line.match(/^\d+ blob ([0-9a-f]+)\t([\s\S]+)$/);
        return match ? [{ path: match[2], oid: match[1] }] : [];
      });
    }
    const r = await request(`https://api.github.com/repos/${repo}/git/trees/${sha}?recursive=1`);
    if (r.status === 404) return null;
    const body = await r.json() as { truncated?: boolean; tree: Array<{ path: string; sha: string; type: string }> };
    if (body.truncated) throw new Error(`incomplete GitHub tree: ${repo}@${sha}`);
    return body.tree.filter(t => t.type === 'blob').map(t => ({ path: t.path, oid: t.sha }));
  });
}
async function blob(repo: string, sha: string, file: string): Promise<Buffer | null> {
  return memo(`blob:${repo}:${sha}:${file}`, async () => {
    const entries = await tree(repo, sha);
    if (!entries?.some(b => b.path === file)) return null;
    const local = fixtureRepo(repo);
    if (local) {
      const r = git(local, ['cat-file', 'blob', `${sha}:${file}`]);
      if (r.status !== 0) throw new Error(`blob failed: ${r.stderr}`);
      return r.stdout;
    }
    const r = await request(`https://raw.githubusercontent.com/${repo}/${sha}/${file.split('/').map(encodeURIComponent).join('/')}`);
    if (r.status === 404) throw new Error(`listed blob unavailable: ${repo}@${sha}:${file}`);
    return Buffer.from(await r.arrayBuffer());
  });
}
function same(a: Buffer, b: Buffer): boolean { return a.equals(b); }
function binary(b: Buffer): boolean { return b.includes(0) || !Buffer.from(b.toString('utf8')).equals(b); }
function conflictMarkers(b: Buffer): boolean {
  if (binary(b)) return false;
  const text = b.toString();
  return /^<{7} /m.test(text) && /^={7}\r?$/m.test(text) && /^>{7} /m.test(text);
}
function merge(local: Buffer, base: Buffer, latest: Buffer): Buffer | null {
  if (same(local, base) || same(local, latest)) return latest;
  if (same(base, latest)) return local;
  if ([local, base, latest].some(binary)) return null;
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-merge-'));
  try {
    const files = ['local', 'base', 'upstream'].map(n => path.join(temp, n));
    [local, base, latest].forEach((b, i) => fs.writeFileSync(files[i], b));
    const r = spawnSync('git', ['merge-file', '-p', ...files], { maxBuffer: 64 * 1024 * 1024 });
    if (r.status === null || r.status > 127) throw new Error(`git merge-file failed: ${r.stderr}`);
    return r.status === 0 ? r.stdout : null;
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
}
function brokenLinks(file: string, bytes: Buffer, staged = new Set<string>()): string[] {
  if (!file.endsWith('.md') || binary(bytes)) return [];
  // Cheap literal Markdown links only: computed paths, fragments and host URLs
  // require their owner's validation, not guesses by the vendoring tool.
  const markdown = bytes.toString().replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\1[^\n]*$/gm, '').replace(/`[^`\n]*`/g, '');
  return [...markdown.matchAll(/!?\[[^\]\n]*\]\((<[^>]+>|[^\s)]+)(?:\s+[^)]*)?\)/g)].flatMap(m => {
    let ref = m[1].replace(/^<|>$/g, '').split('#')[0].split('?')[0];
    if (!ref || /^(?:[a-z][\w+.-]*:|\/|~)/i.test(ref) || /[${}<>*`]/.test(ref)) return [];
    try { ref = decodeURIComponent(ref); } catch { return [ref]; }
    const dest = path.resolve(path.dirname(file), ref);
    return fs.existsSync(dest) || staged.has(dest) ? [] : [ref];
  });
}
async function skill(m: Manifest, e: Entry, mode: 'check' | 'apply') {
  const latestSha = await head(e.repo);
  console.log(`\n=== ${e.name}  (${e.repo} pinned ${e.pinned_commit.slice(0, 8)}, head ${latestSha.slice(0, 8)})`);
  if (e.treatment === 'excluded') { emit(e.name, 'EXCLUDED', e.notes || e.upstream_path); return; }
  if (e.treatment === 'owned-rewrite') {
    const base = await tree(e.repo, e.last_compared_commit!);
    const latest = await tree(e.repo, latestSha);
    if (!base || !latest) { emit(e.name, 'NO_BASE', 'owned comparison unavailable', true); return; }
    for (const file of latest.filter(b => b.path.startsWith(e.upstream_path + '/'))) {
      if (!(file.path in e.files)) emit(e.name, 'UNMAPPED', file.path, true);
    }
    for (const up of Object.keys(e.files)) {
      const b = base.find(x => x.path === up), h = latest.find(x => x.path === up);
      if (!b) emit(e.name, 'NO_BASE', up, true);
      else if (!h) emit(e.name, 'REMOVED', up, true);
      else if (b.oid !== h.oid) emit(e.name, 'OWNED_DELTA', `${up}; compare manually; apply never writes owned content`, true);
    }
    for (const [up, rel] of Object.entries(e.files)) {
      const dest = localPath(`${e.local_dir}/${rel}`);
      if (!fs.existsSync(dest)) emit(e.name, 'MISSING_LOCAL', dest, true);
      else {
        const bytes = fs.readFileSync(dest);
        if (conflictMarkers(bytes)) emit(e.name, 'CONFLICT', dest, true);
        for (const ref of brokenLinks(dest, bytes)) emit(e.name, 'BROKEN_REF', `${up}: ${ref}`, true);
      }
    }
    return;
  }
  const baseTree = await tree(e.repo, e.pinned_commit);
  const latestTree = await tree(e.repo, latestSha);
  if (!baseTree) { emit(e.name, 'NO_BASE', `commit ${e.pinned_commit} unavailable`, true); return; }
  if (!latestTree) throw new Error(`HEAD tree unavailable: ${e.repo}`);
  const writes = new Map<string, Buffer>();
  let blocked = false;
  const issue = (status: string, detail: string) => { blocked = true; emit(e.name, status, detail, true); };
  for (const up of latestTree.filter(x => x.path.startsWith(e.upstream_path + '/')).map(x => x.path)) {
    if (!(up in e.files)) issue('UNMAPPED', up);
  }
  for (const [up, rel] of Object.entries(e.files)) {
    const dest = localPath(`${e.local_dir}/${rel}`);
    const base = await blob(e.repo, e.pinned_commit, up);
    const latest = await blob(e.repo, latestSha, up);
    if (!base) { issue('NO_BASE', up); continue; }
    if (!latest) { issue('REMOVED', up); continue; }
    if (!fs.existsSync(dest)) { issue('MISSING_LOCAL', dest); continue; }
    const local = fs.readFileSync(dest);
    if (conflictMarkers(local)) { issue('CONFLICT', `${rel}: unresolved markers`); continue; }
    const result = merge(local, base, latest);
    if (!result) { issue('CONFLICT', `${rel}: overlapping upstream/local edits; no files written`); continue; }
    if (!same(base, latest)) emit(e.name, 'UPDATE', rel, mode === 'check');
    else emit(e.name, 'OK', `${rel}${same(local, base) ? '' : ' (local adaptation)'}`);
    if (!same(local, result)) writes.set(dest, result);
  }
  for (const rel of Object.values(e.files)) {
    const dest = localPath(`${e.local_dir}/${rel}`);
    if (!fs.existsSync(dest)) continue;
    for (const ref of brokenLinks(dest, writes.get(dest) || fs.readFileSync(dest), new Set(writes.keys()))) issue('BROKEN_REF', `${rel}: ${ref}`);
  }
  if (mode === 'apply' && !blocked) {
    for (const [dest, bytes] of writes) atomicWrite(dest, bytes);
    e.pinned_commit = latestSha;
    emit(e.name, 'APPLIED', `${writes.size} file(s); pin ${latestSha.slice(0, 8)}`);
  }
}
async function inventory(m: Manifest, pkg: Package) {
  const latestSha = await head(pkg.repo);
  console.log(`\n=== ${pkg.name}  (${pkg.repo} pinned ${pkg.pinned_commit.slice(0, 8)}, head ${latestSha.slice(0, 8)})`);
  const base = await tree(pkg.repo, pkg.pinned_commit), latest = await tree(pkg.repo, latestSha);
  if (!base) { emit(pkg.name, 'NO_BASE', `inventory commit ${pkg.pinned_commit} unavailable`, true); return; }
  if (!latest) throw new Error(`HEAD tree unavailable: ${pkg.repo}`);
  const baseMap = new Map(base.map(b => [b.path, b.oid])), headMap = new Map(latest.map(b => [b.path, b.oid]));
  const inScope = (f: string) => pkg.inventory_roots.some(r => matches(f, r));
  const paths = new Set([...baseMap.keys(), ...headMap.keys()].filter(inScope));
  const seen = new Set<string>();
  for (const file of [...paths].sort()) {
    const d = dispositionFor(pkg, file);
    if (!d) { emit(pkg.name, 'UNMAPPED', file, true); continue; }
    if (!baseMap.has(file)) {
      // A later explicit comparison or tracked merge base can acknowledge an
      // addition without moving the package's original inventory audit pin.
      const tracked = m.skills.find(s => s.name === d.tracked_skill);
      const comparison = d.treatment === 'owned-rewrite' ? d.last_compared_commit
        : d.treatment === 'tracked' && tracked?.files[file] ? tracked.pinned_commit : undefined;
      const acknowledged = comparison && (await tree(pkg.repo, comparison))?.some(b => b.path === file);
      if (!acknowledged && !(d.treatment === 'excluded' && d.path === file)) {
        emit(pkg.name, 'NEW', `${file}: new since inventory audit; review disposition`, true); continue;
      }
    }
    if (!headMap.has(file) && d.treatment !== 'excluded') { emit(pkg.name, 'REMOVED', file, true); continue; }
    if (seen.has(d.id)) continue;
    seen.add(d.id);
    if (d.treatment === 'excluded') { emit(pkg.name, 'EXCLUDED', `${d.id}: ${d.reason}`); continue; }
    if (d.treatment === 'tracked') {
      const tracked = m.skills.find(s => s.name === d.tracked_skill)!;
      for (const f of [...paths].filter(f => matches(f, d.path))) {
        if (!(f in tracked.files)) emit(pkg.name, 'UNMAPPED', `${f}: missing from tracked files`, true);
      }
      emit(pkg.name, 'TRACKED', `${d.id}: ${d.tracked_skill} keeps its independent merge base`);
      continue;
    }
    const compared = await tree(pkg.repo, d.last_compared_commit!);
    if (!compared) { emit(pkg.name, 'NO_BASE', `${d.id}: comparison ${d.last_compared_commit} unavailable`, true); continue; }
    const comparedMap = new Map(compared.map(b => [b.path, b.oid]));
    const ownedPaths = new Set([...comparedMap.keys(), ...headMap.keys()].filter(f => dispositionFor(pkg, f)?.id === d.id));
    for (const f of [...ownedPaths].sort()) {
      if (!comparedMap.has(f)) emit(pkg.name, 'NO_BASE', `${d.id}: ${f} absent from comparison base`, true);
      else if (!headMap.has(f)) emit(pkg.name, 'REMOVED', `${d.id}: ${f}`, true);
      else if (headMap.get(f) !== comparedMap.get(f)) emit(pkg.name, 'OWNED_DELTA', `${d.id}: ${f}; use review ${pkg.name} ${d.id}`, true);
    }
    emit(pkg.name, d.state === 'planned' ? 'PLANNED' : 'OWNED', `${d.id}: ${d.owners.join(', ')}; ${d.reason}`);
    if (d.state === 'active') {
      for (const owner of d.owners) if (!fs.existsSync(localPath(owner))) emit(pkg.name, 'MISSING_LOCAL', owner, true);
    }
    // Explicit file mappings assert implementation even if a wider owner is planned.
    for (const [up, local] of Object.entries(d.files || {})) {
      const dest = localPath(local);
      if (!fs.existsSync(dest)) emit(pkg.name, 'MISSING_LOCAL', `${up} -> ${local}`, true);
      else {
        const bytes = fs.readFileSync(dest);
        if (conflictMarkers(bytes)) emit(pkg.name, 'CONFLICT', local, true);
        for (const ref of brokenLinks(dest, bytes)) emit(pkg.name, 'BROKEN_REF', `${local}: ${ref}`, true);
      }
    }
  }
  for (const d of pkg.dispositions) {
    if (![...paths].some(f => matches(f, d.path))) emit(pkg.name, 'NO_BASE', `${d.id}: no inventory files match ${d.path}`, true);
  }
}
async function review(m: Manifest, packageName: string, id: string, accept?: string) {
  const pkg = m.packages?.find(p => p.name === packageName);
  const d = pkg?.dispositions.find(d => d.id === id);
  if (!pkg || !d || d.treatment !== 'owned-rewrite') throw new Error('review requires a package and an owned-rewrite disposition id');
  const latestSha = await head(pkg.repo);
  if (accept && accept !== latestSha) throw new Error(`accept must match current full HEAD ${latestSha}`);
  const base = await tree(pkg.repo, d.last_compared_commit!), latest = await tree(pkg.repo, latestSha);
  if (!base || !latest) throw new Error('comparison base or HEAD unavailable; cannot accept');
  const a = new Map(base.map(b => [b.path, b.oid])), b = new Map(latest.map(b => [b.path, b.oid]));
  for (const file of [...new Set([...a.keys(), ...b.keys()])].filter(f => dispositionFor(pkg, f)?.id === d.id).sort()) {
    if (a.get(file) === b.get(file)) continue;
    console.log(`\n--- ${d.last_compared_commit}:${file}\n+++ ${latestSha}:${file}`);
    const old = await blob(pkg.repo, d.last_compared_commit!, file), now = await blob(pkg.repo, latestSha, file);
    if ((old && binary(old)) || (now && binary(now))) {
      console.log(`blob ${a.get(file) || '(absent)'} -> ${b.get(file) || '(absent)'}; ${old?.length || 0} -> ${now?.length || 0} bytes`);
    } else {
      const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-review-'));
      try {
        fs.writeFileSync(path.join(temp, 'before'), old || Buffer.alloc(0)); fs.writeFileSync(path.join(temp, 'after'), now || Buffer.alloc(0));
        const r = spawnSync('git', ['diff', '--no-index', '--no-ext-diff', '--', path.join(temp, 'before'), path.join(temp, 'after')], { maxBuffer: 64 * 1024 * 1024 });
        if (r.status !== 0 && r.status !== 1) throw new Error(`diff failed: ${r.stderr}`);
        process.stdout.write(r.stdout);
      } finally { fs.rmSync(temp, { force: true, recursive: true }); }
    }
  }
  if (accept) { d.last_compared_commit = latestSha; save(m); console.log(`Compared ${packageName}/${id} at ${latestSha}; local behavior and inventory pin untouched.`); }
  else console.log(`After reviewing: review ${packageName} ${id} --accept ${latestSha}`);
}
async function add(m: Manifest, repo: string, dir: string, name: string, license?: string) {
  safeRelative(dir);
  if (!/^[\w.-]+$/.test(name) || m.skills.some(s => s.name === name)) throw new Error(`invalid/duplicate skill: ${name}`);
  const sha = await head(repo), entries = await tree(repo, sha);
  if (!entries) throw new Error('HEAD tree unavailable');
  const source = entries.filter(b => b.path.startsWith(dir + '/'));
  if (!source.length) throw new Error(`no files under ${dir}`);
  if (!license) license = m.packages?.find(p => p.repo === repo && p.inventory_roots.some(r => matches(dir + '/', r)))?.license_path;
  const candidates = license ? [license] : ['LICENSE', 'LICENSE.md', 'LICENSE.txt'];
  license = candidates.find(c => entries.some(b => b.path === c));
  if (!license) throw new Error('package license not found; specify --license <repo-relative-file>');
  const local = localPath(`skills/${name}`);
  if (fs.existsSync(local)) throw new Error(`local destination exists: ${local}`);
  const files: Record<string, string> = {};
  const bytes = new Map<string, Buffer>();
  for (const b of source) { const rel = b.path.slice(dir.length + 1); safeRelative(rel); files[b.path] = rel; bytes.set(rel, (await blob(repo, sha, b.path))!); }
  if (bytes.has('LICENSE.md') && `${dir}/LICENSE.md` !== license) throw new Error('LICENSE.md destination collision');
  files[license] = 'LICENSE.md'; bytes.set('LICENSE.md', (await blob(repo, sha, license))!);
  for (const [rel, content] of bytes) atomicWrite(localPath(`skills/${name}/${rel}`), content);
  m.skills.push({ name, local_dir: `skills/${name}`, repo, upstream_path: dir, pinned_commit: sha, treatment: 'tracked', files, local_only: ['routing-eval.jsonl'] });
  save(m);
  console.log(`Added ${name} at ${sha}. Add skillpack frontmatter/provenance, routing-eval.jsonl and catalog entries; run doctor and tests before committing.`);
}
async function main(): Promise<number> {
  const [command, ...args] = process.argv.slice(2);
  const mutation = command === 'apply' || command === 'add' || (command === 'review' && args.includes('--accept'));
  const lock = `${MANIFEST}.lock`;
  let locked = false;
  try {
    if (!['check', 'apply', 'review', 'add'].includes(command)) throw new Error('usage: check [name] | apply [name] | review <package> <disposition> [--accept <sha>] | add <repo> <dir> [--name <name>] [--license <file>]');
    if (mutation) { fs.writeFileSync(lock, `${process.pid}\n`, { flag: 'wx' }); locked = true; }
    const m = load();
    if (command === 'check' || command === 'apply') {
      if (args.length > 1) throw new Error('check/apply accepts at most one name');
      if (args[0] && !m.skills.some(s => s.name === args[0]) && !m.packages?.some(p => p.name === args[0])) throw new Error(`unknown entry: ${args[0]}`);
      const selectedPackage = m.packages?.find(p => p.name === args[0]);
      for (const s of m.skills.filter(s => !args[0] || s.name === args[0] || selectedPackage?.dispositions.some(d => d.tracked_skill === s.name))) {
        try { await skill(m, s, command); } catch (e) { errors = true; emit(s.name, 'ERROR', String(e)); }
      }
      for (const p of (m.packages || []).filter(p => !args[0] || p.name === args[0] || p.dispositions.some(d => d.tracked_skill === args[0]))) {
        try { await inventory(m, p); } catch (e) { errors = true; emit(p.name, 'ERROR', String(e)); }
      }
      if (command === 'apply') save(m);
      console.log(`SYNC_RESULT\t${errors ? 'error' : unresolved ? 'pending' : 'current'}`);
      return errors ? 2 : unresolved ? 1 : 0;
    }
    const opt = (name: string): string | undefined => { const i = args.indexOf(name); if (i < 0) return undefined; if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`missing ${name} value`); return args[i + 1]; };
    if (command === 'review') {
      if (args.length !== (args.includes('--accept') ? 4 : 2) || (args.length === 4 && args[2] !== '--accept')) throw new Error('review <package> <disposition> [--accept <full-head-sha>]');
      await review(m, args[0], args[1], opt('--accept'));
    } else {
      const name = opt('--name'), license = opt('--license');
      const pos = args.filter((_, i) => !['--name', '--license'].includes(args[i]) && !['--name', '--license'].includes(args[i - 1]));
      if (pos.length !== 2 || pos.some(a => a.startsWith('--'))) throw new Error('add <repo> <dir> [--name <name>] [--license <file>]');
      await add(m, pos[0], pos[1], name || path.basename(pos[1]), license);
    }
    return 0;
  } catch (e) {
    console.error(`ERROR ${String(e)}`); console.log('SYNC_RESULT\terror'); return 2;
  } finally { if (locked) fs.rmSync(lock, { force: true }); }
}
process.exit(await main());
