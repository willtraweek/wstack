#!/usr/bin/env bun
// Deterministic helpers for the teach skill's mastery graph. This script
// parses the strict YAML subset documented in TOPIC-GRAPH-FORMAT.md.

import {
  closeSync,
  constants as fsConstants,
  existsSync,
  fchmodSync,
  fstatSync,
  fsyncSync,
  lstatSync,
  linkSync,
  mkdirSync,
  openSync,
  readSync,
  readFileSync,
  realpathSync,
  readdirSync,
  renameSync,
  unlinkSync,
  writeSync,
} from 'node:fs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { homedir, hostname as systemHostname } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';

const STATUSES = new Set(['untaught', 'claimed', 'practicing', 'stalled', 'mastered']);
const MODES = new Set(['lesson', 'review', 'quiz']);
export const LEGACY_GRAPH_SCHEMA_VERSION = 0;
export const CURRENT_GRAPH_SCHEMA_VERSION = 2;
const RESULT_FIELDS = new Set([
  'attempt_id',
  'node',
  'score',
  'mode',
  'closed_book',
  'timed',
  'missed',
  'exercised',
  'hints',
  'date',
  'provenance',
]);
const PARSED_RESULT_FIELDS = new Set([
  'raw',
  'attempt_id',
  'node',
  'correct',
  'total',
  'mode',
  'closed_book',
  'timed',
  'missed',
  'exercised',
  'hints',
  'date',
  'provenance',
]);
const RAW_GRAPH_ALLOWED_KEYS = new Set(['schema_version', 'ledger_cursor', 'ledger_head_hash', 'nodes']);
const RAW_NODE_REQUIRED_KEYS = new Set([
  'id',
  'label',
  'requires',
  'status',
  'mastery_bar',
  'evidence',
  'exercises',
]);
const RAW_NODE_OPTIONAL_KEYS = new Set([
  'last_success',
  'next_due',
  'review_interval_days',
  'success_count',
  'failure_count',
  'last_result',
  'stalled_reason',
]);
const RAW_NODE_ALLOWED_KEYS = new Set([...RAW_NODE_REQUIRED_KEYS, ...RAW_NODE_OPTIONAL_KEYS]);
const RAW_NODE_STRING_KEYS = ['id', 'label', 'status', 'mastery_bar'];
const RAW_NODE_ARRAY_KEYS = ['requires', 'evidence', 'exercises'];
const RAW_NODE_NULLABLE_STRING_KEYS = ['last_success', 'next_due', 'last_result', 'stalled_reason'];
const RAW_NODE_COUNTER_KEYS = ['review_interval_days', 'success_count', 'failure_count'];
const GRAPH_FILE_NAME = 'TOPIC-GRAPH.md';
const LOCK_FILE_NAME = '.teach-graph.lock';
const DEFAULT_LOCK_TTL_MS = 60_000;
const DEFAULT_LOCK_WAIT_MS = 2_000;
const DEFAULT_LOCK_RETRY_MS = 25;
const LOCK_RECORD_BYTES = 4_096;
const NOFOLLOW = fsConstants.O_NOFOLLOW ?? 0;
const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SHA256_RE = /^[0-9a-f]{64}$/;
const NODE_ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const RESERVED_NODE_IDS = new Set(['none', 'null']);
const LEDGER_DIR_NAME = 'assessment-ledger';
const ISSUED_DIR_NAME = 'issued';
const RESERVATION_SCHEMA = 'teach.attempt-reservation.v1';
const ASSESSMENT_SCHEMA = 'teach.assessment.v1';
const GRAPH_CHANGE_SCHEMA = 'teach.graph-change.v1';
const BASELINE_FILE_NAME = '000000000001-legacy-baseline.json';
const RECORD_FILE_RE = /^(\d{12})-(legacy-baseline|topology-append|[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.json$/;
const EFFECT_TEMP_RE = /^\.(.+\.json)\.teach-tmp\.(\d+)\.([A-Za-z0-9_-]{8,128})$/;
const EFFECT_KINDS = new Set(['reservation', 'assessment_record', 'legacy_baseline', 'graph_change_record']);
const MAX_LEDGER_SEQUENCE = 999_999_999_999;

function isValidNodeId(value) {
  return typeof value === 'string' && NODE_ID_RE.test(value) && !RESERVED_NODE_IDS.has(value);
}

function usage() {
  return `teach-graph <command> <workspace> [args]

Commands:
  scan [root] [--today YYYY-MM-DD]   # cross-topic due-review scan; root defaults to ~/brain/learning
  migrate <workspace> [--dry-run]
  expand <workspace> --from <workspace-relative-yaml> [--dry-run]
  issue-attempt <workspace> --node <id> --mode <lesson|review|quiz> --provenance <value>
  verify-ledger <workspace>
  validate <workspace>
  frontier <workspace> [--today YYYY-MM-DD]
  result <workspace> (--stdin | --from <workspace-relative-file>) [--today YYYY-MM-DD]
  status <workspace> [--today YYYY-MM-DD] [--topic "Name"]`;
}

function fail(message, code = 1) {
  console.error(message);
  process.exit(code);
}

function parseOptions(
  args,
  { command, allowed = [], minPositionals = 0, maxPositionals = 0 } = {},
) {
  const allowedSet = new Set(allowed);
  const out = { positional: [] };
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (!arg.startsWith('--')) {
      out.positional.push(arg);
      continue;
    }
    if (!allowedSet.has(arg)) throw new Error(`unknown ${command} option: ${arg}`);
    const key = arg.slice(2);
    if (hasOwn(out, key)) throw new Error(`duplicate option: ${arg}`);
    if (i + 1 >= args.length || args[i + 1].startsWith('--')) throw new Error(`missing value for option: ${arg}`);
    out[key] = args[i + 1];
    i += 1;
  }
  if (out.positional.length < minPositionals) throw new Error(`${command} requires ${minPositionals} positional argument${minPositionals === 1 ? '' : 's'}`);
  if (out.positional.length > maxPositionals) throw new Error(`unexpected ${command} argument: ${out.positional[maxPositionals]}`);
  return out;
}

function parseIssueOptions(args) {
  const out = {};
  for (let index = 0; index < args.length; index += 1) {
    const option = args[index];
    if (!['--node', '--mode', '--provenance'].includes(option)) {
      throw new Error(option.startsWith('--') ? `unknown issue-attempt option: ${option}` : `unexpected issue-attempt argument: ${option}`);
    }
    const key = option.slice(2);
    if (hasOwn(out, key)) throw new Error(`duplicate option: ${option}`);
    if (index + 1 >= args.length || args[index + 1].startsWith('--')) throw new Error(`missing value for option: ${option}`);
    out[key] = args[index + 1];
    index += 1;
  }
  for (const key of ['node', 'mode', 'provenance']) {
    if (!hasOwn(out, key)) throw new Error(`missing required option: --${key}`);
  }
  return out;
}

function parseResultOptions(args) {
  const out = { positional: [], stdin: false };
  for (let index = 0; index < args.length; index += 1) {
    const option = args[index];
    if (option === '--stdin') {
      if (out.stdin) throw new Error('duplicate option: --stdin');
      out.stdin = true;
      continue;
    }
    if (option === '--today' || option === '--from') {
      const key = option.slice(2);
      if (hasOwn(out, key)) throw new Error(`duplicate option: ${option}`);
      if (index + 1 >= args.length || args[index + 1].startsWith('--')) {
        throw new Error(`missing value for option: ${option}`);
      }
      out[key] = args[index + 1];
      index += 1;
      continue;
    }
    if (option.startsWith('--')) throw new Error(`unknown result option: ${option}`);
    out.positional.push(option);
  }
  if (out.positional.length > 1) throw new Error(`unexpected result argument: ${out.positional[1]}`);
  const inputCount = Number(out.stdin) + Number(hasOwn(out, 'from')) + out.positional.length;
  if (inputCount === 0) throw new Error('result requires exactly one input: --stdin or --from <workspace-relative-file>');
  if (inputCount > 1) throw new Error('result accepts only one input: --stdin, --from, or one argv-safe positional line');
  return out;
}

function parseMigrateOptions(args) {
  let dryRun = false;
  for (const arg of args) {
    if (arg === '--dry-run') {
      if (dryRun) throw new Error('duplicate option: --dry-run');
      dryRun = true;
      continue;
    }
    if (arg.startsWith('--')) throw new Error(`unknown migrate option: ${arg}`);
    throw new Error(`unexpected migrate argument: ${arg}`);
  }
  return { dryRun };
}

function parseExpandOptions(args) {
  const out = { dryRun: false };
  for (let index = 0; index < args.length; index += 1) {
    const option = args[index];
    if (option === '--dry-run') {
      if (out.dryRun) throw new Error('duplicate option: --dry-run');
      out.dryRun = true;
      continue;
    }
    if (option !== '--from') {
      throw new Error(option.startsWith('--') ? `unknown expand option: ${option}` : `unexpected expand argument: ${option}`);
    }
    if (hasOwn(out, 'from')) throw new Error('duplicate option: --from');
    if (index + 1 >= args.length || args[index + 1].startsWith('--')) throw new Error('missing value for option: --from');
    out.from = args[index + 1];
    index += 1;
  }
  if (!hasOwn(out, 'from')) throw new Error('missing required option: --from');
  return out;
}

export function todayString(now = new Date()) {
  const d = now;
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function validDate(value) {
  if (value === null || value === undefined || value === '') return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function dateAdd(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + Number(days || 0));
  return d.toISOString().slice(0, 10);
}

function splitFlowItems(body) {
  const items = [];
  let cur = '';
  let quote = null; // '"' | "'" | null
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (quote) {
      cur += ch;
      if (quote === '"' && ch === '\\') {
        // JSON escape inside a double-quoted segment: consume the next char
        // verbatim so an escaped quote (\") cannot close the segment.
        if (i + 1 < body.length) {
          cur += body[i + 1];
          i += 1;
        }
      } else if (ch === quote) {
        if (quote === "'" && body[i + 1] === "'") {
          cur += body[i + 1]; // YAML '' escape for a literal single quote
          i += 1;
        } else {
          quote = null;
        }
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
    } else if (ch === ',') {
      items.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (quote) throw new Error(`unterminated quote in flow array: [${body}]`);
  items.push(cur);
  return items;
}

export function scalar(value) {
  const raw = String(value ?? '').trim();
  if (raw === 'null' || raw === '~' || raw === '') return null;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(raw)) return Number(raw);
  if (raw.startsWith('"') && raw.endsWith('"')) return JSON.parse(raw);
  if (raw.startsWith("'") && raw.endsWith("'")) return raw.slice(1, -1).replaceAll("''", "'");
  if (raw.startsWith('[') && raw.endsWith(']')) {
    const body = raw.slice(1, -1).trim();
    if (!body) return [];
    return splitFlowItems(body).map((part) => scalar(part.trim()));
  }
  return raw;
}

export function parseKeyValue(line) {
  const match = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line.trim());
  if (!match) throw new Error(`invalid key/value line: ${line}`);
  return [match[1], scalar(match[2])];
}

export function extractYaml(markdown) {
  const matches = [...markdown.matchAll(/^ {0,3}```ya?ml[ \t]*\r?\n([\s\S]*?)^ {0,3}```[ \t]*(?=\r?$)/gm)];
  if (matches.length !== 1) {
    throw new Error(`TOPIC-GRAPH.md must contain exactly one yaml code block (found ${matches.length})`);
  }
  const [match] = matches;
  return { yaml: match[1], start: match.index, end: match.index + match[0].length };
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

export function canonicalJson(value) {
  const active = new WeakSet();
  function encode(node) {
    if (node === null) return 'null';
    if (typeof node === 'string' || typeof node === 'boolean') return JSON.stringify(node);
    if (typeof node === 'number') {
      if (!Number.isFinite(node)) throw new Error('canonical JSON rejects non-finite numbers');
      return JSON.stringify(node);
    }
    if (typeof node !== 'object') {
      throw new Error(`canonical JSON rejects ${typeof node}`);
    }
    if (active.has(node)) throw new Error('canonical JSON rejects cyclic values');
    active.add(node);
    try {
      if (Array.isArray(node)) {
        const canonicalKeys = new Set(['length', ...Array.from({ length: node.length }, (_, index) => String(index))]);
        const ownKeys = Reflect.ownKeys(node);
        if (ownKeys.some((key) => typeof key !== 'string' || !canonicalKeys.has(key)) || ownKeys.length !== canonicalKeys.size) {
          throw new Error('canonical JSON rejects sparse arrays and extra array properties');
        }
        const items = [];
        for (let index = 0; index < node.length; index += 1) {
          if (!hasOwn(node, index)) throw new Error('canonical JSON rejects sparse arrays');
          items.push(encode(node[index]));
        }
        return `[${items.join(',')}]`;
      }
      if (![Object.prototype, null].includes(Object.getPrototypeOf(node))) {
        throw new Error('canonical JSON accepts only plain objects');
      }
      if (Object.getOwnPropertySymbols(node).length) {
        throw new Error('canonical JSON rejects symbol keys');
      }
      const entries = Object.keys(node)
        .sort()
        .map((key) => `${JSON.stringify(key)}:${encode(node[key])}`);
      return `{${entries.join(',')}}`;
    } finally {
      active.delete(node);
    }
  }
  return encode(value);
}

export function sha256Hex(bytesOrString) {
  return createHash('sha256').update(bytesOrString).digest('hex');
}

function canonicalFileBytes(value) {
  return Buffer.from(canonicalJson(value), 'utf8');
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value) &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value));
}

function assertExactKeys(value, expected, label) {
  if (!isPlainObject(value)) throw new Error(`${label}: must be an object`);
  const actual = Object.keys(value).sort();
  const wanted = [...expected].sort();
  for (const key of actual) {
    if (!wanted.includes(key)) throw new Error(`${label}.${key}: unknown key`);
  }
  for (const key of wanted) {
    if (!hasOwn(value, key)) throw new Error(`${label}.${key}: missing required key`);
  }
}

function assertSha256(value, label) {
  if (typeof value !== 'string' || !SHA256_RE.test(value)) {
    throw new Error(`${label}: must be a 64-character lower-case SHA-256`);
  }
}

function assertUuidV4(value, label = 'attempt_id') {
  if (typeof value !== 'string' || !UUID_V4_RE.test(value)) {
    throw new Error(`${label}: must be a canonical lower-case UUID v4`);
  }
}

function assertUtcIsoInstant(value, label) {
  if (typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) {
    throw new Error(`${label}: must be a canonical UTC ISO instant`);
  }
}

function assertGraphCursorHead(value, label = 'graph') {
  assertExactKeys(value, ['schema_version', 'ledger_cursor', 'ledger_head_hash'], label);
  if (value.schema_version !== 2) throw new Error(`${label}.schema_version: must be 2`);
  if (!Number.isSafeInteger(value.ledger_cursor) || value.ledger_cursor < 0 || value.ledger_cursor > MAX_LEDGER_SEQUENCE) {
    throw new Error(`${label}.ledger_cursor: must be a representable 12-digit sequence`);
  }
  if (value.ledger_head_hash !== null) assertSha256(value.ledger_head_hash, `${label}.ledger_head_hash`);
  if ((value.ledger_cursor === 0) !== (value.ledger_head_hash === null)) {
    throw new Error(`${label}: cursor 0 iff head is null`);
  }
}

function withoutKey(value, key) {
  const out = {};
  for (const [entryKey, entryValue] of Object.entries(value)) {
    if (entryKey !== key) out[entryKey] = entryValue;
  }
  return out;
}

export function semanticGraphState(graph) {
  validateRawGraph(graph);
  return {
    schema_version: graph.schema_version,
    nodes: graph.nodes.map((node) => normalizeNode(node)),
  };
}

export function semanticGraphHash(graph) {
  return sha256Hex(canonicalJson(semanticGraphState(graph)));
}

function hashRecordObject(record) {
  return sha256Hex(canonicalJson(withoutKey(record, 'record_hash')));
}

const NORMALIZED_NODE_KEYS = [
  'id', 'label', 'requires', 'status', 'mastery_bar', 'evidence', 'exercises',
  'last_success', 'next_due', 'review_interval_days', 'success_count',
  'failure_count', 'last_result', 'stalled_reason',
];

function validateNodeSnapshots(nodes, label) {
  if (!Array.isArray(nodes)) throw new Error(`${label}: must be an array`);
  for (const [index, node] of nodes.entries()) {
    assertExactKeys(node, NORMALIZED_NODE_KEYS, `${label}[${index}]`);
    if (!isValidNodeId(node.id)) throw new Error(`${label}[${index}].id: must be a non-reserved kebab-case node id`);
    if (typeof node.label !== 'string' || !node.label) throw new Error(`${label}[${index}].label: must be non-empty`);
    if (!STATUSES.has(node.status)) throw new Error(`${label}[${index}].status: invalid`);
    if (typeof node.mastery_bar !== 'string' || !node.mastery_bar) throw new Error(`${label}[${index}].mastery_bar: must be non-empty`);
    for (const key of ['last_success', 'next_due']) {
      if (node[key] !== null && (typeof node[key] !== 'string' || !node[key] || !validDate(node[key]))) {
        throw new Error(`${label}[${index}].${key}: invalid date`);
      }
    }
    for (const key of ['review_interval_days', 'success_count', 'failure_count']) {
      if (!Number.isSafeInteger(node[key]) || node[key] < 0) throw new Error(`${label}[${index}].${key}: invalid counter`);
    }
    for (const key of ['requires', 'exercises']) {
      if (node[key].some((id) => !isValidNodeId(id))) throw new Error(`${label}[${index}].${key}: invalid node id`);
    }
  }
  validateRawGraph({ schema_version: 1, nodes });
}

export function validateAttemptReservation(reservation, { filename } = {}) {
  assertExactKeys(reservation, [
    'reservation_schema', 'attempt_id', 'issued_at', 'target_node', 'mode',
    'provenance', 'graph_at_issue', 'reservation_hash',
  ], 'reservation');
  if (reservation.reservation_schema !== RESERVATION_SCHEMA) {
    throw new Error(`reservation.reservation_schema: must be ${RESERVATION_SCHEMA}`);
  }
  assertUuidV4(reservation.attempt_id, 'reservation.attempt_id');
  if (filename !== undefined && filename !== `${reservation.attempt_id}.json`) {
    throw new Error(`reservation filename does not match attempt_id: ${filename}`);
  }
  assertUtcIsoInstant(reservation.issued_at, 'reservation.issued_at');
  if (!isValidNodeId(reservation.target_node)) {
    throw new Error('reservation.target_node: must be a non-reserved kebab-case node id');
  }
  if (!MODES.has(reservation.mode)) throw new Error(`reservation.mode: invalid mode ${reservation.mode}`);
  validateProvenanceToken(reservation.provenance);
  assertGraphCursorHead(reservation.graph_at_issue, 'reservation.graph_at_issue');
  assertSha256(reservation.reservation_hash, 'reservation.reservation_hash');
  const computed = sha256Hex(canonicalJson(withoutKey(reservation, 'reservation_hash')));
  if (computed !== reservation.reservation_hash) throw new Error('reservation.reservation_hash: hash mismatch');
  return reservation;
}

function validateCanonicalResultShape(result, label = 'record.canonical_result') {
  assertExactKeys(result, [
    'attempt_id', 'node', 'correct', 'total', 'mode', 'closed_book', 'timed',
    'missed', 'exercised', 'hints', 'date', 'provenance',
  ], label);
  assertUuidV4(result.attempt_id, `${label}.attempt_id`);
  if (!isValidNodeId(result.node)) throw new Error(`${label}.node: must be a non-reserved kebab-case node id`);
  if (!Number.isSafeInteger(result.correct) || result.correct < 0 ||
      !Number.isSafeInteger(result.total) || result.total <= 0 || result.correct > result.total) {
    throw new Error(`${label}: invalid score`);
  }
  if (!MODES.has(result.mode)) throw new Error(`${label}.mode: invalid mode`);
  if (typeof result.closed_book !== 'boolean' || typeof result.timed !== 'boolean') {
    throw new Error(`${label}: closed_book and timed must be booleans`);
  }
  assertUniqueResultIds(result.missed, `${label}.missed`);
  assertUniqueResultIds(result.exercised, `${label}.exercised`);
  if (!Number.isSafeInteger(result.hints) || result.hints < 0) throw new Error(`${label}.hints: invalid`);
  if (typeof result.date !== 'string' || !result.date || !validDate(result.date)) throw new Error(`${label}.date: invalid`);
  validateProvenanceToken(result.provenance);
}

function validateRecordProvenance(provenance, resultProvenance) {
  if (resultProvenance === 'in-chat') {
    assertExactKeys(provenance, ['kind'], 'record.provenance');
    if (provenance.kind !== 'in_chat') throw new Error('record.provenance.kind: must be in_chat');
    return;
  }
  assertExactKeys(provenance, ['kind', 'path', 'sha256', 'size_bytes'], 'record.provenance');
  if (provenance.kind !== 'artifact') throw new Error('record.provenance.kind: must be artifact');
  if (provenance.path !== resultProvenance) throw new Error('record.provenance.path: does not match canonical result');
  validateProvenanceToken(provenance.path);
  assertSha256(provenance.sha256, 'record.provenance.sha256');
  if (!Number.isSafeInteger(provenance.size_bytes) || provenance.size_bytes < 0) {
    throw new Error('record.provenance.size_bytes: must be a non-negative safe integer');
  }
}

function validateOutcome(outcome, scope, nodesBefore, nodesAfter, canonicalResult) {
  assertExactKeys(outcome, ['pass', 'updated_node', 'transitions'], 'record.outcome');
  if (typeof outcome.pass !== 'boolean') throw new Error('record.outcome.pass: must be boolean');
  if (typeof outcome.updated_node !== 'string' || outcome.updated_node !== scope[0]) {
    throw new Error('record.outcome.updated_node: must equal the target mutation-scope node');
  }
  if (!Array.isArray(outcome.transitions)) throw new Error('record.outcome.transitions: must be an array');
  for (const [index, transition] of outcome.transitions.entries()) {
    assertExactKeys(transition, ['node', 'from', 'to'], `record.outcome.transitions[${index}]`);
    if (!scope.includes(transition.node) || !STATUSES.has(transition.from) || !STATUSES.has(transition.to) || transition.from === transition.to) {
      throw new Error(`record.outcome.transitions[${index}]: invalid transition`);
    }
  }
  if (outcome.pass !== resultPasses(canonicalResult)) throw new Error('record.outcome.pass: does not match canonical result');
  const expectedTransitions = scope.flatMap((id, index) => (
    nodesBefore[index].status === nodesAfter[index].status
      ? []
      : [{ node: id, from: nodesBefore[index].status, to: nodesAfter[index].status }]
  ));
  const transitionKey = (transition) => `${transition.node}\u0000${transition.from}\u0000${transition.to}`;
  const actualKeys = outcome.transitions.map(transitionKey);
  const expectedKeys = expectedTransitions.map(transitionKey);
  if (new Set(actualKeys).size !== actualKeys.length ||
      canonicalJson([...actualKeys].sort()) !== canonicalJson([...expectedKeys].sort())) {
    throw new Error('record.outcome.transitions: do not match node snapshot status deltas');
  }
}

export function validateAssessmentRecord(record, { filename } = {}) {
  assertExactKeys(record, [
    'ledger_schema', 'kind', 'sequence', 'attempt_id', 'recorded_at',
    'assessment_date', 'raw_result', 'canonical_result', 'result_sha256',
    'reservation_hash', 'provenance', 'graph', 'mutation_scope', 'nodes_before',
    'nodes_after', 'outcome', 'previous_hash', 'record_hash',
  ], 'record');
  if (record.ledger_schema !== ASSESSMENT_SCHEMA) throw new Error(`record.ledger_schema: must be ${ASSESSMENT_SCHEMA}`);
  if (record.kind !== 'assessment') throw new Error('record.kind: must be assessment');
  if (!Number.isSafeInteger(record.sequence) || record.sequence < 1 || record.sequence > MAX_LEDGER_SEQUENCE) {
    throw new Error('record.sequence: must be a representable 12-digit sequence');
  }
  assertUuidV4(record.attempt_id, 'record.attempt_id');
  const expectedName = `${String(record.sequence).padStart(12, '0')}-${record.attempt_id}.json`;
  if (filename !== undefined && filename !== expectedName) throw new Error(`record filename mismatch: expected ${expectedName}`);
  assertUtcIsoInstant(record.recorded_at, 'record.recorded_at');
  if (typeof record.assessment_date !== 'string' || !record.assessment_date || !validDate(record.assessment_date)) {
    throw new Error('record.assessment_date: must be YYYY-MM-DD');
  }
  if (typeof record.raw_result !== 'string') throw new Error('record.raw_result: must be a string');
  validateCanonicalResultShape(record.canonical_result);
  if (record.attempt_id !== record.canonical_result.attempt_id || record.assessment_date !== record.canonical_result.date) {
    throw new Error('record identity/date do not match canonical result');
  }
  const parsed = canonicalResultObject(parseResult(record.raw_result));
  if (canonicalJson(parsed) !== canonicalJson(record.canonical_result)) throw new Error('record.raw_result does not match canonical_result');
  assertSha256(record.result_sha256, 'record.result_sha256');
  if (record.result_sha256 !== sha256Hex(canonicalJson(record.canonical_result))) {
    throw new Error('record.result_sha256: hash mismatch');
  }
  assertSha256(record.reservation_hash, 'record.reservation_hash');
  validateRecordProvenance(record.provenance, record.canonical_result.provenance);
  assertExactKeys(record.graph, [
    'schema_version', 'file_sha256_before', 'state_sha256_before', 'state_sha256_after',
  ], 'record.graph');
  if (record.graph.schema_version !== 2) throw new Error('record.graph.schema_version: must be 2');
  for (const key of ['file_sha256_before', 'state_sha256_before', 'state_sha256_after']) {
    assertSha256(record.graph[key], `record.graph.${key}`);
  }
  if (!Array.isArray(record.mutation_scope) || !record.mutation_scope.length ||
      new Set(record.mutation_scope).size !== record.mutation_scope.length ||
      record.mutation_scope.some((id) => typeof id !== 'string' || !id)) {
    throw new Error('record.mutation_scope: must be a non-empty unique string array');
  }
  const expectedScope = [record.canonical_result.node, ...record.canonical_result.exercised];
  if (canonicalJson(record.mutation_scope) !== canonicalJson(expectedScope)) {
    throw new Error('record.mutation_scope: must equal target followed by exercised nodes');
  }
  if (record.canonical_result.exercised.includes(record.canonical_result.node)) {
    throw new Error('record canonical result target must not be exercised');
  }
  for (const missed of record.canonical_result.missed) {
    if (missed !== record.canonical_result.node && !record.canonical_result.exercised.includes(missed)) {
      throw new Error(`record canonical result missed node must be exercised: ${missed}`);
    }
  }
  if (resultPasses(record.canonical_result) && record.canonical_result.missed.includes(record.canonical_result.node)) {
    throw new Error('record passing target must not be missed');
  }
  validateNodeSnapshots(record.nodes_before, 'record.nodes_before');
  validateNodeSnapshots(record.nodes_after, 'record.nodes_after');
  if (record.nodes_before.length !== record.mutation_scope.length || record.nodes_after.length !== record.mutation_scope.length) {
    throw new Error('record node snapshots must cover the complete mutation scope');
  }
  for (let index = 0; index < record.mutation_scope.length; index += 1) {
    if (record.nodes_before[index].id !== record.mutation_scope[index] || record.nodes_after[index].id !== record.mutation_scope[index]) {
      throw new Error('record node snapshot order must match mutation_scope');
    }
    for (const key of ['id', 'label', 'requires', 'mastery_bar', 'exercises']) {
      if (canonicalJson(record.nodes_before[index][key]) !== canonicalJson(record.nodes_after[index][key])) {
        throw new Error(`record node snapshot structural field changed: ${record.mutation_scope[index]}.${key}`);
      }
    }
  }
  validateOutcome(record.outcome, record.mutation_scope, record.nodes_before, record.nodes_after, record.canonical_result);
  if (record.sequence === 1) {
    if (record.previous_hash !== null) throw new Error('record.previous_hash: genesis must be null');
  } else {
    assertSha256(record.previous_hash, 'record.previous_hash');
  }
  assertSha256(record.record_hash, 'record.record_hash');
  if (record.record_hash !== hashRecordObject(record)) throw new Error('record.record_hash: hash mismatch');
  return record;
}

function topologyRecordFileName(sequence) {
  return `${String(sequence).padStart(12, '0')}-topology-append.json`;
}

function validatePristineAddedNode(node, label) {
  if (!['untaught', 'claimed'].includes(node.status)) {
    throw new Error(`${label}.status: appended nodes must start untaught or claimed`);
  }
  for (const key of ['review_interval_days', 'success_count', 'failure_count']) {
    if (node[key] !== 0) throw new Error(`${label}.${key}: appended nodes must start at 0`);
  }
  if (node.evidence.length !== 0) throw new Error(`${label}.evidence: appended nodes must start empty`);
  for (const key of ['last_success', 'next_due', 'last_result', 'stalled_reason']) {
    if (node[key] !== null) throw new Error(`${label}.${key}: appended nodes must start null`);
  }
}

export function validateTopologyAppendRecord(record, { filename } = {}) {
  assertExactKeys(record, [
    'ledger_schema', 'kind', 'sequence', 'recorded_at', 'graph', 'nodes_added',
    'previous_hash', 'record_hash',
  ], 'topology');
  if (record.ledger_schema !== GRAPH_CHANGE_SCHEMA) {
    throw new Error(`topology.ledger_schema: must be ${GRAPH_CHANGE_SCHEMA}`);
  }
  if (record.kind !== 'topology_append') throw new Error('topology.kind: must be topology_append');
  if (!Number.isSafeInteger(record.sequence) || record.sequence < 1 || record.sequence > MAX_LEDGER_SEQUENCE) {
    throw new Error('topology.sequence: must be a representable 12-digit sequence');
  }
  const expectedName = topologyRecordFileName(record.sequence);
  if (filename !== undefined && filename !== expectedName) {
    throw new Error(`topology filename mismatch: expected ${expectedName}`);
  }
  assertUtcIsoInstant(record.recorded_at, 'topology.recorded_at');
  assertExactKeys(record.graph, [
    'schema_version', 'file_sha256_before', 'state_sha256_before', 'state_sha256_after',
  ], 'topology.graph');
  if (record.graph.schema_version !== 2) throw new Error('topology.graph.schema_version: must be 2');
  for (const key of ['file_sha256_before', 'state_sha256_before', 'state_sha256_after']) {
    assertSha256(record.graph[key], `topology.graph.${key}`);
  }
  if (!Array.isArray(record.nodes_added) || !record.nodes_added.length) {
    throw new Error('topology.nodes_added: must be a non-empty array');
  }
  validateNodeSnapshots(record.nodes_added, 'topology.nodes_added');
  const ids = new Set();
  for (const [index, node] of record.nodes_added.entries()) {
    if (ids.has(node.id)) throw new Error(`topology.nodes_added: duplicate node id ${node.id}`);
    ids.add(node.id);
    validatePristineAddedNode(node, `topology.nodes_added[${index}]`);
  }
  if (record.sequence === 1) {
    if (record.previous_hash !== null) throw new Error('topology.previous_hash: genesis must be null');
  } else {
    assertSha256(record.previous_hash, 'topology.previous_hash');
  }
  assertSha256(record.record_hash, 'topology.record_hash');
  if (record.record_hash !== hashRecordObject(record)) throw new Error('topology.record_hash: hash mismatch');
  return record;
}

export function validateLegacyBaselineRecord(record, { filename } = {}) {
  assertExactKeys(record, [
    'ledger_schema', 'kind', 'sequence', 'recorded_at', 'migration', 'graph',
    'chronology_floors', 'previous_hash', 'record_hash',
  ], 'baseline');
  if (record.ledger_schema !== ASSESSMENT_SCHEMA) throw new Error(`baseline.ledger_schema: must be ${ASSESSMENT_SCHEMA}`);
  if (record.kind !== 'legacy_baseline' || record.sequence !== 1) throw new Error('baseline must be legacy_baseline sequence 1');
  if (filename !== undefined && filename !== BASELINE_FILE_NAME) throw new Error(`baseline filename must be ${BASELINE_FILE_NAME}`);
  assertUtcIsoInstant(record.recorded_at, 'baseline.recorded_at');
  assertExactKeys(record.migration, ['from_graph_schema', 'to_graph_schema', 'source_file_sha256'], 'baseline.migration');
  if (record.migration.from_graph_schema !== 1 || record.migration.to_graph_schema !== 2) {
    throw new Error('baseline.migration: must describe graph schema 1->2');
  }
  assertSha256(record.migration.source_file_sha256, 'baseline.migration.source_file_sha256');
  assertExactKeys(record.graph, ['source_snapshot', 'source_state_sha256', 'target_state_sha256'], 'baseline.graph');
  assertExactKeys(record.graph.source_snapshot, ['schema_version', 'nodes'], 'baseline.graph.source_snapshot');
  if (record.graph.source_snapshot.schema_version !== 1) throw new Error('baseline source snapshot schema_version must be 1');
  validateNodeSnapshots(record.graph.source_snapshot.nodes, 'baseline.graph.source_snapshot.nodes');
  const sourceGraphErrors = validateGraph(record.graph.source_snapshot);
  if (sourceGraphErrors.length) throw new Error(`baseline source graph validation failed: ${sourceGraphErrors.join('; ')}`);
  assertSha256(record.graph.source_state_sha256, 'baseline.graph.source_state_sha256');
  assertSha256(record.graph.target_state_sha256, 'baseline.graph.target_state_sha256');
  if (record.graph.source_state_sha256 !== semanticGraphHash(record.graph.source_snapshot)) {
    throw new Error('baseline.graph.source_state_sha256: hash mismatch');
  }
  const target = {
    schema_version: 2,
    ledger_cursor: 0,
    ledger_head_hash: null,
    nodes: structuredClone(record.graph.source_snapshot.nodes),
  };
  if (record.graph.target_state_sha256 !== semanticGraphHash(target)) {
    throw new Error('baseline.graph.target_state_sha256: hash mismatch');
  }
  if (!Array.isArray(record.chronology_floors) || record.chronology_floors.length !== record.graph.source_snapshot.nodes.length) {
    throw new Error('baseline.chronology_floors must cover every source node');
  }
  for (let index = 0; index < record.chronology_floors.length; index += 1) {
    const floor = record.chronology_floors[index];
    assertExactKeys(floor, ['node', 'date', 'source'], `baseline.chronology_floors[${index}]`);
    if (floor.node !== record.graph.source_snapshot.nodes[index].id) throw new Error('baseline chronology order must match source nodes');
    if (floor.date !== null && (typeof floor.date !== 'string' || !floor.date || !validDate(floor.date))) {
      throw new Error(`baseline.chronology_floors[${index}].date: invalid`);
    }
    if (!['last_result', 'last_success', 'none'].includes(floor.source) ||
        (floor.source === 'none') !== (floor.date === null)) {
      throw new Error(`baseline.chronology_floors[${index}].source: invalid`);
    }
    const node = record.graph.source_snapshot.nodes[index];
    const resultDate = typeof node.last_result === 'string' && validDate(node.last_result.slice(0, 10))
      ? node.last_result.slice(0, 10)
      : null;
    const successDate = typeof node.last_success === 'string' && node.last_success && validDate(node.last_success)
      ? node.last_success
      : null;
    const expected = resultDate
      ? { date: resultDate, source: 'last_result' }
      : successDate
        ? { date: successDate, source: 'last_success' }
        : { date: null, source: 'none' };
    if (floor.date !== expected.date || floor.source !== expected.source) {
      throw new Error(`baseline.chronology_floors[${index}]: does not match source snapshot`);
    }
  }
  if (record.previous_hash !== null) throw new Error('baseline.previous_hash: must be null');
  assertSha256(record.record_hash, 'baseline.record_hash');
  if (record.record_hash !== hashRecordObject(record)) throw new Error('baseline.record_hash: hash mismatch');
  return record;
}

function assertSupportedSchemaVersion(value) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error('graph.schema_version: must be a non-negative safe integer');
  }
  if (value > CURRENT_GRAPH_SCHEMA_VERSION) {
    throw new Error(
      `unsupported TOPIC-GRAPH schema_version ${value}; this helper supports through ${CURRENT_GRAPH_SCHEMA_VERSION}; upgrade before writing`,
    );
  }
}

export function validateRawGraph(rawGraph) {
  if (!rawGraph || typeof rawGraph !== 'object' || Array.isArray(rawGraph)) {
    throw new Error('graph must be an object');
  }
  if (![Object.prototype, null].includes(Object.getPrototypeOf(rawGraph))) {
    throw new Error('graph: invalid object prototype');
  }

  for (const key of Object.keys(rawGraph)) {
    if (!RAW_GRAPH_ALLOWED_KEYS.has(key)) throw new Error(`graph.${key}: unknown key`);
  }
  if (!hasOwn(rawGraph, 'schema_version')) throw new Error('graph.schema_version: missing required key');
  assertSupportedSchemaVersion(rawGraph.schema_version);
  if (rawGraph.schema_version === 2) {
    if (!hasOwn(rawGraph, 'ledger_cursor')) throw new Error('graph.ledger_cursor: missing required key');
    if (!Number.isSafeInteger(rawGraph.ledger_cursor) || rawGraph.ledger_cursor < 0 ||
        rawGraph.ledger_cursor > MAX_LEDGER_SEQUENCE) {
      throw new Error('graph.ledger_cursor: must be a representable 12-digit sequence');
    }
    if (!hasOwn(rawGraph, 'ledger_head_hash')) throw new Error('graph.ledger_head_hash: missing required key');
    if (rawGraph.ledger_head_hash !== null &&
        (typeof rawGraph.ledger_head_hash !== 'string' || !SHA256_RE.test(rawGraph.ledger_head_hash))) {
      throw new Error('graph.ledger_head_hash: must be null or a 64-character lower-case SHA-256');
    }
    if ((rawGraph.ledger_cursor === 0) !== (rawGraph.ledger_head_hash === null)) {
      throw new Error('graph ledger cursor/head invariant requires cursor 0 iff head is null');
    }
  } else if (hasOwn(rawGraph, 'ledger_cursor') || hasOwn(rawGraph, 'ledger_head_hash')) {
    throw new Error(`graph schema_version ${rawGraph.schema_version} must not declare ledger cursor/head`);
  }
  if (!hasOwn(rawGraph, 'nodes')) throw new Error('graph.nodes: missing required key');
  if (!Array.isArray(rawGraph.nodes)) throw new Error('graph.nodes: must be an array');

  for (const [index, node] of rawGraph.nodes.entries()) {
    const path = `node[${index}]`;
    if (!node || typeof node !== 'object' || Array.isArray(node)) {
      throw new Error(`${path}: must be an object`);
    }
    if (![Object.prototype, null].includes(Object.getPrototypeOf(node))) {
      throw new Error(`${path}: invalid object prototype`);
    }

    for (const key of Object.keys(node)) {
      if (!RAW_NODE_ALLOWED_KEYS.has(key)) throw new Error(`${path}.${key}: unknown key`);
    }
    for (const key of RAW_NODE_REQUIRED_KEYS) {
      if (!hasOwn(node, key)) throw new Error(`${path}.${key}: missing required key`);
    }
    for (const key of RAW_NODE_STRING_KEYS) {
      if (typeof node[key] !== 'string') throw new Error(`${path}.${key}: must be a string`);
    }
    for (const key of RAW_NODE_ARRAY_KEYS) {
      if (!Array.isArray(node[key])) throw new Error(`${path}.${key}: must be an array of strings`);
      for (const [itemIndex, item] of node[key].entries()) {
        if (typeof item !== 'string') throw new Error(`${path}.${key}[${itemIndex}]: must be a string`);
      }
    }
    for (const key of RAW_NODE_NULLABLE_STRING_KEYS) {
      if (hasOwn(node, key) && node[key] !== null && typeof node[key] !== 'string') {
        throw new Error(`${path}.${key}: must be a string or null`);
      }
    }
    for (const key of RAW_NODE_COUNTER_KEYS) {
      if (hasOwn(node, key) && (!Number.isSafeInteger(node[key]) || node[key] < 0)) {
        throw new Error(`${path}.${key}: must be a non-negative integer within the safe range`);
      }
    }
  }
}

function assignRawNodeField(node, index, key, value, sourceLine) {
  if (hasOwn(node, key)) {
    const id = typeof node.id === 'string' && node.id ? ` (id ${node.id})` : '';
    throw new Error(`node[${index}].${key}: duplicate key${id}`);
  }
  if (RAW_NODE_COUNTER_KEYS.includes(key)) {
    const match = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(sourceLine.trim());
    const token = match?.[2] ?? '';
    if (!/^(0|[1-9][0-9]*)$/.test(token)) {
      throw new Error(`node[${index}].${key}: must be a non-negative integer using a canonical token`);
    }
    if (!Number.isSafeInteger(Number(token))) {
      throw new Error(`node[${index}].${key}: must be a non-negative integer within the safe range`);
    }
  }
  node[key] = value;
}

export function parseGraphYaml(yaml, { requireFullNodes = false } = {}) {
  if (typeof requireFullNodes !== 'boolean') throw new Error('requireFullNodes must be a boolean');
  const lines = yaml.split(/\r?\n/);
  const nodes = [];
  let schemaVersion = LEGACY_GRAPH_SCHEMA_VERSION;
  let schemaVersionSeen = false;
  let ledgerCursor;
  let ledgerCursorSeen = false;
  let ledgerHeadHash;
  let ledgerHeadSeen = false;
  let inNodes = false;
  let inlineEmpty = false;
  let dashIndent = null;
  let current = null;
  let listKey = null;
  let listKeyIndent = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (!inNodes) {
      if (/^schema_version\s*:/.test(trimmed)) {
        if (schemaVersionSeen) throw new Error('duplicate top-level key: schema_version');
        const match = /^schema_version:\s*(\S+)\s*$/.exec(trimmed);
        if (!match || !/^(0|[1-9][0-9]*)$/.test(match[1])) {
          throw new Error('graph.schema_version: must use a canonical non-negative integer token');
        }
        const value = Number(match[1]);
        assertSupportedSchemaVersion(value);
        schemaVersion = value;
        schemaVersionSeen = true;
        continue;
      }
      if (/^ledger_cursor\s*:/.test(trimmed)) {
        if (ledgerCursorSeen) throw new Error('duplicate top-level key: ledger_cursor');
        if (!schemaVersionSeen || schemaVersion !== 2 || ledgerHeadSeen) {
          throw new Error('graph envelope order must be schema_version, ledger_cursor, ledger_head_hash, nodes');
        }
        const match = /^ledger_cursor:\s*(\S+)\s*$/.exec(trimmed);
        if (!match || !/^(0|[1-9][0-9]*)$/.test(match[1])) {
          throw new Error('graph.ledger_cursor: must use a canonical non-negative integer token');
        }
        ledgerCursor = Number(match[1]);
        if (!Number.isSafeInteger(ledgerCursor)) {
          throw new Error('graph.ledger_cursor: must be a non-negative safe integer');
        }
        ledgerCursorSeen = true;
        continue;
      }
      if (/^ledger_head_hash\s*:/.test(trimmed)) {
        if (ledgerHeadSeen) throw new Error('duplicate top-level key: ledger_head_hash');
        if (!ledgerCursorSeen) {
          throw new Error('graph envelope order must be schema_version, ledger_cursor, ledger_head_hash, nodes');
        }
        const match = /^ledger_head_hash:\s*(\S+)\s*$/.exec(trimmed);
        if (!match) throw new Error('graph.ledger_head_hash: missing value');
        const token = match[1];
        if (token === 'null') {
          ledgerHeadHash = null;
        } else if (SHA256_RE.test(token)) {
          ledgerHeadHash = token;
        } else if (token.startsWith('"') && token.endsWith('"')) {
          try {
            ledgerHeadHash = JSON.parse(token);
          } catch {
            throw new Error('graph.ledger_head_hash: must be null or a 64-character lower-case SHA-256');
          }
        } else {
          throw new Error('graph.ledger_head_hash: must be null or a 64-character lower-case SHA-256');
        }
        if (ledgerHeadHash !== null && (typeof ledgerHeadHash !== 'string' || !SHA256_RE.test(ledgerHeadHash))) {
          throw new Error('graph.ledger_head_hash: must be null or a 64-character lower-case SHA-256');
        }
        ledgerHeadSeen = true;
        continue;
      }
      if (/^nodes:\s*$/.test(trimmed)) {
        inNodes = true;
        continue;
      }
      if (/^nodes:\s*\[\s*\]$/.test(trimmed)) {
        inNodes = true;
        inlineEmpty = true;
        continue;
      }
      throw new Error(`unexpected content before 'nodes:': ${trimmed}`);
    }

    if (/^(schema_version|ledger_cursor|ledger_head_hash)\s*:/.test(trimmed)) {
      throw new Error('graph envelope keys must appear once before nodes:');
    }

    if (inlineEmpty) throw new Error(`unparseable line in TOPIC-GRAPH.md yaml block: ${rawLine}`);

    const indent = rawLine.match(/^\s*/)[0].length;

    // The first `- ` line after nodes: fixes the node-dash indent; every
    // subsequent node dash must sit at exactly that indent.
    if (trimmed.startsWith('- ') && (dashIndent === null || indent === dashIndent)) {
      dashIndent = indent;
      if (current) nodes.push(current);
      current = Object.create(null);
      listKey = null;
      listKeyIndent = null;
      const rest = trimmed.slice(2).trim();
      if (rest) {
        const [key, value] = parseKeyValue(rest);
        assignRawNodeField(current, nodes.length, key, value, rest);
        if (value === null && rest.endsWith(':')) {
          listKey = key;
          listKeyIndent = indent + 2;
        }
      }
      continue;
    }

    if (current && indent > dashIndent && trimmed.startsWith('- ')) {
      if (!listKey) throw new Error(`list item without list key: ${rawLine}`);
      if (indent < listKeyIndent) throw new Error(`list item is outdented from ${listKey}: ${rawLine}`);
      if (current[listKey] === null) current[listKey] = [];
      if (!Array.isArray(current[listKey])) throw new Error(`list item for non-array key: ${listKey}`);
      current[listKey].push(scalar(trimmed.slice(2).trim()));
      continue;
    }

    if (current && indent > dashIndent) {
      const [key, value] = parseKeyValue(trimmed);
      assignRawNodeField(current, nodes.length, key, value, trimmed);
      if (value === null && trimmed.endsWith(':')) {
        listKey = key;
        listKeyIndent = indent;
      } else {
        listKey = null;
        listKeyIndent = null;
      }
      continue;
    }

    throw new Error(`unparseable line in TOPIC-GRAPH.md yaml block: ${rawLine}`);
  }

  if (!inNodes) throw new Error('TOPIC-GRAPH.md yaml block must start with nodes:');
  if (current) nodes.push(current);
  const rawGraph = {
    schema_version: schemaVersion,
    ...(ledgerCursorSeen ? { ledger_cursor: ledgerCursor } : {}),
    ...(ledgerHeadSeen ? { ledger_head_hash: ledgerHeadHash } : {}),
    nodes,
  };
  if (requireFullNodes) {
    for (const [index, node] of nodes.entries()) {
      for (const key of NORMALIZED_NODE_KEYS) {
        if (!hasOwn(node, key)) throw new Error(`node[${index}].${key}: missing required expansion key`);
      }
    }
  }
  validateRawGraph(rawGraph);
  return { ...rawGraph, nodes: nodes.map((node) => normalizeNode(node)) };
}

function arrayField(value) {
  if (Array.isArray(value)) return value.map(String);
  if (value === null || value === undefined || value === '') return [];
  return [String(value)];
}

function intField(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : fallback;
}

export function normalizeNode(node) {
  return {
    id: node.id,
    label: node.label,
    requires: [...node.requires],
    status: node.status,
    mastery_bar: node.mastery_bar,
    evidence: [...node.evidence],
    exercises: [...node.exercises],
    last_success: node.last_success ?? null,
    next_due: node.next_due ?? null,
    review_interval_days: node.review_interval_days ?? 0,
    success_count: node.success_count ?? 0,
    failure_count: node.failure_count ?? 0,
    last_result: node.last_result ?? null,
    stalled_reason: node.stalled_reason ?? null,
  };
}

export class TeachWorkspaceError extends Error {
  constructor(code, message, details = {}) {
    super(`${code}: ${message}`);
    this.name = 'TeachWorkspaceError';
    this.code = code;
    this.details = details;
  }
}

function workspaceError(code, message, details) {
  return new TeachWorkspaceError(code, message, details);
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

function sameIdentity(left, right) {
  return left.dev === right.dev && left.ino === right.ino;
}

function lstatIdentity(path) {
  return lstatSync(path, { bigint: true });
}

function fstatIdentity(fd) {
  return fstatSync(fd, { bigint: true });
}

function permissionBits(stats) {
  return Number(stats.mode & 0o7777n);
}

function isContainedPath(candidate, root) {
  const rel = relative(root, candidate);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

function assertSafeRelativePath(candidate) {
  if (typeof candidate !== 'string' || !candidate) {
    throw workspaceError('TEACH_PATH_REJECTED', 'workspace-relative path must be a non-empty string');
  }
  if (isAbsolute(candidate) || candidate.split(/[\\/]+/u).includes('..')) {
    throw workspaceError('TEACH_PATH_REJECTED', `absolute paths and '..' are not allowed: ${candidate}`);
  }
}

export function canonicalWorkspaceRoot(workspace) {
  if (typeof workspace !== 'string' || !workspace) {
    throw workspaceError('TEACH_PATH_REJECTED', 'workspace must be a non-empty path');
  }
  let root;
  let stats;
  try {
    root = realpathSync(workspace);
    stats = lstatIdentity(root);
  } catch (error) {
    throw workspaceError('TEACH_PATH_REJECTED', `cannot resolve workspace ${workspace}: ${errorMessage(error)}`, { workspace });
  }
  if (!stats.isDirectory()) {
    throw workspaceError('TEACH_PATH_REJECTED', `workspace is not a directory: ${root}`, { workspace: root });
  }
  return { root, stats };
}

export function assertConfinedExistingRegularFile(workspaceRoot, candidate) {
  assertSafeRelativePath(candidate);
  const path = join(workspaceRoot, candidate);
  let stats;
  let realParent;
  try {
    stats = lstatIdentity(path);
    realParent = realpathSync(dirname(path));
  } catch (error) {
    throw workspaceError('TEACH_PATH_REJECTED', `cannot inspect ${path}: ${errorMessage(error)}`, { path });
  }
  if (stats.isSymbolicLink()) {
    throw workspaceError('TEACH_PATH_REJECTED', `symbolic links are not allowed: ${path}`, { path });
  }
  if (!stats.isFile()) {
    throw workspaceError('TEACH_PATH_REJECTED', `expected a regular file: ${path}`, { path });
  }
  if (!isContainedPath(realParent, workspaceRoot)) {
    throw workspaceError('TEACH_PATH_REJECTED', `file escapes canonical workspace ${workspaceRoot}: ${path}`, { path });
  }
  return { path, stats };
}

export function assertConfinedWriteTarget(workspaceRoot, candidate) {
  assertSafeRelativePath(candidate);
  const target = join(workspaceRoot, candidate);
  let existing = target;
  const tail = [];
  for (;;) {
    try {
      lstatIdentity(existing);
      break;
    } catch (error) {
      if (error?.code !== 'ENOENT') {
        throw workspaceError('TEACH_PATH_REJECTED', `cannot inspect write target ${target}: ${errorMessage(error)}`, { path: target });
      }
      const parent = dirname(existing);
      if (parent === existing) {
        throw workspaceError('TEACH_PATH_REJECTED', `no existing ancestor for write target: ${target}`, { path: target });
      }
      tail.unshift(basename(existing));
      existing = parent;
    }
  }
  let realBase;
  try {
    realBase = realpathSync(existing);
  } catch (error) {
    throw workspaceError('TEACH_PATH_REJECTED', `cannot resolve write target ancestor ${existing}: ${errorMessage(error)}`, { path: target });
  }
  const resolvedTarget = tail.length ? join(realBase, ...tail) : realBase;
  if (!isContainedPath(resolvedTarget, workspaceRoot)) {
    throw workspaceError('TEACH_PATH_REJECTED', `write target escapes canonical workspace ${workspaceRoot}: ${target}`, { path: target });
  }
  return target;
}

export function resolveWorkspacePaths(workspace) {
  const canonical = canonicalWorkspaceRoot(workspace);
  const graph = assertConfinedExistingRegularFile(canonical.root, GRAPH_FILE_NAME);
  assertSafeRelativePath(LOCK_FILE_NAME);
  const lockPath = join(canonical.root, LOCK_FILE_NAME);
  if (dirname(graph.path) !== canonical.root || dirname(lockPath) !== canonical.root) {
    throw workspaceError('TEACH_PATH_REJECTED', `graph and lock must be direct children of ${canonical.root}`);
  }
  return {
    workspace: canonical.root,
    workspaceStats: canonical.stats,
    graphPath: graph.path,
    lockPath,
  };
}

function assertConfinedExistingDirectory(workspaceRoot, candidate, label = 'directory') {
  assertSafeRelativePath(candidate);
  const path = join(workspaceRoot, candidate);
  let stats;
  let real;
  try {
    stats = lstatIdentity(path);
    if (stats.isSymbolicLink() || !stats.isDirectory()) {
      throw workspaceError('TEACH_PATH_REJECTED', `${label} must be a non-symlink directory: ${path}`);
    }
    real = realpathSync(path);
  } catch (error) {
    if (error instanceof TeachWorkspaceError) throw error;
    throw workspaceError('TEACH_PATH_REJECTED', `cannot inspect ${label} ${path}: ${errorMessage(error)}`, { path });
  }
  if (!isContainedPath(real, workspaceRoot)) {
    throw workspaceError('TEACH_PATH_REJECTED', `${label} escapes canonical workspace: ${path}`, { path });
  }
  return { path, stats, real };
}

function openDirectoryChecked(path, expectedStats, label) {
  let fd;
  try {
    fd = openSync(path, fsConstants.O_RDONLY | (fsConstants.O_DIRECTORY ?? 0) | NOFOLLOW);
    const stats = fstatIdentity(fd);
    if (!stats.isDirectory() || !sameIdentity(stats, expectedStats)) {
      throw workspaceError('TEACH_PATH_REJECTED', `${label} changed while opening: ${path}`);
    }
    return { fd, stats };
  } catch (error) {
    if (fd !== undefined) {
      try { closeSync(fd); } catch { /* best effort */ }
    }
    if (error instanceof TeachWorkspaceError) throw error;
    throw workspaceError('TEACH_PATH_REJECTED', `cannot open ${label} ${path}: ${errorMessage(error)}`);
  }
}

function assertOpenedDirectoryPath(path, fd, expectedStats, expectedReal, label) {
  let pathStats;
  let heldStats;
  let real;
  try {
    pathStats = lstatIdentity(path);
    heldStats = fstatIdentity(fd);
    real = realpathSync(path);
  } catch (error) {
    throw workspaceError('TEACH_PATH_REJECTED', `${label} changed: ${path} (${errorMessage(error)})`);
  }
  if (pathStats.isSymbolicLink() || !pathStats.isDirectory() || !heldStats.isDirectory() ||
      !sameIdentity(pathStats, expectedStats) || !sameIdentity(heldStats, expectedStats) || real !== expectedReal) {
    throw workspaceError('TEACH_PATH_REJECTED', `${label} identity changed: ${path}`);
  }
}

function fsyncEffectDirectory(fd, phase, options) {
  if (options.fsyncEffectDirectory) return options.fsyncEffectDirectory(fd, phase);
  return fsyncSync(fd);
}

function ensureLedgerDirectories(workspace, { create = false, options = {} } = {}) {
  const canonical = canonicalWorkspaceRoot(workspace);
  const rootOpened = openDirectoryChecked(canonical.root, canonical.stats, 'workspace directory');
  let ledgerOpened;
  let issuedOpened;
  try {
    const assertRoot = () => assertOpenedDirectoryPath(
      canonical.root, rootOpened.fd, rootOpened.stats, canonical.root, 'canonical workspace directory',
    );
    assertRoot();
    const ledgerRelative = LEDGER_DIR_NAME;
    const ledgerPath = assertConfinedWriteTarget(canonical.root, ledgerRelative);
    let ledgerCreated = false;
    try {
      lstatIdentity(ledgerPath);
    } catch (error) {
      if (error?.code !== 'ENOENT' || !create) throw error;
      assertRoot();
      mkdirSync(ledgerPath, { mode: 0o700 });
      ledgerCreated = true;
    }
    assertRoot();
    const ledger = assertConfinedExistingDirectory(canonical.root, ledgerRelative, 'assessment ledger');
    ledgerOpened = openDirectoryChecked(ledger.path, ledger.stats, 'assessment ledger');
    if (ledgerCreated) fchmodSync(ledgerOpened.fd, 0o700);
    if (permissionBits(fstatIdentity(ledgerOpened.fd)) !== 0o700) {
      throw workspaceError('TEACH_PATH_REJECTED', `assessment ledger mode must be 0700: ${ledger.path}`);
    }
    const assertLedger = () => {
      assertRoot();
      assertOpenedDirectoryPath(ledger.path, ledgerOpened.fd, ledgerOpened.stats, ledger.path, 'assessment ledger');
    };
    assertLedger();
    if (create) {
      fsyncEffectDirectory(rootOpened.fd, ledgerCreated ? 'ledger_directory_created' : 'ledger_directory_settle', options);
      assertLedger();
    }

    const issuedRelative = join(LEDGER_DIR_NAME, ISSUED_DIR_NAME);
    const issuedPath = assertConfinedWriteTarget(canonical.root, issuedRelative);
    let issuedCreated = false;
    try {
      lstatIdentity(issuedPath);
    } catch (error) {
      if (error?.code !== 'ENOENT' || !create) throw error;
      assertLedger();
      mkdirSync(issuedPath, { mode: 0o700 });
      issuedCreated = true;
    }
    assertLedger();
    const issued = assertConfinedExistingDirectory(canonical.root, issuedRelative, 'issued reservations directory');
    if (realpathSync(dirname(issued.path)) !== ledger.path) {
      throw workspaceError('TEACH_PATH_REJECTED', `issued reservations parent changed: ${issued.path}`);
    }
    issuedOpened = openDirectoryChecked(issued.path, issued.stats, 'issued reservations directory');
    if (issuedCreated) fchmodSync(issuedOpened.fd, 0o700);
    if (permissionBits(fstatIdentity(issuedOpened.fd)) !== 0o700) {
      throw workspaceError('TEACH_PATH_REJECTED', `issued reservations directory mode must be 0700: ${issued.path}`);
    }
    const assertIssued = () => {
      assertLedger();
      assertOpenedDirectoryPath(issued.path, issuedOpened.fd, issuedOpened.stats, issued.path, 'issued reservations directory');
      if (realpathSync(dirname(issued.path)) !== ledger.path) {
        throw workspaceError('TEACH_PATH_REJECTED', `issued reservations parent changed: ${issued.path}`);
      }
    };
    assertIssued();
    if (create) {
      fsyncEffectDirectory(ledgerOpened.fd, issuedCreated ? 'issued_directory_created' : 'issued_directory_settle', options);
      assertIssued();
    }

    return {
      workspace: canonical.root,
      ledgerPath: ledger.path,
      issuedPath: issued.path,
      rootFd: rootOpened.fd,
      ledgerFd: ledgerOpened.fd,
      issuedFd: issuedOpened.fd,
      ledgerStats: ledgerOpened.stats,
      issuedStats: issuedOpened.stats,
      rootStats: rootOpened.stats,
      close() {
        for (const fd of [issuedOpened.fd, ledgerOpened.fd, rootOpened.fd]) {
          try { closeSync(fd); } catch { /* descriptors are not publication state */ }
        }
      },
    };
  } catch (error) {
    if (issuedOpened) try { closeSync(issuedOpened.fd); } catch { /* best effort */ }
    if (ledgerOpened) try { closeSync(ledgerOpened.fd); } catch { /* best effort */ }
    try { closeSync(rootOpened.fd); } catch { /* best effort */ }
    throw error;
  }
}

function assertLedgerLayoutOwned(layout) {
  assertOpenedDirectoryPath(layout.workspace, layout.rootFd, layout.rootStats, layout.workspace, 'canonical workspace directory');
  assertOpenedDirectoryPath(layout.ledgerPath, layout.ledgerFd, layout.ledgerStats, layout.ledgerPath, 'assessment ledger');
  assertOpenedDirectoryPath(layout.issuedPath, layout.issuedFd, layout.issuedStats, layout.issuedPath, 'issued reservations directory');
  if (realpathSync(dirname(layout.ledgerPath)) !== layout.workspace || realpathSync(dirname(layout.issuedPath)) !== layout.ledgerPath) {
    throw workspaceError('TEACH_PATH_REJECTED', 'assessment ledger directory parent chain changed');
  }
}

function expectedFinalName(kind, value) {
  if (kind === 'reservation') return `${value.attempt_id}.json`;
  if (kind === 'legacy_baseline') return BASELINE_FILE_NAME;
  if (kind === 'graph_change_record') return topologyRecordFileName(value.sequence);
  if (kind === 'assessment_record') return `${String(value.sequence).padStart(12, '0')}-${value.attempt_id}.json`;
  throw new Error(`unsupported effect kind: ${kind}`);
}

function validateEffectValue(kind, value, filename) {
  if (kind === 'reservation') return validateAttemptReservation(value, { filename });
  if (kind === 'legacy_baseline') return validateLegacyBaselineRecord(value, { filename });
  if (kind === 'graph_change_record') return validateTopologyAppendRecord(value, { filename });
  if (kind === 'assessment_record') return validateAssessmentRecord(value, { filename });
  throw new Error(`unsupported effect kind: ${kind}`);
}

function validateEffectPath(kind, relativePath, value) {
  assertSafeRelativePath(relativePath);
  const filename = basename(relativePath);
  const expectedName = expectedFinalName(kind, value);
  if (filename !== expectedName) throw new Error(`effect path filename mismatch: expected ${expectedName}`);
  const expectedParent = kind === 'reservation' ? join(LEDGER_DIR_NAME, ISSUED_DIR_NAME) : LEDGER_DIR_NAME;
  if (dirname(relativePath) !== expectedParent) throw new Error(`effect path must be directly under ${expectedParent}`);
  return filename;
}

function normalizeExpectedEffect(expected) {
  assertExactKeys(expected, ['kind', 'path', 'bytes', 'sha256'], 'beforeCommit.expected');
  if (!EFFECT_KINDS.has(expected.kind)) throw new Error(`beforeCommit.expected.kind: invalid effect kind ${expected.kind}`);
  if (typeof expected.path !== 'string') throw new Error('beforeCommit.expected.path: must be a string');
  const bytes = Buffer.isBuffer(expected.bytes) || expected.bytes instanceof Uint8Array
    ? Buffer.from(expected.bytes)
    : null;
  if (!bytes) throw new Error('beforeCommit.expected.bytes: must be bytes');
  assertSha256(expected.sha256, 'beforeCommit.expected.sha256');
  if (sha256Hex(bytes) !== expected.sha256) throw new Error('beforeCommit.expected.sha256: does not match bytes');
  let value;
  try {
    value = JSON.parse(bytes.toString('utf8'));
  } catch (error) {
    throw new Error(`beforeCommit.expected.bytes: invalid JSON (${errorMessage(error)})`);
  }
  const filename = validateEffectPath(expected.kind, expected.path, value);
  validateEffectValue(expected.kind, value, filename);
  if (!canonicalFileBytes(value).equals(bytes)) throw new Error('beforeCommit.expected.bytes: effect JSON is not canonical');
  return Object.freeze({ kind: expected.kind, path: expected.path, bytes, sha256: expected.sha256, value });
}

function effectError(error, fallback = 'TEACH_EFFECT_PUBLISH_PENDING') {
  let code = fallback;
  let message = 'effect publication failed after the final name became visible';
  try {
    const candidate = error?.code;
    if (typeof candidate === 'string' && /^[A-Z0-9_]+$/.test(candidate)) code = candidate;
  } catch { /* hostile thrown values cannot escape post-link receipt construction */ }
  try {
    if (error instanceof Error && typeof error.message === 'string') message = error.message;
    else message = String(error);
  } catch { /* retain the fixed JSON-safe fallback */ }
  return { code, message };
}

function effectReceipt(expected, commitState, warning) {
  return {
    kind: expected.kind,
    commit_state: commitState,
    path: expected.path,
    sha256: expected.sha256,
    ...(warning ? { warning } : {}),
  };
}

function effectExpectedMetadata(expected) {
  return { kind: expected.kind, path: expected.path, sha256: expected.sha256 };
}

function assertConfinedEffectFinal(workspace, expected) {
  const canonical = canonicalWorkspaceRoot(workspace);
  if (canonical.root !== workspace) {
    throw workspaceError('TEACH_PATH_REJECTED', `effect workspace is no longer canonical: ${workspace}`);
  }
  const confined = assertConfinedExistingRegularFile(workspace, expected.path);
  const expectedParent = expected.kind === 'reservation'
    ? join(workspace, LEDGER_DIR_NAME, ISSUED_DIR_NAME)
    : join(workspace, LEDGER_DIR_NAME);
  let realParent;
  try {
    realParent = realpathSync(dirname(confined.path));
  } catch (error) {
    throw workspaceError(
      'TEACH_PATH_REJECTED',
      `cannot resolve immutable effect parent ${dirname(confined.path)}: ${errorMessage(error)}`,
      { path: confined.path },
    );
  }
  if (dirname(confined.path) !== expectedParent || realParent !== expectedParent) {
    throw workspaceError(
      'TEACH_PATH_REJECTED',
      `immutable effect parent changed or escapes its canonical directory: ${confined.path}`,
      { path: confined.path },
    );
  }
  return confined;
}

function observeFinalEffect(workspace, expected) {
  const finalPath = join(workspace, expected.path);
  try {
    lstatIdentity(finalPath);
  } catch (error) {
    try {
      if (error?.code === 'ENOENT') return { final_visible: false, sha256: null };
    } catch { /* hostile errors become unreadable observations */ }
    return { final_visible: true, sha256: null };
  }
  try {
    const confined = assertConfinedEffectFinal(workspace, expected);
    const read = readRegularNoFollow(confined.path, confined.stats, 'observable immutable effect');
    const after = assertConfinedEffectFinal(workspace, expected);
    if (!sameIdentity(read.stats, after.stats)) return { final_visible: true, sha256: null };
    return { final_visible: true, sha256: sha256Hex(read.bytes) };
  } catch {
    return { final_visible: true, sha256: null };
  }
}

function finalEligibleForExactReceipt(
  workspace,
  expected,
  { durable = false, expectedIdentity, heldFd } = {},
) {
  try {
    const confined = assertConfinedEffectFinal(workspace, expected);
    const stats = confined.stats;
    if ((permissionBits(stats) & 0o222) !== 0 ||
        !(durable ? stats.nlink === 1n : [1n, 2n].includes(stats.nlink))) return false;
    if (expectedIdentity && !sameIdentity(stats, expectedIdentity)) return false;
    if (heldFd !== undefined) {
      const held = fstatIdentity(heldFd);
      if (!held.isFile() || !sameIdentity(stats, held) ||
          (expectedIdentity && !sameIdentity(held, expectedIdentity))) return false;
    }
    const read = readRegularNoFollow(confined.path, stats, 'immutable effect receipt check');
    const after = assertConfinedEffectFinal(workspace, expected);
    return sameIdentity(read.stats, after.stats) && read.bytes.equals(expected.bytes) &&
      sha256Hex(read.bytes) === expected.sha256;
  } catch {
    return false;
  }
}

function effectInspectionOutcome(workspace, expected, error, code = 'TEACH_EFFECT_INSPECTION_REQUIRED') {
  const normalized = effectError(error, code);
  return {
    status: 'inspection',
    expected: effectExpectedMetadata(expected),
    observed: observeFinalEffect(workspace, expected),
    error: { code, message: normalized.message },
  };
}

function cleanupMissingFinalInspectionTemp(layout, expected, tempPath, tempFd, tempStats, options) {
  if (tempFd === undefined || !tempStats || !tempPath) return;
  try {
    assertEffectParentOwned(layout, expected.kind);
    assertFinalAbsent(join(layout.workspace, expected.path));
    assertOwnedTemp(tempPath, tempFd, tempStats);
    if (!unlinkOwnedPath(tempPath, tempStats)) return;
    const parentFd = expected.kind === 'reservation' ? layout.issuedFd : layout.ledgerFd;
    fsyncEffectDirectory(parentFd, 'inspection_temp_cleanup', options);
    assertEffectParentOwned(layout, expected.kind);
  } catch { /* inspection never guesses at or removes a replacement path */ }
}

function effectHook(options, phase, context) {
  const camel = phase.replace(/_([a-z])/g, (_match, letter) => letter.toUpperCase());
  const hook = options.hooks?.[phase] ?? options.hooks?.[camel] ?? options[phase] ?? options[camel];
  if (typeof hook === 'function') hook(context);
}

function effectHookContext(expected, context = {}) {
  return { expected: { kind: expected.kind, path: expected.path, sha256: expected.sha256 }, ...context };
}

function assertEffectParentOwned(layout, kind) {
  assertLedgerLayoutOwned(layout);
  const path = kind === 'reservation' ? layout.issuedPath : layout.ledgerPath;
  const fd = kind === 'reservation' ? layout.issuedFd : layout.ledgerFd;
  const expected = kind === 'reservation' ? layout.issuedStats : layout.ledgerStats;
  let pathStats;
  let heldStats;
  let real;
  try {
    pathStats = lstatIdentity(path);
    heldStats = fstatIdentity(fd);
    real = realpathSync(path);
  } catch (error) {
    throw workspaceError('TEACH_PATH_REJECTED', `effect parent changed: ${path} (${errorMessage(error)})`);
  }
  if (pathStats.isSymbolicLink() || !pathStats.isDirectory() || !heldStats.isDirectory() ||
      !sameIdentity(pathStats, expected) || !sameIdentity(heldStats, expected) || real !== path) {
    throw workspaceError('TEACH_PATH_REJECTED', `effect parent identity changed: ${path}`);
  }
}

function assertFinalAbsent(path) {
  try {
    lstatIdentity(path);
  } catch (error) {
    if (error?.code === 'ENOENT') return;
    throw error;
  }
  const error = new Error(`immutable effect already exists: ${path}`);
  error.code = 'EEXIST';
  throw error;
}

function assertFinalNamesHeldInode(finalPath, tempPath, tempFd, tempStats, { requireTemp = true } = {}) {
  const held = fstatIdentity(tempFd);
  const finalStats = lstatIdentity(finalPath);
  if (!held.isFile() || finalStats.isSymbolicLink() || !finalStats.isFile() ||
      !sameIdentity(held, tempStats) || !sameIdentity(finalStats, tempStats)) {
    throw new Error(`immutable final path no longer names the held effect inode: ${finalPath}`);
  }
  const expectedLinks = requireTemp ? 2n : 1n;
  if (held.nlink !== expectedLinks || finalStats.nlink !== expectedLinks) {
    throw new Error(`immutable effect has an unexpected link count: ${finalPath}`);
  }
  if (requireTemp) {
    const tempCurrent = lstatIdentity(tempPath);
    if (tempCurrent.isSymbolicLink() || !tempCurrent.isFile() || !sameIdentity(tempCurrent, tempStats) ||
        tempCurrent.nlink !== 2n) {
      throw new Error(`immutable temp path no longer names the held effect inode: ${tempPath}`);
    }
  }
}

function assertHeldEffectContent(tempFd, tempStats, expected, label) {
  const held = fstatIdentity(tempFd);
  if (!held.isFile() || !sameIdentity(held, tempStats) || (permissionBits(held) & 0o222) !== 0 ||
      held.size !== BigInt(expected.bytes.length)) {
    throw new Error(`${label}: held effect inode metadata changed`);
  }
  const observed = Buffer.alloc(expected.bytes.length);
  let offset = 0;
  while (offset < observed.length) {
    const count = readSync(tempFd, observed, offset, observed.length - offset, offset);
    if (count <= 0) throw new Error(`${label}: short read from held effect inode`);
    offset += count;
  }
  if (!observed.equals(expected.bytes) || sha256Hex(observed) !== expected.sha256) {
    throw new Error(`${label}: held effect bytes do not match expected SHA-256`);
  }
}

function validateExistingImmutableBytes(finalPath, expected) {
  const stats = lstatIdentity(finalPath);
  if (stats.isSymbolicLink() || !stats.isFile()) throw new Error(`immutable effect is not a regular non-symlink: ${finalPath}`);
  if (stats.nlink !== 1n || (permissionBits(stats) & 0o222) !== 0) {
    throw new Error(`immutable effect final invariants failed: ${finalPath}`);
  }
  const read = readRegularNoFollow(finalPath, stats, 'immutable effect');
  return { identical: read.bytes.equals(expected.bytes), stats: read.stats };
}

export function createImmutableLedgerRecord(workspace, descriptor, options = {}) {
  const expected = normalizeExpectedEffect(descriptor);
  const layout = ensureLedgerDirectories(workspace, { create: true, options });
  const parentPath = expected.kind === 'reservation' ? layout.issuedPath : layout.ledgerPath;
  const parentFd = expected.kind === 'reservation' ? layout.issuedFd : layout.ledgerFd;
  const finalPath = assertConfinedWriteTarget(layout.workspace, expected.path);
  const finalName = basename(finalPath);
  let tempPath;
  let tempFd;
  let tempStats;
  let linked = false;
  let finalVerified = false;
  let tempRemoved = false;
  let durable = false;
  try {
    try {
      assertEffectParentOwned(layout, expected.kind);
      const existing = validateExistingImmutableBytes(finalPath, expected);
      assertEffectParentOwned(layout, expected.kind);
      return {
        status: 'exists',
        identical: existing.identical,
        effect: effectReceipt(expected, 'not_written'),
      };
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
    }

    assertEffectParentOwned(layout, expected.kind);
    const tempName = `.${finalName}.teach-tmp.${process.pid}.${randomToken(options)}`;
    const tempRelative = expected.kind === 'reservation'
      ? join(LEDGER_DIR_NAME, ISSUED_DIR_NAME, tempName)
      : join(LEDGER_DIR_NAME, tempName);
    tempPath = assertConfinedWriteTarget(layout.workspace, tempRelative);

    tempFd = openSync(tempPath, fsConstants.O_CREAT | fsConstants.O_EXCL | fsConstants.O_RDWR | NOFOLLOW, 0o600);
    tempStats = fstatIdentity(tempFd);
    if (!tempStats.isFile()) throw new Error(`effect temp is not a regular file: ${tempPath}`);
    effectHook(options, 'after_temp_open', effectHookContext(expected, { tempPath }));
    writeAll(tempFd, expected.bytes);
    fchmodSync(tempFd, 0o400);
    fsyncSync(tempFd);
    effectHook(options, 'after_temp_fsync', effectHookContext(expected, { tempPath }));
    effectHook(options, 'before_link', effectHookContext(expected, { tempPath, finalPath }));
    assertEffectParentOwned(layout, expected.kind);
    assertOwnedTemp(tempPath, tempFd, tempStats);
    assertHeldEffectContent(tempFd, tempStats, expected, 'before immutable publication');
    if (fstatIdentity(tempFd).nlink !== 1n || lstatIdentity(tempPath).nlink !== 1n) {
      throw new Error(`effect temp has an unexpected link count before publication: ${tempPath}`);
    }
    assertFinalAbsent(finalPath);
    fsyncSync(tempFd);
    assertHeldEffectContent(tempFd, tempStats, expected, 'immediately before immutable publication');
    linkSync(tempPath, finalPath);
    linked = true;
    const finalStats = lstatIdentity(finalPath);
    const heldStats = fstatIdentity(tempFd);
    if (finalStats.isSymbolicLink() || !finalStats.isFile() || !sameIdentity(finalStats, tempStats) || !sameIdentity(heldStats, tempStats)) {
      throw new Error(`immutable final path does not name the held effect inode: ${finalPath}`);
    }
    finalVerified = true;
    effectHook(options, 'after_link', effectHookContext(expected, { tempPath, finalPath }));
    assertFinalNamesHeldInode(finalPath, tempPath, tempFd, tempStats);
    assertHeldEffectContent(tempFd, tempStats, expected, 'after immutable final link');
    fsyncSync(tempFd);
    effectHook(options, 'after_link_verify', effectHookContext(expected, { tempPath, finalPath }));
    assertFinalNamesHeldInode(finalPath, tempPath, tempFd, tempStats);
    assertHeldEffectContent(tempFd, tempStats, expected, 'after immutable link verification hook');
    fsyncSync(tempFd);
    assertEffectParentOwned(layout, expected.kind);
    fsyncEffectDirectory(parentFd, 'effect_final_linked', options);
    assertEffectParentOwned(layout, expected.kind);
    effectHook(options, 'after_first_directory_fsync', effectHookContext(expected, { tempPath, finalPath }));
    assertFinalNamesHeldInode(finalPath, tempPath, tempFd, tempStats);
    assertHeldEffectContent(tempFd, tempStats, expected, 'before immutable temp cleanup');
    fsyncSync(tempFd);
    effectHook(options, 'before_temp_unlink', effectHookContext(expected, { tempPath, finalPath }));
    assertFinalNamesHeldInode(finalPath, tempPath, tempFd, tempStats);
    assertHeldEffectContent(tempFd, tempStats, expected, 'immediately before immutable temp cleanup');
    fsyncSync(tempFd);
    if (!unlinkOwnedPath(tempPath, tempStats)) throw new Error(`effect temp ownership changed before cleanup: ${tempPath}`);
    tempRemoved = true;
    assertEffectParentOwned(layout, expected.kind);
    assertFinalNamesHeldInode(finalPath, tempPath, tempFd, tempStats, { requireTemp: false });
    assertHeldEffectContent(tempFd, tempStats, expected, 'after immutable temp cleanup');
    fsyncEffectDirectory(parentFd, 'effect_temp_removed', options);
    assertEffectParentOwned(layout, expected.kind);
    assertFinalNamesHeldInode(finalPath, tempPath, tempFd, tempStats, { requireTemp: false });
    durable = true;
    effectHook(options, 'after_second_directory_fsync', effectHookContext(expected, { finalPath }));
    assertEffectParentOwned(layout, expected.kind);
    assertFinalNamesHeldInode(finalPath, tempPath, tempFd, tempStats, { requireTemp: false });
    assertHeldEffectContent(tempFd, tempStats, expected, 'after immutable directory durability');
    fsyncSync(tempFd);
    const effect = effectReceipt(expected, 'durable');
    effectHook(options, 'after_effect', effectHookContext(expected, { effect: { ...effect }, finalPath }));
    assertEffectParentOwned(layout, expected.kind);
    const committed = lstatIdentity(finalPath);
    if (committed.isSymbolicLink() || !committed.isFile() || !sameIdentity(committed, tempStats) ||
        committed.nlink !== 1n || (permissionBits(committed) & 0o222) !== 0) {
      throw new Error(`immutable final file invariants failed: ${finalPath}`);
    }
    const finalRead = readRegularNoFollow(finalPath, committed, 'immutable final effect');
    if (!finalRead.bytes.equals(expected.bytes) || sha256Hex(finalRead.bytes) !== expected.sha256) {
      throw new Error(`immutable final file bytes changed: ${finalPath}`);
    }
    assertEffectParentOwned(layout, expected.kind);
    closeSync(tempFd);
    tempFd = undefined;
    return { status: 'ok', effect };
  } catch (error) {
    if (!linked) {
      if (tempFd !== undefined && tempStats) cleanupOwnedTemp(tempPath, tempFd, tempStats);
      throw error;
    }
    const commitState = durable ? 'durable' : 'visible_durability_uncertain';
    const normalizedError = finalVerified
      ? effectError(error)
      : { code: 'TEACH_EFFECT_FINAL_UNVERIFIED', message: effectError(error).message };
    if (!finalEligibleForExactReceipt(layout.workspace, expected, {
      durable,
      expectedIdentity: tempStats,
      heldFd: tempFd,
    })) {
      let inspection = effectInspectionOutcome(layout.workspace, expected, error);
      if (!inspection.observed.final_visible) {
        cleanupMissingFinalInspectionTemp(layout, expected, tempPath, tempFd, tempStats, options);
        inspection = effectInspectionOutcome(layout.workspace, expected, error);
      }
      return inspection;
    }
    const warning = durable
      ? `effect is durable but post-effect processing failed: ${normalizedError.message}`
      : `effect final name may be visible but durability is uncertain: ${normalizedError.message}`;
    return {
      status: 'pending',
      effect: effectReceipt(expected, commitState, warning),
      error: normalizedError,
    };
  } finally {
    if (tempFd !== undefined) {
      try { closeSync(tempFd); } catch { /* publication state is captured above */ }
    }
    layout.close();
  }
}

function readCanonicalJsonFile(path, label, { allowedLinks = new Set([1n]) } = {}) {
  const pathStats = lstatIdentity(path);
  if (pathStats.isSymbolicLink() || !pathStats.isFile()) throw new Error(`${label} must be a regular non-symlink: ${path}`);
  if ((permissionBits(pathStats) & 0o222) !== 0) throw new Error(`${label} must be read-only: ${path}`);
  if (!allowedLinks.has(pathStats.nlink)) throw new Error(`${label} has an invalid hard-link count: ${path}`);
  const read = readRegularNoFollow(path, pathStats, label);
  let value;
  try {
    value = JSON.parse(read.bytes.toString('utf8'));
  } catch (error) {
    throw new Error(`${label} is not valid JSON: ${path} (${errorMessage(error)})`);
  }
  if (!canonicalFileBytes(value).equals(read.bytes)) throw new Error(`${label} is not exact canonical JSON: ${path}`);
  return { value, bytes: read.bytes, stats: read.stats };
}

function classifyEffectValue(value) {
  if (value?.reservation_schema === RESERVATION_SCHEMA) return 'reservation';
  if (value?.ledger_schema === ASSESSMENT_SCHEMA && value?.kind === 'assessment') return 'assessment_record';
  if (value?.ledger_schema === ASSESSMENT_SCHEMA && value?.kind === 'legacy_baseline') return 'legacy_baseline';
  if (value?.ledger_schema === GRAPH_CHANGE_SCHEMA && value?.kind === 'topology_append') return 'graph_change_record';
  throw new Error('unrecognized immutable teach effect schema');
}

function scanEffectTemps(layout) {
  const found = [];
  for (const [directory, absolute, relativePrefix] of [
    ['ledger', layout.ledgerPath, LEDGER_DIR_NAME],
    ['issued', layout.issuedPath, join(LEDGER_DIR_NAME, ISSUED_DIR_NAME)],
  ]) {
    assertLedgerLayoutOwned(layout);
    const names = readdirSync(absolute);
    assertLedgerLayoutOwned(layout);
    for (const name of names) {
      const match = EFFECT_TEMP_RE.exec(name);
      if (!match) continue;
      const finalName = match[1];
      const tempPath = join(absolute, name);
      assertLedgerLayoutOwned(layout);
      const read = readCanonicalJsonFile(tempPath, 'recognized effect temp', { allowedLinks: new Set([1n, 2n]) });
      assertLedgerLayoutOwned(layout);
      const kind = classifyEffectValue(read.value);
      if ((directory === 'issued') !== (kind === 'reservation')) {
        throw new Error(`recognized effect temp is in the wrong directory: ${tempPath}`);
      }
      validateEffectValue(kind, read.value, finalName);
      const finalRelative = join(relativePrefix, finalName);
      validateEffectPath(kind, finalRelative, read.value);
      const finalPath = join(absolute, finalName);
      let finalStats = null;
      try {
        finalStats = lstatIdentity(finalPath);
      } catch (error) {
        if (error?.code !== 'ENOENT') throw error;
      }
      if (finalStats && (finalStats.isSymbolicLink() || !finalStats.isFile() || !sameIdentity(finalStats, read.stats))) {
        throw new Error(`effect temp conflicts with final path: ${tempPath}`);
      }
      const expectedLinks = finalStats ? 2n : 1n;
      if (read.stats.nlink !== expectedLinks || (finalStats && finalStats.nlink !== 2n)) {
        throw new Error(`effect temp has an unexpected hard-link shape: ${tempPath}`);
      }
      found.push({
        kind,
        name,
        path: join(relativePrefix, name),
        final_name: finalName,
        final_path: finalRelative,
        final_exists: Boolean(finalStats),
        value: read.value,
        bytes: read.bytes,
        stats: read.stats,
      });
    }
  }
  assertLedgerLayoutOwned(layout);
  if (found.length > 1) throw new Error('multiple recognized effect temps require operator inspection');
  return found;
}

function immutableAllowedLinks(path, temps) {
  const matching = temps.find((temp) => temp.final_path === path && temp.final_exists);
  return matching ? new Set([2n]) : new Set([1n]);
}

function replaceGraphSnapshots(graph, snapshots) {
  const replacements = new Map(snapshots.map((node) => [node.id, structuredClone(node)]));
  const seen = new Set();
  const nodes = graph.nodes.map((node) => {
    const replacement = replacements.get(node.id);
    if (!replacement) return structuredClone(node);
    seen.add(node.id);
    return normalizeNode(replacement);
  });
  if (seen.size !== replacements.size) {
    const missing = [...replacements.keys()].filter((id) => !seen.has(id));
    throw new Error(`record snapshots reference missing graph nodes: ${missing.join(', ')}`);
  }
  return { ...structuredClone(graph), nodes };
}

function appendTopologySnapshots(graph, snapshots) {
  const existingIds = new Set(graph.nodes.map((node) => node.id));
  const additions = snapshots.map((node, index) => {
    const normalized = normalizeNode(node);
    if (existingIds.has(normalized.id)) {
      throw new Error(`topology append collides with existing node: ${normalized.id}`);
    }
    existingIds.add(normalized.id);
    validatePristineAddedNode(normalized, `topology.nodes_added[${index}]`);
    return structuredClone(normalized);
  });
  const candidate = {
    ...structuredClone(graph),
    nodes: [...graph.nodes.map((node) => structuredClone(node)), ...additions],
  };
  assertValidGraphState(candidate);
  return candidate;
}

function removeTopologySnapshots(graph, snapshots, sequence) {
  if (snapshots.length > graph.nodes.length) {
    throw new Error(`record ${sequence} topology suffix is longer than the projected graph`);
  }
  const start = graph.nodes.length - snapshots.length;
  for (const [index, snapshot] of snapshots.entries()) {
    const current = graph.nodes[start + index];
    if (!current || canonicalJson(normalizeNode(current)) !== canonicalJson(snapshot)) {
      throw new Error(`record ${sequence} topology suffix does not match projected graph history: ${snapshot.id}`);
    }
  }
  const candidate = {
    ...structuredClone(graph),
    nodes: graph.nodes.slice(0, start).map((node) => structuredClone(node)),
  };
  assertValidGraphState(candidate);
  return candidate;
}

function verifyAssessmentAgainstGraphOrder(record, graph) {
  const byBefore = new Map(record.nodes_before.map((node) => [node.id, node]));
  const byAfter = new Map(record.nodes_after.map((node) => [node.id, node]));
  const expected = graph.nodes.flatMap((node) => {
    const before = byBefore.get(node.id);
    const after = byAfter.get(node.id);
    return before && after && before.status !== after.status
      ? [{ node: node.id, from: before.status, to: after.status }]
      : [];
  });
  if (canonicalJson(record.outcome.transitions) !== canonicalJson(expected)) {
    throw new Error(`record ${record.sequence} transitions are not in graph-node order`);
  }
}

function verifyProjectedHistory(graph, records, loaded) {
  if (graph.schema_version === 0) {
    if (records.length) throw new Error('legacy v0 graph must not have an assessment ledger');
    return;
  }
  if (graph.schema_version === 1) {
    if (!records.length) return;
    if (records.length !== 1 || records[0].kind !== 'legacy_baseline') {
      throw new Error('v1 graph may have only one pending matching legacy baseline');
    }
    const baseline = records[0];
    if (baseline.migration.source_file_sha256 !== loaded.snapshot.sha256 ||
        canonicalJson(baseline.graph.source_snapshot) !== canonicalJson(semanticGraphState(graph))) {
      throw new Error('pending legacy baseline does not match exact persisted v1 graph');
    }
    return;
  }

  const cursor = graph.ledger_cursor;
  if (cursor > records.length) throw new Error('graph ledger cursor is ahead of immutable ledger');
  if (records.length > cursor + 1) throw new Error('more than one pending ledger record');
  if (cursor === 0) {
    if (graph.ledger_head_hash !== null) throw new Error('graph ledger head must be null at cursor 0');
  } else if (records[cursor - 1]?.record_hash !== graph.ledger_head_hash) {
    throw new Error('graph ledger head does not match projected record');
  }

  let reconstructed = structuredClone(graph);
  for (let sequence = cursor; sequence >= 1; sequence -= 1) {
    const record = records[sequence - 1];
    assertValidGraphState(reconstructed);
    if (record.kind === 'legacy_baseline') {
      if (sequence !== 1 || semanticGraphHash(reconstructed) !== record.graph.target_state_sha256) {
        throw new Error('projected legacy baseline target state hash mismatch');
      }
      continue;
    }
    if (record.kind === 'topology_append') {
      if (semanticGraphHash(reconstructed) !== record.graph.state_sha256_after) {
        throw new Error(`record ${sequence} topology after-state hash does not match projected graph history`);
      }
      reconstructed = removeTopologySnapshots(reconstructed, record.nodes_added, sequence);
      if (semanticGraphHash(reconstructed) !== record.graph.state_sha256_before) {
        throw new Error(`record ${sequence} topology before-state hash mismatch`);
      }
      continue;
    }
    if (semanticGraphHash(reconstructed) !== record.graph.state_sha256_after) {
      throw new Error(`record ${sequence} after-state hash does not match projected graph history`);
    }
    for (const snapshot of record.nodes_after) {
      const current = reconstructed.nodes.find((node) => node.id === snapshot.id);
      if (!current || canonicalJson(normalizeNode(current)) !== canonicalJson(snapshot)) {
        throw new Error(`record ${sequence} after snapshot does not match projected graph history: ${snapshot.id}`);
      }
    }
    verifyAssessmentAgainstGraphOrder(record, reconstructed);
    reconstructed = replaceGraphSnapshots(reconstructed, record.nodes_before);
    assertValidGraphState(reconstructed);
    if (semanticGraphHash(reconstructed) !== record.graph.state_sha256_before) {
      throw new Error(`record ${sequence} before-state hash mismatch`);
    }
  }

  if (records.length === cursor + 1) {
    const pending = records[cursor];
    if (pending.kind === 'legacy_baseline') throw new Error('legacy baseline cannot follow a v2 graph cursor');
    if (pending.previous_hash !== graph.ledger_head_hash ||
        pending.graph.file_sha256_before !== loaded.snapshot.sha256 ||
        pending.graph.state_sha256_before !== semanticGraphHash(graph)) {
      throw new Error('pending record pre-state does not match the current graph; rebuild/import required');
    }
    if (pending.kind === 'topology_append') {
      const projected = appendTopologySnapshots(graph, pending.nodes_added);
      if (semanticGraphHash(projected) !== pending.graph.state_sha256_after) {
        throw new Error('pending topology record after-state hash mismatch');
      }
      return;
    }
    for (const snapshot of pending.nodes_before) {
      const current = graph.nodes.find((node) => node.id === snapshot.id);
      if (!current || canonicalJson(normalizeNode(current)) !== canonicalJson(snapshot)) {
        throw new Error(`pending record before snapshot mismatch: ${snapshot.id}`);
      }
    }
    verifyAssessmentAgainstGraphOrder(pending, graph);
    const projected = replaceGraphSnapshots(graph, pending.nodes_after);
    if (semanticGraphHash(projected) !== pending.graph.state_sha256_after) {
      throw new Error('pending record after-state hash mismatch');
    }
  }
}

function emptyLedgerState(loaded) {
  if (loaded.graph.schema_version === 2 && (loaded.graph.ledger_cursor !== 0 || loaded.graph.ledger_head_hash !== null)) {
    throw new Error('graph cursor/head require an assessment ledger');
  }
  return {
    reservations: [],
    records: [],
    reservation_index: new Map(),
    replay_index: new Map(),
    latest_dates: new Map(),
    pending_record: null,
    observed_temps: [],
    reconciliation_required: false,
  };
}

function validateReservationAuditPrefix(reservation, graph, records, { requireCurrent = false } = {}) {
  if (graph.schema_version !== 2) throw new Error(`reservation requires a v2 graph: ${reservation.attempt_id}`);
  const issue = reservation.graph_at_issue;
  if (issue.ledger_cursor > graph.ledger_cursor ||
      (requireCurrent && (issue.ledger_cursor !== graph.ledger_cursor || issue.ledger_head_hash !== graph.ledger_head_hash)) ||
      (issue.ledger_cursor === 0 ? issue.ledger_head_hash !== null : records[issue.ledger_cursor - 1]?.record_hash !== issue.ledger_head_hash)) {
    throw new Error(`reservation graph_at_issue is not a projected verified prefix: ${reservation.attempt_id}`);
  }
}

function validateAssessmentReservationBinding(record, reservation) {
  if (!reservation || reservation.reservation_hash !== record.reservation_hash) {
    throw new Error(`assessment reservation hash mismatch: ${record.attempt_id}`);
  }
  const result = record.canonical_result;
  if (reservation.target_node !== result.node || reservation.mode !== result.mode || reservation.provenance !== result.provenance) {
    throw new Error(`assessment reservation binding mismatch: ${record.attempt_id}`);
  }
  if (Number.isSafeInteger(record.sequence) && reservation.graph_at_issue.ledger_cursor > record.sequence - 1) {
    throw new Error(`assessment reservation was not issued before sequence ${record.sequence}: ${record.attempt_id}`);
  }
}

function validateTempContext(temp, loaded, records, reservationIndex) {
  if (temp.final_exists) return;
  if (temp.kind === 'reservation') {
    if (!loaded.graph.nodes.some((node) => node.id === temp.value.target_node)) {
      throw new Error(`temporary reservation target is absent from graph: ${temp.value.target_node}`);
    }
    validateReservationAuditPrefix(temp.value, loaded.graph, records, { requireCurrent: true });
    return;
  }
  if (temp.kind === 'assessment_record') {
    const cursor = loaded.graph.schema_version === 2 ? loaded.graph.ledger_cursor : -1;
    if (records.length !== cursor || temp.value.sequence !== cursor + 1 || temp.value.previous_hash !== loaded.graph.ledger_head_hash) {
      throw new Error('temporary assessment does not occupy the exact next ledger position');
    }
    validateAssessmentReservationBinding(temp.value, reservationIndex.get(temp.value.attempt_id));
    verifyProjectedHistory(loaded.graph, [...records, temp.value], loaded);
    return;
  }
  if (temp.kind === 'graph_change_record') {
    const cursor = loaded.graph.schema_version === 2 ? loaded.graph.ledger_cursor : -1;
    if (records.length !== cursor || temp.value.sequence !== cursor + 1 || temp.value.previous_hash !== loaded.graph.ledger_head_hash) {
      throw new Error('temporary topology append does not occupy the exact next ledger position');
    }
    verifyProjectedHistory(loaded.graph, [...records, temp.value], loaded);
    return;
  }
  if (temp.kind === 'legacy_baseline') {
    if (loaded.graph.schema_version !== 1 || records.length !== 0) {
      throw new Error('temporary legacy baseline does not match a persisted v1 genesis state');
    }
    verifyProjectedHistory(loaded.graph, [temp.value], loaded);
  }
}

export function loadAndVerifyLedger(workspace, options = {}) {
  const loaded = options.loaded ?? loadGraph(workspace);
  assertValidGraphState(loaded.graph);
  let ledgerStats;
  try {
    ledgerStats = lstatIdentity(join(loaded.workspace, LEDGER_DIR_NAME));
  } catch (error) {
    if (error?.code === 'ENOENT') return emptyLedgerState(loaded);
    throw error;
  }
  if (ledgerStats.isSymbolicLink() || !ledgerStats.isDirectory()) throw new Error('assessment-ledger must be a non-symlink directory');

  const layout = ensureLedgerDirectories(loaded.workspace, { create: false });
  try {
    assertLedgerLayoutOwned(layout);
    const temps = scanEffectTemps(layout);
    const tempNamesByDirectory = new Set(temps.map((temp) => temp.path));
    const reservations = [];
    const issuedNames = readdirSync(layout.issuedPath).sort();
    assertLedgerLayoutOwned(layout);
    for (const name of issuedNames) {
      const relativePath = join(LEDGER_DIR_NAME, ISSUED_DIR_NAME, name);
      if (tempNamesByDirectory.has(relativePath)) continue;
      if (!UUID_V4_RE.test(name.replace(/\.json$/, '')) || !name.endsWith('.json')) {
        throw new Error(`unknown issued-reservation entry: ${relativePath}`);
      }
      assertLedgerLayoutOwned(layout);
      const read = readCanonicalJsonFile(join(layout.issuedPath, name), 'issued reservation', {
        allowedLinks: immutableAllowedLinks(relativePath, temps),
      });
      assertLedgerLayoutOwned(layout);
      validateAttemptReservation(read.value, { filename: name });
      reservations.push(read.value);
    }

    const records = [];
    const ledgerNames = readdirSync(layout.ledgerPath).sort();
    assertLedgerLayoutOwned(layout);
    for (const name of ledgerNames) {
      if (name === ISSUED_DIR_NAME) continue;
      const relativePath = join(LEDGER_DIR_NAME, name);
      if (tempNamesByDirectory.has(relativePath)) continue;
      const match = RECORD_FILE_RE.exec(name);
      if (!match) throw new Error(`unknown assessment-ledger entry: ${relativePath}`);
      assertLedgerLayoutOwned(layout);
      const read = readCanonicalJsonFile(join(layout.ledgerPath, name), 'assessment record', {
        allowedLinks: immutableAllowedLinks(relativePath, temps),
      });
      assertLedgerLayoutOwned(layout);
      const kind = classifyEffectValue(read.value);
      if (kind === 'reservation') throw new Error(`reservation is in ledger root: ${relativePath}`);
      validateEffectValue(kind, read.value, name);
      records.push(read.value);
    }

    const reservationIndex = new Map();
    for (const reservation of reservations) {
      if (reservationIndex.has(reservation.attempt_id)) throw new Error(`duplicate reservation attempt_id: ${reservation.attempt_id}`);
      if (!loaded.graph.nodes.some((node) => node.id === reservation.target_node)) {
        throw new Error(`reservation target is absent from graph: ${reservation.target_node}`);
      }
      validateReservationAuditPrefix(reservation, loaded.graph, records);
      reservationIndex.set(reservation.attempt_id, reservation);
    }

    const replayIndex = new Map();
    let previousHash = null;
    for (let index = 0; index < records.length; index += 1) {
      const record = records[index];
      const sequence = index + 1;
      if (record.sequence !== sequence) throw new Error(`assessment ledger sequence gap at ${sequence}`);
      if (record.previous_hash !== previousHash) throw new Error(`assessment ledger previous_hash mismatch at ${sequence}`);
      if (record.kind === 'legacy_baseline') {
        if (sequence !== 1) throw new Error('legacy baseline must be genesis sequence 1');
      } else if (record.kind === 'assessment') {
        if (replayIndex.has(record.attempt_id)) throw new Error(`duplicate assessment attempt_id: ${record.attempt_id}`);
        const reservation = reservationIndex.get(record.attempt_id);
        validateAssessmentReservationBinding(record, reservation);
        replayIndex.set(record.attempt_id, record);
      } else if (record.kind !== 'topology_append') {
        throw new Error(`unsupported ledger record kind at sequence ${sequence}: ${record.kind}`);
      }
      previousHash = record.record_hash;
    }

    if (loaded.graph.schema_version === 0 && (reservations.length || records.length || temps.length)) {
      throw new Error('v0 graph must not have assessment-ledger content');
    }
    if (loaded.graph.schema_version === 1 && reservations.length) {
      throw new Error('v1 graph must not have issued reservations');
    }
    verifyProjectedHistory(loaded.graph, records, loaded);
    if (temps.length) validateTempContext(temps[0], loaded, records, reservationIndex);

    const latestDates = new Map();
    for (const record of records) {
      if (record.kind === 'legacy_baseline') {
        for (const floor of record.chronology_floors) {
          if (floor.date !== null) latestDates.set(floor.node, floor.date);
        }
      } else if (record.kind === 'assessment') {
        for (const id of record.mutation_scope) {
          const existing = latestDates.get(id);
          if (!existing || record.assessment_date > existing) latestDates.set(id, record.assessment_date);
        }
      }
    }

    const cursor = loaded.graph.schema_version === 2 ? loaded.graph.ledger_cursor : 0;
    const pendingRecord = records.length === cursor + 1 ? records[cursor] : null;
    assertLedgerLayoutOwned(layout);
    return {
      reservations,
      records,
      reservation_index: reservationIndex,
      replay_index: replayIndex,
      latest_dates: latestDates,
      pending_record: pendingRecord,
      observed_temps: temps.map((temp) => ({
        kind: temp.kind,
        path: temp.path,
        final_path: temp.final_path,
        final_exists: temp.final_exists,
      })),
      _temp_details: temps,
      reconciliation_required: temps.length > 0,
    };
  } finally {
    layout.close();
  }
}

export function verifyLedger(workspace) {
  const loaded = loadGraph(workspace);
  const ledger = loadAndVerifyLedger(workspace, { loaded });
  return {
    ok: true,
    reservation_count: ledger.reservations.length,
    record_count: ledger.records.length,
    assessment_count: ledger.records.filter((record) => record.kind === 'assessment').length,
    topology_append_count: ledger.records.filter((record) => record.kind === 'topology_append').length,
    baseline_count: ledger.records.filter((record) => record.kind === 'legacy_baseline').length,
    cursor: loaded.graph.schema_version === 2 ? loaded.graph.ledger_cursor : 0,
    head: loaded.graph.schema_version === 2 ? loaded.graph.ledger_head_hash : null,
    pending_sequence: ledger.pending_record?.sequence ?? null,
    reconciliation_required: ledger.reconciliation_required,
    observed_temps: ledger.observed_temps,
  };
}

function assessmentLedgerExists(workspace) {
  try {
    const stats = lstatIdentity(join(workspace, LEDGER_DIR_NAME));
    if (stats.isSymbolicLink() || !stats.isDirectory()) throw new Error('assessment-ledger must be a non-symlink directory');
    return true;
  } catch (error) {
    if (error?.code === 'ENOENT') return false;
    throw error;
  }
}

function settleLedgerDirectories(layout, options) {
  assertLedgerLayoutOwned(layout);
  fsyncEffectDirectory(layout.rootFd, 'reconcile_ledger_parent', options);
  assertLedgerLayoutOwned(layout);
  fsyncEffectDirectory(layout.ledgerFd, 'reconcile_ledger_directory', options);
  assertLedgerLayoutOwned(layout);
  fsyncEffectDirectory(layout.issuedFd, 'reconcile_issued_directory', options);
  assertLedgerLayoutOwned(layout);
}

function reconcileLedgerEffects(workspace, { loaded, options = {}, controls } = {}) {
  if (!controls || typeof controls.assertOwned !== 'function') {
    throw new Error('ledger reconciliation requires the active workspace transaction capability');
  }
  controls.assertOwned();
  const currentLoaded = loaded ?? loadGraph(workspace);
  if (!assessmentLedgerExists(currentLoaded.workspace)) {
    return { status: 'ok', ledger: emptyLedgerState(currentLoaded), reconciled_effect: null };
  }

  // A prior pre-link failure may have durably/visibly created only the ledger
  // parent. Mutating reconciliation may complete the required issued child;
  // read-only verification deliberately never does this.
  const existingLedger = assertConfinedExistingDirectory(currentLoaded.workspace, LEDGER_DIR_NAME, 'assessment ledger');
  try {
    lstatIdentity(join(existingLedger.path, ISSUED_DIR_NAME));
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
    if (readdirSync(existingLedger.path).length !== 0) {
      throw new Error('missing issued directory with non-empty ledger requires operator inspection');
    }
  }
  const setupLayout = ensureLedgerDirectories(currentLoaded.workspace, { create: true, options });
  try {
    settleLedgerDirectories(setupLayout, options);
  } finally {
    setupLayout.close();
  }
  controls.assertOwned();

  // Re-open and re-verify immediately before acting. Never trust temp details
  // retained from an earlier read-only verification.
  let verified = loadAndVerifyLedger(currentLoaded.workspace, { loaded: currentLoaded });
  controls.assertOwned();
  const layout = ensureLedgerDirectories(currentLoaded.workspace, { create: false });
  let tempFd;
  let linked = false;
  let durable = false;
  let expected;
  let reconcileTempPath;
  let reconcileTempStats;
  try {
    assertLedgerLayoutOwned(layout);
    // Re-read a coherent current ledger observation, then require the held
    // layout scan to name the exact same candidate before mutating it.
    verified = loadAndVerifyLedger(currentLoaded.workspace, { loaded: currentLoaded });
    controls.assertOwned();
    const freshTemps = scanEffectTemps(layout);
    controls.assertOwned();
    if (!freshTemps.length) {
      settleLedgerDirectories(layout, options);
      controls.assertOwned();
      return {
        status: 'ok',
        ledger: loadAndVerifyLedger(currentLoaded.workspace, { loaded: currentLoaded }),
        reconciled_effect: null,
      };
    }
    const temp = freshTemps[0];
    const verifiedTemp = verified._temp_details[0];
    if (!verifiedTemp || verifiedTemp.path !== temp.path || verifiedTemp.final_path !== temp.final_path ||
        !verifiedTemp.bytes.equals(temp.bytes)) {
      throw new Error('effect temp changed between locked verification and reconciliation');
    }
    validateTempContext(temp, currentLoaded, verified.records, verified.reservation_index);
    expected = normalizeExpectedEffect({
      kind: temp.kind,
      path: temp.final_path,
      bytes: temp.bytes,
      sha256: sha256Hex(temp.bytes),
    });
    const parentFd = temp.kind === 'reservation' ? layout.issuedFd : layout.ledgerFd;
    const tempPath = join(layout.workspace, temp.path);
    const finalPath = join(layout.workspace, temp.final_path);
    const opened = openRegularNoFollow(tempPath, temp.stats, 'effect reconciliation temp');
    tempFd = opened.fd;
    reconcileTempPath = tempPath;
    reconcileTempStats = opened.stats;
    assertHeldEffectContent(tempFd, opened.stats, expected, 'effect reconciliation');
    fsyncSync(tempFd);
    assertHeldEffectContent(tempFd, opened.stats, expected, 'effect reconciliation after file fsync');
    controls.assertOwned();
    assertLedgerLayoutOwned(layout);

    if (temp.final_exists) {
      linked = true;
      assertFinalNamesHeldInode(finalPath, tempPath, tempFd, opened.stats);
    } else {
      assertFinalAbsent(finalPath);
      assertHeldEffectContent(tempFd, opened.stats, expected, 'before effect reconciliation link');
      controls.assertOwned();
      linkSync(tempPath, finalPath);
      linked = true;
      assertFinalNamesHeldInode(finalPath, tempPath, tempFd, opened.stats);
    }
    fsyncEffectDirectory(parentFd, 'reconcile_final_link', options);
    controls.assertOwned();
    assertLedgerLayoutOwned(layout);
    assertFinalNamesHeldInode(finalPath, tempPath, tempFd, opened.stats);
    if (!unlinkOwnedPath(tempPath, opened.stats)) throw new Error(`effect reconciliation temp ownership changed: ${tempPath}`);
    assertFinalNamesHeldInode(finalPath, tempPath, tempFd, opened.stats, { requireTemp: false });
    fsyncEffectDirectory(parentFd, 'reconcile_temp_removed', options);
    durable = true;
    controls.assertOwned();
    settleLedgerDirectories(layout, options);
    controls.assertOwned();
    assertFinalNamesHeldInode(finalPath, tempPath, tempFd, opened.stats, { requireTemp: false });
    closeSync(tempFd);
    tempFd = undefined;
    const ledger = loadAndVerifyLedger(currentLoaded.workspace, { loaded: currentLoaded });
    return { status: 'ok', ledger, reconciled_effect: effectReceipt(expected, 'durable') };
  } catch (error) {
    if (!linked || !expected) throw error;
    if (!finalEligibleForExactReceipt(currentLoaded.workspace, expected, {
      durable,
      expectedIdentity: reconcileTempStats,
      heldFd: tempFd,
    })) {
      let inspection = effectInspectionOutcome(
        currentLoaded.workspace,
        expected,
        error,
        'TEACH_EFFECT_RECONCILIATION_INSPECTION',
      );
      if (!inspection.observed.final_visible) {
        cleanupMissingFinalInspectionTemp(layout, expected, reconcileTempPath, tempFd, reconcileTempStats, options);
        inspection = effectInspectionOutcome(
          currentLoaded.workspace,
          expected,
          error,
          'TEACH_EFFECT_RECONCILIATION_INSPECTION',
        );
      }
      return inspection;
    }
    const normalized = effectError(error, 'TEACH_EFFECT_RECONCILIATION_REQUIRED');
    const prestateStatus = graphRawPrestateStatus({ workspace: currentLoaded.workspace }, currentLoaded);
    const projectionConflict = expected.kind !== 'reservation' && prestateStatus === 'conflict';
    const fenceLoss = ['TEACH_GRAPH_CHANGED', 'TEACH_LOCK_LOST', 'TEACH_PATH_REJECTED'].includes(normalized.code);
    const inspectionRequired = projectionConflict || prestateStatus === 'unknown' || fenceLoss;
    return {
      status: 'pending',
      effect: effectReceipt(
        expected,
        durable ? 'durable' : 'visible_durability_uncertain',
        durable
          ? `effect is durable but locked reconciliation could not finish: ${normalized.message}`
          : `locked reconciliation could not prove effect durability: ${normalized.message}`,
      ),
      error: { code: 'TEACH_EFFECT_RECONCILIATION_REQUIRED', message: normalized.message },
      projection_pending: expected.kind !== 'reservation' && !projectionConflict,
      projection_conflict: projectionConflict,
      inspection_required: inspectionRequired,
      verification_required: !durable || inspectionRequired,
      retry_required: false,
    };
  } finally {
    if (tempFd !== undefined) try { closeSync(tempFd); } catch { /* best effort */ }
    layout.close();
  }
}

function hashBytes(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function openRegularNoFollow(path, expectedStats, label) {
  let before = expectedStats;
  if (!before) {
    try {
      before = lstatIdentity(path);
    } catch (error) {
      throw workspaceError('TEACH_PATH_REJECTED', `cannot inspect ${label} ${path}: ${errorMessage(error)}`, { path });
    }
  }
  if (before.isSymbolicLink() || !before.isFile()) {
    throw workspaceError('TEACH_PATH_REJECTED', `${label} must be a regular non-symlink: ${path}`, { path });
  }
  let fd;
  try {
    fd = openSync(path, fsConstants.O_RDONLY | NOFOLLOW);
    const after = fstatIdentity(fd);
    if (!after.isFile() || !sameIdentity(before, after)) {
      throw workspaceError('TEACH_PATH_REJECTED', `${label} changed while opening: ${path}`, { path });
    }
    return { fd, stats: after };
  } catch (error) {
    if (fd !== undefined) {
      try { closeSync(fd); } catch { /* best effort */ }
    }
    if (error instanceof TeachWorkspaceError) throw error;
    throw workspaceError('TEACH_PATH_REJECTED', `cannot open ${label} without following links at ${path}: ${errorMessage(error)}`, { path });
  }
}

function readRegularNoFollow(path, expectedStats, label) {
  const opened = openRegularNoFollow(path, expectedStats, label);
  try {
    const bytes = readFileSync(opened.fd);
    const afterRead = fstatIdentity(opened.fd);
    if (!sameIdentity(opened.stats, afterRead) ||
        permissionBits(opened.stats) !== permissionBits(afterRead) ||
        opened.stats.size !== afterRead.size) {
      throw workspaceError('TEACH_PATH_REJECTED', `${label} changed while reading: ${path}`, { path });
    }
    return { bytes, stats: afterRead };
  } finally {
    closeSync(opened.fd);
  }
}

function hashRegularNoFollow(path, expectedStats, label) {
  const opened = openRegularNoFollow(path, expectedStats, label);
  try {
    if (opened.stats.size > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error(`${label} is too large`);
    }
    const hash = createHash('sha256');
    const chunk = Buffer.allocUnsafe(64 * 1024);
    for (;;) {
      const bytesRead = readSync(opened.fd, chunk, 0, chunk.length, null);
      if (bytesRead === 0) break;
      hash.update(chunk.subarray(0, bytesRead));
    }
    const afterRead = fstatIdentity(opened.fd);
    if (!sameIdentity(opened.stats, afterRead) ||
        permissionBits(opened.stats) !== permissionBits(afterRead) ||
        opened.stats.size !== afterRead.size) {
      throw workspaceError('TEACH_PATH_REJECTED', `${label} changed while hashing: ${path}`, { path });
    }
    return { sha256: hash.digest('hex'), size: Number(afterRead.size), stats: afterRead };
  } finally {
    closeSync(opened.fd);
  }
}

function decodeUtf8Exact(bytes, path) {
  const decoded = bytes.toString('utf8');
  if (!Buffer.from(decoded, 'utf8').equals(bytes)) {
    throw workspaceError('TEACH_PATH_REJECTED', `graph is not valid round-tripping UTF-8: ${path}`, { path });
  }
  return decoded;
}

function normalizeSingleLineResultInput(bytes, label) {
  const decoded = bytes.toString('utf8');
  if (!Buffer.from(decoded, 'utf8').equals(bytes)) {
    throw workspaceError('TEACH_PATH_REJECTED', `${label} is not valid round-tripping UTF-8`);
  }
  const withoutTerminator = decoded.endsWith('\r\n')
    ? decoded.slice(0, -2)
    : decoded.endsWith('\n')
      ? decoded.slice(0, -1)
      : decoded;
  if (!withoutTerminator || /[\r\n]/u.test(withoutTerminator)) {
    throw new Error(`${label} must contain exactly one non-empty TEACH-RESULT line`);
  }
  return withoutTerminator;
}

function loadResultInput(workspace, options) {
  if (options.stdin) {
    return normalizeSingleLineResultInput(readFileSync(0), 'stdin');
  }
  if (hasOwn(options, 'from')) {
    const canonical = canonicalWorkspaceRoot(workspace);
    const confined = assertConfinedExistingRegularFile(canonical.root, options.from);
    const read = readRegularNoFollow(confined.path, confined.stats, 'result input');
    return normalizeSingleLineResultInput(read.bytes, `result input ${options.from}`);
  }
  return normalizeSingleLineResultInput(Buffer.from(options.positional[0], 'utf8'), 'result argument');
}

function loadGraphResolved(paths) {
  const confined = assertConfinedExistingRegularFile(paths.workspace, GRAPH_FILE_NAME);
  const read = readRegularNoFollow(confined.path, confined.stats, 'graph');
  const markdown = decodeUtf8Exact(read.bytes, confined.path);
  const block = extractYaml(markdown);
  const graph = parseGraphYaml(block.yaml);
  return {
    path: confined.path,
    workspace: paths.workspace,
    markdown,
    block,
    graph,
    snapshot: {
      dev: read.stats.dev,
      ino: read.stats.ino,
      mode: read.stats.mode,
      size: read.stats.size,
      sha256: hashBytes(read.bytes),
    },
  };
}

export function loadGraph(workspace) {
  return loadGraphResolved(resolveWorkspacePaths(workspace));
}

function quote(value) {
  if (value === null || value === undefined) return 'null';
  return JSON.stringify(String(value));
}

function arrayYaml(values) {
  const arr = arrayField(values);
  return `[${arr.map(quote).join(', ')}]`;
}

export function serializeGraph(graph) {
  validateRawGraph(graph);
  const lines = [`schema_version: ${graph.schema_version}`];
  if (graph.schema_version === 2) {
    lines.push(`ledger_cursor: ${graph.ledger_cursor}`);
    lines.push(`ledger_head_hash: ${quote(graph.ledger_head_hash)}`);
  }
  lines.push('nodes:');
  for (const node of graph.nodes) {
    lines.push(`  - id: ${quote(node.id)}`);
    lines.push(`    label: ${quote(node.label)}`);
    lines.push(`    requires: ${arrayYaml(node.requires)}`);
    lines.push(`    status: ${quote(node.status)}`);
    lines.push(`    mastery_bar: ${quote(node.mastery_bar)}`);
    lines.push(`    evidence: ${arrayYaml(node.evidence)}`);
    lines.push(`    exercises: ${arrayYaml(node.exercises)}`);
    lines.push(`    last_success: ${quote(node.last_success)}`);
    lines.push(`    next_due: ${quote(node.next_due)}`);
    lines.push(`    review_interval_days: ${intField(node.review_interval_days, 0)}`);
    lines.push(`    success_count: ${intField(node.success_count, 0)}`);
    lines.push(`    failure_count: ${intField(node.failure_count, 0)}`);
    if (node.last_result !== null && node.last_result !== undefined) {
      lines.push(`    last_result: ${quote(node.last_result)}`);
    }
    if (node.stalled_reason !== null && node.stalled_reason !== undefined) {
      lines.push(`    stalled_reason: ${quote(node.stalled_reason)}`);
    }
    lines.push('');
  }
  return lines.join('\n').trimEnd() + '\n';
}

function candidateMarkdown(loaded) {
  const yaml = serializeGraph(loaded.graph);
  const fenced = `\`\`\`yaml\n${yaml}\`\`\``;
  return loaded.markdown.slice(0, loaded.block.start) + fenced + loaded.markdown.slice(loaded.block.end);
}

export function validateGraph(graph) {
  const errors = [];
  const ids = new Set();

  for (const [index, node] of graph.nodes.entries()) {
    const prefix = node.id || `node[${index}]`;
    if (!node.id) errors.push(`${prefix}: missing id`);
    if (node.id && !isValidNodeId(node.id)) errors.push(`${prefix}: id must be lowercase kebab-case and not reserved (none/null)`);
    if (ids.has(node.id)) errors.push(`${prefix}: duplicate id`);
    ids.add(node.id);
    if (!node.label) errors.push(`${prefix}: missing label`);
    if (!STATUSES.has(node.status)) errors.push(`${prefix}: invalid status ${node.status}`);
    if (!node.mastery_bar) errors.push(`${prefix}: missing mastery_bar`);
    if (node.last_success !== null && (!node.last_success || !validDate(node.last_success))) {
      errors.push(`${prefix}: invalid last_success`);
    }
    if (node.next_due !== null && (!node.next_due || !validDate(node.next_due))) {
      errors.push(`${prefix}: invalid next_due`);
    }
    if (!Array.isArray(node.requires)) errors.push(`${prefix}: requires must be an array`);
    if (!Array.isArray(node.exercises)) errors.push(`${prefix}: exercises must be an array`);
  }

  for (const node of graph.nodes) {
    for (const dep of node.requires) {
      if (!ids.has(dep)) errors.push(`${node.id}: unresolved prerequisite ${dep}`);
    }
    for (const exercised of node.exercises) {
      if (!ids.has(exercised)) errors.push(`${node.id}: unresolved exercises node ${exercised}`);
    }
  }

  const visiting = new Set();
  const visited = new Set();
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));

  function visit(id, path = []) {
    if (visiting.has(id)) {
      errors.push(`cycle detected: ${[...path, id].join(' -> ')}`);
      return;
    }
    if (visited.has(id)) return;
    visiting.add(id);
    const node = byId.get(id);
    for (const dep of node?.requires || []) visit(dep, [...path, id]);
    visiting.delete(id);
    visited.add(id);
  }

  for (const node of graph.nodes) {
    if (node.id && byId.has(node.id)) visit(node.id);
  }

  return errors;
}

function assertValidGraphState(graph) {
  validateRawGraph(graph);
  const errors = validateGraph(graph);
  if (errors.length) throw new Error(`graph validation failed: ${errors.join('; ')}`);
}

function roundTripGraph(graph) {
  assertValidGraphState(graph);
  const reparsed = parseGraphYaml(serializeGraph(graph));
  assertValidGraphState(reparsed);
  return reparsed;
}

const GRAPH_MIGRATIONS = new Map([
  [LEGACY_GRAPH_SCHEMA_VERSION, {
    migrate: (graph) => ({
      ...structuredClone(graph),
      schema_version: 1,
    }),
  }],
  [1, {
    requiresPersistedSource: true,
    migrate: (graph) => ({
      ...structuredClone(graph),
      schema_version: 2,
      ledger_cursor: 0,
      ledger_head_hash: null,
    }),
    prepareCommit: prepareLegacyBaselineCommit,
  }],
]);

export function migrateGraph(
  graph,
  targetVersion = CURRENT_GRAPH_SCHEMA_VERSION,
  { registry = GRAPH_MIGRATIONS } = {},
) {
  assertValidGraphState(graph);
  if (!Number.isSafeInteger(targetVersion) || targetVersion < 0) {
    throw new Error('migration target version must be a non-negative safe integer');
  }
  if (targetVersion > CURRENT_GRAPH_SCHEMA_VERSION) {
    throw new Error(
      `unsupported migration target ${targetVersion}; this helper supports through ${CURRENT_GRAPH_SCHEMA_VERSION}`,
    );
  }

  const fromVersion = graph.schema_version;
  if (targetVersion < fromVersion) {
    throw new Error(`refusing TOPIC-GRAPH schema downgrade from ${fromVersion} to ${targetVersion}`);
  }

  let current = roundTripGraph(structuredClone(graph));
  const steps = [];
  while (current.schema_version < targetVersion) {
    const sourceVersion = current.schema_version;
    const entry = registry?.get?.(sourceVersion);
    const descriptor = typeof entry === 'function' ? { migrate: entry } : entry;
    const migrate = descriptor?.migrate;
    if (typeof migrate !== 'function') {
      throw new Error(`missing TOPIC-GRAPH migration ${sourceVersion}->${sourceVersion + 1}`);
    }
    if (descriptor.requiresPersistedSource && fromVersion !== sourceVersion) {
      throw new Error(
        `TOPIC-GRAPH migration ${sourceVersion}->${sourceVersion + 1} requires schema ${sourceVersion} to be persisted before continuing`,
      );
    }
    const next = migrate(structuredClone(current));
    if (!next || next.schema_version !== sourceVersion + 1) {
      throw new Error(
        `TOPIC-GRAPH migration ${sourceVersion}->${sourceVersion + 1} returned schema_version ${next?.schema_version ?? 'missing'}`,
      );
    }
    current = roundTripGraph(next);
    steps.push(`${sourceVersion}->${sourceVersion + 1}`);
  }

  return {
    graph: current,
    from_version: fromVersion,
    to_version: current.schema_version,
    steps,
    changed: steps.length > 0,
  };
}

export function prepareGraphMigrationCommit(sourceVersion, args, { registry = GRAPH_MIGRATIONS } = {}) {
  const entry = registry?.get?.(sourceVersion);
  const descriptor = typeof entry === 'function' ? { migrate: entry } : entry;
  if (typeof descriptor?.prepareCommit !== 'function') {
    throw new Error(`TOPIC-GRAPH migration ${sourceVersion}->${sourceVersion + 1} has no commit preparation`);
  }
  return descriptor.prepareCommit(args);
}

function dateFromLegacyNode(node) {
  const lastResultDate = typeof node.last_result === 'string' ? node.last_result.slice(0, 10) : '';
  if (lastResultDate && validDate(lastResultDate)) return { node: node.id, date: lastResultDate, source: 'last_result' };
  if (typeof node.last_success === 'string' && node.last_success && validDate(node.last_success)) {
    return { node: node.id, date: node.last_success, source: 'last_success' };
  }
  return { node: node.id, date: null, source: 'none' };
}

function asIsoInstant(now) {
  const value = typeof now === 'function' ? now() : now;
  const date = value === undefined ? new Date() : value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error('clock must produce a valid instant');
  return date.toISOString();
}

function effectDescriptor(kind, path, value) {
  const bytes = canonicalFileBytes(value);
  return { kind, path, bytes, sha256: sha256Hex(bytes) };
}

export function prepareLegacyBaselineCommit({ before, after, loaded, now }) {
  if (before.schema_version !== 1 || after.schema_version !== 2 ||
      after.ledger_cursor !== 0 || after.ledger_head_hash !== null) {
    throw new Error('legacy baseline preparation requires the pure persisted v1->v2 transform');
  }
  if (!loaded?.snapshot || loaded.snapshot.sha256 !== sha256Hex(Buffer.from(loaded.markdown, 'utf8'))) {
    throw new Error('legacy baseline requires an exact persisted source snapshot');
  }
  const sourceSnapshot = semanticGraphState(before);
  const base = {
    ledger_schema: ASSESSMENT_SCHEMA,
    kind: 'legacy_baseline',
    sequence: 1,
    recorded_at: asIsoInstant(now),
    migration: {
      from_graph_schema: 1,
      to_graph_schema: 2,
      source_file_sha256: loaded.snapshot.sha256,
    },
    graph: {
      source_snapshot: sourceSnapshot,
      source_state_sha256: semanticGraphHash(before),
      target_state_sha256: semanticGraphHash(after),
    },
    chronology_floors: before.nodes.map(dateFromLegacyNode),
    previous_hash: null,
  };
  const record = { ...base, record_hash: hashRecordObject(base) };
  validateLegacyBaselineRecord(record, { filename: BASELINE_FILE_NAME });
  const graph = { ...structuredClone(after), ledger_cursor: 1, ledger_head_hash: record.record_hash };
  assertValidGraphState(graph);
  return {
    graph,
    record,
    expected: effectDescriptor('legacy_baseline', join(LEDGER_DIR_NAME, BASELINE_FILE_NAME), record),
  };
}

export function assertCurrentGraphVersion(graph, workspace) {
  const version = graph?.schema_version;
  if (!Number.isInteger(version) || version < 0) {
    throw new Error('TOPIC-GRAPH has an invalid schema_version');
  }
  if (version > CURRENT_GRAPH_SCHEMA_VERSION) {
    throw new Error(
      `unsupported TOPIC-GRAPH schema_version ${version}; this helper supports through ${CURRENT_GRAPH_SCHEMA_VERSION}; upgrade before writing`,
    );
  }
  if (version < CURRENT_GRAPH_SCHEMA_VERSION) {
    throw new Error(
      `TOPIC-GRAPH schema_version ${version} requires explicit migration before writing; run: bun skills/teach/scripts/teach-graph.mjs migrate ${workspace}`,
    );
  }
}

function graphVersionDiagnostics(graph) {
  return {
    schema_version: graph.schema_version,
    current_schema_version: CURRENT_GRAPH_SCHEMA_VERSION,
    migration_required: graph.schema_version < CURRENT_GRAPH_SCHEMA_VERSION,
  };
}

function writeAll(fd, value) {
  const bytes = Buffer.isBuffer(value) ? value : Buffer.from(String(value));
  let offset = 0;
  while (offset < bytes.length) {
    const written = writeSync(fd, bytes, offset, bytes.length - offset, offset);
    if (written <= 0) throw new Error('short write');
    offset += written;
  }
}

function randomToken(options) {
  const value = options.randomToken ? options.randomToken() : randomBytes(18).toString('hex');
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/u.test(value)) {
    throw workspaceError('TEACH_PATH_REJECTED', 'random token must contain 8-128 safe characters');
  }
  return value;
}

function nowFrom(options) {
  return options.now ? options.now() : Date.now();
}

function monotonicNowFrom(options) {
  return options.monotonicNow ? options.monotonicNow() : performance.now();
}

function hostnameFrom(options) {
  return options.hostname ?? systemHostname();
}

function defaultIsPidAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code === 'EPERM';
  }
}

function sleepSync(ms, options) {
  if (options.sleep) {
    options.sleep(ms);
    return;
  }
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function parseLockRecord(bytes, lockPath, workspace) {
  let record;
  try {
    record = JSON.parse(bytes.toString('utf8').trim());
  } catch (error) {
    throw workspaceError(
      'TEACH_LOCK_INVALID',
      `lock is unreadable or malformed; inspect it and remove it only when no teach process owns it: ${lockPath} (${errorMessage(error)})`,
      { lockPath },
    );
  }
  const valid = record &&
    Number.isInteger(record.pid) && record.pid > 0 &&
    typeof record.hostname === 'string' && record.hostname.length > 0 &&
    typeof record.owner_token === 'string' && record.owner_token.length > 0 &&
    Number.isFinite(record.acquired_at_ms) &&
    Number.isFinite(record.refreshed_at_ms) &&
    Number.isFinite(record.ttl_ms) && record.ttl_ms > 0 &&
    record.workspace === workspace;
  if (!valid) {
    throw workspaceError(
      'TEACH_LOCK_INVALID',
      `lock has an invalid record; inspect it and remove it only when no teach process owns it: ${lockPath}`,
      { lockPath },
    );
  }
  return record;
}

function readExistingLock(lockPath, workspace) {
  let pathStats;
  try {
    pathStats = lstatIdentity(lockPath);
  } catch (error) {
    throw workspaceError(
      'TEACH_LOCK_INVALID',
      `cannot inspect existing lock ${lockPath}: ${errorMessage(error)}`,
      { lockPath, transient: error?.code === 'ENOENT' },
    );
  }
  if (pathStats.isSymbolicLink() || !pathStats.isFile()) {
    throw workspaceError(
      'TEACH_LOCK_INVALID',
      `lock must be a regular non-symlink; inspect it and remove it only when no teach process owns it: ${lockPath}`,
      { lockPath, transient: false },
    );
  }
  let read;
  try {
    read = readRegularNoFollow(lockPath, pathStats, 'workspace lock');
  } catch (error) {
    // The holder may release after our lstat but before open/fstat. Treat that
    // handoff window as retryable; persistent permission/identity failures are
    // still classified fail-closed when the bounded deadline expires.
    throw workspaceError('TEACH_LOCK_INVALID', `cannot safely read existing lock ${lockPath}: ${errorMessage(error)}`, { lockPath, transient: true });
  }
  try {
    return {
      record: parseLockRecord(read.bytes, lockPath, workspace),
      stats: read.stats,
      bytes: read.bytes,
    };
  } catch (error) {
    if (error instanceof TeachWorkspaceError) {
      error.details = { ...error.details, identity: `${read.stats.dev}:${read.stats.ino}`, transient: true };
    }
    throw error;
  }
}

function writeLockRecord(handle, options) {
  handle.record.refreshed_at_ms = nowFrom(options);
  if (!Number.isFinite(handle.record.refreshed_at_ms)) {
    throw workspaceError('TEACH_LOCK_INVALID', `lock clock returned a non-finite timestamp: ${handle.path}`);
  }
  const json = JSON.stringify(handle.record);
  const jsonBytes = Buffer.from(json, 'utf8');
  if (jsonBytes.length > LOCK_RECORD_BYTES) {
    throw workspaceError('TEACH_LOCK_INVALID', `lock record exceeds ${LOCK_RECORD_BYTES} bytes: ${handle.path}`);
  }
  const bytes = Buffer.alloc(LOCK_RECORD_BYTES, 0x20);
  jsonBytes.copy(bytes);
  writeAll(handle.fd, bytes);
  fsyncSync(handle.fd);
}

function unlinkOwnedPath(path, expectedStats) {
  try {
    const current = lstatIdentity(path);
    if (!current.isSymbolicLink() && sameIdentity(current, expectedStats)) {
      unlinkSync(path);
      return true;
    }
  } catch { /* missing or replaced: never unlink by guess */ }
  return false;
}

function createWorkspaceLock(paths, options) {
  let fd;
  let stats;
  const ttlMs = options.ttlMs ?? DEFAULT_LOCK_TTL_MS;
  const holderHostname = hostnameFrom(options);
  const acquiredAt = nowFrom(options);
  if (!Number.isFinite(ttlMs) || ttlMs <= 0 || typeof holderHostname !== 'string' || !holderHostname || !Number.isFinite(acquiredAt)) {
    throw workspaceError('TEACH_LOCK_INVALID', `invalid lock timing or hostname options for ${paths.lockPath}`);
  }
  const ownerToken = randomToken(options);
  try {
    fd = openSync(
      paths.lockPath,
      fsConstants.O_CREAT | fsConstants.O_EXCL | fsConstants.O_WRONLY | NOFOLLOW,
      0o600,
    );
    fchmodSync(fd, 0o600);
    stats = fstatIdentity(fd);
    const handle = {
      fd,
      path: paths.lockPath,
      workspace: paths.workspace,
      stats,
      record: {
        pid: process.pid,
        hostname: holderHostname,
        owner_token: ownerToken,
        acquired_at_ms: acquiredAt,
        refreshed_at_ms: acquiredAt,
        ttl_ms: ttlMs,
        workspace: paths.workspace,
      },
    };
    writeLockRecord(handle, options);
    return handle;
  } catch (error) {
    if (fd !== undefined) {
      if (!stats) {
        try { stats = fstatIdentity(fd); } catch { /* best effort */ }
      }
      try { closeSync(fd); } catch { /* best effort */ }
      if (stats) unlinkOwnedPath(paths.lockPath, stats);
    }
    throw error;
  }
}

function lockBusyError(existing, paths, options, code = 'TEACH_LOCK_BUSY') {
  const ageMs = Math.max(0, nowFrom(options) - existing.record.refreshed_at_ms);
  const recovery = code === 'TEACH_LOCK_STALE'
    ? 'inspect the lock and remove it manually only after confirming the owner is dead'
    : 'wait for the owner to finish; do not delete a lock owned by a live process';
  return workspaceError(
    code,
    `workspace lock held by pid=${existing.record.pid} host=${existing.record.hostname} age_ms=${ageMs} ttl_ms=${existing.record.ttl_ms}; ${recovery}: ${paths.lockPath}`,
    { lockPath: paths.lockPath, holder: existing.record, ageMs },
  );
}

function acquireWorkspaceLock(paths, options) {
  const waitTimeoutMs = options.waitTimeoutMs ?? DEFAULT_LOCK_WAIT_MS;
  const retryMs = Math.max(1, options.retryDelayMs ?? DEFAULT_LOCK_RETRY_MS);
  if (!Number.isFinite(waitTimeoutMs) || waitTimeoutMs < 0 || !Number.isFinite(retryMs)) {
    throw workspaceError('TEACH_LOCK_INVALID', `invalid lock wait options for ${paths.lockPath}`);
  }
  const isPidAlive = options.isPidAlive ?? defaultIsPidAlive;
  const deadline = monotonicNowFrom(options) + waitTimeoutMs;
  let lastInvalid;

  for (;;) {
    try {
      return createWorkspaceLock(paths, options);
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error;
    }

    let existing;
    try {
      existing = readExistingLock(paths.lockPath, paths.workspace);
      lastInvalid = undefined;
    } catch (error) {
      if (!(error instanceof TeachWorkspaceError) || error.code !== 'TEACH_LOCK_INVALID') throw error;
      if (error.details?.transient === false) throw error;
      lastInvalid = error;
    }

    if (existing) {
      const sameHost = existing.record.hostname === hostnameFrom(options);
      if (sameHost && !isPidAlive(existing.record.pid)) {
        throw lockBusyError(existing, paths, options, 'TEACH_LOCK_STALE');
      }
    }

    const remaining = deadline - monotonicNowFrom(options);
    if (remaining <= 0) {
      if (lastInvalid) throw lastInvalid;
      throw lockBusyError(existing, paths, options);
    }
    const delay = Math.min(retryMs, remaining);
    sleepSync(delay, options);
  }
}

export function assertWorkspaceLockOwned(handle) {
  let heldStats;
  try {
    heldStats = fstatIdentity(handle.fd);
  } catch (error) {
    throw workspaceError('TEACH_LOCK_LOST', `held workspace lock descriptor is invalid: ${handle.path} (${errorMessage(error)})`);
  }
  if (!sameIdentity(heldStats, handle.stats)) {
    throw workspaceError('TEACH_LOCK_LOST', `held workspace lock identity changed: ${handle.path}`);
  }
  let existing;
  try {
    existing = readExistingLock(handle.path, handle.workspace);
  } catch (error) {
    throw workspaceError('TEACH_LOCK_LOST', `workspace lock path is no longer owned: ${handle.path} (${errorMessage(error)})`);
  }
  if (!sameIdentity(existing.stats, handle.stats) || existing.record.owner_token !== handle.record.owner_token) {
    throw workspaceError('TEACH_LOCK_LOST', `workspace lock ownership changed: ${handle.path}`);
  }
}

function refreshWorkspaceLock(handle, options) {
  writeLockRecord(handle, options);
  assertWorkspaceLockOwned(handle);
}

function releaseWorkspaceLock(handle, options) {
  const warnings = [];
  let owned = false;
  try {
    const existing = readExistingLock(handle.path, handle.workspace);
    owned = sameIdentity(existing.stats, handle.stats) && existing.record.owner_token === handle.record.owner_token;
    if (owned) {
      const unlinkLock = options.unlinkOwnedLock ?? unlinkSync;
      unlinkLock(handle.path);
    } else {
      warnings.push(`workspace lock path no longer names this transaction's lock; replacement preserved: ${handle.path}`);
    }
  } catch (error) {
    if (owned) warnings.push(`owned workspace lock could not be released: ${handle.path} (${errorMessage(error)})`);
    else warnings.push(`workspace lock ownership could not be confirmed during release; path was preserved: ${handle.path} (${errorMessage(error)})`);
  }
  try {
    const closeFile = options.closeFile ?? closeSync;
    closeFile(handle.fd, 'lock_release');
  } catch (error) {
    warnings.push(`workspace lock descriptor could not be closed: ${handle.path} (${errorMessage(error)})`);
    try { closeSync(handle.fd); } catch { /* best effort after an injected/real failure */ }
  }
  return warnings;
}

function validateCandidate(context, graph) {
  validateRawGraph(graph);
  const graphErrors = validateGraph(graph);
  if (graphErrors.length) throw new Error(`graph validation failed: ${graphErrors.join('; ')}`);
  const markdown = candidateMarkdown({ ...context, graph });
  const bytes = Buffer.from(markdown, 'utf8');
  const block = extractYaml(markdown);
  const reparsed = parseGraphYaml(block.yaml);
  const reparsedErrors = validateGraph(reparsed);
  if (reparsedErrors.length) throw new Error(`candidate graph validation failed: ${reparsedErrors.join('; ')}`);
  if (JSON.stringify(reparsed) !== JSON.stringify(graph)) {
    throw new Error('candidate graph does not round-trip to the requested state');
  }
  return bytes;
}

function openWorkspaceDirectory(paths) {
  let fd;
  try {
    fd = openSync(paths.workspace, fsConstants.O_RDONLY | (fsConstants.O_DIRECTORY ?? 0));
    const stats = fstatIdentity(fd);
    if (!stats.isDirectory() || !sameIdentity(stats, paths.workspaceStats)) {
      throw workspaceError('TEACH_PATH_REJECTED', `canonical workspace changed while opening: ${paths.workspace}`);
    }
    return { fd, stats };
  } catch (error) {
    if (fd !== undefined) {
      try { closeSync(fd); } catch { /* best effort */ }
    }
    if (error instanceof TeachWorkspaceError) throw error;
    throw workspaceError('TEACH_PATH_REJECTED', `cannot open canonical workspace directory ${paths.workspace}: ${errorMessage(error)}`);
  }
}

function assertWorkspaceDirectoryOwned(paths, directory) {
  let root;
  let pathStats;
  let heldStats;
  try {
    root = realpathSync(paths.workspace);
    pathStats = lstatIdentity(paths.workspace);
    heldStats = fstatIdentity(directory.fd);
  } catch (error) {
    throw workspaceError('TEACH_GRAPH_CHANGED', `cannot recheck workspace ${paths.workspace}: ${errorMessage(error)}`);
  }
  if (root !== paths.workspace || !pathStats.isDirectory() || !heldStats.isDirectory() ||
      !sameIdentity(pathStats, directory.stats) || !sameIdentity(heldStats, directory.stats)) {
    throw workspaceError('TEACH_GRAPH_CHANGED', `canonical workspace identity changed: ${paths.workspace}`);
  }
}

function assertGraphUnchanged(paths, context, directory) {
  assertWorkspaceDirectoryOwned(paths, directory);
  const confined = assertConfinedExistingRegularFile(paths.workspace, GRAPH_FILE_NAME);
  const current = readRegularNoFollow(confined.path, confined.stats, 'graph');
  const snapshot = context.snapshot;
  if (
    current.stats.dev !== snapshot.dev ||
    current.stats.ino !== snapshot.ino ||
    permissionBits(current.stats) !== permissionBits(snapshot) ||
    current.stats.size !== snapshot.size ||
    hashBytes(current.bytes) !== snapshot.sha256
  ) {
    throw workspaceError('TEACH_GRAPH_CHANGED', `graph changed since it was loaded: ${paths.graphPath}`, { path: paths.graphPath });
  }
}

function assertOwnedTemp(tempPath, tempFd, tempStats) {
  let held;
  let current;
  try {
    held = fstatIdentity(tempFd);
    current = lstatIdentity(tempPath);
  } catch (error) {
    throw workspaceError('TEACH_TEMP_LOST', `temporary graph path changed before publication: ${tempPath} (${errorMessage(error)})`);
  }
  if (!held.isFile() || current.isSymbolicLink() || !current.isFile() ||
      !sameIdentity(held, tempStats) || !sameIdentity(current, tempStats)) {
    throw workspaceError('TEACH_TEMP_LOST', `temporary graph ownership changed before publication: ${tempPath}`);
  }
}

function cleanupOwnedTemp(tempPath, tempFd, tempStats) {
  try {
    assertOwnedTemp(tempPath, tempFd, tempStats);
    unlinkSync(tempPath);
  } catch { /* never unlink a replacement path */ }
}

function fsyncDirectory(fd, phase, options) {
  if (options.fsyncDirectory) return options.fsyncDirectory(fd, phase);
  return fsyncSync(fd);
}

function fsyncGraphTemp(fd, phase, options) {
  if (options.fsyncGraphTemp) return options.fsyncGraphTemp(fd, phase);
  return fsyncSync(fd);
}

function assertOwnedGraphTemp(tempPath, tempFd, tempStats, candidate, mode) {
  assertOwnedTemp(tempPath, tempFd, tempStats);
  const held = fstatIdentity(tempFd);
  if (permissionBits(held) !== mode || held.size !== BigInt(candidate.length)) {
    throw workspaceError('TEACH_TEMP_LOST', `temporary graph metadata changed before publication: ${tempPath}`);
  }
  const observed = Buffer.alloc(candidate.length);
  let offset = 0;
  while (offset < observed.length) {
    const count = readSync(tempFd, observed, offset, observed.length - offset, offset);
    if (count <= 0) throw workspaceError('TEACH_TEMP_LOST', `temporary graph short read before publication: ${tempPath}`);
    offset += count;
  }
  if (!observed.equals(candidate) || sha256Hex(observed) !== sha256Hex(candidate)) {
    throw workspaceError('TEACH_TEMP_LOST', `temporary graph bytes changed before publication: ${tempPath}`);
  }
}

function validateEffectReceipt(expected, outcome, paths) {
  if (!isPlainObject(outcome) || !['ok', 'pending', 'inspection'].includes(outcome.status)) {
    throw new Error('beforeCommit publisher must return a discriminated ok/pending/inspection result');
  }
  if (outcome.status === 'inspection') {
    assertExactKeys(outcome, ['status', 'expected', 'observed', 'error'], 'beforeCommit inspection result');
    assertExactKeys(outcome.expected, ['kind', 'path', 'sha256'], 'beforeCommit inspection expected');
    if (outcome.expected.kind !== expected.kind || outcome.expected.path !== expected.path ||
        outcome.expected.sha256 !== expected.sha256) {
      throw new Error('beforeCommit inspection expected metadata mismatch');
    }
    assertExactKeys(outcome.observed, ['final_visible', 'sha256'], 'beforeCommit inspection observed');
    if (typeof outcome.observed.final_visible !== 'boolean' ||
        (outcome.observed.sha256 !== null && !SHA256_RE.test(outcome.observed.sha256))) {
      throw new Error('beforeCommit inspection observation is invalid');
    }
    assertExactKeys(outcome.error, ['code', 'message'], 'beforeCommit inspection error');
    if (typeof outcome.error.code !== 'string' || typeof outcome.error.message !== 'string') {
      throw new Error('beforeCommit inspection error must contain JSON-safe code/message strings');
    }
    const independent = observeFinalEffect(paths.workspace, expected);
    if (canonicalJson(independent) !== canonicalJson(outcome.observed)) {
      throw new Error('beforeCommit inspection observation does not match independent final-path inspection');
    }
    return {
      status: 'inspection',
      expected: { ...outcome.expected },
      observed: { ...outcome.observed },
      error: { ...outcome.error },
    };
  }
  const expectedOutcomeKeys = outcome.status === 'ok' ? ['status', 'effect'] : ['status', 'effect', 'error'];
  assertExactKeys(outcome, expectedOutcomeKeys, 'beforeCommit publisher result');
  const effectKeys = ['kind', 'commit_state', 'path', 'sha256'];
  if (hasOwn(outcome.effect ?? {}, 'warning')) effectKeys.push('warning');
  assertExactKeys(outcome.effect, effectKeys, 'beforeCommit effect receipt');
  if (outcome.effect.kind !== expected.kind || outcome.effect.path !== expected.path || outcome.effect.sha256 !== expected.sha256) {
    throw new Error('beforeCommit effect receipt does not match independently validated expected effect');
  }
  if (!['durable', 'visible_durability_uncertain'].includes(outcome.effect.commit_state)) {
    throw new Error('beforeCommit effect receipt has an invalid commit_state');
  }
  if (outcome.status === 'ok' && outcome.effect.commit_state !== 'durable') {
    throw new Error('beforeCommit ok receipt must be durable');
  }
  if (hasOwn(outcome.effect, 'warning') && typeof outcome.effect.warning !== 'string') {
    throw new Error('beforeCommit effect warning must be a string');
  }
  if (outcome.status === 'pending') {
    assertExactKeys(outcome.error, ['code', 'message'], 'beforeCommit pending error');
    if (typeof outcome.error.code !== 'string' || typeof outcome.error.message !== 'string') {
      throw new Error('beforeCommit pending error must contain JSON-safe code/message strings');
    }
  }
  const final = assertConfinedEffectFinal(paths.workspace, expected);
  const allowedLinks = outcome.effect.commit_state === 'durable' ? new Set([1n]) : new Set([1n, 2n]);
  const read = readCanonicalJsonFile(final.path, 'published immutable effect', { allowedLinks });
  const after = assertConfinedEffectFinal(paths.workspace, expected);
  if (!sameIdentity(read.stats, after.stats)) {
    throw new Error('published immutable effect identity changed during receipt validation');
  }
  if (!read.bytes.equals(expected.bytes) || sha256Hex(read.bytes) !== expected.sha256) {
    throw new Error('published immutable effect bytes do not match expected descriptor');
  }
  return {
    status: outcome.status,
    effect: { ...outcome.effect },
    ...(outcome.status === 'pending' ? { error: { ...outcome.error } } : {}),
  };
}

function observeExpectedEffectAsInspection(expected, paths, error) {
  return effectInspectionOutcome(paths.workspace, expected, error, 'TEACH_EFFECT_RECEIPT_INVALID');
}

function invokeBeforeCommit(beforeCommit, write, paths) {
  assertExactKeys(beforeCommit, ['expected', 'publish'], 'beforeCommit');
  if (typeof beforeCommit.publish !== 'function') throw new Error('beforeCommit.publish must be a function');
  const expected = normalizeExpectedEffect(beforeCommit.expected);
  if (!write && expected.kind !== 'reservation') {
    throw new Error('write:false + beforeCommit is permitted only for reservation issuance');
  }
  if (write && expected.kind === 'reservation') {
    throw new Error('reservation issuance must not request a graph write');
  }
  const publisherCopy = Object.freeze({
    kind: expected.kind,
    path: expected.path,
    bytes: Buffer.from(expected.bytes),
    sha256: expected.sha256,
  });
  let rawOutcome;
  let publishReturned = false;
  try {
    rawOutcome = beforeCommit.publish(publisherCopy);
    publishReturned = true;
    return { expected, outcome: validateEffectReceipt(expected, rawOutcome, paths) };
  } catch (error) {
    const independent = observeFinalEffect(paths.workspace, expected);
    if (publishReturned || independent.final_visible) {
      return { expected, outcome: observeExpectedEffectAsInspection(expected, paths, error) };
    }
    throw error;
  }
}

function snapshotBeforeCommit(beforeCommit, write) {
  if (beforeCommit === undefined) return undefined;
  assertExactKeys(beforeCommit, ['expected', 'publish'], 'beforeCommit');
  if (typeof beforeCommit.publish !== 'function') throw new Error('beforeCommit.publish must be a function');
  const expected = normalizeExpectedEffect(beforeCommit.expected);
  if (!write && expected.kind !== 'reservation') {
    throw new Error('write:false + beforeCommit is permitted only for reservation issuance');
  }
  if (write && expected.kind === 'reservation') throw new Error('reservation issuance must not request a graph write');
  return Object.freeze({
    expected: Object.freeze({
      kind: expected.kind,
      path: expected.path,
      bytes: Buffer.from(expected.bytes),
      sha256: expected.sha256,
    }),
    publish: beforeCommit.publish,
  });
}

function graphRawPrestateStatus(paths, context) {
  try {
    const canonical = canonicalWorkspaceRoot(paths.workspace);
    if (canonical.root !== paths.workspace) return 'unknown';
    const current = assertConfinedExistingRegularFile(paths.workspace, GRAPH_FILE_NAME);
    const read = readRegularNoFollow(current.path, current.stats, 'graph projection pre-state');
    if (sha256Hex(read.bytes) !== context.snapshot.sha256) return 'conflict';
    if (read.stats.dev !== context.snapshot.dev || read.stats.ino !== context.snapshot.ino ||
        permissionBits(read.stats) !== permissionBits(context.snapshot) || read.stats.size !== context.snapshot.size) {
      return 'unknown';
    }
    return 'same';
  } catch {
    return 'unknown';
  }
}

function pendingEffectCommit(effectContext, error, paths, context) {
  if (effectContext.outcome.status === 'inspection') {
    return {
      commit_state: 'not_written',
      effect_status: 'inspection',
      expected_effect: effectContext.outcome.expected,
      observed_effect: effectContext.outcome.observed,
      effect_error: effectContext.outcome.error,
      inspection_required: true,
      verification_required: true,
      projection_pending: false,
      projection_conflict: false,
      retry_required: false,
    };
  }
  const normalized = effectContext.outcome.status === 'pending'
    ? effectContext.outcome.error
    : effectError(error, 'TEACH_PROJECTION_PENDING');
  const kind = effectContext.expected.kind;
  const prestateStatus = graphRawPrestateStatus(paths, context);
  const conflict = kind !== 'reservation' && prestateStatus === 'conflict';
  let fenceFailed = false;
  try {
    fenceFailed = ['TEACH_GRAPH_CHANGED', 'TEACH_LOCK_LOST', 'TEACH_PATH_REJECTED'].includes(error?.code) ||
      (error instanceof TeachWorkspaceError &&
        ['TEACH_GRAPH_CHANGED', 'TEACH_LOCK_LOST', 'TEACH_PATH_REJECTED'].includes(error.code));
  } catch { fenceFailed = true; }
  const inspectionRequired = conflict || prestateStatus === 'unknown' || fenceFailed;
  const receiptDurable = effectContext.outcome.effect.commit_state === 'durable';
  return {
    commit_state: 'not_written',
    effect: effectContext.outcome.effect,
    effect_status: receiptDurable && kind !== 'reservation' ? 'ok' : 'pending',
    effect_error: normalized,
    ...(kind === 'reservation' || effectContext.outcome.effect.commit_state !== 'durable'
      ? { effect_pending: true }
      : {}),
    projection_pending: kind !== 'reservation' && !conflict,
    projection_conflict: conflict,
    inspection_required: inspectionRequired,
    verification_required: !receiptDurable || inspectionRequired || kind === 'reservation',
    retry_required: false,
  };
}

function assertTransactionFences(paths, context, lock, directory) {
  assertWorkspaceLockOwned(lock);
  assertWorkspaceDirectoryOwned(paths, directory);
  assertGraphUnchanged(paths, context, directory);
}

function atomicReplaceGraph(paths, context, candidate, lock, directory, options, beforeCommit) {
  const mode = permissionBits(context.snapshot);
  const token = randomToken(options);
  const tempName = `.${GRAPH_FILE_NAME}.tmp.${process.pid}.${token}`;
  const tempPath = assertConfinedWriteTarget(paths.workspace, tempName);
  let tempFd;
  let tempStats;
  let renamed = false;
  let effectContext;
  const warnings = [];

  try {
    assertWorkspaceDirectoryOwned(paths, directory);
    fsyncDirectory(directory.fd, 'preflight', options);

    tempFd = openSync(
      tempPath,
      fsConstants.O_CREAT | fsConstants.O_EXCL | fsConstants.O_RDWR | NOFOLLOW,
      mode,
    );
    tempStats = fstatIdentity(tempFd);
    if (!tempStats.isFile()) throw workspaceError('TEACH_PATH_REJECTED', `temporary graph is not a regular file: ${tempPath}`);
    writeAll(tempFd, candidate);
    fchmodSync(tempFd, mode);
    fsyncGraphTemp(tempFd, 'initial_temp', options);

    if (beforeCommit) {
      assertTransactionFences(paths, context, lock, directory);
      assertOwnedGraphTemp(tempPath, tempFd, tempStats, candidate, mode);
      effectContext = invokeBeforeCommit(beforeCommit, true, paths);
      try {
        assertTransactionFences(paths, context, lock, directory);
        assertOwnedGraphTemp(tempPath, tempFd, tempStats, candidate, mode);
      } catch (error) {
        return pendingEffectCommit(effectContext, error, paths, context);
      }
      if (effectContext.outcome.status !== 'ok') {
        return pendingEffectCommit(effectContext, effectContext.outcome.error, paths, context);
      }
    }

    assertWorkspaceLockOwned(lock);
    if (options.beforeRename) {
      options.beforeRename({ workspace: paths.workspace, graphPath: paths.graphPath, lockPath: paths.lockPath, tempPath });
    }
    refreshWorkspaceLock(lock, options);
    assertGraphUnchanged(paths, context, directory);
    assertWorkspaceLockOwned(lock);
    assertOwnedGraphTemp(tempPath, tempFd, tempStats, candidate, mode);
    fsyncGraphTemp(tempFd, 'pre_rename', options);
    assertOwnedGraphTemp(tempPath, tempFd, tempStats, candidate, mode);
    renameSync(tempPath, paths.graphPath);
    renamed = true;

    try {
      const closeFile = options.closeFile ?? closeSync;
      closeFile(tempFd, 'temp_after_rename');
      tempFd = undefined;
    } catch (error) {
      warnings.push(`temporary file close failed after graph became visible: ${errorMessage(error)}`);
      try { closeSync(tempFd); } catch { /* best effort; visibility is already committed */ }
      tempFd = undefined;
    }
    try {
      fsyncDirectory(directory.fd, 'post_rename', options);
    } catch (error) {
      warnings.push(`workspace directory fsync failed after graph became visible: ${errorMessage(error)}`);
    }

    if (warnings.length) {
      return {
        commit_state: 'visible_durability_uncertain',
        durability_warning: `${warnings.join('; ')}. The graph replacement is already visible; do not replay this mutation automatically.`,
        ...(effectContext ? { effect: effectContext.outcome.effect, effect_status: 'ok' } : {}),
      };
    }
    return {
      commit_state: 'durable',
      ...(effectContext ? { effect: effectContext.outcome.effect, effect_status: 'ok' } : {}),
    };
  } catch (error) {
    if (renamed) {
      return {
        commit_state: 'visible_durability_uncertain',
        durability_warning: `${errorMessage(error)}. The graph replacement is already visible; do not replay this mutation automatically.`,
        ...(effectContext ? { effect: effectContext.outcome.effect, effect_status: 'ok' } : {}),
      };
    }
    if (effectContext) return pendingEffectCommit(effectContext, error, paths, context);
    throw error;
  } finally {
    if (!renamed && tempFd !== undefined && tempStats) cleanupOwnedTemp(tempPath, tempFd, tempStats);
    if (tempFd !== undefined) {
      try { closeSync(tempFd); } catch { /* pre-rename cleanup or committed warning handled above */ }
    }
  }
}

function commitEffectWithoutGraph(paths, context, lock, directory, beforeCommit) {
  assertTransactionFences(paths, context, lock, directory);
  const effectContext = invokeBeforeCommit(beforeCommit, false, paths);
  try {
    assertTransactionFences(paths, context, lock, directory);
  } catch (error) {
    return pendingEffectCommit(effectContext, error, paths, context);
  }
  if (effectContext.outcome.status !== 'ok') {
    return pendingEffectCommit(effectContext, effectContext.outcome.error, paths, context);
  }
  return {
    commit_state: 'not_written',
    effect: effectContext.outcome.effect,
    effect_status: 'ok',
  };
}

export function withWorkspaceMutation(workspace, mutator, options = {}) {
  if (typeof mutator !== 'function') throw new TypeError('mutator must be a function');
  const paths = resolveWorkspacePaths(workspace);
  const lock = acquireWorkspaceLock(paths, options);
  let directory;
  let transaction;
  let primaryError;
  try {
    directory = openWorkspaceDirectory(paths);
    const internalLoaded = loadGraphResolved(paths);
    const context = {
      path: internalLoaded.path,
      workspace: internalLoaded.workspace,
      markdown: internalLoaded.markdown,
      block: { ...internalLoaded.block },
      snapshot: { ...internalLoaded.snapshot },
    };
    const loaded = {
      ...context,
      block: { ...context.block },
      snapshot: { ...context.snapshot },
      graph: internalLoaded.graph,
    };
    const currentErrors = validateGraph(internalLoaded.graph);
    if (currentErrors.length) throw new Error(`graph validation failed: ${currentErrors.join('; ')}`);
    refreshWorkspaceLock(lock, options);
    const controls = Object.freeze({
      assertOwned() {
        assertTransactionFences(paths, context, lock, directory);
      },
      fsyncWorkspace() {
        assertTransactionFences(paths, context, lock, directory);
        fsyncDirectory(directory.fd, 'workspace_settle', options);
        assertTransactionFences(paths, context, lock, directory);
      },
    });
    const envelope = mutator(loaded, controls);
    if (!envelope || typeof envelope !== 'object' || typeof envelope.write !== 'boolean' || !hasOwn(envelope, 'value')) {
      throw new Error('workspace mutator must return { value, write: false } or { value, write: true, graph }');
    }
    if (envelope.write && !hasOwn(envelope, 'graph')) {
      throw new Error('workspace mutator must return graph when write is true');
    }
    // Snapshot the effect descriptor and publisher reference before any
    // injectable lock/fsync/graph hooks run. Caller-owned buffers can no
    // longer alter the independently validated transaction contract.
    const beforeCommit = snapshotBeforeCommit(envelope.beforeCommit, envelope.write);
    assertWorkspaceLockOwned(lock);
    refreshWorkspaceLock(lock, options);
    const graph = envelope.write ? envelope.graph : (envelope.graph ?? loaded.graph);
    const candidate = validateCandidate(context, graph);
    if (!envelope.write) {
      const commit = beforeCommit
        ? commitEffectWithoutGraph(paths, context, lock, directory, beforeCommit)
        : { commit_state: 'not_written' };
      transaction = { value: envelope.value, ...commit };
    } else {
      const commit = atomicReplaceGraph(paths, context, candidate, lock, directory, options, beforeCommit);
      transaction = { value: envelope.value, ...commit };
    }
  } catch (error) {
    primaryError = error;
  }

  const releaseWarnings = releaseWorkspaceLock(lock, options);
  const closeWarnings = [];
  if (directory) {
    try {
      const closeFile = options.closeFile ?? closeSync;
      closeFile(directory.fd, 'directory_release');
    } catch (error) {
      closeWarnings.push(`workspace directory descriptor could not be closed: ${paths.workspace} (${errorMessage(error)})`);
      try { closeSync(directory.fd); } catch { /* best effort */ }
    }
  }
  if (primaryError) throw primaryError;
  const reconciliation = transaction.value?.operation === 'reconciliation_pending'
    ? transaction.value.reconciliation
    : null;
  if (reconciliation?.status === 'pending' && reconciliation.effect) {
    transaction.effect = { ...reconciliation.effect };
    transaction.effect_status = 'pending';
    transaction.projection_pending = reconciliation.projection_pending ?? false;
    transaction.projection_conflict = reconciliation.projection_conflict ?? false;
    transaction.inspection_required = reconciliation.inspection_required ?? false;
    transaction.verification_required = reconciliation.verification_required ?? true;
    transaction.retry_required = reconciliation.retry_required ?? false;
    transaction.effect_error = { ...reconciliation.error };
  } else if (reconciliation?.status === 'inspection') {
    transaction.expected_effect = { ...reconciliation.expected };
    transaction.observed_effect = { ...reconciliation.observed };
    transaction.effect_status = 'inspection';
    transaction.inspection_required = true;
    transaction.verification_required = true;
    transaction.retry_required = false;
    transaction.effect_error = { ...reconciliation.error };
  }
  if (releaseWarnings.length || closeWarnings.length) {
    const hasEffectPlane = Boolean(transaction.effect || transaction.expected_effect || transaction.effect_status === 'inspection');
    if (transaction.commit_state === 'not_written' && !hasEffectPlane) {
      const cleanupWarnings = [...releaseWarnings, ...closeWarnings];
      throw workspaceError('TEACH_LOCK_RELEASE', cleanupWarnings.join('; '), { warnings: cleanupWarnings });
    }
    if (transaction.commit_state === 'not_written' && hasEffectPlane) {
      const cleanupWarnings = [...releaseWarnings, ...closeWarnings];
      transaction.warnings = [...(transaction.warnings ?? []), ...cleanupWarnings];
      if (transaction.effect_status !== 'inspection') transaction.effect_status = 'pending';
      if (transaction.effect && (transaction.effect.kind === 'reservation' || transaction.effect.commit_state !== 'durable')) {
        transaction.effect_pending = true;
      }
      transaction.inspection_required = true;
      transaction.verification_required = true;
      if (!transaction.effect_error) {
        transaction.effect_error = {
          code: 'TEACH_EFFECT_CLEANUP_UNCERTAIN',
          message: cleanupWarnings.join('; '),
        };
      }
    } else {
      if (releaseWarnings.length) {
        transaction.warnings = [...(transaction.warnings ?? []), ...releaseWarnings];
      }
      if (closeWarnings.length) {
        transaction.commit_state = 'visible_durability_uncertain';
        transaction.durability_warning = [
          transaction.durability_warning,
          ...closeWarnings,
          'The graph replacement is already visible; do not replay this mutation automatically.',
        ].filter(Boolean).join(' ');
      }
    }
  }
  return transaction;
}

function masterySet(graph) {
  return new Set(graph.nodes.filter((node) => node.status === 'mastered').map((node) => node.id));
}

function isDue(node, today) {
  return node.status === 'mastered' && node.next_due && node.next_due <= today;
}

function compareStrings(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function sessionNumber(workspace) {
  const canonical = canonicalWorkspaceRoot(workspace);
  let count = 0;
  for (const dir of ['lessons', 'quizzes']) {
    const path = join(canonical.root, dir);
    if (!existsSync(path)) continue;
    const confined = assertConfinedExistingDirectory(canonical.root, dir, `${dir} session directory`);
    const names = readdirSync(confined.path);
    const after = lstatIdentity(confined.path);
    if (after.isSymbolicLink() || !after.isDirectory() || !sameIdentity(confined.stats, after) ||
        realpathSync(confined.path) !== confined.real) {
      throw workspaceError('TEACH_PATH_REJECTED', `${dir} session directory changed while reading: ${confined.path}`);
    }
    count += names.filter((name) => /\.html?$/.test(name)).length;
  }
  return count + 1;
}

export function computeFrontier(graph, workspace, today) {
  const mastered = masterySet(graph);
  const due_reviews = graph.nodes.filter((node) => isDue(node, today)).map((node) => node.id);
  const stalled_nodes = graph.nodes.filter((node) => node.status === 'stalled').map((node) => node.id);
  const isCoolingDown = (node) =>
    (node.status === 'practicing' || node.status === 'stalled') &&
    node.next_due &&
    node.next_due > today;
  const cooling_down_nodes = graph.nodes
    .filter(isCoolingDown)
    .map((node) => ({ id: node.id, status: node.status, next_due: node.next_due }))
    .sort((a, b) => compareStrings(a.next_due, b.next_due) || compareStrings(a.id, b.id));
  const next_retry = cooling_down_nodes[0] || null;
  const ready_stalled_nodes = graph.nodes
    .filter((node) => node.status === 'stalled' && !isCoolingDown(node))
    .map((node) => node.id);
  const unlocked_frontier = graph.nodes
    .filter((node) => node.status !== 'mastered' && node.status !== 'stalled')
    .filter((node) => !isCoolingDown(node))
    .filter((node) => node.requires.every((dep) => mastered.has(dep)))
    .map((node) => node.id);

  const nextSession = sessionNumber(workspace);
  let recommended_next;
  if (due_reviews.length >= 6 || (nextSession % 5 === 0 && graph.nodes.some((node) => node.status === 'mastered'))) {
    // Pad the quiz beyond the due queue with the most-decayed mastered nodes
    // (oldest last_success first, nulls first) so a cadence-triggered quiz
    // can never have an empty target.
    const masteredByAge = graph.nodes
      .filter((node) => node.status === 'mastered' && !due_reviews.includes(node.id))
      .sort((a, b) => {
        const byDate = compareStrings(String(a.last_success ?? ''), String(b.last_success ?? ''));
        return byDate || compareStrings(a.id, b.id);
      })
      .map((node) => node.id);
    const quizTarget = [...due_reviews, ...masteredByAge].slice(0, 12);
    recommended_next = { type: 'quiz', target: quizTarget, reason: 'broad timed review cadence is due' };
  } else if (due_reviews.length > 0) {
    recommended_next = { type: 'review', target: due_reviews.slice(0, 5), reason: 'review is due before new teaching' };
  } else if (unlocked_frontier.length > 0) {
    recommended_next = { type: 'lesson', target: unlocked_frontier[0], reason: 'first unlocked frontier node' };
  } else if (ready_stalled_nodes.length > 0) {
    recommended_next = { type: 'remediation', target: ready_stalled_nodes[0], reason: 'no unlocked frontier; remediate stalled node' };
  } else if (next_retry) {
    recommended_next = {
      type: 'wait',
      target: next_retry.id,
      reason: `${next_retry.id} is cooling down until ${next_retry.next_due}`,
    };
  } else {
    recommended_next = { type: 'complete', target: null, reason: 'all graph nodes are mastered or graph is empty' };
  }

  return {
    today,
    session_number: nextSession,
    mastered_nodes: [...mastered],
    due_reviews,
    unlocked_frontier,
    stalled_nodes,
    ready_stalled_nodes,
    cooling_down_nodes,
    next_retry,
    recommended_next,
  };
}

function parseIds(value, field) {
  if (value === 'none' || value === 'null') return [];
  const ids = String(value).split(',').map((part) => part.trim());
  if (ids.some((id) => id === '')) throw new Error(`${field} contains an empty id`);
  const seen = new Set();
  for (const id of ids) {
    if (!isValidNodeId(id)) throw new Error(`${field} contains an invalid or reserved node id: ${id}`);
    if (seen.has(id)) throw new Error(`${field} contains duplicate id: ${id}`);
    seen.add(id);
  }
  return ids;
}

export function validateProvenanceToken(value) {
  if (value === 'in-chat') return value;
  if (typeof value !== 'string' || !value || /[\\\u0000-\u001f\u007f-\u009f]/u.test(value) || /\s/u.test(value)) {
    throw new Error('provenance must be in-chat or a normalized workspace-relative path');
  }
  if (isAbsolute(value)) throw new Error('provenance path must be workspace-relative');
  const parts = value.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..')) {
    throw new Error('provenance path must be normalized and must not contain . or .. segments');
  }
  return value;
}

export function canonicalResultObject(result) {
  return {
    attempt_id: result.attempt_id,
    node: result.node,
    correct: result.correct,
    total: result.total,
    mode: result.mode,
    closed_book: result.closed_book,
    timed: result.timed,
    missed: [...result.missed],
    exercised: [...result.exercised],
    hints: result.hints,
    date: result.date,
    provenance: result.provenance,
  };
}

export function parseResult(line) {
  if (!line.startsWith('TEACH-RESULT ')) throw new Error('result line must start with TEACH-RESULT');
  const fields = Object.create(null);
  for (const token of line.slice('TEACH-RESULT '.length).trim().split(/\s+/)) {
    const idx = token.indexOf('=');
    if (idx < 0) throw new Error(`malformed result token: ${token}`);
    const key = token.slice(0, idx);
    if (!RESULT_FIELDS.has(key)) throw new Error(`unknown result field: ${key}`);
    if (hasOwn(fields, key)) throw new Error(`duplicate result field: ${key}`);
    fields[key] = token.slice(idx + 1);
  }
  const required = ['attempt_id', 'node', 'score', 'mode', 'closed_book', 'timed', 'missed', 'exercised', 'hints', 'date', 'provenance'];
  for (const key of required) {
    if (!(key in fields)) {
      if (key === 'attempt_id' || key === 'provenance') {
        throw new Error(`missing result field: ${key}; issue identity before the attempt with issue-attempt`);
      }
      throw new Error(`missing result field: ${key}`);
    }
  }
  if (!UUID_V4_RE.test(fields.attempt_id)) throw new Error('attempt_id must be a canonical lower-case UUID v4 issued before the attempt');
  if (!fields.node) throw new Error('node must be a non-empty id');
  if (!isValidNodeId(fields.node)) throw new Error('node must be a non-reserved kebab-case id');
  const score = /^(\d+)\/(\d+)$/.exec(fields.score);
  if (!score) throw new Error('score must be <correct>/<total>');
  const correct = Number(score[1]);
  const total = Number(score[2]);
  if (!Number.isSafeInteger(correct) || !Number.isSafeInteger(total) || total <= 0 || correct > total) {
    throw new Error('score values are invalid');
  }
  if (!MODES.has(fields.mode)) throw new Error(`invalid mode: ${fields.mode}`);
  if (!['true', 'false'].includes(fields.closed_book)) throw new Error('closed_book must be true or false');
  if (!['true', 'false'].includes(fields.timed)) throw new Error('timed must be true or false');
  if (!/^\d+$/.test(fields.hints)) throw new Error('hints must be a non-negative integer');
  const hints = Number(fields.hints);
  if (!Number.isSafeInteger(hints)) throw new Error('hints must be a non-negative integer');
  if (!fields.date || !validDate(fields.date)) throw new Error('date must be YYYY-MM-DD');
  const provenance = validateProvenanceToken(fields.provenance);
  return {
    raw: line,
    attempt_id: fields.attempt_id,
    node: fields.node,
    correct,
    total,
    mode: fields.mode,
    closed_book: fields.closed_book === 'true',
    timed: fields.timed === 'true',
    missed: parseIds(fields.missed, 'missed'),
    exercised: parseIds(fields.exercised, 'exercised'),
    hints,
    date: fields.date,
    provenance,
  };
}

function resultPasses(result) {
  return result.correct / result.total >= 0.8 && result.closed_book && result.hints === 0;
}

function assertUniqueResultIds(ids, field) {
  if (!Array.isArray(ids)) throw new Error(`${field} must be an array`);
  const seen = new Set();
  for (const id of ids) {
    if (!isValidNodeId(id)) throw new Error(`${field} contains an invalid or reserved id`);
    if (seen.has(id)) throw new Error(`${field} contains duplicate id: ${id}`);
    seen.add(id);
  }
}

export function validateParsedResult(result) {
  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw new Error('parsed result must be an object');
  }
  if (![Object.prototype, null].includes(Object.getPrototypeOf(result))) {
    throw new Error('parsed result has an invalid object prototype');
  }
  for (const key of Object.keys(result)) {
    if (!PARSED_RESULT_FIELDS.has(key)) throw new Error(`unknown parsed result field: ${key}`);
  }
  for (const key of PARSED_RESULT_FIELDS) {
    if (!hasOwn(result, key)) throw new Error(`missing parsed result field: ${key}`);
  }

  if (typeof result.raw !== 'string' || !result.raw.startsWith('TEACH-RESULT ')) {
    throw new Error('result.raw must be a TEACH-RESULT string');
  }
  if (typeof result.attempt_id !== 'string' || !UUID_V4_RE.test(result.attempt_id)) {
    throw new Error('result.attempt_id must be a canonical lower-case UUID v4');
  }
  if (typeof result.node !== 'string' || !result.node) throw new Error('result.node must be a non-empty string');
  if (!Number.isSafeInteger(result.correct) || result.correct < 0) {
    throw new Error('result.correct must be a non-negative integer');
  }
  if (!Number.isSafeInteger(result.total) || result.total <= 0 || result.correct > result.total) {
    throw new Error('result score values are invalid');
  }
  if (!MODES.has(result.mode)) throw new Error(`invalid result mode: ${result.mode}`);
  if (typeof result.closed_book !== 'boolean') throw new Error('result.closed_book must be a boolean');
  if (typeof result.timed !== 'boolean') throw new Error('result.timed must be a boolean');
  assertUniqueResultIds(result.missed, 'missed');
  assertUniqueResultIds(result.exercised, 'exercised');
  if (!Number.isSafeInteger(result.hints) || result.hints < 0) {
    throw new Error('result.hints must be a non-negative integer');
  }
  if (typeof result.date !== 'string' || !result.date || !validDate(result.date)) {
    throw new Error('result.date must be YYYY-MM-DD');
  }
  validateProvenanceToken(result.provenance);

  const reparsed = parseResult(result.raw);
  for (const key of ['attempt_id', 'node', 'correct', 'total', 'mode', 'closed_book', 'timed', 'hints', 'date', 'provenance']) {
    if (result[key] !== reparsed[key]) throw new Error(`parsed result does not match raw field: ${key}`);
  }
  for (const key of ['missed', 'exercised']) {
    if (JSON.stringify(result[key]) !== JSON.stringify(reparsed[key])) {
      throw new Error(`parsed result does not match raw field: ${key}`);
    }
  }
}

export function validateResultAgainstGraph(graph, result) {
  validateParsedResult(result);
  validateRawGraph(graph);
  const graphErrors = validateGraph(graph);
  if (graphErrors.length) throw new Error(`graph validation failed: ${graphErrors.join('; ')}`);
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const target = byId.get(result.node);
  if (!target) throw new Error(`unknown node: ${result.node}`);

  for (const id of [...result.missed, ...result.exercised]) {
    if (!byId.has(id)) throw new Error(`unknown referenced node: ${id}`);
  }

  const missed = new Set(result.missed);
  const exercised = new Set(result.exercised);
  if (exercised.has(result.node)) throw new Error(`target node must not appear in exercised: ${result.node}`);

  for (const id of missed) {
    if (id !== result.node && !exercised.has(id)) {
      throw new Error(`missed node must also appear in exercised: ${id}`);
    }
  }
  for (const id of exercised) {
    if (!target.exercises.includes(id)) {
      throw new Error(`exercised node is not declared by ${result.node}: ${id}`);
    }
  }

  const pass = resultPasses(result);
  if (pass && missed.has(result.node)) {
    throw new Error(`passing target must not appear in missed: ${result.node}`);
  }

  if (result.mode === 'lesson') {
    const unmet = target.requires.filter((id) => byId.get(id)?.status !== 'mastered');
    if (unmet.length) throw new Error(`lesson target ${result.node} has unmet prerequisites: ${unmet.join(', ')}`);
    if (target.status === 'mastered') throw new Error(`lesson target is already mastered: ${result.node}`);
    if (
      (target.status === 'practicing' || target.status === 'stalled') &&
      target.next_due !== null &&
      result.date < target.next_due
    ) {
      throw new Error(`lesson target ${result.node} is cooling down until ${target.next_due}`);
    }
  } else if (result.mode === 'review' || result.mode === 'quiz') {
    if (target.status !== 'mastered') {
      throw new Error(`${result.mode} target must be mastered: ${result.node}`);
    }
  }

  return [result.node, ...result.exercised];
}

export function peekAttemptId(rawLine) {
  if (typeof rawLine !== 'string' || !rawLine.startsWith('TEACH-RESULT ')) return null;
  const matches = [];
  for (const token of rawLine.slice('TEACH-RESULT '.length).trim().split(/\s+/)) {
    const index = token.indexOf('=');
    if (index > 0 && token.slice(0, index) === 'attempt_id') matches.push(token.slice(index + 1));
  }
  return matches.length === 1 && UUID_V4_RE.test(matches[0]) ? matches[0] : null;
}

export function validateAssessmentChronology(
  wallClockDate,
  latestDates,
  resultDate,
  mutationScope,
  reservationIssueDate = null,
) {
  if (!wallClockDate || !validDate(wallClockDate)) throw new Error('wall-clock date must be YYYY-MM-DD');
  if (!resultDate || !validDate(resultDate)) throw new Error('assessment date must be YYYY-MM-DD');
  if (!Array.isArray(mutationScope) || !mutationScope.length) throw new Error('mutation scope must be non-empty');
  if (resultDate > wallClockDate) {
    throw new Error(`assessment date ${resultDate} is in the future relative to local wall clock ${wallClockDate}`);
  }
  const readLatest = (id) => latestDates instanceof Map ? latestDates.get(id) : latestDates?.[id];
  for (const id of mutationScope) {
    const latest = readLatest(id);
    if (latest && resultDate < latest) {
      throw new Error(
        `assessment date ${resultDate} predates committed evidence ${latest} for ${id}; rebuild/import required`,
      );
    }
  }
  if (reservationIssueDate !== null) {
    if (!reservationIssueDate || !validDate(reservationIssueDate)) {
      throw new Error('reservation issue date must be YYYY-MM-DD');
    }
    if (resultDate < reservationIssueDate) {
      throw new Error(
        `assessment date ${resultDate} predates attempt issuance ${reservationIssueDate}; issue a new attempt for historical import`,
      );
    }
  }
}

export function resolveAssessmentProvenance(workspace, provenance) {
  validateProvenanceToken(provenance);
  if (provenance === 'in-chat') return { kind: 'in_chat' };
  const canonical = canonicalWorkspaceRoot(workspace);
  const confined = assertConfinedExistingRegularFile(canonical.root, provenance);
  const hashed = hashRegularNoFollow(confined.path, confined.stats, 'assessment provenance artifact');
  return {
    kind: 'artifact',
    path: provenance,
    sha256: hashed.sha256,
    size_bytes: hashed.size,
  };
}

function loadTopologyAppendSource(loaded, source) {
  assertSafeRelativePath(source);
  const confined = assertConfinedExistingRegularFile(loaded.workspace, source);
  if (confined.path === loaded.path) {
    throw workspaceError('TEACH_PATH_REJECTED', `${GRAPH_FILE_NAME} cannot be used as an expansion source`);
  }
  const read = readRegularNoFollow(confined.path, confined.stats, 'topology expansion source');
  const yaml = decodeUtf8Exact(read.bytes, confined.path);
  if (/^\s*(schema_version|ledger_cursor|ledger_head_hash)\s*:/mu.test(yaml)) {
    throw new Error('topology expansion source must contain only a nodes: graph fragment');
  }
  const parsed = parseGraphYaml(yaml, { requireFullNodes: true });
  if (parsed.schema_version !== LEGACY_GRAPH_SCHEMA_VERSION) {
    throw new Error('topology expansion source must use the raw nodes: fragment format');
  }
  if (!parsed.nodes.length) throw new Error('topology expansion source must add at least one node');
  const nodes = parsed.nodes.map((node, index) => {
    const normalized = normalizeNode(node);
    validatePristineAddedNode(normalized, `expansion.nodes[${index}]`);
    return normalized;
  });
  const ids = new Set();
  for (const node of nodes) {
    if (ids.has(node.id)) throw new Error(`topology expansion source contains duplicate node id: ${node.id}`);
    ids.add(node.id);
  }
  return nodes;
}

export function prepareTopologyAppendCommit({ loaded, nodesAdded, ledger, recordedAt }) {
  assertCurrentGraphVersion(loaded.graph, loaded.workspace);
  if (loaded.graph.ledger_cursor !== ledger.records.length || ledger.pending_record) {
    throw new Error('topology append preparation requires a fully projected verified ledger');
  }
  if (!Array.isArray(nodesAdded) || !nodesAdded.length) {
    throw new Error('topology append preparation requires at least one node');
  }
  const graphBefore = structuredClone(loaded.graph);
  const normalizedAdded = nodesAdded.map((node, index) => {
    const normalized = normalizeNode(node);
    validatePristineAddedNode(normalized, `topology.nodes_added[${index}]`);
    return normalized;
  });
  let graphAfter = appendTopologySnapshots(graphBefore, normalizedAdded);
  const sequence = ledger.records.length + 1;
  if (sequence > MAX_LEDGER_SEQUENCE) throw new Error('assessment ledger sequence is exhausted');
  const base = {
    ledger_schema: GRAPH_CHANGE_SCHEMA,
    kind: 'topology_append',
    sequence,
    recorded_at: asIsoInstant(recordedAt),
    graph: {
      schema_version: 2,
      file_sha256_before: loaded.snapshot.sha256,
      state_sha256_before: semanticGraphHash(graphBefore),
      state_sha256_after: semanticGraphHash(graphAfter),
    },
    nodes_added: normalizedAdded.map((node) => structuredClone(node)),
    previous_hash: graphBefore.ledger_head_hash,
  };
  const record = { ...base, record_hash: hashRecordObject(base) };
  const filename = topologyRecordFileName(sequence);
  validateTopologyAppendRecord(record, { filename });
  graphAfter = { ...graphAfter, ledger_cursor: sequence, ledger_head_hash: record.record_hash };
  assertValidGraphState(graphAfter);
  return {
    graph: graphAfter,
    record,
    expected: effectDescriptor('graph_change_record', join(LEDGER_DIR_NAME, filename), record),
  };
}

export function prepareAssessmentCommit({ loaded, result, ledger, reservation, provenance, recordedAt }) {
  assertCurrentGraphVersion(loaded.graph, loaded.workspace);
  validateAssessmentReservationBinding({
    attempt_id: result.attempt_id,
    reservation_hash: reservation?.reservation_hash,
    canonical_result: canonicalResultObject(result),
  }, reservation);
  if (loaded.graph.ledger_cursor !== ledger.records.length || ledger.pending_record) {
    throw new Error('assessment preparation requires a fully projected verified ledger');
  }
  const graphBefore = structuredClone(loaded.graph);
  const mutationScope = validateResultAgainstGraph(graphBefore, result);
  const byBefore = new Map(graphBefore.nodes.map((node) => [node.id, node]));
  const nodesBefore = mutationScope.map((id) => structuredClone(normalizeNode(byBefore.get(id))));
  const graphAfter = structuredClone(graphBefore);
  const applied = applyResult(graphAfter, result);
  if (canonicalJson(applied.mutation_scope) !== canonicalJson(mutationScope)) {
    throw new Error('assessment mutation scope changed during preview');
  }
  const byAfter = new Map(graphAfter.nodes.map((node) => [node.id, node]));
  const nodesAfter = mutationScope.map((id) => structuredClone(normalizeNode(byAfter.get(id))));
  const canonicalResult = canonicalResultObject(result);
  const sequence = ledger.records.length + 1;
  if (sequence > MAX_LEDGER_SEQUENCE) throw new Error('assessment ledger sequence is exhausted');
  validateAssessmentReservationBinding({
    sequence,
    attempt_id: result.attempt_id,
    reservation_hash: reservation.reservation_hash,
    canonical_result: canonicalResult,
  }, reservation);
  const base = {
    ledger_schema: ASSESSMENT_SCHEMA,
    kind: 'assessment',
    sequence,
    attempt_id: result.attempt_id,
    recorded_at: asIsoInstant(recordedAt),
    assessment_date: result.date,
    raw_result: result.raw,
    canonical_result: canonicalResult,
    result_sha256: sha256Hex(canonicalJson(canonicalResult)),
    reservation_hash: reservation.reservation_hash,
    provenance,
    graph: {
      schema_version: 2,
      file_sha256_before: loaded.snapshot.sha256,
      state_sha256_before: semanticGraphHash(graphBefore),
      state_sha256_after: semanticGraphHash(graphAfter),
    },
    mutation_scope: mutationScope,
    nodes_before: nodesBefore,
    nodes_after: nodesAfter,
    outcome: {
      pass: applied.pass,
      updated_node: applied.updated_node,
      transitions: applied.transitions,
    },
    previous_hash: graphBefore.ledger_head_hash,
  };
  const record = { ...base, record_hash: hashRecordObject(base) };
  const filename = `${String(sequence).padStart(12, '0')}-${result.attempt_id}.json`;
  validateAssessmentRecord(record, { filename });
  graphAfter.ledger_cursor = sequence;
  graphAfter.ledger_head_hash = record.record_hash;
  assertValidGraphState(graphAfter);
  return {
    graph: graphAfter,
    record,
    applied,
    expected: effectDescriptor('assessment_record', join(LEDGER_DIR_NAME, filename), record),
  };
}

function previewSuccess(node, result, multiplier) {
  const current = intField(node.review_interval_days, 0);
  const nextInterval = current > 0 ? Math.max(2, Math.ceil(current * multiplier)) : 2;
  if (!Number.isSafeInteger(nextInterval)) throw new Error(`review interval overflow for ${node.id}`);
  const successCount = intField(node.success_count, 0);
  if (!Number.isSafeInteger(successCount) || successCount >= Number.MAX_SAFE_INTEGER) {
    throw new Error(`success counter overflow for ${node.id}`);
  }
  const nextDue = dateAdd(result.date, nextInterval);
  return { nextInterval, successCount: successCount + 1, nextDue };
}

function previewFailure(node, result) {
  const failureCount = intField(node.failure_count, 0);
  if (!Number.isSafeInteger(failureCount) || failureCount >= Number.MAX_SAFE_INTEGER) {
    throw new Error(`failure counter overflow for ${node.id}`);
  }
  return { failureCount: failureCount + 1, nextDue: dateAdd(result.date, 1) };
}

function applySuccess(node, result, multiplier) {
  const preview = previewSuccess(node, result, multiplier);
  node.status = 'mastered';
  node.stalled_reason = null;
  node.success_count = preview.successCount;
  node.failure_count = 0;
  node.review_interval_days = preview.nextInterval;
  node.last_success = result.date;
  node.next_due = preview.nextDue;
  node.last_result = `${result.date}:${result.mode}:${result.correct}/${result.total}`;
}

function applyFailure(node, result, reason) {
  const preview = previewFailure(node, result);
  // success_count is lifetime; failure_count is consecutive (reset on success)
  node.failure_count = preview.failureCount;
  node.review_interval_days = 1;
  node.next_due = preview.nextDue;
  node.last_result = `${result.date}:${result.mode}:${result.correct}/${result.total}`;
  if (node.failure_count >= 2) {
    node.status = 'stalled';
    node.stalled_reason = reason || 'failed mastery gate twice';
  } else if (node.status !== 'mastered') {
    node.status = 'practicing';
  }
}

export function applyResult(graph, result) {
  const mutation_scope = validateResultAgainstGraph(graph, result);
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const node = byId.get(result.node);

  const statusBefore = new Map(graph.nodes.map((n) => [n.id, n.status]));
  const pass = resultPasses(result);
  const missed = new Set(result.missed);
  const exercisedIds = mutation_scope.slice(1);
  if (pass) {
    previewSuccess(node, result, 2);
    for (const id of exercisedIds) {
      const exercised = byId.get(id);
      if (missed.has(id)) previewFailure(exercised, result);
      else if (exercised.status === 'mastered') previewSuccess(exercised, result, 1.5);
    }
  } else {
    previewFailure(node, result);
    for (const id of exercisedIds.filter((exercisedId) => missed.has(exercisedId))) {
      previewFailure(byId.get(id), result);
    }
  }
  node.evidence.push(`result:${result.date}:${result.mode}:${result.correct}/${result.total}`);
  if (pass) applySuccess(node, result, 2);
  else applyFailure(node, result, 'failed target mastery gate');

  if (pass) {
    for (const id of exercisedIds) {
      const exercised = byId.get(id);
      if (missed.has(id)) {
        exercised.evidence.push(`failed-implicit:${result.date}:via:${result.node}`);
        applyFailure(exercised, result, `missed as subskill in ${result.node}`);
      } else if (exercised.status === 'mastered') {
        exercised.evidence.push(`implicit:${result.date}:via:${result.node}`);
        applySuccess(exercised, result, 1.5);
      }
    }
  } else {
    for (const id of exercisedIds.filter((exercisedId) => missed.has(exercisedId))) {
      const missedNode = byId.get(id);
      missedNode.evidence.push(`failed-subskill:${result.date}:via:${result.node}`);
      applyFailure(missedNode, result, `missed as subskill in ${result.node}`);
    }
  }

  const transitions = graph.nodes
    .filter((n) => statusBefore.get(n.id) !== n.status)
    .map((n) => ({ node: n.id, from: statusBefore.get(n.id), to: n.status }));
  return { pass, updated_node: node.id, mutation_scope, transitions };
}

const TOPIC_CONTROL_CHARACTERS = /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/u;

function assertSafeTopic(topic) {
  if (TOPIC_CONTROL_CHARACTERS.test(topic)) {
    throw new Error('topic must not contain control or newline characters');
  }
}

// Derive a Title Case topic name from the resolved workspace directory basename
// (option-pricing -> Option Pricing). SKILL.md's workspace convention puts
// teach workspaces at <root>/learning/<topic-slug>/.
export function titleFromWorkspace(workspace) {
  const rawBase = basename(resolve(workspace));
  assertSafeTopic(rawBase);
  const base = rawBase.trim();
  const words = base.split(/[-_\s]+/).filter(Boolean);
  if (!words.length) return 'Learning';
  return words.map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
}

export function scanWorkspaces(root, today) {
  const out = {
    today,
    root,
    workspaces: [],
    errors: [],
    totals: { workspaces: 0, due_reviews: 0, stalled: 0, migration_required: 0 },
  };
  if (!existsSync(root)) return { ...out, note: 'root not found' };
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = join(root, entry.name);
    if (!existsSync(join(dir, 'TOPIC-GRAPH.md'))) continue;
    try {
      const loaded = loadGraph(dir);
      const errors = validateGraph(loaded.graph);
      if (errors.length) throw new Error(errors.join('; '));
      const frontier = computeFrontier(loaded.graph, dir, today);
      const version = graphVersionDiagnostics(loaded.graph);
      out.workspaces.push({
        workspace: entry.name,
        topic: titleFromWorkspace(dir),
        schema_version: version.schema_version,
        migration_required: version.migration_required,
        due_reviews: frontier.due_reviews,
        stalled_nodes: frontier.stalled_nodes,
        recommended_next: frontier.recommended_next,
      });
      out.totals.workspaces += 1;
      out.totals.due_reviews += frontier.due_reviews.length;
      out.totals.stalled += frontier.stalled_nodes.length;
      if (version.migration_required) out.totals.migration_required += 1;
    } catch (error) {
      out.errors.push({ workspace: entry.name, message: error.message });
    }
  }
  return out;
}

function recordEffect(record) {
  const filename = record.kind === 'legacy_baseline'
    ? BASELINE_FILE_NAME
    : record.kind === 'topology_append'
      ? topologyRecordFileName(record.sequence)
      : `${String(record.sequence).padStart(12, '0')}-${record.attempt_id}.json`;
  const bytes = canonicalFileBytes(record);
  return effectReceipt({
    kind: record.kind === 'legacy_baseline'
      ? 'legacy_baseline'
      : record.kind === 'topology_append'
        ? 'graph_change_record'
        : 'assessment_record',
    path: join(LEDGER_DIR_NAME, filename),
    sha256: sha256Hex(bytes),
  }, 'durable');
}

function projectPendingRecord(graph, record) {
  if (record.kind === 'legacy_baseline') {
    if (graph.schema_version !== 1) throw new Error('legacy baseline recovery requires persisted schema v1');
    const candidate = {
      schema_version: 2,
      ledger_cursor: 1,
      ledger_head_hash: record.record_hash,
      nodes: record.graph.source_snapshot.nodes.map((node) => normalizeNode(node)),
    };
    if (semanticGraphHash(candidate) !== record.graph.target_state_sha256) {
      throw new Error('legacy baseline recovery after-state mismatch');
    }
    assertValidGraphState(candidate);
    return candidate;
  }
  if (graph.schema_version !== 2 || record.sequence !== graph.ledger_cursor + 1 ||
      record.previous_hash !== graph.ledger_head_hash) {
    throw new Error('pending ledger record is not the exact next graph projection');
  }
  if (record.kind === 'topology_append') {
    let candidate = appendTopologySnapshots(graph, record.nodes_added);
    if (semanticGraphHash(candidate) !== record.graph.state_sha256_after) {
      throw new Error('pending topology recovery after-state mismatch');
    }
    candidate = { ...candidate, ledger_cursor: record.sequence, ledger_head_hash: record.record_hash };
    assertValidGraphState(candidate);
    return candidate;
  }
  let candidate = replaceGraphSnapshots(graph, record.nodes_after);
  if (semanticGraphHash(candidate) !== record.graph.state_sha256_after) {
    throw new Error('pending assessment recovery after-state mismatch');
  }
  candidate = { ...candidate, ledger_cursor: record.sequence, ledger_head_hash: record.record_hash };
  assertValidGraphState(candidate);
  return candidate;
}

function recoveryCommandForRecord(record) {
  if (record.kind === 'topology_append') return 'expand';
  if (record.kind === 'assessment') return 'result';
  return 'migrate';
}

function normalizeOperationPlanes(transaction, value) {
  const projectionPending = Boolean(transaction.projection_pending || value.projection_pending);
  const projectionConflict = Boolean(transaction.projection_conflict || value.projection_conflict);
  const retryRequired = hasOwn(transaction, 'retry_required')
    ? Boolean(transaction.retry_required)
    : hasOwn(value, 'retry_required')
      ? Boolean(value.retry_required)
      : false;
  return {
    ...value,
    graph_commit_state: transaction.commit_state,
    ...(transaction.effect ? { effect: transaction.effect } : {}),
    ...(transaction.expected_effect ? { expected_effect: transaction.expected_effect } : {}),
    ...(transaction.observed_effect ? { observed_effect: transaction.observed_effect } : {}),
    ...(transaction.effect_status ? { effect_status: transaction.effect_status } : {}),
    ...(transaction.durability_warning ? { graph_durability_warning: transaction.durability_warning } : {}),
    ...(transaction.warnings ? { warnings: transaction.warnings } : {}),
    ...(transaction.effect_error ? { error: transaction.effect_error } : {}),
    projection_pending: projectionPending,
    projection_conflict: projectionConflict,
    ...(transaction.effect_pending ? { effect_pending: true } : {}),
    ...(transaction.inspection_required ? { inspection_required: true } : {}),
    ...(transaction.verification_required ? { verification_required: true } : {}),
    retry_required: retryRequired,
  };
}

function reservationResultTemplate(reservation) {
  return `TEACH-RESULT attempt_id=${reservation.attempt_id} node=${reservation.target_node} score=<correct>/<total> mode=${reservation.mode} closed_book=<true|false> timed=<true|false> missed=<ids|none> exercised=<ids|none> hints=<n> date=<YYYY-MM-DD> provenance=${reservation.provenance}`;
}

export function issueAttempt(workspace, request, options = {}) {
  if (!request || typeof request !== 'object') throw new Error('issue-attempt request is required');
  const node = request.node;
  const mode = request.mode;
  const provenance = validateProvenanceToken(request.provenance);
  if (!isValidNodeId(node)) throw new Error('issue-attempt node must be a non-reserved kebab-case id');
  if (!MODES.has(mode)) throw new Error(`invalid issue-attempt mode: ${mode}`);

  const transaction = withWorkspaceMutation(workspace, (loaded, controls) => {
    assertCurrentGraphVersion(loaded.graph, loaded.workspace);
    if (!loaded.graph.nodes.some((candidate) => candidate.id === node)) throw new Error(`unknown node: ${node}`);
    const reconciliation = reconcileLedgerEffects(loaded.workspace, {
      loaded,
      controls,
      options: options.publisherOptions ?? {},
    });
    if (reconciliation.status !== 'ok') {
      return {
        value: { operation: 'reconciliation_pending', reconciliation },
        write: false,
        graph: loaded.graph,
      };
    }
    const ledger = reconciliation.ledger;
    if (ledger.pending_record) {
      throw new Error(
        `a pending ${ledger.pending_record.kind} projection must be recovered with ${recoveryCommandForRecord(ledger.pending_record)} before issuing another attempt`,
      );
    }
    const uuidFactory = options.uuidFactory ?? randomUUID;
    let attemptId;
    for (let attempts = 0; attempts < 100; attempts += 1) {
      const candidate = uuidFactory();
      assertUuidV4(candidate, 'issued attempt_id');
      const relative = join(LEDGER_DIR_NAME, ISSUED_DIR_NAME, `${candidate}.json`);
      let occupied = ledger.reservation_index.has(candidate) || ledger.replay_index.has(candidate);
      if (!occupied) {
        try { lstatIdentity(join(loaded.workspace, relative)); occupied = true; } catch (error) {
          if (error?.code !== 'ENOENT') throw error;
        }
      }
      if (!occupied) { attemptId = candidate; break; }
    }
    if (!attemptId) throw new Error('could not allocate a unique attempt_id');
    const base = {
      reservation_schema: RESERVATION_SCHEMA,
      attempt_id: attemptId,
      issued_at: asIsoInstant(options.recordedAt),
      target_node: node,
      mode,
      provenance,
      graph_at_issue: {
        schema_version: 2,
        ledger_cursor: loaded.graph.ledger_cursor,
        ledger_head_hash: loaded.graph.ledger_head_hash,
      },
    };
    const reservation = { ...base, reservation_hash: sha256Hex(canonicalJson(base)) };
    const relativePath = join(LEDGER_DIR_NAME, ISSUED_DIR_NAME, `${attemptId}.json`);
    validateAttemptReservation(reservation, { filename: `${attemptId}.json` });
    const expected = effectDescriptor('reservation', relativePath, reservation);
    return {
      value: { operation: 'issue', reservation },
      write: false,
      graph: loaded.graph,
      beforeCommit: {
        expected,
        publish: (privateExpected) => createImmutableLedgerRecord(
          loaded.workspace,
          privateExpected,
          options.publisherOptions ?? {},
        ),
      },
    };
  }, options.transactionOptions ?? {});

  if (transaction.value.operation === 'reconciliation_pending') {
    const pending = transaction.value.reconciliation;
    const pendingKind = pending.effect?.kind ?? pending.expected?.kind;
    const effectPending = pending.status === 'pending' &&
      (pendingKind === 'reservation' || pending.effect?.commit_state !== 'durable');
    return {
      ok: false,
      code: pending.projection_conflict ? 'TEACH_PROJECTION_CONFLICT' : pending.error.code,
      attempt_ready: false,
      ...(pending.status === 'pending' ? {
        ...(effectPending ? { effect_pending: true } : {}),
        effect: pending.effect,
        ...((pending.inspection_required || transaction.inspection_required) ? { inspection_required: true } : {}),
      } : {
        effect_status: 'inspection',
        expected_effect: pending.expected,
        observed_effect: pending.observed,
        inspection_required: true,
      }),
      projection_pending: pending.status === 'pending'
        ? (pending.projection_pending ?? (pendingKind !== 'reservation'))
        : false,
      projection_conflict: pending.projection_conflict ?? false,
      graph_commit_state: 'not_written',
      ...(transaction.warnings ? { warnings: transaction.warnings } : {}),
      error: pending.error,
      verification_required: true,
      retry_required: false,
    };
  }
  const reservation = transaction.value.reservation;
  const ready = transaction.effect_status === 'ok' && transaction.effect?.commit_state === 'durable' &&
    !transaction.effect_pending && !transaction.inspection_required;
  return normalizeOperationPlanes(transaction, {
    ok: ready,
    ...(ready ? {} : { code: 'TEACH_ATTEMPT_NOT_READY' }),
    attempt_ready: ready,
    attempt_id: reservation.attempt_id,
    reservation_hash: reservation.reservation_hash,
    projection_pending: false,
    ...(ready ? {
      result_prefix: `TEACH-RESULT attempt_id=${reservation.attempt_id}`,
      result_template: reservationResultTemplate(reservation),
    } : {}),
  });
}

export function applyResultTransaction(workspace, rawLine, options = {}) {
  const frontierToday = options.frontierToday ?? options.today ?? todayString();
  if (!validDate(frontierToday)) throw new Error('--today must be YYYY-MM-DD');
  const notProcessedAttemptId = peekAttemptId(rawLine);
  const transaction = withWorkspaceMutation(workspace, (loaded, controls) => {
    assertCurrentGraphVersion(loaded.graph, loaded.workspace);
    const reconciliation = reconcileLedgerEffects(loaded.workspace, {
      loaded,
      controls,
      options: options.publisherOptions ?? {},
    });
    if (reconciliation.status !== 'ok') {
      return { value: { operation: 'reconciliation_pending', reconciliation }, write: false, graph: loaded.graph };
    }
    const ledger = reconciliation.ledger;
    if (ledger.pending_record) {
      const record = ledger.pending_record;
      if (record.kind !== 'assessment') {
        return {
          value: {
            operation: 'recovery_required',
            record,
            recovery_command: 'expand',
            not_processed_attempt_id: notProcessedAttemptId,
          },
          write: false,
          graph: loaded.graph,
        };
      }
      const graph = projectPendingRecord(loaded.graph, record);
      return {
        value: {
          operation: 'recovery',
          record,
          not_processed_attempt_id: notProcessedAttemptId,
        },
        write: true,
        graph,
      };
    }

    const result = parseResult(rawLine);
    const canonicalResult = canonicalResultObject(result);
    const resultSha = sha256Hex(canonicalJson(canonicalResult));
    const existing = ledger.replay_index.get(result.attempt_id);
    if (existing) {
      if (existing.result_sha256 !== resultSha) {
        throw new Error(`attempt_id collision: ${result.attempt_id} was already committed with a different result`);
      }
      controls.fsyncWorkspace();
      return {
        value: { operation: 'replay', record: existing, frontier: computeFrontier(loaded.graph, loaded.workspace, frontierToday) },
        write: false,
        graph: loaded.graph,
      };
    }

    const reservation = ledger.reservation_index.get(result.attempt_id);
    if (!reservation) {
      throw new Error(`unreserved attempt_id ${result.attempt_id}; issue identity before the attempt with issue-attempt`);
    }
    validateAssessmentReservationBinding({
      attempt_id: result.attempt_id,
      reservation_hash: reservation.reservation_hash,
      canonical_result: canonicalResult,
    }, reservation);
    const mutationScope = validateResultAgainstGraph(loaded.graph, result);
    const wallClockDate = options.wallClockDate ?? todayString(options.nowDate ? options.nowDate() : new Date());
    const reservationIssueDate = todayString(new Date(reservation.issued_at));
    validateAssessmentChronology(
      wallClockDate,
      ledger.latest_dates,
      result.date,
      mutationScope,
      reservationIssueDate,
    );
    const provenance = resolveAssessmentProvenance(loaded.workspace, result.provenance);
    const prepared = prepareAssessmentCommit({
      loaded,
      result,
      ledger,
      reservation,
      provenance,
      recordedAt: options.recordedAt,
    });
    return {
      value: {
        operation: 'new',
        record: prepared.record,
        applied: prepared.applied,
        frontier: computeFrontier(prepared.graph, loaded.workspace, frontierToday),
      },
      write: true,
      graph: prepared.graph,
      beforeCommit: {
        expected: prepared.expected,
        publish: (privateExpected) => createImmutableLedgerRecord(
          loaded.workspace,
          privateExpected,
          options.publisherOptions ?? {},
        ),
      },
    };
  }, options.transactionOptions ?? {});

  const value = transaction.value;
  if (value.operation === 'reconciliation_pending') {
    const reconciliation = value.reconciliation;
    const pendingKind = reconciliation.effect?.kind ?? reconciliation.expected?.kind;
    const effectPending = reconciliation.status === 'pending' &&
      (pendingKind === 'reservation' || reconciliation.effect?.commit_state !== 'durable');
    return {
      ok: false,
      code: reconciliation.projection_conflict ? 'TEACH_PROJECTION_CONFLICT' : reconciliation.error.code,
      replayed: false,
      applied: false,
      graph_commit_state: 'not_written',
      ...(reconciliation.status === 'pending' ? {
        effect: reconciliation.effect,
        ...(effectPending ? { effect_pending: true } : {}),
        projection_pending: reconciliation.projection_pending ?? true,
        projection_conflict: reconciliation.projection_conflict ?? false,
        ...((reconciliation.inspection_required || transaction.inspection_required) ? { inspection_required: true } : {}),
      } : {
        effect_status: 'inspection',
        expected_effect: reconciliation.expected,
        observed_effect: reconciliation.observed,
        inspection_required: true,
        projection_pending: false,
      }),
      verification_required: true,
      ...(transaction.warnings ? { warnings: transaction.warnings } : {}),
      retry_required: false,
      ...(reconciliation.status !== 'pending' ? { projection_conflict: false } : {}),
      error: reconciliation.error,
    };
  }
  if (value.operation === 'recovery_required') {
    return normalizeOperationPlanes(transaction, {
      ok: false,
      code: 'TEACH_TOPOLOGY_RECOVERY_REQUIRED',
      recovery_required: true,
      recovery_command: value.recovery_command,
      replayed: false,
      applied: false,
      pending_kind: value.record.kind,
      sequence: value.record.sequence,
      record_hash: value.record.record_hash,
      effect: recordEffect(value.record),
      ...(value.not_processed_attempt_id ? { not_processed_attempt_id: value.not_processed_attempt_id } : {}),
      projection_pending: true,
      verification_required: false,
      retry_required: false,
    });
  }
  if (value.operation === 'recovery') {
    const visible = ['durable', 'visible_durability_uncertain'].includes(transaction.commit_state);
    const durable = transaction.commit_state === 'durable';
    return normalizeOperationPlanes(transaction, {
      ok: visible,
      recovered: visible,
      recovery_only: true,
      replayed: false,
      applied: false,
      attempt_id: value.record.attempt_id ?? null,
      sequence: value.record.sequence,
      record_hash: value.record.record_hash,
      transitions: [],
      effect: recordEffect(value.record),
      ...(value.not_processed_attempt_id ? { not_processed_attempt_id: value.not_processed_attempt_id } : {}),
      retry_required: durable,
      verification_required: !durable,
    });
  }
  if (value.operation === 'replay') {
    const record = value.record;
    return normalizeOperationPlanes(transaction, {
      ok: true,
      replayed: true,
      applied: false,
      attempt_id: record.attempt_id,
      sequence: record.sequence,
      record_hash: record.record_hash,
      pass: record.outcome.pass,
      updated_node: record.outcome.updated_node,
      transitions: [],
      effect: recordEffect(record),
      frontier: value.frontier,
    });
  }

  const record = value.record;
  const graphVisible = ['durable', 'visible_durability_uncertain'].includes(transaction.commit_state);
  if (!graphVisible) {
    return normalizeOperationPlanes(transaction, {
      ok: false,
      code: transaction.effect_status === 'inspection'
        ? (transaction.effect_error?.code ?? 'TEACH_EFFECT_INSPECTION_REQUIRED')
        : transaction.projection_conflict
          ? 'TEACH_PROJECTION_CONFLICT'
          : 'TEACH_PROJECTION_PENDING',
      replayed: false,
      applied: false,
      attempt_id: record.attempt_id,
      sequence: record.sequence,
      record_hash: record.record_hash,
      pass: record.outcome.pass,
      updated_node: record.outcome.updated_node,
      transitions: [],
      retry_required: false,
    });
  }
  return normalizeOperationPlanes(transaction, {
    ok: true,
    replayed: false,
    applied: true,
    attempt_id: record.attempt_id,
    sequence: record.sequence,
    record_hash: record.record_hash,
    pass: record.outcome.pass,
    updated_node: record.outcome.updated_node,
    mutation_scope: record.mutation_scope,
    transitions: record.outcome.transitions,
    verification_required: transaction.commit_state !== 'durable',
    retry_required: false,
    frontier: value.frontier,
  });
}

export function expandTopology(
  workspace,
  source,
  { dryRun = false, transactionOptions = {}, publisherOptions = {}, recordedAt } = {},
) {
  if (typeof dryRun !== 'boolean') throw new Error('dryRun must be a boolean');
  const transaction = withWorkspaceMutation(workspace, (loaded, controls) => {
    assertCurrentGraphVersion(loaded.graph, loaded.workspace);
    const nodesAdded = loadTopologyAppendSource(loaded, source);

    if (dryRun) {
      const ledger = loadAndVerifyLedger(loaded.workspace, { loaded });
      if (ledger.reconciliation_required || ledger.pending_record) {
        const pending = ledger.pending_record;
        const exactPending = pending?.kind === 'topology_append' &&
          canonicalJson(pending.nodes_added) === canonicalJson(nodesAdded);
        return {
          value: {
            operation: 'dry_recovery_required',
            recovery_required: true,
            reconciliation_required: ledger.reconciliation_required,
            projection_pending: Boolean(pending),
            observed_temps: ledger.observed_temps,
            pending_sequence: pending?.sequence ?? null,
            pending_kind: pending?.kind ?? null,
            source_matches_pending: exactPending,
            source_applied: false,
            node_ids: nodesAdded.map((node) => node.id),
          },
          write: false,
          graph: loaded.graph,
        };
      }
      const prepared = prepareTopologyAppendCommit({ loaded, nodesAdded, ledger, recordedAt });
      return {
        value: {
          operation: 'dry_run',
          record: prepared.record,
          node_ids: nodesAdded.map((node) => node.id),
          proposed_effect: { path: prepared.expected.path, sha256: prepared.expected.sha256 },
        },
        write: false,
        graph: loaded.graph,
      };
    }

    const reconciliation = reconcileLedgerEffects(loaded.workspace, {
      loaded,
      controls,
      options: publisherOptions,
    });
    if (reconciliation.status !== 'ok') {
      return { value: { operation: 'reconciliation_pending', reconciliation }, write: false, graph: loaded.graph };
    }
    const ledger = reconciliation.ledger;
    if (ledger.pending_record) {
      const record = ledger.pending_record;
      if (record.kind !== 'topology_append') {
        return {
          value: {
            operation: 'recovery_required',
            record,
            recovery_command: 'result',
            node_ids: nodesAdded.map((node) => node.id),
          },
          write: false,
          graph: loaded.graph,
        };
      }
      const sourceApplied = record.kind === 'topology_append' &&
        canonicalJson(record.nodes_added) === canonicalJson(nodesAdded);
      return {
        value: {
          operation: 'recovery',
          record,
          source_applied: sourceApplied,
          node_ids: nodesAdded.map((node) => node.id),
        },
        write: true,
        graph: projectPendingRecord(loaded.graph, record),
      };
    }

    const prepared = prepareTopologyAppendCommit({ loaded, nodesAdded, ledger, recordedAt });
    return {
      value: {
        operation: 'new',
        record: prepared.record,
        node_ids: nodesAdded.map((node) => node.id),
      },
      write: true,
      graph: prepared.graph,
      beforeCommit: {
        expected: prepared.expected,
        publish: (privateExpected) => createImmutableLedgerRecord(
          loaded.workspace,
          privateExpected,
          publisherOptions,
        ),
      },
    };
  }, transactionOptions);

  const value = transaction.value;
  if (value.operation === 'reconciliation_pending') {
    const reconciliation = value.reconciliation;
    const pendingKind = reconciliation.effect?.kind ?? reconciliation.expected?.kind;
    const effectPending = reconciliation.status === 'pending' &&
      (pendingKind === 'reservation' || reconciliation.effect?.commit_state !== 'durable');
    return {
      ok: false,
      code: reconciliation.projection_conflict ? 'TEACH_PROJECTION_CONFLICT' : reconciliation.error.code,
      dry_run: false,
      expanded: false,
      source_applied: false,
      graph_commit_state: 'not_written',
      ...(reconciliation.status === 'pending' ? {
        effect: reconciliation.effect,
        ...(effectPending ? { effect_pending: true } : {}),
        projection_pending: reconciliation.projection_pending ?? true,
        projection_conflict: reconciliation.projection_conflict ?? false,
        ...((reconciliation.inspection_required || transaction.inspection_required) ? { inspection_required: true } : {}),
      } : {
        effect_status: 'inspection',
        expected_effect: reconciliation.expected,
        observed_effect: reconciliation.observed,
        inspection_required: true,
        projection_pending: false,
        projection_conflict: false,
      }),
      verification_required: true,
      ...(transaction.warnings ? { warnings: transaction.warnings } : {}),
      retry_required: false,
      error: reconciliation.error,
    };
  }

  if (value.operation === 'dry_recovery_required') {
    return normalizeOperationPlanes(transaction, {
      ok: false,
      code: 'TEACH_RECOVERY_REQUIRED',
      dry_run: true,
      expanded: false,
      ...value,
      retry_required: false,
      verification_required: true,
    });
  }

  if (value.operation === 'recovery_required') {
    return normalizeOperationPlanes(transaction, {
      ok: false,
      code: 'TEACH_ASSESSMENT_RECOVERY_REQUIRED',
      dry_run: false,
      recovery_required: true,
      recovery_command: value.recovery_command,
      expanded: false,
      source_applied: false,
      pending_kind: value.record.kind,
      sequence: value.record.sequence,
      record_hash: value.record.record_hash,
      nodes_added: [],
      effect: recordEffect(value.record),
      projection_pending: true,
      verification_required: false,
      retry_required: false,
    });
  }

  if (value.operation === 'dry_run') {
    return normalizeOperationPlanes(transaction, {
      ok: true,
      dry_run: true,
      expanded: false,
      would_expand: true,
      source_applied: false,
      sequence: value.record.sequence,
      record_hash: value.record.record_hash,
      nodes_added: value.node_ids,
      proposed_effect: value.proposed_effect,
      verification_required: false,
      retry_required: false,
    });
  }

  if (value.operation === 'recovery') {
    const visible = ['durable', 'visible_durability_uncertain'].includes(transaction.commit_state);
    const durable = transaction.commit_state === 'durable';
    return normalizeOperationPlanes(transaction, {
      ok: visible,
      dry_run: false,
      recovered: visible,
      recovery_only: true,
      expanded: visible && value.source_applied,
      source_applied: visible && value.source_applied,
      pending_kind: value.record.kind,
      sequence: value.record.sequence,
      record_hash: value.record.record_hash,
      nodes_added: value.source_applied ? value.node_ids : [],
      effect: recordEffect(value.record),
      retry_required: durable && !value.source_applied,
      verification_required: !durable,
    });
  }

  const record = value.record;
  const graphVisible = ['durable', 'visible_durability_uncertain'].includes(transaction.commit_state);
  if (!graphVisible) {
    return normalizeOperationPlanes(transaction, {
      ok: false,
      code: transaction.effect_status === 'inspection'
        ? (transaction.effect_error?.code ?? 'TEACH_EFFECT_INSPECTION_REQUIRED')
        : transaction.projection_conflict
          ? 'TEACH_PROJECTION_CONFLICT'
          : 'TEACH_PROJECTION_PENDING',
      dry_run: false,
      expanded: false,
      source_applied: false,
      sequence: record.sequence,
      record_hash: record.record_hash,
      nodes_added: [],
      retry_required: false,
    });
  }
  return normalizeOperationPlanes(transaction, {
    ok: true,
    dry_run: false,
    expanded: true,
    source_applied: true,
    sequence: record.sequence,
    record_hash: record.record_hash,
    nodes_added: value.node_ids,
    verification_required: transaction.commit_state !== 'durable',
    retry_required: false,
  });
}

export function migrateWorkspace(
  workspace,
  { dryRun = false, transactionOptions = {}, publisherOptions = {}, recordedAt } = {},
) {
  if (typeof dryRun !== 'boolean') throw new Error('dryRun must be a boolean');
  const transaction = withWorkspaceMutation(workspace, (loaded, controls) => {
    const from = loaded.graph.schema_version;
    if (dryRun) {
      if (from === 0 && assessmentLedgerExists(loaded.workspace)) {
        throw new Error('pre-existing assessment-ledger content blocks v0 migration');
      }
      const dryLedger = from > 0 ? loadAndVerifyLedger(loaded.workspace, { loaded }) : null;
      if (from === 0) {
        return {
          value: {
            from_version: 0,
            to_version: 2,
            steps: ['0->1', '1->2'],
            stages: [
              { from_version: 0, to_version: 1, effect: null },
              { from_version: 1, to_version: 2, effect: 'legacy_baseline' },
            ],
            changed: true,
            migration_incomplete: true,
          },
          write: false,
          graph: loaded.graph,
        };
      }
      if (from === 1) {
        if (dryLedger.pending_record) {
          return {
            value: {
              from_version: 1,
              to_version: 2,
              steps: ['1->2'],
              changed: true,
              recovery_required: true,
              proposed_effect: recordEffect(dryLedger.pending_record),
            },
            write: false,
            graph: loaded.graph,
          };
        }
        const migration = migrateGraph(loaded.graph, 2);
        const prepared = prepareGraphMigrationCommit(1, { before: loaded.graph, after: migration.graph, loaded, now: recordedAt });
        return {
          value: {
            from_version: 1,
            to_version: 2,
            steps: ['1->2'],
            changed: true,
            proposed_effect: { path: prepared.expected.path, sha256: prepared.expected.sha256 },
          },
          write: false,
          graph: loaded.graph,
        };
      }
      if (dryLedger.pending_record) {
        return {
          value: {
            from_version: 2,
            to_version: 2,
            steps: [],
            changed: false,
            recovery_required: true,
            pending_sequence: dryLedger.pending_record.sequence,
            proposed_effect: recordEffect(dryLedger.pending_record),
          },
          write: false,
          graph: loaded.graph,
        };
      }
      return {
        value: { from_version: 2, to_version: 2, steps: [], changed: false },
        write: false,
        graph: loaded.graph,
      };
    }

    if (from === 0) {
      if (assessmentLedgerExists(loaded.workspace)) {
        throw new Error('pre-existing assessment-ledger content blocks v0 migration');
      }
      const migration = migrateGraph(loaded.graph, 1);
      return {
        value: {
          from_version: 0,
          to_version: 1,
          steps: ['0->1'],
          changed: true,
          migration_incomplete: true,
        },
        write: true,
        graph: migration.graph,
      };
    }

    if (from === 1) controls.fsyncWorkspace();
    const reconciliation = reconcileLedgerEffects(loaded.workspace, { loaded, controls, options: publisherOptions });
    if (reconciliation.status !== 'ok') {
      return { value: { operation: 'reconciliation_pending', reconciliation, from_version: from }, write: false, graph: loaded.graph };
    }
    const ledger = reconciliation.ledger;
    if (from === 2) {
      if (ledger.pending_record) {
        throw new Error(
          `pending ${ledger.pending_record.kind} projection must be recovered with ${recoveryCommandForRecord(ledger.pending_record)} before migration`,
        );
      }
      return {
        value: { from_version: 2, to_version: 2, steps: [], changed: false },
        write: false,
        graph: loaded.graph,
      };
    }

    if (ledger.pending_record) {
      if (ledger.pending_record.kind !== 'legacy_baseline') throw new Error('v1 graph has a non-baseline pending ledger record');
      return {
        value: {
          from_version: 1,
          to_version: 2,
          steps: ['1->2'],
          changed: true,
          recovered_baseline: true,
          effect: recordEffect(ledger.pending_record),
        },
        write: true,
        graph: projectPendingRecord(loaded.graph, ledger.pending_record),
      };
    }
    if (ledger.records.length || ledger.reservations.length) throw new Error('conflicting assessment-ledger content blocks v1 migration');
    const migration = migrateGraph(loaded.graph, 2);
    const prepared = prepareGraphMigrationCommit(1, { before: loaded.graph, after: migration.graph, loaded, now: recordedAt });
    return {
      value: { from_version: 1, to_version: 2, steps: ['1->2'], changed: true },
      write: true,
      graph: prepared.graph,
      beforeCommit: {
        expected: prepared.expected,
        publish: (privateExpected) => createImmutableLedgerRecord(loaded.workspace, privateExpected, publisherOptions),
      },
    };
  }, transactionOptions);

  const planes = normalizeOperationPlanes(transaction, {
    ok: !transaction.projection_pending && !transaction.projection_conflict && !transaction.effect_pending &&
      !transaction.inspection_required && transaction.effect_status !== 'inspection',
    dry_run: dryRun,
    ...transaction.value,
    wrote: transaction.commit_state !== 'not_written',
  });
  if (transaction.value.operation === 'reconciliation_pending') {
    const reconciliation = transaction.value.reconciliation;
    const pendingKind = reconciliation.effect?.kind ?? reconciliation.expected?.kind;
    const effectPending = reconciliation.status === 'pending' &&
      (pendingKind === 'reservation' || reconciliation.effect?.commit_state !== 'durable');
    return {
      ...planes,
      ok: false,
      code: reconciliation.projection_conflict ? 'TEACH_PROJECTION_CONFLICT' : reconciliation.error.code,
      ...(reconciliation.status === 'pending' ? { effect: reconciliation.effect } : {
        effect_status: 'inspection',
        expected_effect: reconciliation.expected,
        observed_effect: reconciliation.observed,
        inspection_required: true,
      }),
      verification_required: true,
      ...(effectPending ? { effect_pending: true } : {}),
      projection_pending: reconciliation.status === 'pending'
        ? (reconciliation.projection_pending ?? true)
        : false,
      projection_conflict: reconciliation.status === 'pending'
        ? (reconciliation.projection_conflict ?? false)
        : false,
      ...(reconciliation.inspection_required ? { inspection_required: true } : {}),
      retry_required: false,
    };
  }
  if (!dryRun && transaction.value.from_version === 0 && transaction.commit_state === 'durable') {
    planes.next_stage = `run migrate again to persist schema v2 and its legacy baseline`;
  }
  if (!dryRun && transaction.value.from_version === 0 && transaction.commit_state === 'visible_durability_uncertain') {
    planes.verification_required = true;
  }
  if (transaction.commit_state === 'visible_durability_uncertain') planes.verification_required = true;
  if (!planes.ok && !planes.code) {
    planes.code = transaction.effect_status === 'inspection'
      ? (transaction.effect_error?.code ?? 'TEACH_EFFECT_INSPECTION_REQUIRED')
      : transaction.projection_conflict
        ? 'TEACH_PROJECTION_CONFLICT'
        : 'TEACH_PROJECTION_PENDING';
  }
  return planes;
}

function statusTopic(workspace, topic) {
  if (topic !== undefined && topic !== null) {
    const raw = String(topic);
    assertSafeTopic(raw);
    if (raw.trim()) return raw.trim();
  }
  return titleFromWorkspace(workspace);
}

export function statusMarkdown(graph, workspace, today, topic) {
  const resolvedTopic = statusTopic(workspace, topic);
  const frontier = computeFrontier(graph, workspace, today);
  const counts = Object.fromEntries([...STATUSES].map((status) => [status, graph.nodes.filter((node) => node.status === status).length]));
  const rec = frontier.recommended_next;
  return `---
title: ${quote(`${resolvedTopic} Status`)}
type: concept
---

# ${resolvedTopic} Status

Updated: ${today}

## Current State

- Mastered nodes: ${counts.mastered}
- Practicing nodes: ${counts.practicing}
- Claimed nodes: ${counts.claimed}
- Stalled nodes: ${counts.stalled}
- Due review: ${frontier.due_reviews.length}
- Cooling down: ${frontier.cooling_down_nodes.length}
- Next retry: ${frontier.next_retry ? `${frontier.next_retry.id} on ${frontier.next_retry.next_due}` : 'none'}

## Last Session Delta

- Taught:
- Reviewed:
- Mastered:
- Stalled:
- Learning record:

## Next Action

- Type: ${rec.type}
- Target: ${Array.isArray(rec.target) ? rec.target.join(', ') : rec.target || 'none'}
- Why this is next: ${rec.reason}

## Commitment

- Next session:
- Daily/weekly commitment:
- Accountability note:
`;
}

function main() {
  const [command, workspace, ...rest] = process.argv.slice(2);
  if (!command || command === '--help') fail(usage(), 0);
  if (!workspace && command !== 'scan') fail(usage(), 1);

  try {
    if (command === 'scan') {
      const scanOpts = parseOptions([workspace, ...rest].filter((a) => a !== undefined), {
        command: 'scan',
        allowed: ['--today'],
        maxPositionals: 1,
      });
      const scanToday = scanOpts.today || todayString();
      if (!validDate(scanToday)) throw new Error('--today must be YYYY-MM-DD');
      const root = scanOpts.positional[0] || join(homedir(), 'brain', 'learning');
      console.log(JSON.stringify(scanWorkspaces(root, scanToday), null, 2));
      return;
    }

    if (command === 'migrate') {
      const migrateOptions = parseMigrateOptions(rest);
      const output = migrateWorkspace(workspace, migrateOptions);
      console.log(JSON.stringify(output, null, 2));
      if (!output.ok) process.exitCode = 1;
      return;
    }

    if (command === 'expand') {
      const expandOptions = parseExpandOptions(rest);
      const output = expandTopology(workspace, expandOptions.from, { dryRun: expandOptions.dryRun });
      console.log(JSON.stringify(output, null, 2));
      if (!output.ok) process.exitCode = 1;
      return;
    }

    if (command === 'issue-attempt') {
      const issueOptions = parseIssueOptions(rest);
      const output = issueAttempt(workspace, issueOptions);
      console.log(JSON.stringify(output, null, 2));
      if (!output.ok) process.exitCode = 1;
      return;
    }

    if (command === 'verify-ledger') {
      if (rest.length) throw new Error(`verify-ledger accepts no arguments after workspace`);
      console.log(JSON.stringify(verifyLedger(workspace), null, 2));
      return;
    }

    if (command === 'result') {
      const options = parseResultOptions(rest);
      const today = options.today || todayString();
      if (!validDate(today)) throw new Error('--today must be YYYY-MM-DD');
      const line = loadResultInput(workspace, options);
      const output = applyResultTransaction(workspace, line, { frontierToday: today });
      console.log(JSON.stringify(output, null, 2));
      if (!output.ok) process.exitCode = 1;
      return;
    }

    if (!['validate', 'frontier', 'status'].includes(command)) fail(usage());
    const options = command === 'validate'
      ? parseOptions(rest, { command: 'validate', maxPositionals: 0 })
      : parseOptions(rest, {
          command,
          allowed: command === 'status' ? ['--today', '--topic'] : ['--today'],
          maxPositionals: 0,
        });
    const today = options.today || todayString();
    if (!validDate(today)) throw new Error('--today must be YYYY-MM-DD');

    const loaded = loadGraph(workspace);
    const errors = validateGraph(loaded.graph);

    if (command === 'validate') {
      const warnings = loaded.graph.nodes.length === 0 ? ['graph has zero nodes'] : [];
      const result = {
        ok: errors.length === 0,
        errors,
        warnings,
        node_count: loaded.graph.nodes.length,
        ...graphVersionDiagnostics(loaded.graph),
      };
      console.log(JSON.stringify(result, null, 2));
      process.exit(result.ok ? 0 : 1);
    }

    if (errors.length) fail(`graph validation failed:\n${errors.map((e) => `- ${e}`).join('\n')}`);

    if (command === 'frontier') {
      console.log(JSON.stringify({
        ...computeFrontier(loaded.graph, workspace, today),
        ...graphVersionDiagnostics(loaded.graph),
      }, null, 2));
      return;
    }

    if (command === 'status') {
      console.log(statusMarkdown(loaded.graph, workspace, today, options.topic));
      return;
    }

    fail(usage());
  } catch (error) {
    fail(error.message);
  }
}

if (import.meta.main) main();
