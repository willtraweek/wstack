#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const START = '<!-- wstack-ship:start -->';
export const END = '<!-- wstack-ship:end -->';
const required = (value, label) => {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} must be a nonempty string`);
};

export function validateReceipt(receipt) {
  if (receipt?.schema !== 1) throw new Error('Unsupported wstack-ship receipt schema');
  for (const key of ['base', 'head', 'diff']) required(receipt[key], key);
  required(receipt.release?.id, 'release.id');
  if (!Array.isArray(receipt.release.targets)) throw new Error('release.targets must be an array');
  for (const key of ['checks', 'reviews', 'unresolved', 'skipped']) {
    if (!Array.isArray(receipt[key])) throw new Error(`${key} must be an array`);
  }
  for (const item of [...receipt.checks, ...receipt.reviews]) {
    for (const key of ['id', 'base', 'revision', 'diff', 'environment', 'result']) required(item[key], key);
    if (!['pass', 'fail', 'unavailable'].includes(item.result)) throw new Error('Invalid evidence result');
    if (!Array.isArray(item.scope) || !item.scope.every(validScope)) throw new Error('Invalid evidence scope');
  }
  for (const item of receipt.skipped) {
    for (const key of ['step', 'scope', 'source', 'reason']) required(item[key], `skipped.${key}`);
  }
  return receipt;
}

function bounds(body) {
  const starts = [...body.matchAll(/<!-- wstack-ship:start -->/g)];
  const ends = [...body.matchAll(/<!-- wstack-ship:end -->/g)];
  if (!starts.length && !ends.length) return null;
  if (starts.length !== 1 || ends.length !== 1 || starts[0].index > ends[0].index) {
    throw new Error('Ambiguous or incomplete wstack-ship markers; preserve body and repair explicitly');
  }
  return [starts[0].index, ends[0].index + END.length];
}

export function parseReceipt(body) {
  const range = bounds(body);
  if (!range) return null;
  const block = body.slice(range[0] + START.length, range[1] - END.length).trim().replaceAll('\r\n', '\n');
  const match = /^```json\n([\s\S]*)\n```$/.exec(block);
  if (!match) throw new Error('Expected JSON fence inside wstack-ship markers');
  return validateReceipt(JSON.parse(match[1]));
}

export function renderReceipt(receipt) {
  validateReceipt(receipt);
  // Escaping angle brackets prevents strings from manufacturing receipt markers.
  const data = JSON.stringify(receipt, null, 2).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e');
  return `${START}\n\`\`\`json\n${data}\n\`\`\`\n${END}`;
}

export function updateReceipt(body, receipt) {
  const block = renderReceipt(receipt);
  const range = bounds(body);
  if (range) return body.slice(0, range[0]) + block + body.slice(range[1]);
  return body + (body ? (body.endsWith('\n') ? '\n' : '\n\n') : '') + block + '\n';
}

function validScope(path) {
  return typeof path === 'string' && (path === '*' ||
    (path.length > 0 && !path.startsWith('/') && !path.includes('\\') &&
      !path.split('/').some((part, index, parts) => part === '..' || part === '.' || (!part && index < parts.length - 1)) &&
      !path.includes('*')));
}

const intersects = (scope, path) => scope === '*' || path === scope ||
  (scope.endsWith('/') && path.startsWith(scope));

export function reusableEvidence(receipt, current) {
  validateReceipt(receipt);
  for (const key of ['base', 'head', 'diff', 'environment']) required(current[key], `current.${key}`);
  if (current.changedFiles !== undefined && (!Array.isArray(current.changedFiles) ||
    !current.changedFiles.every(path => validScope(path) && path !== '*' && !path.endsWith('/')))) {
    throw new Error('changedFiles must contain repository-relative file paths');
  }
  return ['checks', 'reviews'].flatMap(kind => receipt[kind].map(item => {
    const isReview = kind === 'reviews';
    const hasCoveredFileChange = Boolean(current.changedFiles?.some(path => item.scope.some(scope => intersects(scope, path))));
    const rebasedCleanly = isReview &&
      current.rebaseVerified?.fromBase === item.base &&
      current.rebaseVerified?.toBase === current.base &&
      current.rebaseVerified?.fromRevision === item.revision &&
      current.rebaseVerified?.fromDiff === item.diff &&
      current.rebaseVerified?.toRevision === current.head &&
      current.rebaseVerified?.toDiff === current.diff &&
      current.rebaseVerified?.diffUnchanged === true &&
      current.rebaseVerified?.dependenciesUnchanged === true;
    const sameBaseline = current.changesComplete === true && Boolean(current.changedFiles) &&
      current.changesFrom?.revision === item.revision && current.changesFrom?.diff === item.diff;
    let reason;
    if (item.environment !== current.environment) reason = 'environment changed';
    else if (!item.scope.length) reason = 'scope unknown';
    else if (item.base !== current.base) {
      if (!rebasedCleanly) reason = 'base changed';
      else if (hasCoveredFileChange) {
        reason = !sameBaseline ? 'changed inputs unknown'
          : (current.nonBehavioralOnly === true ? 'non-behavioral cleanup only' : 'covered inputs changed');
      } else reason = 'rebased with unchanged diff and dependencies';
    }
    else if (item.revision === current.head && item.diff === current.diff) reason = 'same revision and diff';
    else if (!sameBaseline) reason = 'changed inputs unknown';
    else if (hasCoveredFileChange) {
      reason = (isReview && current.nonBehavioralOnly === true) ? 'non-behavioral cleanup only' : 'covered inputs changed';
    } else reason = 'covered inputs unchanged';
    return { kind, id: item.id, result: item.result,
      reusable: ['same revision and diff', 'covered inputs unchanged', 'non-behavioral cleanup only',
        'rebased with unchanged diff and dependencies'].includes(reason), reason };
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [command, first, second] = process.argv.slice(2);
    const read = path => readFileSync(path, 'utf8');
    const json = path => JSON.parse(read(path));
    if (command === 'parse') process.stdout.write(JSON.stringify(parseReceipt(read(first)), null, 2) + '\n');
    else if (command === 'render') process.stdout.write(renderReceipt(json(first)) + '\n');
    else if (command === 'update') process.stdout.write(updateReceipt(read(first), json(second)));
    else if (command === 'reuse') process.stdout.write(JSON.stringify(reusableEvidence(json(first), json(second)), null, 2) + '\n');
    else throw new Error('Usage: receipt.mjs parse BODY | render JSON | update BODY JSON | reuse JSON CURRENT_JSON');
  } catch (error) { process.stderr.write(`${error.message}\n`); process.exitCode = 1; }
}
