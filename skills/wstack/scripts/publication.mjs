#!/usr/bin/env node
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Resolve provider registration symlinks before locating the pack.
const root = resolve(dirname(realpathSync(fileURLToPath(import.meta.url))), '../../..');
const read = (root, path) => {
  if (!/^skills\//.test(path) || path.split('/').some(part => !part || part === '.' || part === '..')) throw new Error(`Unsafe source path: ${path}`);
  const actual = realpathSync(resolve(root, path));
  if (!actual.startsWith(realpathSync(root) + sep)) throw new Error(`Asset leaves the checkout: ${path}`);
  return readFileSync(actual);
};
const catalog = root => JSON.parse(readFileSync(resolve(root, 'skills/manifest.json'), 'utf8')).skills;
export const declarationPath = name => name === 'improve'
  ? 'skills/wstack/references/publication/improve.json' // The submodule is read-only.
  : `skills/${name}/references/gbrain-files.json`;

function inventory(root, directory) {
  return readdirSync(resolve(root, directory), { withFileTypes: true }).flatMap(entry => {
    if (entry.name.startsWith('.') || ['test', 'tests', 'fixtures', 'node_modules', 'publication'].includes(entry.name) ||
        /^(?:gbrain-files\.json|routing-eval\.jsonl|skillopt-benchmark\.jsonl)$/.test(entry.name)) return [];
    const path = `${directory}/${entry.name}`;
    return entry.isDirectory() ? inventory(root, path) : [path];
  });
}

// Only concrete file references are dependencies; named skill calls are separate
// catalog operations. Keep navigation indexes without importing every indexed skill.
function references(root, path) {
  if (!path.endsWith('.md')) return [];
  const text = read(root, path).toString('utf8');
  const links = [...text.matchAll(/\]\(([^\s)]+)(?:\s+"[^"]*")?\)/g)].map(match => match[1]);
  // Shell examples can put a shared helper after a quoted <skillpack-root>.
  const codePaths = [
    ...[...text.matchAll(/`(skills\/[\w./-]+\.[\w]+)`/g)].map(match => match[1]),
    ...[...text.matchAll(/\bskills\/conventions\/[\w./-]+\.[\w]+/g)].map(match => match[0]),
  ];
  return [...links, ...codePaths].flatMap(link => {
    const target = link.split('#')[0];
    if (!target || /^(?:[a-z]+:|\/|~|<)/i.test(target)) return [];
    const candidate = target.startsWith('skills/') ? target : relative(root, resolve(root, dirname(path), target)).split(sep).join('/');
    if (!candidate.startsWith('skills/') || candidate.endsWith('/SKILL.md') || !extname(candidate) ||
        candidate.endsWith('/gbrain-files.json') || candidate.includes('/references/publication/') || !existsSync(resolve(root, candidate))) return [];
    // An index is a navigation aid, not a request to load all its targets.
    if (path.endsWith('/index.md') && !/LICENSE/.test(candidate)) return [];
    return [candidate];
  });
}

export function generateDeclaration(root, name) {
  const entry = catalog(root).find(skill => skill.name === name);
  if (!entry) throw new Error(`Unknown skill: ${name}`);
  const sourceEntry = `skills/${entry.path}`;
  const sourceDirectory = dirname(sourceEntry);
  const ownPrefix = `skills/${name}/`;
  const aliases = new Map();
  const destination = source => {
    if (source.startsWith('skills/conventions/')) return source;
    if (source.startsWith(sourceDirectory + '/')) return ownPrefix + source.slice(sourceDirectory.length + 1);
    // GBrain accepts own files and conventions, never raw sibling-skill paths.
    return ownPrefix + 'references/shared/' + source.slice('skills/'.length);
  };
  const pending = inventory(root, sourceDirectory);
  // improve's license is above its nested entrypoint, outside our writable tree.
  if (name === 'improve') pending.push('skills/improve/LICENSE.md');
  while (pending.length) {
    const source = pending.shift();
    const path = destination(source);
    if (aliases.has(path)) continue;
    read(root, source); // Validate containment, including symlinks, before emission.
    aliases.set(path, source);
    pending.push(...references(root, source));
  }
  const main = `skills/${name}/SKILL.md`;
  const paths = [...aliases.keys()].sort();
  if (paths.length > 64) throw new Error(`GBrain file limit exceeded for ${name}: ${paths.length}`);
  return { name, files: paths.map(path => {
    const source = aliases.get(path);
    const extension = extname(path);
    const file_class = path === main ? 'prose' : /\.(?:[cm]?js|[cm]?ts|py|sh)$/.test(path) ? 'script' :
      /\.(?:md|json|ya?ml|toml)$/.test(path) ? 'reference' : 'asset';
    const media_type = extension === '.md' ? 'text/markdown' : extension === '.json' ? 'application/json' :
      /\.[cm]?js$/.test(path) ? 'text/javascript' : /\.(?:py|sh|[cm]?ts|ya?ml|toml)$/.test(path) ? 'text/plain' :
      extension === '.svg' ? 'image/svg+xml' : 'application/octet-stream';
    return { path, file_class, audience: ['readers'], media_type,
      // A flat closure avoids cycles in prose links; loading remains conditional.
      depends_on: path === main ? paths.filter(other => other !== main) : [],
      ...(source === path ? {} : { source_path: source }) };
  }) };
}

export function materialize(root, declaration) {
  return { name: declaration.name, files: declaration.files.map(({ source_path, ...file }) => {
    if (!(file.path.startsWith(`skills/${declaration.name}/`) || file.path.startsWith('skills/conventions/')) ||
        file.path.split('/').some(part => !part || part === '.' || part === '..')) {
      throw new Error(`Not a skill/conventions asset: ${file.path}`);
    }
    // source_path is local declaration metadata, never a GBrain API parameter.
    return { ...file, encoding: 'base64', content: read(root, source_path ?? file.path).toString('base64') };
  }) };
}

function main(args) {
  if (args[0] === '--write' || args[0] === '--check') {
    const stale = [];
    for (const { name } of catalog(root)) {
      const path = declarationPath(name);
      const expected = JSON.stringify(generateDeclaration(root, name), null, 2) + '\n';
      if (existsSync(resolve(root, path)) && read(root, path).toString('utf8') === expected) continue;
      stale.push(path);
      if (args[0] === '--write') {
        const output = resolve(root, path);
        let parent = dirname(output);
        while (!existsSync(parent)) parent = dirname(parent);
        if (!realpathSync(parent).startsWith(realpathSync(root) + sep)) throw new Error(`Output leaves the checkout: ${path}`);
        if (lstatSync(output, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error(`Output is a symlink: ${path}`);
        mkdirSync(dirname(output), { recursive: true });
        writeFileSync(output, expected);
      }
    }
    if (args[0] === '--check' && stale.length) throw new Error(`Stale delivery declarations:\n${stale.join('\n')}\nRun publication.mjs --write`);
    console.log(JSON.stringify({ skills: catalog(root).length, [args[0] === '--write' ? 'updated' : 'stale']: stale }));
    return;
  }
  const name = args[0] ?? 'wstack';
  if (!catalog(root).some(skill => skill.name === name)) throw new Error(`Unknown skill: ${name}`);
  const declaration = JSON.parse(read(root, declarationPath(name)).toString('utf8'));
  if (declaration.name !== name) throw new Error(`Wrong declaration for ${name}`);
  console.log(JSON.stringify(materialize(root, declaration), null, 2));
}
if (process.argv[1] && (pathToFileURL(resolve(process.argv[1])).href === import.meta.url ||
    realpathSync(process.argv[1]) === fileURLToPath(import.meta.url))) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
