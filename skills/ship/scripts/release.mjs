#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { closeSync, existsSync, fsyncSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync,
  renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Long-lived release histories can exceed Node's default 1 MiB stdout buffer.
const git = (repo, args) => execFileSync('git', ['-C', repo, ...args], {
  encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 32 * 1024 * 1024,
}).trim();
const read = path => readFileSync(path, 'utf8');
const semver = value => {
  if (typeof value !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:\.(0|[1-9]\d*))?$/.test(value)) {
    throw new Error(`Unsupported version ${JSON.stringify(value)}; handle this project's version policy explicitly`);
  }
  const parts = value.split('.').map(Number);
  if (!parts.every(Number.isSafeInteger)) throw new Error('Version components exceed safe integer range');
  return parts;
};
function bump(version, level) {
  const parts = semver(version);
  const index = ['major', 'minor', 'patch', 'micro'].indexOf(level);
  if (index < 0 || index >= parts.length) throw new Error(`Unsupported increment ${level} for ${version}`);
  parts[index]++;
  for (let i = index + 1; i < parts.length; i++) parts[i] = 0;
  const result = parts.join('.');
  semver(result);
  return result;
}
function compare(a, b) {
  const av = semver(a), bv = semver(b);
  if (av.length !== bv.length) throw new Error('Version shape changed; handle the format migration explicitly');
  for (let i = 0; i < av.length; i++) if (av[i] !== bv[i]) return av[i] - bv[i];
  return 0;
}

function safePath(repo, path) {
  if (typeof path !== 'string' || !path || isAbsolute(path) || path.includes('\\') ||
      path.split('/').some(part => ['.', '..', '.git', ''].includes(part))) throw new Error(`Unsafe target path: ${path}`);
  const root = realpathSync(repo), file = resolve(root, path);
  const actual = realpathSync(existsSync(file) ? file : dirname(file));
  if (relative(root, actual).startsWith('..') || isAbsolute(relative(root, actual))) throw new Error(`Target escapes repository: ${path}`);
  if (existsSync(file) && actual !== file) throw new Error(`Symlink target is unsupported: ${path}`);
  if (existsSync(file) && lstatSync(file).isSymbolicLink()) throw new Error(`Symlink target is unsupported: ${path}`);
  return file;
}

function versionSource(path, content) {
  if (path.endsWith('.json')) {
    const data = JSON.parse(content);
    // Parse for validity, then locate the original value token. Serializing the
    // object would change unrelated formatting, number spellings and escapes.
    const tokens = /"(?:[^"\\]|\\.)*"|[{}\[\]]/g;
    const values = [];
    let depth = 0;
    for (const token of content.matchAll(tokens)) {
      if (token[0] === '{' || token[0] === '[') { depth++; continue; }
      if (token[0] === '}' || token[0] === ']') { depth--; continue; }
      if (depth !== 1 || JSON.parse(token[0]) !== 'version') continue;
      const tail = content.slice(token.index + token[0].length);
      const colon = /^(\s*:\s*)/.exec(tail);
      if (!colon) continue; // A string value, rather than a property name.
      const value = /^"(?:[^"\\]|\\.)*"/.exec(tail.slice(colon[0].length));
      values.push(value ? { start: token.index + token[0].length + colon[0].length, length: value[0].length } : null);
    }
    if (!data || Array.isArray(data) || typeof data !== 'object' || values.length !== 1 || !values[0]) {
      throw new Error(`Cannot locate a unique top-level JSON version in ${path}; handle this version file explicitly`);
    }
    semver(data.version);
    return { kind: 'json', version: data.version, value: values[0] };
  }
  if (path.split('/').at(-1) === 'SKILL.md') {
    const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(content);
    const match = frontmatter && /^version:[ \t]*(['"]?)([^\s'"]+)\1[ \t]*$/m.exec(frontmatter[1]);
    if (!match) throw new Error(`No supported top-level frontmatter version in ${path}`);
    semver(match[2]);
    return { kind: 'skill', version: match[2] };
  }
  if (path.split('/').at(-1) === 'VERSION') {
    semver(content.trim());
    return { kind: 'version', version: content.trim() };
  }
  if (path.split('/').at(-1) === 'BOOTSTRAP_FOR_AGENTS.md') {
    const stamp = /^<!-- gbrain-runbook-stamp: ([^\s]+) -->(?=\r?\n|$)/.exec(content);
    if (!stamp || (content.match(/<!-- gbrain-runbook-stamp:/g) || []).length !== 1) {
      throw new Error(`No unique leading runbook version stamp in ${path}`);
    }
    semver(stamp[1]);
    return { kind: 'runbook', version: stamp[1] };
  }
  throw new Error(`Unsupported version source: ${path}`);
}

function setVersion(path, content, version) {
  const source = versionSource(path, content);
  if (source.version === version) return content;
  if (source.kind === 'json') {
    return content.slice(0, source.value.start) + JSON.stringify(version) + content.slice(source.value.start + source.value.length);
  }
  if (source.kind === 'version') return content.replace(source.version, version);
  if (source.kind === 'runbook') return content.replace(`<!-- gbrain-runbook-stamp: ${source.version} -->`, `<!-- gbrain-runbook-stamp: ${version} -->`);
  return content.replace(/^---\r?\n[\s\S]*?\r?\n---/, fm =>
    fm.replace(/^version:([^\r\n]*)/m, line => line.replace(source.version, version)));
}

export function detectSources(repo, { includeCopies = false } = {}) {
  const files = git(repo, ['ls-files', '--cached', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean);
  const supported = [], unsupported = [], excluded = [];
  for (const path of [...new Set(files)]) {
    if (!includeCopies && !/^skills\/[^/]+\/SKILL\.md$/.test(path) && /(^|\/)(templates?|fixtures?|examples?|__fixtures__|__tests__|tests?|vendor|node_modules|plugin|plugin-variants)(\/|$)/i.test(path)) {
      if (/(^|\/)([^/]*\.json|SKILL\.md|VERSION|CHANGELOG\.md|pyproject\.toml)$/.test(path)) excluded.push({ path, reason: 'Copy, test, dependency or generated tree; opt in to inventory only' });
      continue;
    }
    if (/(^|\/)(package\.json|skillpack\.json|openclaw\.plugin\.json|plugin\.json|SKILL\.md|VERSION|BOOTSTRAP_FOR_AGENTS\.md)$/.test(path)) {
      try { supported.push({ path, ...versionSource(path, read(safePath(repo, path))) }); }
      catch (error) { unsupported.push({ path, reason: error.message }); }
    } else if (/(^|\/)(Cargo\.toml|pyproject\.toml|[^/]*\.csproj|[^/]*\.gemspec|version\.[^/]+)$/i.test(path)) {
      unsupported.push({ path, reason: 'No deterministic adapter; inspect authoritative version policy' });
    }
    if (/(^|\/)CHANGELOG\.md$/.test(path)) {
      const content = read(safePath(repo, path));
      const known = hasUnreleased(content) || datedHeadings(content).length > 0;
      (known ? supported : unsupported).push({ path, kind: 'changelog',
        ...(known ? {} : { reason: 'No supported Unreleased or dated [version] heading' }) });
    }
  }
  const primary = ['VERSION', 'skillpack.json', 'package.json'].map(path => supported.find(s => s.path === path)).find(Boolean);
  const companions = primary ? supported.filter(s => s.path !== primary.path && s.version === primary.version &&
    ['json', 'runbook'].includes(s.kind)).map(s => ({ path: s.path, syncWith: primary.path })) : [];
  return { supported, unsupported, excluded, suggested: { primary: primary?.path ?? null, companions },
    note: 'Inventory and equal versions are proposals, not release policy; confirm lockstep from instructions/history and declare every target. Inspect generated metadata separately.' };
}

const hasUnreleased = content => /^## \[Unreleased\][^\r\n]*\r?$/m.test(content);
const datedHeadings = content => [...content.matchAll(/^## \[(\d+\.\d+\.\d+(?:\.\d+)?)\] - \d{4}-\d{2}-\d{2}[^\r\n]*\r?$/gm)];
function validateIntent(intent) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(intent?.id || '')) throw new Error('Intent id must be a stable simple identifier');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(intent.date || '') || typeof intent.summary !== 'string' ||
      !intent.summary.trim() || /[\r\n]|<!--/.test(intent.summary)) throw new Error('Intent needs date and a single-line summary');
  if (!Array.isArray(intent.targets) || !intent.targets.length ||
      new Set(intent.targets.map(t => t.path)).size !== intent.targets.length) throw new Error('Intent needs distinct authoritative targets');
  for (const target of intent.targets) {
    if (target.syncWith !== undefined) {
      if (target.level !== undefined || typeof target.syncWith !== 'string' || target.syncWith === target.path ||
          !intent.targets.some(t => t.path === target.syncWith && t.syncWith === undefined)) {
        throw new Error('A synchronized target needs a distinct primary target and no increment level');
      }
    } else if (!['major', 'minor', 'patch', 'micro'].includes(target.level)) throw new Error(`Unsupported increment ${target.level}`);
  }
  if (intent.changelog?.target && !intent.targets.some(t => t.path === intent.changelog.target)) throw new Error('Changelog target must be a version target');
}

export function planRelease({ repo, base, intent, previous }) {
  validateIntent(intent);
  if (previous && (previous.schema !== 1 || previous.id !== intent.id)) throw new Error('Previous plan belongs to another intent/schema');
  const targetIdentity = targets => targets.map(t => [t.path, t.level, t.syncWith ?? null]);
  if (previous && JSON.stringify(targetIdentity(previous.targets)) !==
    JSON.stringify(targetIdentity(intent.targets))) throw new Error('Release targets/levels changed; explicitly revise the logical intent');
  const baseSha = git(repo, ['rev-parse', '--verify', `${base}^{commit}`]);
  // A release helper must not silently drop a competing release's files/entry.
  requireIntegratedBase(repo, baseSha);
  if (intent.changelog) {
    safePath(repo, intent.changelog.path);
    let baseChangelog;
    try { baseChangelog = git(repo, ['show', `${baseSha}:${intent.changelog.path}`]); }
    catch (error) {
      if (!git(repo, ['ls-tree', baseSha, '--', intent.changelog.path])) {
        throw new Error('Changelog absent from base; handle its initial release explicitly');
      }
      throw error;
    }
    if (baseChangelog.includes(`<!-- wstack-release:${intent.id} -->`)) {
      throw new Error('This intent is already on the base; do not release it again');
    }
  }
  let reconciled = false;
  const planned = new Map();
  // Resolve primaries first; companion order in the intent is immaterial.
  for (const target of [...intent.targets].sort((a, b) => Number(a.syncWith !== undefined) - Number(b.syncWith !== undefined))) {
    const path = safePath(repo, target.path);
    const current = versionSource(target.path, read(path));
    const old = previous?.targets.find(t => t.path === target.path);
    let baseContent;
    try { baseContent = git(repo, ['show', `${baseSha}:${target.path}`]); }
    catch (error) {
      if (!git(repo, ['ls-tree', baseSha, '--', target.path])) {
        throw new Error(`Version target ${target.path} is absent from the base; a new version file needs explicit handling; nothing was changed`);
      }
      throw error;
    }
    const from = versionSource(target.path, baseContent).version;
    compare(current.version, from);
    const primary = target.syncWith === undefined ? null : planned.get(target.syncWith);
    if (primary && from !== primary.from) throw new Error(`Synchronized version ${target.path} differs from ${target.syncWith} on base; reconcile explicitly`);
    const initial = primary ? primary.to : bump(from, target.level);
    const to = primary ? primary.to : old && compare(old.to, from) > 0 ? old.to : initial;
    if (old && to !== old.to) reconciled = true;
    if (current.version !== from && current.version !== to && current.version !== old?.to) {
      throw new Error(`Unrelated version edit in ${target.path}: ${current.version}`);
    }
    planned.set(target.path, { path: target.path, kind: current.kind,
      ...(primary ? { syncWith: target.syncWith } : { level: target.level }), from, before: current.version, to });
  }
  const targets = intent.targets.map(t => planned.get(t.path));
  let changelog = null;
  if (intent.changelog) {
    const content = read(safePath(repo, intent.changelog.path));
    if (!hasUnreleased(content) && (!datedHeadings(content).length || !intent.changelog.target)) {
      throw new Error('Expected [Unreleased] or dated [version] headings with an explicit changelog target');
    }
    if (targets.some(t => t.path === intent.changelog.path)) throw new Error('Changelog cannot also be a version source');
    changelog = { ...intent.changelog,
      version: intent.changelog.target ? targets.find(t => t.path === intent.changelog.target).to : null,
      previousVersion: previous?.changelog?.version ?? null };
  }
  return { schema: 1, id: intent.id, date: previous?.date || intent.date, summary: intent.summary,
    baseRef: base, base: baseSha, targets, changelog, reconciled };
}

function updateChangelog(content, plan) {
  if (content.includes('\r\n')) return updateChangelog(content.replaceAll('\r\n', '\n'), plan).replaceAll('\n', '\r\n');
  if (!hasUnreleased(content) && (!datedHeadings(content).length || !plan.changelog.version)) {
    throw new Error('Expected [Unreleased] or dated [version] headings with an explicit changelog target');
  }
  const marker = `<!-- wstack-release:${plan.id} -->`;
  const lines = content.split('\n');
  const matches = lines.filter(line => line.includes(marker));
  if (matches.length > 1 || matches.some(line => !line.startsWith('- ') || !line.endsWith(marker))) {
    throw new Error('Ambiguous release intent marker; reconcile changelog explicitly');
  }
  const label = plan.changelog.version || 'Unreleased';
  const headings = [...content.matchAll(/^## \[([^\]]+)\][^\n]*$/gm)];
  if (headings.filter(heading => heading[1] === label).length > 1) throw new Error('Duplicate changelog release heading; reconcile explicitly');
  const markerIndex = content.indexOf(marker);
  const existingHeading = headings.filter(heading => heading.index < markerIndex).at(-1);
  if (matches.length && existingHeading?.[1] === label) {
    // Preserve a deliberate category choice and all surrounding text on resume.
    return content.replace(matches[0], `- ${plan.summary} ${marker}`);
  }
  let result = lines.filter(line => !line.includes(marker)).join('\n');
  const heading = plan.changelog.version ? `## [${plan.changelog.version}] - ${plan.date}` : '## [Unreleased]';
  const headingPattern = plan.changelog.version ?
    new RegExp(`^## \\[${plan.changelog.version.replaceAll('.', '\\.')}\\][^\\n]*$`, 'm') : /^## \[Unreleased\][^\n]*$/m;
  if (!headingPattern.test(result)) {
    const unreleased = /^## \[Unreleased\][^\n]*(?:\n|$)/m.exec(result);
    const next = unreleased ? result.indexOf('\n## ', unreleased.index + unreleased[0].length - 1) : -1;
    const insert = unreleased ? (next < 0 ? result.length : next + 1) : datedHeadings(result)[0].index;
    const prefix = result.slice(0, insert);
    const spacing = prefix.endsWith('\n\n') ? '' : prefix.endsWith('\n') ? '\n' : '\n\n';
    result = prefix + spacing + `${heading}\n\n` + result.slice(insert);
  }
  const match = headingPattern.exec(result);
  const start = match.index + match[0].length;
  const next = result.indexOf('\n## ', start);
  const end = next < 0 ? result.length : next;
  const section = result.slice(start, end);
  // Keep other release entries, including a competing entry with the old number.
  const added = /\n### Added[^\n]*\n/.exec(section);
  const bullet = `- ${plan.summary} ${marker}\n`;
  const sectionStart = added ? start + added.index + added[0].length : start;
  result = added ? result.slice(0, sectionStart) + bullet + result.slice(sectionStart) :
    result.slice(0, start) + `\n\n### Added\n${bullet}` + result.slice(start);
  return result;
}

function atomicWrite(path, content) {
  const temp = `${path}.wstack-${process.pid}-${Math.random().toString(16).slice(2)}`;
  let fd;
  try {
    fd = openSync(temp, 'wx', statSync(path).mode);
    writeFileSync(fd, content); fsyncSync(fd); closeSync(fd); fd = undefined;
    renameSync(temp, path);
  } finally { if (fd !== undefined) closeSync(fd); rmSync(temp, { force: true }); }
}

function requireIntegratedBase(repo, base) {
  try { git(repo, ['merge-base', '--is-ancestor', base, 'HEAD']); }
  catch (error) {
    if (error.status === 1) throw new Error('Integrate the base into HEAD first; nothing was changed');
    throw error;
  }
}

export function applyRelease({ repo, plan }) {
  if (plan?.schema !== 1) throw new Error('Unsupported release plan');
  validateIntent({ ...plan, targets: plan.targets });
  const lock = git(repo, ['rev-parse', '--path-format=absolute', '--git-path', 'wstack-ship-release.lock']);
  try { mkdirSync(lock); } catch (error) {
    if (error.code === 'EEXIST') throw new Error(`Release writer busy or interrupted: ${lock}; inspect the owner before removing this lock`);
    throw error;
  }
  try {
    if (git(repo, ['rev-parse', '--verify', `${plan.baseRef}^{commit}`]) !== plan.base) throw new Error('Base moved; replan this intent before applying');
    requireIntegratedBase(repo, plan.base);
    for (const target of plan.targets.filter(t => t.syncWith !== undefined)) {
      const primary = plan.targets.find(t => t.path === target.syncWith);
      if (target.to !== primary.to || target.from !== primary.from) throw new Error('Synchronized plan versions differ; replan explicitly');
    }
    const updates = plan.targets.map(target => {
      semver(target.to);
      if (compare(target.to, target.from) <= 0) throw new Error('Planned version must exceed base');
      const path = safePath(repo, target.path), content = read(path);
      const current = versionSource(target.path, content).version;
      if (current !== target.before && current !== target.to) throw new Error(`Version changed since plan: ${target.path}; replan explicitly`);
      return { path, name: target.path, content, updated: setVersion(target.path, content, target.to) };
    });
    if (plan.changelog) {
      const path = safePath(repo, plan.changelog.path), content = read(path);
      updates.push({ path, name: plan.changelog.path, content, updated: updateChangelog(content, plan) });
    }
    const changed = [];
    // All targets are preflighted. Interrupted multi-file writes resume with this
    // same saved plan: each file accepts either its before or planned version.
    for (const update of updates) if (update.content !== update.updated) {
      atomicWrite(update.path, update.updated); changed.push(update.name);
    }
    return { id: plan.id, changed, targets: plan.targets.map(({ path, to }) => ({ path, version: to })) };
  } finally { rmSync(lock, { recursive: true }); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [command, file] = process.argv.slice(2);
    const input = JSON.parse(read(file));
    const output = command === 'detect' ? detectSources(input.repo, input) : command === 'plan' ? planRelease(input) :
      command === 'apply' ? applyRelease(input) : (() => { throw new Error('Usage: release.mjs detect|plan|apply INPUT_JSON'); })();
    process.stdout.write(JSON.stringify(output, null, 2) + '\n');
  } catch (error) { process.stderr.write(`${error.message}\n`); process.exitCode = 1; }
}
