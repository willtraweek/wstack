#!/usr/bin/env bun
/**
 * sync-vendored-skills — keep third-party skills vendored under skills/ in
 * lockstep with their upstream repos WITHOUT losing local gbrain adaptations
 * (frontmatter triggers, provenance lines, routing-eval fixtures).
 *
 * Manifest: skills/_vendored.json. Each entry pins an upstream commit and maps
 * upstream repo-relative paths -> files inside the local skill dir.
 *
 * Usage:
 *   bun scripts/sync-vendored-skills.ts check          # report drift, no writes (exit 1 when updates pending)
 *   bun scripts/sync-vendored-skills.ts apply [name]   # 3-way merge upstream changes into local files
 *   bun scripts/sync-vendored-skills.ts add <owner/repo> <upstream-dir> [--name <skill-name>]
 *
 * How apply works: for each mapped file, fetch content at the PINNED commit
 * (base) and at upstream HEAD (latest), then run `git merge-file` with local
 * against base->latest. Local-only edits survive; overlapping edits produce
 * standard conflict markers and the script exits 1 (resolve, then commit).
 * On apply the manifest pin advances to HEAD, so the next merge uses the new
 * base. Sync never deletes local files; upstream deletions are report-only.
 *
 * SECURITY: vendored SKILL.md files are instructions your agents execute.
 * Treat upstream changes like a dependency bump of executable code: read the
 * diff before `apply`, and never wire `apply` into cron. `check` is safe to
 * run unattended (uses ~2 GitHub API calls + N raw fetches per skill; set
 * GITHUB_TOKEN/GH_TOKEN to avoid anonymous rate limits).
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { spawnSync } from 'node:child_process';

const REPO_ROOT = path.resolve(import.meta.dir, '..');
const MANIFEST_PATH = path.join(REPO_ROOT, 'skills', '_vendored.json');

interface VendoredEntry {
  name: string;
  local_dir: string;
  repo: string;
  upstream_path: string;
  pinned_commit: string;
  files: Record<string, string>;
  local_only?: string[];
  notes?: string;
}
interface Manifest { _comment: string[]; skills: VendoredEntry[] }

const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;

async function ghFetch(url: string): Promise<Response> {
  const headers: Record<string, string> = { 'User-Agent': 'gbrain-sync-vendored-skills' };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  const res = await fetch(url, { headers });
  if (res.status === 403 || res.status === 429) {
    throw new Error(`GitHub rate limit or forbidden on ${url} — set GITHUB_TOKEN and retry`);
  }
  return res;
}

async function headSha(repo: string): Promise<string> {
  const res = await ghFetch(`https://api.github.com/repos/${repo}/commits?per_page=1`);
  if (!res.ok) throw new Error(`cannot resolve HEAD of ${repo}: HTTP ${res.status}`);
  const body = (await res.json()) as Array<{ sha: string }>;
  if (!body[0]?.sha) throw new Error(`no commits returned for ${repo}`);
  return body[0].sha;
}

/** Raw file content at a specific commit; null when the file doesn't exist there. */
async function rawFile(repo: string, sha: string, filePath: string): Promise<string | null> {
  const res = await ghFetch(`https://raw.githubusercontent.com/${repo}/${sha}/${filePath}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`fetch failed ${repo}@${sha.slice(0, 8)}:${filePath} HTTP ${res.status}`);
  return await res.text();
}

async function listTree(repo: string, sha: string): Promise<string[]> {
  const res = await ghFetch(`https://api.github.com/repos/${repo}/git/trees/${sha}?recursive=1`);
  if (!res.ok) throw new Error(`tree fetch failed for ${repo}@${sha.slice(0, 8)}: HTTP ${res.status}`);
  const body = (await res.json()) as { tree: Array<{ path: string; type: string }> };
  return body.tree.filter((t) => t.type === 'blob').map((t) => t.path);
}

function loadManifest(): Manifest {
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) as Manifest;
}
function saveManifest(m: Manifest): void {
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(m, null, 2) + '\n');
}

/** 3-way merge via git merge-file. Returns merged text + conflict count. */
function threeWayMerge(localText: string, baseText: string, latestText: string, labels: { base: string; latest: string }): { text: string; conflicts: number } {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vendor-sync-'));
  try {
    const l = path.join(tmp, 'local');
    const b = path.join(tmp, 'base');
    const u = path.join(tmp, 'latest');
    fs.writeFileSync(l, localText);
    fs.writeFileSync(b, baseText);
    fs.writeFileSync(u, latestText);
    const r = spawnSync('git', ['merge-file', '-p', '-L', 'local', '-L', labels.base, '-L', labels.latest, l, b, u], { encoding: 'utf8' });
    if (r.status === null || r.status < 0) throw new Error(`git merge-file failed: ${r.stderr}`);
    // exit status of merge-file = number of conflicts
    return { text: r.stdout, conflicts: r.status };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

type FileStatus =
  | { kind: 'up-to-date' }
  | { kind: 'local-adapted' } // upstream unchanged; local differs from base (fine)
  | { kind: 'fast-forward' } // upstream changed; local == base
  | { kind: 'three-way' } // upstream changed AND local adapted
  | { kind: 'new-upstream' } // mapped file absent locally, present upstream
  | { kind: 'gone-upstream' } // present locally, absent at upstream HEAD
  | { kind: 'no-base' }; // file didn't exist at the pinned commit

async function statusForFile(entry: VendoredEntry, head: string, upstreamRel: string, localRel: string): Promise<{ status: FileStatus; base: string | null; latest: string | null; local: string | null }> {
  const localPath = path.join(REPO_ROOT, entry.local_dir, localRel);
  const local = fs.existsSync(localPath) ? fs.readFileSync(localPath, 'utf8') : null;
  const base = await rawFile(entry.repo, entry.pinned_commit, upstreamRel);
  const latest = entry.pinned_commit === head ? base : await rawFile(entry.repo, head, upstreamRel);
  let status: FileStatus;
  if (latest === null) status = { kind: 'gone-upstream' };
  else if (local === null) status = { kind: 'new-upstream' };
  else if (base === null) status = { kind: 'no-base' };
  else if (base === latest) status = local === base ? { kind: 'up-to-date' } : { kind: 'local-adapted' };
  else status = local === base ? { kind: 'fast-forward' } : { kind: 'three-way' };
  return { status, base, latest, local };
}

async function runCheckOrApply(mode: 'check' | 'apply', onlyName?: string): Promise<number> {
  const manifest = loadManifest();
  let pendingAnywhere = false;
  let conflictsAnywhere = false;

  for (const entry of manifest.skills) {
    if (onlyName && entry.name !== onlyName) continue;
    const head = await headSha(entry.repo);
    const pinShort = entry.pinned_commit.slice(0, 8);
    const headShort = head.slice(0, 8);
    console.log(`\n=== ${entry.name}  (${entry.repo} pinned ${pinShort}, head ${headShort})`);

    let entryHasChanges = false;
    let entryHasConflicts = false;

    for (const [upstreamRel, localRel] of Object.entries(entry.files)) {
      const { status, base, latest, local } = await statusForFile(entry, head, upstreamRel, localRel);
      const label = `${localRel}`;
      switch (status.kind) {
        case 'up-to-date':
          console.log(`  ok            ${label}`);
          break;
        case 'local-adapted':
          console.log(`  ok (local+)   ${label}  — local adaptation, upstream unchanged`);
          break;
        case 'fast-forward':
        case 'three-way': {
          entryHasChanges = true;
          pendingAnywhere = true;
          if (mode === 'check') {
            console.log(`  UPDATE        ${label}  — upstream changed (${status.kind}); run: bun scripts/sync-vendored-skills.ts apply ${entry.name}`);
            break;
          }
          const localPath = path.join(REPO_ROOT, entry.local_dir, localRel);
          if (status.kind === 'fast-forward') {
            fs.writeFileSync(localPath, latest!);
            console.log(`  merged (ff)   ${label}`);
          } else {
            const { text, conflicts } = threeWayMerge(local!, base!, latest!, { base: `base@${pinShort}`, latest: `upstream@${headShort}` });
            fs.writeFileSync(localPath, text);
            if (conflicts > 0) {
              entryHasConflicts = true;
              conflictsAnywhere = true;
              console.log(`  CONFLICT(${conflicts})   ${label}  — markers written, resolve by hand`);
            } else {
              console.log(`  merged (3way) ${label}`);
            }
          }
          break;
        }
        case 'new-upstream': {
          entryHasChanges = true;
          pendingAnywhere = true;
          if (mode === 'apply') {
            const localPath = path.join(REPO_ROOT, entry.local_dir, localRel);
            fs.mkdirSync(path.dirname(localPath), { recursive: true });
            fs.writeFileSync(localPath, latest!);
            console.log(`  added         ${label}`);
          } else {
            console.log(`  NEW           ${label}  — mapped but missing locally`);
          }
          break;
        }
        case 'gone-upstream':
          console.log(`  gone-upstream ${label}  — deleted upstream; keeping local copy (unmap it if intended)`);
          break;
        case 'no-base':
          console.log(`  no-base       ${label}  — file absent at pinned commit; review manually before trusting a merge`);
          break;
      }
    }

    // Surface upstream files under upstream_path that aren't mapped yet.
    if (head !== entry.pinned_commit) {
      const tree = await listTree(entry.repo, head);
      const mapped = new Set(Object.keys(entry.files));
      const unmapped = tree.filter((p) => p.startsWith(entry.upstream_path + '/') && !mapped.has(p));
      for (const p of unmapped) console.log(`  unmapped      ${p}  — new upstream file, add to files{} if wanted`);
    }

    if (mode === 'apply' && entryHasChanges) {
      entry.pinned_commit = head;
      console.log(entryHasConflicts
        ? `  pin -> ${headShort} (RESOLVE CONFLICT MARKERS, run gbrain skillpack doctor . && bun test, then commit)`
        : `  pin -> ${headShort} (review diff, run gbrain skillpack doctor . && bun test, then commit)`);
    } else if (!entryHasChanges) {
      console.log(`  everything current`);
    }
  }

  if (mode === 'apply' && pendingAnywhere) saveManifest(loadAndPatchPins(manifest));
  if (conflictsAnywhere) return 1;
  if (mode === 'check' && pendingAnywhere) return 1;
  return 0;
}

/** Re-read manifest from disk is unsafe mid-run; we already mutated `manifest` pins in place. */
function loadAndPatchPins(m: Manifest): Manifest { return m; }

async function runAdd(repoSpec: string, upstreamDir: string, nameFlag?: string): Promise<number> {
  const manifest = loadManifest();
  const name = nameFlag ?? path.basename(upstreamDir);
  if (manifest.skills.some((s) => s.name === name)) {
    console.error(`skill '${name}' already in manifest`);
    return 1;
  }
  const head = await headSha(repoSpec);
  const tree = await listTree(repoSpec, head);
  const blobs = tree.filter((p) => p.startsWith(upstreamDir + '/'));
  if (blobs.length === 0) {
    console.error(`no files under ${upstreamDir} in ${repoSpec}@${head.slice(0, 8)}`);
    return 1;
  }
  const localDir = `skills/${name}`;
  const files: Record<string, string> = {};
  for (const p of blobs) {
    const rel = p.slice(upstreamDir.length + 1);
    const content = await rawFile(repoSpec, head, p);
    const dest = path.join(REPO_ROOT, localDir, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, content!);
    files[p] = rel;
    console.log(`  vendored ${p} -> ${localDir}/${rel}`);
  }
  for (const lic of ['LICENSE', 'LICENSE.md', 'LICENSE.txt']) {
    const content = await rawFile(repoSpec, head, lic);
    if (content !== null) {
      fs.writeFileSync(path.join(REPO_ROOT, localDir, 'LICENSE.md'), content);
      files[lic] = 'LICENSE.md';
      console.log(`  vendored ${lic} -> ${localDir}/LICENSE.md`);
      break;
    }
  }
  manifest.skills.push({
    name,
    local_dir: localDir,
    repo: repoSpec,
    upstream_path: upstreamDir,
    pinned_commit: head,
    files,
    local_only: ['routing-eval.jsonl'],
  });
  saveManifest(manifest);
  console.log(`\nAdded '${name}' pinned at ${head.slice(0, 8)}. Now finish the skillpack install:`);
  console.log(`  1. Add gbrain frontmatter to ${localDir}/SKILL.md (triggers, mutating, metadata.upstream) + a provenance line`);
  console.log(`  2. Add a routing-eval.jsonl (>= 5 intents) and list the skill in skillpack.json (skills + routing_evals)`);
  console.log(`  3. gbrain skillpack doctor . && bun test`);
  return 0;
}

async function main(): Promise<number> {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === 'check') return runCheckOrApply('check', rest[0]);
  if (cmd === 'apply') return runCheckOrApply('apply', rest[0]);
  if (cmd === 'add') {
    const nameIdx = rest.indexOf('--name');
    const nameFlag = nameIdx >= 0 ? rest[nameIdx + 1] : undefined;
    const pos = nameIdx < 0 ? rest : rest.filter((_, i) => i !== nameIdx && i !== nameIdx + 1);
    if (pos.length < 2) {
      console.error('usage: add <owner/repo> <upstream-dir> [--name <skill-name>]');
      return 2;
    }
    return runAdd(pos[0]!, pos[1]!, nameFlag);
  }
  console.error('usage: bun scripts/sync-vendored-skills.ts check | apply [name] | add <owner/repo> <upstream-dir> [--name <n>]');
  return 2;
}

process.exit(await main());
