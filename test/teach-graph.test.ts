// Characterization suite for skills/teach/scripts/teach-graph.mjs.
//
// This pins the deterministic behavior of the teach mastery-graph engine
// (parse / validate / schedule / rewrite) so refactors have a baseline.
// Plans 001-003 landed here: 001 exported the engine and wrote this suite,
// 002 made the parser strict + indent-flexible with quote-aware flow arrays,
// 003 aligned the scheduler semantics (quiz-target fallback, stalled_reason
// cleared on recovery, local-date default), and 004 made statusMarkdown match
// the documented STATUS.md skeleton.
//
// Structural exemplar: test/brain-deep-research.test.ts (bun:test, direct .mjs
// import). Fixtures are built from line arrays so their YAML indentation is
// independent of this file's source indentation (the canonical layout is
// 2-space `- id:` dashes with 4-space keys).

import { afterEach, describe, expect, it } from 'bun:test';
import { spawn, spawnSync } from 'node:child_process';
import {
  chmodSync,
  closeSync,
  existsSync,
  fsyncSync,
  lstatSync,
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { hostname, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  LEGACY_GRAPH_SCHEMA_VERSION,
  CURRENT_GRAPH_SCHEMA_VERSION,
  validDate,
  dateAdd,
  scalar,
  extractYaml,
  parseGraphYaml,
  validateRawGraph,
  serializeGraph,
  validateGraph,
  loadGraph,
  withWorkspaceMutation,
  migrateGraph,
  migrateWorkspace,
  computeFrontier,
  sessionNumber,
  parseResult,
  validateParsedResult,
  validateResultAgainstGraph,
  applyResult,
  scanWorkspaces,
  statusMarkdown,
  titleFromWorkspace,
  canonicalJson,
  sha256Hex,
  semanticGraphHash,
  validateAttemptReservation,
  validateAssessmentRecord,
  validateTopologyAppendRecord,
  validateLegacyBaselineRecord,
  createImmutableLedgerRecord,
  loadAndVerifyLedger,
  verifyLedger,
  issueAttempt,
  applyResultTransaction,
  expandTopology,
  validateAssessmentChronology,
  resolveAssessmentProvenance,
  peekAttemptId,
} from '../skills/teach/scripts/teach-graph.mjs';

// ---- fixture builders (indentation-safe) -----------------------------------

const SCRIPT_PATH = fileURLToPath(new URL('../skills/teach/scripts/teach-graph.mjs', import.meta.url));
const SCRIPT_URL = pathToFileURL(SCRIPT_PATH).href;
const temporaryRoots = new Set<string>();
const runningChildren = new Set<{ child: ReturnType<typeof spawn>; done: Promise<unknown> }>();

function makeTempRoot(prefix = 'teach-graph-'): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  temporaryRoots.add(dir);
  return dir;
}

function runCli(args: string[], options: { cwd?: string; env?: Record<string, string>; input?: string } = {}) {
  return spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
    cwd: options.cwd,
    encoding: 'utf8',
    env: { ...process.env, ...options.env },
    input: options.input,
  });
}

function waitSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function mutationArtifacts(workspace: string): string[] {
  return readdirSync(workspace).filter((name) => name === '.teach-graph.lock' || name.startsWith('.TOPIC-GRAPH.md.tmp.'));
}

function mutateWithResult(
  workspace: string,
  line = resultLine({ node: 'advanced', score: '5/5', date: '2026-07-10' }),
  options: Record<string, unknown> = {},
) {
  return withWorkspaceMutation(workspace, (loaded: any) => {
    const applied = applyResult(loaded.graph, parseResult(line));
    return { value: applied, write: true, graph: loaded.graph };
  }, options);
}

function lockRecord(workspace: string, overrides: Record<string, unknown> = {}) {
  const now = Date.now();
  return {
    pid: process.pid,
    hostname: hostname(),
    owner_token: 'manual-lock-token',
    acquired_at_ms: now,
    refreshed_at_ms: now,
    ttl_ms: 60_000,
    workspace: realpathSync(workspace),
    ...overrides,
  };
}

function spawnCode(code: string) {
  const child = spawn(process.execPath, ['-e', code], { stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk) => { stdout += chunk; });
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  const done = new Promise<{ status: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }>((resolve) => {
    child.on('error', (error) => {
      stderr += error.message;
      resolve({ status: null, signal: null, stdout, stderr });
    });
    child.on('close', (status, signal) => resolve({ status, signal, stdout, stderr }));
  });
  const waitForOutput = (marker: string, timeoutMs = 2_000) => new Promise<void>((resolve, reject) => {
    const started = Date.now();
    const poll = () => {
      if (stdout.includes(marker)) return resolve();
      if (child.exitCode !== null || child.signalCode !== null) return reject(new Error(`child exited before ${marker}: ${stderr || stdout}`));
      if (Date.now() - started >= timeoutMs) return reject(new Error(`timed out waiting for ${marker}: ${stderr || stdout}`));
      setTimeout(poll, 5);
    };
    poll();
  });
  const running = { child, done };
  runningChildren.add(running);
  void done.finally(() => runningChildren.delete(running));
  return { child, done, waitForOutput, get stdout() { return stdout; }, get stderr() { return stderr; } };
}

function spawnCliProcess(args: string[]) {
  const child = spawn(process.execPath, [SCRIPT_PATH, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk) => { stdout += chunk; });
  child.stderr.on('data', (chunk) => { stderr += chunk; });
  const done = new Promise<{ status: number | null; stdout: string; stderr: string }>((resolve) => {
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
  const running = { child, done } as any;
  runningChildren.add(running);
  void done.finally(() => runningChildren.delete(running));
  return done;
}

function holderCode(workspace: string, line: string, holdMs: number, options: Record<string, unknown> = {}): string {
  return `
    import { withWorkspaceMutation, applyResult, parseResult } from ${JSON.stringify(SCRIPT_URL)};
    const result = withWorkspaceMutation(${JSON.stringify(workspace)}, (loaded) => {
      console.log('READY');
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ${holdMs});
      const value = applyResult(loaded.graph, parseResult(${JSON.stringify(line)}));
      return { value, write: true, graph: loaded.graph };
    }, ${JSON.stringify(options)});
    console.log('DONE ' + JSON.stringify(result));
  `;
}

afterEach(async () => {
  const children = [...runningChildren];
  for (const running of children) {
    if (running.child.exitCode === null && running.child.signalCode === null) running.child.kill('SIGKILL');
  }
  await Promise.all(children.map((running) => running.done));
  for (const dir of temporaryRoots) rmSync(dir, { recursive: true, force: true });
  temporaryRoots.clear();
});

function q(value: unknown): string {
  return value === null || value === undefined ? 'null' : JSON.stringify(String(value));
}

function arr(values?: unknown[]): string {
  return `[${(values ?? []).map((x) => JSON.stringify(String(x))).join(', ')}]`;
}

interface NodeSpec {
  id: string;
  label?: string;
  requires?: string[];
  status?: string;
  mastery_bar?: string;
  evidence?: string[];
  exercises?: string[];
  last_success?: string | null;
  next_due?: string | null;
  review_interval_days?: number;
  success_count?: number;
  failure_count?: number;
  last_result?: string | null;
  stalled_reason?: string | null;
}

function nodeLines(n: NodeSpec): string[] {
  return [
    `  - id: ${n.id}`,
    `    label: ${q(n.label ?? n.id)}`,
    `    requires: ${arr(n.requires)}`,
    `    status: ${n.status ?? 'untaught'}`,
    `    mastery_bar: ${q(n.mastery_bar ?? `bar for ${n.id}`)}`,
    `    evidence: ${arr(n.evidence)}`,
    `    exercises: ${arr(n.exercises)}`,
    `    last_success: ${q(n.last_success ?? null)}`,
    `    next_due: ${q(n.next_due ?? null)}`,
    `    review_interval_days: ${n.review_interval_days ?? 0}`,
    `    success_count: ${n.success_count ?? 0}`,
    `    failure_count: ${n.failure_count ?? 0}`,
    ...(n.last_result !== undefined ? [`    last_result: ${q(n.last_result)}`] : []),
    ...(n.stalled_reason !== undefined ? [`    stalled_reason: ${q(n.stalled_reason)}`] : []),
  ];
}

function buildGraphYaml(nodes: NodeSpec[], schemaVersion: number | null = CURRENT_GRAPH_SCHEMA_VERSION): string {
  const lines = schemaVersion === null
    ? ['nodes:']
    : schemaVersion === 2
      ? ['schema_version: 2', 'ledger_cursor: 0', 'ledger_head_hash: null', 'nodes:']
      : [`schema_version: ${schemaVersion}`, 'nodes:'];
  nodes.forEach((n, i) => {
    if (i > 0) lines.push('');
    lines.push(...nodeLines(n));
  });
  return `${lines.join('\n')}\n`;
}

function buildLegacyGraphYaml(nodes: NodeSpec[]): string {
  return buildGraphYaml(nodes, null);
}

function makeWorkspace(graphYaml: string): string {
  const dir = makeTempRoot();
  writeFileSync(join(dir, 'TOPIC-GRAPH.md'), `# Test Graph\n\n\`\`\`yaml\n${graphYaml}\`\`\`\n`);
  return dir;
}

// A passing target result line with sensible defaults; override any field.
function resultLine(overrides: Record<string, string | undefined> = {}): string {
  const fields: Record<string, string | undefined> = {
    attempt_id: '11111111-1111-4111-8111-111111111111',
    node: 'advanced',
    score: '4/5',
    mode: 'lesson',
    closed_book: 'true',
    timed: 'false',
    missed: 'none',
    exercised: 'none',
    hints: '0',
    date: '2026-07-10',
    provenance: 'in-chat',
    ...overrides,
  };
  const order = ['attempt_id', 'node', 'score', 'mode', 'closed_book', 'timed', 'missed', 'exercised', 'hints', 'date', 'provenance'];
  return `TEACH-RESULT ${order.filter((k) => fields[k] !== undefined).map((k) => `${k}=${fields[k]}`).join(' ')}`;
}

function issuedResultLine(workspace: string, overrides: Record<string, string | undefined> = {}): string {
  const node = overrides.node ?? 'advanced';
  const mode = overrides.mode ?? 'lesson';
  const provenance = overrides.provenance ?? 'in-chat';
  const issued = issueAttempt(workspace, { node, mode, provenance }, {
    recordedAt: new Date('2026-07-10T12:00:00.000Z'),
  });
  if (!issued.attempt_ready) throw new Error(`test attempt was not ready: ${JSON.stringify(issued)}`);
  return resultLine({ ...overrides, attempt_id: issued.attempt_id });
}

function reservationDescriptor(
  workspace: string,
  attemptId = '22222222-2222-4222-8222-222222222222',
  overrides: Record<string, unknown> = {},
) {
  const graph = loadGraph(workspace).graph;
  const base = {
    reservation_schema: 'teach.attempt-reservation.v1',
    attempt_id: attemptId,
    issued_at: '2026-07-10T12:00:00.000Z',
    target_node: 'advanced',
    mode: 'lesson',
    provenance: 'in-chat',
    graph_at_issue: {
      schema_version: 2,
      ledger_cursor: graph.ledger_cursor,
      ledger_head_hash: graph.ledger_head_hash,
    },
    ...overrides,
  };
  const value = { ...base, reservation_hash: sha256Hex(canonicalJson(base)) };
  const bytes = Buffer.from(canonicalJson(value));
  return {
    value,
    descriptor: {
      kind: 'reservation',
      path: `assessment-ledger/issued/${attemptId}.json`,
      bytes,
      sha256: sha256Hex(bytes),
    },
  };
}

const DOCUMENTED_RESULT_LINE =
  'TEACH-RESULT attempt_id=550e8400-e29b-41d4-a716-446655440000 node=frontier-selection score=4/5 mode=lesson closed_book=true timed=false missed=prerequisite-relationships exercised=prerequisite-relationships hints=0 date=2026-07-07 provenance=in-chat';

// Canonical two-node graph: basics mastered at interval 4, advanced untaught
// (requires + exercises basics).
const BASICS: NodeSpec = {
  id: 'basics',
  label: 'Basics',
  requires: [],
  status: 'mastered',
  mastery_bar: 'Can do basics.',
  evidence: ['records/0001.md'],
  exercises: [],
  last_success: '2026-07-01',
  next_due: '2026-07-08',
  review_interval_days: 4,
  success_count: 1,
  failure_count: 0,
};
const ADVANCED: NodeSpec = {
  id: 'advanced',
  label: 'Advanced',
  requires: ['basics'],
  status: 'untaught',
  mastery_bar: 'Can do advanced.',
  evidence: [],
  exercises: ['basics'],
  review_interval_days: 0,
};
const EXPERT: NodeSpec = {
  id: 'expert',
  label: 'Expert',
  requires: ['advanced'],
  status: 'untaught',
  mastery_bar: 'Can do expert work.',
  evidence: [],
  exercises: ['advanced'],
  review_interval_days: 0,
};
const CANONICAL = buildGraphYaml([BASICS, ADVANCED]);

function writeExpansion(workspace: string, nodes: NodeSpec[], name = 'topology-append.yaml'): string {
  writeFileSync(join(workspace, name), buildLegacyGraphYaml(nodes.map((node) => ({
    ...node,
    last_result: node.last_result ?? null,
    stalled_reason: node.stalled_reason ?? null,
  }))));
  return name;
}

function freshGraph() {
  return parseGraphYaml(CANONICAL);
}
function find(graph: { nodes: any[] }, id: string) {
  return graph.nodes.find((n: any) => n.id === id);
}

function expectApplyRejectsWithoutMutation(graph: { nodes: any[] }, result: any, message: string) {
  const before = JSON.stringify(graph);
  expect(() => applyResult(graph, result)).toThrow(message);
  expect(JSON.stringify(graph)).toBe(before);
}

// ---- pure helpers ----------------------------------------------------------

describe('teach-graph pure helpers', () => {
  it('validDate accepts YYYY-MM-DD, null, and empty; rejects malformed/rolled-over dates', () => {
    expect(validDate('2026-07-07')).toBe(true);
    expect(validDate(null)).toBe(true);
    expect(validDate('')).toBe(true);
    expect(validDate('2026-13-01')).toBe(false); // month 13 rolls over
    expect(validDate('not-a-date')).toBe(false);
    expect(validDate('2026-7-7')).toBe(false); // wrong shape
  });

  it('dateAdd adds UTC days and rolls months over', () => {
    expect(dateAdd('2026-07-07', 2)).toBe('2026-07-09');
    expect(dateAdd('2026-07-07', 0)).toBe('2026-07-07');
    expect(dateAdd('2026-01-31', 1)).toBe('2026-02-01');
  });

  it('todayString uses the local calendar date in a controlled timezone', () => {
    const code = `import { todayString } from ${JSON.stringify(SCRIPT_URL)}; console.log(todayString(new Date('2026-07-08T01:00:00Z')));`;
    const result = spawnSync(process.execPath, ['-e', code], {
      encoding: 'utf8',
      env: { ...process.env, TZ: 'America/Chicago' },
    });
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe('2026-07-07');
  });

  it('scalar coerces numbers, booleans, null sentinels, quotes, and flow arrays', () => {
    expect(scalar('4')).toBe(4);
    expect(scalar('true')).toBe(true);
    expect(scalar('false')).toBe(false);
    expect(scalar('null')).toBeNull();
    expect(scalar('~')).toBeNull();
    expect(scalar('"hi"')).toBe('hi');
    expect(scalar('[]')).toEqual([]);
    expect(scalar('["a", "b"]')).toEqual(['a', 'b']);
  });
});

// ---- parsing + round-trip + raw validation --------------------------------

describe('teach-graph parsing', () => {
  it('parses the canonical two-node fixture with correct field types', () => {
    const { nodes } = parseGraphYaml(CANONICAL);
    expect(nodes).toHaveLength(2);
    const basics = nodes.find((n: any) => n.id === 'basics');
    const advanced = nodes.find((n: any) => n.id === 'advanced');
    expect(Array.isArray(basics.requires)).toBe(true);
    expect(basics.requires).toEqual([]);
    expect(advanced.requires).toEqual(['basics']);
    expect(typeof basics.review_interval_days).toBe('number');
    expect(basics.review_interval_days).toBe(4);
    expect(typeof basics.last_success).toBe('string');
    expect(basics.last_success).toBe('2026-07-01');
    expect(advanced.last_success).toBeNull();
  });

  it('serializeGraph(parseGraphYaml(x)) is stable across a second round-trip', () => {
    const once = serializeGraph(parseGraphYaml(CANONICAL));
    const twice = serializeGraph(parseGraphYaml(once));
    expect(twice).toBe(once);
  });

  it('extractYaml accepts exactly one yaml or yml block and ignores unrelated fences', () => {
    const fence = String.fromCharCode(96).repeat(3);
    const yaml = extractYaml('# Graph\n\n' + fence + 'js\nconst ignored = true;\n' + fence + '\n\n' + fence + 'yaml\nnodes: []\n' + fence + '\n');
    expect(yaml.yaml).toBe('nodes: []\n');

    const yml = extractYaml('# Graph\r\n\r\n' + fence + 'yml\r\nnodes: []\r\n' + fence + '\r\n');
    expect(yml.yaml).toBe('nodes: []\r\n');

    const indentedMarkdown = '# Graph\n\n   ' + fence + 'yaml\nnodes: []\n   ' + fence + '\n';
    const indented = extractYaml(indentedMarkdown);
    expect(indentedMarkdown.slice(indented.start, indented.end)).toBe(
      '   ' + fence + 'yaml\nnodes: []\n   ' + fence,
    );
  });

  it('extractYaml rejects zero or multiple yaml/yml blocks with the count', () => {
    const fence = String.fromCharCode(96).repeat(3);
    expect(() => extractYaml('# Heading\n\nNo fenced yaml here.')).toThrow(
      'must contain exactly one yaml code block (found 0)',
    );
    expect(() => extractYaml(fence + 'yaml\nnodes: []\n' + fence + '\n\n' + fence + 'yml\nnodes: []\n' + fence + '\n')).toThrow(
      'must contain exactly one yaml code block (found 2)',
    );
  });

  it('extractYaml requires the yaml/yml language tag to end at the line boundary', () => {
    const fence = String.fromCharCode(96).repeat(3);
    expect(() => extractYaml(fence + 'yaml-example\nnodes: []\n' + fence + '\n')).toThrow('(found 0)');
    expect(() => extractYaml('    ' + fence + 'yaml\nnodes: []\n    ' + fence + '\n')).toThrow('(found 0)');
  });

  it('rejects malformed raw fields before normalization and preserves canonical shape', () => {
    const cases = [
      {
        name: 'scalar requires',
        yaml: CANONICAL.replace('requires: ["basics"]', 'requires: basics'),
        message: 'node[1].requires: must be an array of strings',
      },
      {
        name: 'numeric id',
        yaml: CANONICAL.replace('id: advanced', 'id: 42'),
        message: 'node[1].id: must be a string',
      },
      {
        name: 'boolean date',
        yaml: CANONICAL.replace('last_success: "2026-07-01"', 'last_success: true'),
        message: 'node[0].last_success: must be a string or null',
      },
      {
        name: 'numeric array item',
        yaml: CANONICAL.replace('evidence: ["records/0001.md"]', 'evidence: [7]'),
        message: 'node[0].evidence[0]: must be a string',
      },
      {
        name: 'unknown node key',
        yaml: CANONICAL.replace('    exercises: []', '    surprise: true\n    exercises: []'),
        message: 'node[0].surprise: unknown key',
      },
      {
        name: 'duplicate node key',
        yaml: CANONICAL.replace('    label: "Basics"', '    label: "Basics"\n    label: "Again"'),
        message: 'node[0].label: duplicate key',
      },
      {
        name: 'required block list without a body',
        yaml: CANONICAL.replace('requires: ["basics"]', 'requires:'),
        message: 'node[1].requires: must be an array of strings',
      },
    ];

    for (const testCase of cases) {
      expect(() => parseGraphYaml(testCase.yaml), testCase.name).toThrow(testCase.message);
    }

    const parsed = parseGraphYaml(CANONICAL);
    expect(validateGraph(parsed)).toEqual([]);
    expect(parseGraphYaml(serializeGraph(parsed))).toEqual(parsed);
  });

  it('rejects noncanonical, unsafe, quoted, negative, and fractional counters instead of coercing them', () => {
    for (const value of ['"4"', '-1', '-0', '+0', '01', '1.5', '9007199254740992']) {
      const yaml = CANONICAL.replace('review_interval_days: 4', `review_interval_days: ${value}`);
      expect(() => parseGraphYaml(yaml), value).toThrow('must be a non-negative integer');
    }
  });

  it('validateRawGraph rejects unknown top-level keys', () => {
    expect(() => validateRawGraph({ nodes: [], surprise: true })).toThrow('graph.surprise: unknown key');
  });

  it('treats __proto__ as an ordinary unknown/duplicate raw key without prototype pollution', () => {
    const unknown = CANONICAL.replace('    exercises: []', '    __proto__: polluted\n    exercises: []');
    expect(() => parseGraphYaml(unknown)).toThrow('node[0].__proto__: unknown key');

    const duplicate = CANONICAL.replace(
      '    exercises: []',
      '    __proto__: first\n    __proto__: second\n    exercises: []',
    );
    expect(() => parseGraphYaml(duplicate)).toThrow('node[0].__proto__: duplicate key');
    expect((Object.prototype as any).polluted).toBeUndefined();
    expect((Object.prototype as any).first).toBeUndefined();
    expect((Object.prototype as any).second).toBeUndefined();
  });
});

// ---- validation ------------------------------------------------------------

describe('teach-graph validateGraph', () => {
  it('returns [] for the canonical fixture', () => {
    expect(validateGraph(parseGraphYaml(CANONICAL))).toEqual([]);
  });

  it('rejects a node missing its required id before semantic validation', () => {
    const yaml = [
      'nodes:',
      '  - label: "No identifier"',
      '    requires: []',
      '    status: untaught',
      '    mastery_bar: "bar"',
      '    evidence: []',
      '    exercises: []',
    ].join('\n') + '\n';
    expect(() => parseGraphYaml(yaml)).toThrow('node[0].id: missing required key');
  });

  it('flags a non-kebab-case id and names it', () => {
    const errors = validateGraph(parseGraphYaml(buildGraphYaml([{ id: 'Basics', status: 'untaught' }])));
    expect(errors.some((e: string) => /kebab-case/.test(e) && e.includes('Basics'))).toBe(true);
  });

  it('reserves none and null as result-list sentinels rather than node ids', () => {
    for (const id of ['none', 'null']) {
      const yaml = buildGraphYaml([{ id }]).replace(`id: ${id}`, `id: ${JSON.stringify(id)}`);
      const graph = parseGraphYaml(yaml);
      expect(validateGraph(graph)).toContain(`${id}: id must be lowercase kebab-case and not reserved (none/null)`);
      expect(() => parseResult(resultLine({ node: id }))).toThrow('node must be a non-reserved kebab-case id');
    }
    expect(parseResult(resultLine({ missed: 'none', exercised: 'null' }))).toMatchObject({ missed: [], exercised: [] });
  });

  it('flags a duplicate id', () => {
    const yaml = buildGraphYaml([
      { id: 'dup', status: 'untaught' },
      { id: 'dup', status: 'untaught' },
    ]);
    expect(validateGraph(parseGraphYaml(yaml)).some((e: string) => /duplicate/.test(e))).toBe(true);
  });

  it('flags an invalid status', () => {
    const errors = validateGraph(parseGraphYaml(buildGraphYaml([{ id: 'node-a', status: 'bogus' }])));
    expect(errors.some((e: string) => /invalid status/.test(e) && e.includes('node-a'))).toBe(true);
  });

  it('rejects a missing required mastery_bar before semantic validation', () => {
    const yaml = [
      'nodes:',
      '  - id: node-a',
      '    label: "Node A"',
      '    requires: []',
      '    status: untaught',
      '    evidence: []',
      '    exercises: []',
    ].join('\n') + '\n';
    expect(() => parseGraphYaml(yaml)).toThrow('node[0].mastery_bar: missing required key');
  });

  it('flags an unresolved prerequisite', () => {
    const yaml = buildGraphYaml([{ id: 'node-a', requires: ['ghost'], status: 'untaught' }]);
    const errors = validateGraph(parseGraphYaml(yaml));
    expect(errors.some((e: string) => /unresolved/.test(e) && e.includes('ghost'))).toBe(true);
  });

  it('detects a two-node dependency cycle', () => {
    const yaml = buildGraphYaml([
      { id: 'node-a', requires: ['node-b'], status: 'untaught' },
      { id: 'node-b', requires: ['node-a'], status: 'untaught' },
    ]);
    expect(validateGraph(parseGraphYaml(yaml)).some((e: string) => /cycle/.test(e))).toBe(true);
  });

  it('rejects empty non-null graph dates while preserving null as the sentinel', () => {
    const emptyLastSuccess = parseGraphYaml(CANONICAL.replace('last_success: "2026-07-01"', 'last_success: ""'));
    expect(validateGraph(emptyLastSuccess)).toContain('basics: invalid last_success');

    const emptyNextDue = parseGraphYaml(CANONICAL.replace('next_due: "2026-07-08"', 'next_due: ""'));
    expect(validateGraph(emptyNextDue)).toContain('basics: invalid next_due');
    expect(validateGraph(parseGraphYaml(CANONICAL))).toEqual([]);
  });
});

// ---- result parsing --------------------------------------------------------

describe('teach-graph parseResult', () => {
  it('parses the documented TEACH-RESULT line', () => {
    const parsed = parseResult(DOCUMENTED_RESULT_LINE);
    expect(parsed.node).toBe('frontier-selection');
    expect(parsed.correct).toBe(4);
    expect(parsed.total).toBe(5);
    expect(parsed.mode).toBe('lesson');
    expect(parsed.closed_book).toBe(true);
    expect(parsed.timed).toBe(false);
    expect(parsed.missed).toEqual(['prerequisite-relationships']);
    expect(parsed.exercised).toEqual(['prerequisite-relationships']);
    expect(parsed.hints).toBe(0);
    expect(parsed.date).toBe('2026-07-07');
  });

  it('treats missed=none / exercised=none as empty lists', () => {
    const parsed = parseResult(resultLine());
    expect(parsed.missed).toEqual([]);
    expect(parsed.exercised).toEqual([]);
  });

  it('rejects malformed result lines', () => {
    expect(() => parseResult(resultLine({ hints: undefined }))).toThrow('missing result field: hints');
    expect(() => parseResult(resultLine({ score: '5/0' }))).toThrow('score values are invalid');
    expect(() => parseResult(resultLine({ score: '6/5' }))).toThrow('score values are invalid');
    expect(() => parseResult(resultLine({ mode: 'exam' }))).toThrow('invalid mode: exam');
    expect(() => parseResult(resultLine({ closed_book: 'maybe' }))).toThrow('closed_book must be true or false');
    expect(() => parseResult(resultLine({ hints: '-1' }))).toThrow('hints must be a non-negative integer');
    expect(() => parseResult(resultLine({ hints: '' }))).toThrow('hints must be a non-negative integer');
    expect(() => parseResult(resultLine({ date: '2026-13-01' }))).toThrow('date must be YYYY-MM-DD');
    expect(() => parseResult(resultLine({ date: '' }))).toThrow('date must be YYYY-MM-DD');
    expect(() => parseResult(resultLine({ node: '' }))).toThrow('node must be a non-empty id');
  });

  it('rejects duplicate and unknown result fields before assignment', () => {
    expect(() => parseResult(resultLine() + ' node=other')).toThrow('duplicate result field: node');
    expect(() => parseResult(resultLine() + ' surprise=true')).toThrow('unknown result field: surprise');
  });

  it('rejects empty and duplicate ids within result lists', () => {
    expect(() => parseResult(resultLine({ missed: 'a,,b' }))).toThrow('missed contains an empty id');
    expect(() => parseResult(resultLine({ missed: 'a,a' }))).toThrow('missed contains duplicate id: a');
    expect(() => parseResult(resultLine({ exercised: 'a,a' }))).toThrow('exercised contains duplicate id: a');
    expect(() => parseResult(resultLine({ exercised: '' }))).toThrow('exercised contains an empty id');
  });
});

// ---- application math ------------------------------------------------------

describe('teach-graph applyResult (target math)', () => {
  it('passes a closed-book 4/5 lesson and masters the node with interval 2', () => {
    const g = freshGraph();
    const out = applyResult(g, parseResult(resultLine({ node: 'advanced', score: '4/5', date: '2026-07-10' })));
    expect(out.pass).toBe(true);
    const advanced = find(g, 'advanced');
    expect(advanced.status).toBe('mastered');
    expect(advanced.review_interval_days).toBe(2);
    expect(advanced.next_due).toBe('2026-07-12');
    expect(advanced.failure_count).toBe(0);
    expect(advanced.success_count).toBe(1);
    expect(advanced.evidence).toContain('result:2026-07-10:lesson:4/5');
  });

  it('doubles the interval on repeat passes (2 -> 4 -> 8)', () => {
    const g = freshGraph();
    const advanced = find(g, 'advanced');
    applyResult(g, parseResult(resultLine({ node: 'advanced', score: '4/5', date: '2026-07-10' })));
    expect(advanced.review_interval_days).toBe(2);
    applyResult(g, parseResult(resultLine({ node: 'advanced', score: '5/5', mode: 'review', date: '2026-07-13' })));
    expect(advanced.review_interval_days).toBe(4);
    applyResult(g, parseResult(resultLine({ node: 'advanced', score: '5/5', mode: 'review', date: '2026-07-20' })));
    expect(advanced.review_interval_days).toBe(8);
  });

  it('fails a 3/5 target: interval 1, next_due +1, practicing, failure_count 1', () => {
    const g = freshGraph();
    const advanced = find(g, 'advanced');
    const out = applyResult(g, parseResult(resultLine({ node: 'advanced', score: '3/5', date: '2026-07-10' })));
    expect(out.pass).toBe(false);
    expect(advanced.status).toBe('practicing');
    expect(advanced.review_interval_days).toBe(1);
    expect(advanced.next_due).toBe('2026-07-11');
    expect(advanced.failure_count).toBe(1);
    expect(advanced.success_count).toBe(0);
  });

  it('stalls after a second consecutive failure without resetting success_count', () => {
    const g = freshGraph();
    const advanced = find(g, 'advanced');
    applyResult(g, parseResult(resultLine({ node: 'advanced', score: '3/5', date: '2026-07-10' })));
    applyResult(g, parseResult(resultLine({ node: 'advanced', score: '2/5', date: '2026-07-12' })));
    expect(advanced.status).toBe('stalled');
    expect(advanced.stalled_reason).toBeTruthy();
    expect(advanced.failure_count).toBe(2);
    expect(advanced.success_count).toBe(0);
  });

  it('disqualifies a perfect score when hints were used', () => {
    const g = freshGraph();
    const out = applyResult(g, parseResult(resultLine({ node: 'advanced', score: '5/5', hints: '1', date: '2026-07-10' })));
    expect(out.pass).toBe(false);
    expect(find(g, 'advanced').status).toBe('practicing');
  });

  it('disqualifies a perfect score when the work was open-book', () => {
    const g = freshGraph();
    const out = applyResult(g, parseResult(resultLine({ node: 'advanced', score: '5/5', closed_book: 'false', date: '2026-07-10' })));
    expect(out.pass).toBe(false);
    expect(find(g, 'advanced').status).toBe('practicing');
  });

  it('keeps a mastered node mastered on its first failure, shrinking only the interval', () => {
    const g = freshGraph();
    const basics = find(g, 'basics');
    applyResult(g, parseResult(resultLine({ node: 'basics', score: '2/5', mode: 'review', timed: 'true', date: '2026-07-10' })));
    expect(basics.status).toBe('mastered');
    expect(basics.review_interval_days).toBe(1);
    expect(basics.failure_count).toBe(1);
  });
});

describe('teach-graph applyResult transitions', () => {
  it('reports an untaught target becoming mastered on a passing result', () => {
    const g = freshGraph();
    const out = applyResult(g, parseResult(resultLine({ node: 'advanced', score: '4/5' })));
    expect(out.transitions).toEqual([
      { node: 'advanced', from: 'untaught', to: 'mastered' },
    ]);
  });

  it('reports no transition for a passing review of an already-mastered node', () => {
    const g = freshGraph();
    const out = applyResult(g, parseResult(resultLine({ node: 'basics', score: '5/5', mode: 'review' })));
    expect(out.transitions).toEqual([]);
  });

  it('reports practicing on the first failure and stalled on the second', () => {
    const g = freshGraph();
    const first = applyResult(g, parseResult(resultLine({ node: 'advanced', score: '3/5', date: '2026-07-10' })));
    expect(first.transitions).toEqual([
      { node: 'advanced', from: 'untaught', to: 'practicing' },
    ]);

    const second = applyResult(g, parseResult(resultLine({ node: 'advanced', score: '2/5', date: '2026-07-12' })));
    expect(second.transitions).toEqual([
      { node: 'advanced', from: 'practicing', to: 'stalled' },
    ]);
  });

  it('includes a missed subskill transition and omits nodes whose status did not change', () => {
    const g = parseGraphYaml(buildGraphYaml([
      BASICS,
      { id: 'weak-subskill', status: 'untaught' },
      { ...ADVANCED, exercises: ['basics', 'weak-subskill'] },
    ]));
    const out = applyResult(g, parseResult(resultLine({
      node: 'advanced',
      score: '5/5',
      missed: 'weak-subskill',
      exercised: 'basics,weak-subskill',
    })));
    expect(out.transitions).toEqual([
      { node: 'weak-subskill', from: 'untaught', to: 'practicing' },
      { node: 'advanced', from: 'untaught', to: 'mastered' },
    ]);
    expect(out.transitions.some((transition: { node: string }) => transition.node === 'basics')).toBe(false);
  });
});

describe('teach-graph applyResult (implicit credit)', () => {
  it('gives a mastered exercised node 1.5x credit (4 -> 6) with implicit evidence', () => {
    const g = freshGraph();
    const basics = find(g, 'basics');
    applyResult(g, parseResult(resultLine({ node: 'advanced', score: '5/5', exercised: 'basics', date: '2026-07-10' })));
    expect(basics.review_interval_days).toBe(6);
    expect(basics.evidence).toContain('implicit:2026-07-10:via:advanced');
  });

  it('fails an exercised node listed in missed even when the target passes', () => {
    const g = freshGraph();
    const basics = find(g, 'basics');
    applyResult(g, parseResult(resultLine({ node: 'advanced', score: '5/5', missed: 'basics', exercised: 'basics', date: '2026-07-10' })));
    expect(basics.review_interval_days).toBe(1);
    expect(basics.failure_count).toBe(1);
    expect(basics.evidence).toContain('failed-implicit:2026-07-10:via:advanced');
  });

  it('applies the documented result to its exercised, missed prerequisite', () => {
    const g = parseGraphYaml(buildGraphYaml([
      {
        id: 'prerequisite-relationships',
        status: 'mastered',
        review_interval_days: 7,
        last_success: '2026-07-01',
        next_due: '2026-07-14',
        success_count: 1,
      },
      {
        id: 'frontier-selection',
        status: 'practicing',
        requires: ['prerequisite-relationships'],
        exercises: ['prerequisite-relationships'],
      },
    ]));

    const out = applyResult(g, parseResult(DOCUMENTED_RESULT_LINE));
    const prerequisite = find(g, 'prerequisite-relationships');
    expect(out.pass).toBe(true);
    expect(out.mutation_scope).toEqual(['frontier-selection', 'prerequisite-relationships']);
    expect(find(g, 'frontier-selection').status).toBe('mastered');
    expect(prerequisite.failure_count).toBe(1);
    expect(prerequisite.review_interval_days).toBe(1);
    expect(prerequisite.next_due).toBe('2026-07-08');
    expect(prerequisite.evidence).toContain('failed-implicit:2026-07-07:via:frontier-selection');
    expect(prerequisite.evidence.filter((entry: string) => entry === 'failed-implicit:2026-07-07:via:frontier-selection')).toHaveLength(1);
  });

  it('leaves a non-mastered exercised node untouched', () => {
    const THREE = buildGraphYaml([
      { ...BASICS },
      { id: 'middle', status: 'practicing', requires: ['basics'], review_interval_days: 0 },
      { id: 'advanced', status: 'untaught', requires: ['basics'], exercises: ['basics', 'middle'], review_interval_days: 0 },
    ]);
    const g = parseGraphYaml(THREE);
    const middle = find(g, 'middle');
    const before = JSON.stringify(middle);
    applyResult(g, parseResult(resultLine({ node: 'advanced', score: '5/5', exercised: 'middle', date: '2026-07-10' })));
    expect(JSON.stringify(middle)).toBe(before);
  });
});

describe('teach-graph applyResult (unknown ids)', () => {
  it('throws for an unknown target node without mutating the graph', () => {
    const g = freshGraph();
    const before = JSON.stringify(g);
    expect(() => applyResult(g, parseResult(resultLine({ node: 'ghost' })))).toThrow('unknown node: ghost');
    expect(JSON.stringify(g)).toBe(before);
  });

  it('throws for an unknown missed id without mutating the graph', () => {
    const g = freshGraph();
    const before = JSON.stringify(g);
    expect(() => applyResult(g, parseResult(resultLine({ node: 'advanced', missed: 'ghost' })))).toThrow('unknown referenced node: ghost');
    expect(JSON.stringify(g)).toBe(before);
  });

  it('throws for an unknown exercised id without mutating the graph', () => {
    const g = freshGraph();
    const before = JSON.stringify(g);
    expect(() => applyResult(g, parseResult(resultLine({ node: 'advanced', exercised: 'ghost' })))).toThrow('unknown referenced node: ghost');
    expect(JSON.stringify(g)).toBe(before);
  });
});

describe('teach-graph applyResult topology boundary', () => {
  it('rejects every ambiguous or undeclared topology before graph mutation', () => {
    const topologyCases = [
      {
        name: 'target in exercised',
        graph: freshGraph(),
        result: parseResult(resultLine({ exercised: 'advanced' })),
        message: 'target node must not appear in exercised: advanced',
      },
      {
        name: 'non-target miss absent from exercised',
        graph: freshGraph(),
        result: parseResult(resultLine({ missed: 'basics' })),
        message: 'missed node must also appear in exercised: basics',
      },
      {
        name: 'undeclared exercise edge',
        graph: parseGraphYaml(buildGraphYaml([BASICS, { id: 'other', status: 'mastered' }, ADVANCED])),
        result: parseResult(resultLine({ exercised: 'other' })),
        message: 'exercised node is not declared by advanced: other',
      },
      {
        name: 'passing target listed missed',
        graph: freshGraph(),
        result: parseResult(resultLine({ missed: 'advanced' })),
        message: 'passing target must not appear in missed: advanced',
      },
    ];

    for (const testCase of topologyCases) {
      expectApplyRejectsWithoutMutation(testCase.graph, testCase.result, testCase.message);
    }
  });

  it('allows a failed target in missed without applying the target failure twice', () => {
    const graph = freshGraph();
    const out = applyResult(graph, parseResult(resultLine({ score: '2/5', missed: 'advanced' })));
    expect(out.pass).toBe(false);
    expect(find(graph, 'advanced').failure_count).toBe(1);
    expect(out.mutation_scope).toEqual(['advanced']);
  });

  it('returns a stable target-first mutation scope with each declared node once', () => {
    const graph = parseGraphYaml(buildGraphYaml([
      BASICS,
      { id: 'middle', status: 'practicing', requires: ['basics'] },
      { ...ADVANCED, exercises: ['basics', 'middle'] },
    ]));
    const result = parseResult(resultLine({ exercised: 'middle,basics' }));
    expect(validateResultAgainstGraph(graph, result)).toEqual(['advanced', 'middle', 'basics']);
    expect(applyResult(graph, result).mutation_scope).toEqual(['advanced', 'middle', 'basics']);
  });
});

describe('teach-graph applyResult mode eligibility', () => {
  it('rejects locked, mastered, cooling, and wrong-mode targets without mutation', () => {
    const cases = [
      {
        graph: parseGraphYaml(buildGraphYaml([
          { id: 'basics', status: 'untaught' },
          { ...ADVANCED, requires: ['basics'] },
        ])),
        result: parseResult(resultLine()),
        message: 'lesson target advanced has unmet prerequisites: basics',
      },
      {
        graph: freshGraph(),
        result: parseResult(resultLine({ node: 'basics' })),
        message: 'lesson target is already mastered: basics',
      },
      {
        graph: parseGraphYaml(buildGraphYaml([BASICS, { ...ADVANCED, status: 'practicing', next_due: '2026-07-11' }])),
        result: parseResult(resultLine({ date: '2026-07-10' })),
        message: 'lesson target advanced is cooling down until 2026-07-11',
      },
      {
        graph: parseGraphYaml(buildGraphYaml([BASICS, { ...ADVANCED, status: 'stalled', next_due: '2026-07-11' }])),
        result: parseResult(resultLine({ date: '2026-07-10' })),
        message: 'lesson target advanced is cooling down until 2026-07-11',
      },
      {
        graph: freshGraph(),
        result: parseResult(resultLine({ mode: 'review' })),
        message: 'review target must be mastered: advanced',
      },
      {
        graph: parseGraphYaml(buildGraphYaml([BASICS, { ...ADVANCED, status: 'practicing' }])),
        result: parseResult(resultLine({ mode: 'review' })),
        message: 'review target must be mastered: advanced',
      },
      {
        graph: parseGraphYaml(buildGraphYaml([BASICS, { ...ADVANCED, status: 'claimed' }])),
        result: parseResult(resultLine({ mode: 'quiz' })),
        message: 'quiz target must be mastered: advanced',
      },
    ];

    for (const testCase of cases) {
      expectApplyRejectsWithoutMutation(testCase.graph, testCase.result, testCase.message);
    }
  });

  it('accepts unlocked and due lessons, due stalled remediation, and mastered review/quiz', () => {
    const unlocked = freshGraph();
    expect(applyResult(unlocked, parseResult(resultLine())).updated_node).toBe('advanced');

    for (const status of ['practicing', 'stalled']) {
      const due = parseGraphYaml(buildGraphYaml([
        BASICS,
        { ...ADVANCED, status, next_due: '2026-07-10' },
      ]));
      expect(applyResult(due, parseResult(resultLine({ date: '2026-07-10' }))).updated_node).toBe('advanced');
    }

    for (const mode of ['review', 'quiz']) {
      const mastered = freshGraph();
      expect(applyResult(mastered, parseResult(resultLine({ node: 'basics', mode }))).updated_node).toBe('basics');
    }
  });

  it('rejects an empty non-null retry date instead of bypassing cooldown', () => {
    const graph = parseGraphYaml(buildGraphYaml([
      BASICS,
      { ...ADVANCED, status: 'practicing', next_due: '' },
    ]));
    expect(validateGraph(graph)).toContain('advanced: invalid next_due');
    expectApplyRejectsWithoutMutation(
      graph,
      parseResult(resultLine({ date: '2026-07-10' })),
      'graph validation failed: advanced: invalid next_due',
    );
  });
});

describe('teach-graph applyResult runtime-graph boundary', () => {
  it('rejects malformed runtime arrays, counters, and keys before partial mutation', () => {
    const cases = [
      {
        graph: freshGraph(),
        mutate: (graph: any) => { find(graph, 'basics').evidence = null; },
        result: parseResult(resultLine({ exercised: 'basics' })),
        message: 'node[0].evidence: must be an array of strings',
      },
      {
        graph: freshGraph(),
        mutate: (graph: any) => { find(graph, 'advanced').review_interval_days = '2'; },
        result: parseResult(resultLine()),
        message: 'node[1].review_interval_days: must be a non-negative integer',
      },
      {
        graph: freshGraph(),
        mutate: (graph: any) => { find(graph, 'advanced').exercises = 'basics'; },
        result: parseResult(resultLine()),
        message: 'node[1].exercises: must be an array of strings',
      },
      {
        graph: freshGraph(),
        mutate: (graph: any) => { find(graph, 'advanced').surprise = true; },
        result: parseResult(resultLine()),
        message: 'node[1].surprise: unknown key',
      },
    ];

    for (const testCase of cases) {
      testCase.mutate(testCase.graph);
      expectApplyRejectsWithoutMutation(testCase.graph, testCase.result, testCase.message);
    }
  });
});

describe('teach-graph applyResult parsed-result boundary', () => {
  it('accepts the exact object emitted by parseResult', () => {
    expect(validateParsedResult(parseResult(resultLine()))).toBeUndefined();
  });

  it('rejects malformed direct result objects before graph mutation', () => {
    const base = parseResult(resultLine());
    const cases: Array<{ name: string; result: any; message: string }> = [
      { name: 'unknown mode', result: { ...base, mode: 'exam' }, message: 'invalid result mode: exam' },
      { name: 'empty date', result: { ...base, date: '' }, message: 'result.date must be YYYY-MM-DD' },
      { name: 'invalid date', result: { ...base, date: '2026-13-01' }, message: 'result.date must be YYYY-MM-DD' },
      { name: 'negative correct', result: { ...base, correct: -1 }, message: 'result.correct must be a non-negative integer' },
      { name: 'zero total', result: { ...base, total: 0 }, message: 'result score values are invalid' },
      { name: 'string boolean', result: { ...base, closed_book: 'true' }, message: 'result.closed_book must be a boolean' },
      { name: 'negative hints', result: { ...base, hints: -1 }, message: 'result.hints must be a non-negative integer' },
      { name: 'empty node', result: { ...base, node: '' }, message: 'result.node must be a non-empty string' },
      { name: 'non-string raw', result: { ...base, raw: 42 }, message: 'result.raw must be a TEACH-RESULT string' },
      { name: 'unknown object field', result: { ...base, surprise: true }, message: 'unknown parsed result field: surprise' },
      { name: 'raw mismatch', result: { ...base, node: 'basics' }, message: 'parsed result does not match raw field: node' },
      {
        name: 'direct duplicate list',
        result: { ...base, missed: ['basics', 'basics'], exercised: ['basics'] },
        message: 'missed contains duplicate id: basics',
      },
    ];
    const missingRaw = { ...base } as any;
    delete missingRaw.raw;
    cases.push({ name: 'missing raw', result: missingRaw, message: 'missing parsed result field: raw' });
    cases.push({
      name: 'non-plain prototype',
      result: Object.assign(Object.create({ injected: true }), base),
      message: 'parsed result has an invalid object prototype',
    });

    for (const testCase of cases) {
      const graph = freshGraph();
      expectApplyRejectsWithoutMutation(graph, testCase.result, testCase.message);
    }
  });
});

// ---- frontier + status -----------------------------------------------------

describe('teach-graph computeFrontier', () => {
  it('recommends review when a mastered node is past due', () => {
    const dir = makeWorkspace(buildGraphYaml([
      { id: 'basics', status: 'mastered', requires: [], review_interval_days: 7, last_success: '2026-06-30', next_due: '2026-07-06', success_count: 1 },
    ]));
    const { graph } = loadGraph(dir);
    const f = computeFrontier(graph, dir, '2026-07-07');
    expect(f.due_reviews).toContain('basics');
    expect(f.recommended_next.type).toBe('review');
  });

  it('recommends the first unlocked frontier node as a lesson when nothing is due', () => {
    const dir = makeWorkspace(CANONICAL);
    const { graph } = loadGraph(dir);
    const f = computeFrontier(graph, dir, '2026-07-07');
    expect(f.due_reviews).toEqual([]);
    expect(f.recommended_next.type).toBe('lesson');
    expect(f.recommended_next.target).toBe('advanced');
  });

  it('recommends a quiz when six or more reviews are due', () => {
    const dir = makeWorkspace(buildGraphYaml(
      Array.from({ length: 6 }, (_, i) => ({
        id: `node-${i + 1}`,
        status: 'mastered',
        requires: [],
        review_interval_days: 7,
        last_success: '2026-06-01',
        next_due: '2026-07-01',
        success_count: 1,
      })),
    ));
    const { graph } = loadGraph(dir);
    const f = computeFrontier(graph, dir, '2026-07-07');
    expect(f.due_reviews.length).toBe(6);
    expect(f.recommended_next.type).toBe('quiz');
  });

  it('recommends remediation when only a stalled node remains', () => {
    const dir = makeWorkspace(buildGraphYaml([{ id: 'stuck', status: 'stalled', requires: [] }]));
    const { graph } = loadGraph(dir);
    const f = computeFrontier(graph, dir, '2026-07-07');
    expect(f.recommended_next.type).toBe('remediation');
    expect(f.recommended_next.target).toBe('stuck');
  });

  it('keeps a failed practicing node cooling down on the same day and retries it the next day', () => {
    const dir = makeWorkspace(buildGraphYaml([{ ...BASICS, next_due: '2026-12-01' }, ADVANCED]));
    const { graph } = loadGraph(dir);
    applyResult(graph, parseResult(resultLine({ node: 'advanced', score: '3/5', date: '2026-07-10' })));

    const sameDay = computeFrontier(graph, dir, '2026-07-10');
    expect(sameDay.unlocked_frontier).toEqual([]);
    expect(sameDay.cooling_down_nodes).toEqual([
      { id: 'advanced', status: 'practicing', next_due: '2026-07-11' },
    ]);
    expect(sameDay.next_retry).toEqual({ id: 'advanced', status: 'practicing', next_due: '2026-07-11' });
    expect(sameDay.recommended_next).toEqual({
      type: 'wait',
      target: 'advanced',
      reason: 'advanced is cooling down until 2026-07-11',
    });

    const nextDay = computeFrontier(graph, dir, '2026-07-11');
    expect(nextDay.cooling_down_nodes).toEqual([]);
    expect(nextDay.next_retry).toBeNull();
    expect(nextDay.recommended_next).toEqual({
      type: 'lesson',
      target: 'advanced',
      reason: 'first unlocked frontier node',
    });
  });

  it('keeps a stalled node cooling down on the same day and remediates it the next day', () => {
    const dir = makeWorkspace(buildGraphYaml([{ ...BASICS, next_due: '2026-12-01' }, ADVANCED]));
    const { graph } = loadGraph(dir);
    applyResult(graph, parseResult(resultLine({ node: 'advanced', score: '3/5', date: '2026-07-10' })));
    applyResult(graph, parseResult(resultLine({ node: 'advanced', score: '2/5', date: '2026-07-12' })));

    const sameDay = computeFrontier(graph, dir, '2026-07-12');
    expect(sameDay.stalled_nodes).toEqual(['advanced']);
    expect(sameDay.ready_stalled_nodes).toEqual([]);
    expect(sameDay.cooling_down_nodes).toEqual([
      { id: 'advanced', status: 'stalled', next_due: '2026-07-13' },
    ]);
    expect(sameDay.recommended_next.type).toBe('wait');

    const nextDay = computeFrontier(graph, dir, '2026-07-13');
    expect(nextDay.ready_stalled_nodes).toEqual(['advanced']);
    expect(nextDay.cooling_down_nodes).toEqual([]);
    expect(nextDay.recommended_next).toEqual({
      type: 'remediation',
      target: 'advanced',
      reason: 'no unlocked frontier; remediate stalled node',
    });
  });

  it('chooses a ready frontier lesson before a ready stalled remediation', () => {
    const dir = makeWorkspace(buildGraphYaml([
      { ...BASICS, next_due: '2026-12-01' },
      { id: 'stuck', status: 'stalled', requires: ['basics'], next_due: '2026-07-07' },
      { id: 'parallel-path', status: 'untaught', requires: ['basics'] },
    ]));
    const { graph } = loadGraph(dir);
    const f = computeFrontier(graph, dir, '2026-07-07');
    expect(f.ready_stalled_nodes).toEqual(['stuck']);
    expect(f.unlocked_frontier).toEqual(['parallel-path']);
    expect(f.recommended_next).toEqual({
      type: 'lesson',
      target: 'parallel-path',
      reason: 'first unlocked frontier node',
    });
  });

  it('reports complete for an empty graph', () => {
    const dir = makeWorkspace('nodes:\n');
    const { graph } = loadGraph(dir);
    const f = computeFrontier(graph, dir, '2026-07-07');
    expect(f.recommended_next.type).toBe('complete');
  });

  it('counts existing lesson artifacts into the session number', () => {
    const dir = makeWorkspace(CANONICAL);
    mkdirSync(join(dir, 'lessons'));
    for (let i = 1; i <= 4; i += 1) writeFileSync(join(dir, 'lessons', `lesson-${i}.html`), '<html></html>');
    expect(sessionNumber(dir)).toBe(5);
    const { graph } = loadGraph(dir);
    expect(computeFrontier(graph, dir, '2026-07-07').session_number).toBe(5);
  });

  it('rejects symlinked session directories outside the workspace', () => {
    const dir = makeWorkspace(CANONICAL);
    const outside = makeTempRoot('teach-sessions-outside-');
    writeFileSync(join(outside, 'lesson-1.html'), '<html></html>');
    symlinkSync(outside, join(dir, 'lessons'));
    expect(() => sessionNumber(dir)).toThrow('must be a non-symlink directory');
    const { graph } = loadGraph(dir);
    expect(() => computeFrontier(graph, dir, '2026-07-07')).toThrow('must be a non-symlink directory');
  });
});

describe('teach-graph scanWorkspaces', () => {
  function addWorkspace(root: string, name: string, graphYaml: string): string {
    const dir = join(root, name);
    mkdirSync(dir);
    writeFileSync(join(dir, 'TOPIC-GRAPH.md'), `# Test Graph\n\n\`\`\`yaml\n${graphYaml}\`\`\`\n`);
    return dir;
  }

  it('aggregates due reviews and recommendations across valid workspaces', () => {
    const root = makeTempRoot('teach-scan-');
    addWorkspace(root, 'option-pricing', buildGraphYaml([
      { id: 'discounting', status: 'mastered', last_success: '2026-06-30', next_due: '2026-07-06', review_interval_days: 7 },
    ]));
    addWorkspace(root, 'rust_ownership', buildGraphYaml([
      { id: 'borrowing', status: 'mastered', last_success: '2026-07-01', next_due: '2026-07-20', review_interval_days: 7 },
    ]));

    const out = scanWorkspaces(root, '2026-07-07');
    expect(out.totals).toEqual({ workspaces: 2, due_reviews: 1, stalled: 0, migration_required: 0 });
    expect(out.errors).toEqual([]);
    expect(out.workspaces.find((workspace: { workspace: string }) => workspace.workspace === 'option-pricing')).toEqual({
      workspace: 'option-pricing',
      topic: 'Option Pricing',
      schema_version: CURRENT_GRAPH_SCHEMA_VERSION,
      migration_required: false,
      due_reviews: ['discounting'],
      stalled_nodes: [],
      recommended_next: { type: 'review', target: ['discounting'], reason: 'review is due before new teaching' },
    });
    expect(out.workspaces.find((workspace: { workspace: string }) => workspace.workspace === 'rust_ownership')?.topic).toBe('Rust Ownership');
    expect(out.workspaces.every((workspace: { recommended_next: unknown }) => Boolean(workspace.recommended_next))).toBe(true);
  });

  it('silently skips subdirectories without a TOPIC-GRAPH.md', () => {
    const root = makeTempRoot('teach-scan-');
    addWorkspace(root, 'valid-topic', buildGraphYaml([{ id: 'node', status: 'untaught' }]));
    mkdirSync(join(root, 'not-a-workspace'));

    const out = scanWorkspaces(root, '2026-07-07');
    expect(out.totals.workspaces).toBe(1);
    expect(out.workspaces.map((workspace: { workspace: string }) => workspace.workspace)).toEqual(['valid-topic']);
    expect(out.errors).toEqual([]);
  });

  it('reports a malformed graph without hiding valid workspaces', () => {
    const root = makeTempRoot('teach-scan-');
    addWorkspace(root, 'valid-topic', buildGraphYaml([{ id: 'node', status: 'untaught' }]));
    addWorkspace(root, 'broken-topic', 'nodes:\n  - id: broken\n    label: "Broken"\nstray line\n');

    const out = scanWorkspaces(root, '2026-07-07');
    expect(out.totals.workspaces).toBe(1);
    expect(out.workspaces.map((workspace: { workspace: string }) => workspace.workspace)).toEqual(['valid-topic']);
    expect(out.errors).toHaveLength(1);
    expect(out.errors[0].workspace).toBe('broken-topic');
    expect(out.errors[0].message).toContain('unparseable line');
  });

  it('returns an empty report with a note when the root is missing', () => {
    const root = join(makeTempRoot('teach-scan-'), 'missing');
    const out = scanWorkspaces(root, '2026-07-07');
    expect(out).toEqual({
      today: '2026-07-07',
      root,
      workspaces: [],
      errors: [],
      totals: { workspaces: 0, due_reviews: 0, stalled: 0, migration_required: 0 },
      note: 'root not found',
    });
  });
});

describe('teach-graph statusMarkdown', () => {
  it('renders the mastered-count line, next-action header, and recommendation type', () => {
    const dir = makeWorkspace(CANONICAL);
    const { graph } = loadGraph(dir);
    const md = statusMarkdown(graph, dir, '2026-07-07');
    expect(md).toContain('Mastered nodes:');
    expect(md).toContain('Next Action');
    expect(md).toContain(computeFrontier(graph, dir, '2026-07-07').recommended_next.type);
  });

  it('opens with STATUS-FORMAT frontmatter and topic title when a topic is passed', () => {
    const dir = makeWorkspace(CANONICAL);
    const { graph } = loadGraph(dir);
    const md = statusMarkdown(graph, dir, '2026-07-07', 'Rust Basics');
    const lines = md.split('\n');
    expect(lines[0]).toBe('---');
    expect(lines[1]).toBe('title: "Rust Basics Status"');
    expect(lines[2]).toBe('type: concept');
    expect(lines[3]).toBe('---');
    expect(md).toContain('# Rust Basics Status');
  });

  it('serializes quotes and backslashes in the YAML title and rejects topic control characters', () => {
    const dir = makeWorkspace(CANONICAL);
    const { graph } = loadGraph(dir);
    const topic = 'C:\\ "Pointers"';
    const md = statusMarkdown(graph, dir, '2026-07-07', topic);
    expect(md.split('\n')[1]).toBe(`title: ${JSON.stringify(`${topic} Status`)}`);
    expect(md).toContain(`# ${topic} Status`);
    expect(() => statusMarkdown(graph, dir, '2026-07-07', 'Unsafe\nsource: injected')).toThrow(
      'topic must not contain control or newline characters',
    );
  });

  it('titleFromWorkspace turns slugged basenames into Title Case', () => {
    expect(titleFromWorkspace('/tmp/x/option-pricing')).toBe('Option Pricing');
    expect(titleFromWorkspace('/tmp/x/rust_ownership')).toBe('Rust Ownership');
  });

  it('derives the default topic from the workspace directory basename', () => {
    const base = makeTempRoot();
    const dir = join(base, 'option-pricing');
    mkdirSync(dir);
    writeFileSync(join(dir, 'TOPIC-GRAPH.md'), `# Test Graph\n\n\`\`\`yaml\n${CANONICAL}\`\`\`\n`);
    const { graph } = loadGraph(dir);
    const md = statusMarkdown(graph, dir, '2026-07-07');
    expect(md).toContain('title: "Option Pricing Status"');
    expect(md).toContain('# Option Pricing Status');
  });

  it('treats a blank explicit topic as absent', () => {
    const base = makeTempRoot();
    const dir = join(base, 'option-pricing');
    mkdirSync(dir);
    writeFileSync(join(dir, 'TOPIC-GRAPH.md'), `# Test Graph\n\n\`\`\`yaml\n${CANONICAL}\`\`\`\n`);
    const { graph } = loadGraph(dir);
    const md = statusMarkdown(graph, dir, '2026-07-07', '   ');
    expect(md).toContain('title: "Option Pricing Status"');
    expect(md).toContain('# Option Pricing Status');
  });

  it('emits complete for empty and fully mastered workspaces', () => {
    const emptyDir = makeWorkspace('nodes:\n');
    const empty = loadGraph(emptyDir).graph;
    expect(statusMarkdown(empty, emptyDir, '2026-07-07')).toContain('- Type: complete');

    const masteredDir = makeWorkspace(buildGraphYaml([
      { ...BASICS, next_due: '2026-12-01' },
    ]));
    const mastered = loadGraph(masteredDir).graph;
    expect(statusMarkdown(mastered, masteredDir, '2026-07-07')).toContain('- Type: complete');
  });

  it('emits wait plus cooling-down and next-retry state', () => {
    const dir = makeWorkspace(buildGraphYaml([{ ...BASICS, next_due: '2026-12-01' }, ADVANCED]));
    const { graph } = loadGraph(dir);
    applyResult(graph, parseResult(resultLine({ node: 'advanced', score: '3/5', date: '2026-07-10' })));
    const md = statusMarkdown(graph, dir, '2026-07-10');
    expect(md).toContain('- Cooling down: 1');
    expect(md).toContain('- Next retry: advanced on 2026-07-11');
    expect(md).toContain('- Type: wait');
    expect(md).toContain('- Target: advanced');
  });

  it('emits the template sections in order with fixture-accurate counts', () => {
    const dir = makeWorkspace(CANONICAL);
    const { graph } = loadGraph(dir);
    const md = statusMarkdown(graph, dir, '2026-07-07');
    const order = ['## Current State', '## Last Session Delta', '## Next Action', '## Commitment'];
    const positions = order.map((h) => md.indexOf(h));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(md).toContain('- Mastered nodes: 1');
    expect(md).toContain('- Claimed nodes: 0');
    expect(md).toContain('- Cooling down: 0');
    expect(md).toContain('- Next retry: none');
    expect(md).toContain('- Taught:');
    expect(md).toContain('- Learning record:');
  });
});

describe('teach-graph CLI', () => {
  it('fails closed when a command omits its required workspace', () => {
    const result = runCli(['validate']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('teach-graph <command> <workspace>');
  });

  it('wires scan with an explicit root before single-workspace loading', () => {
    const root = makeTempRoot('teach-scan-cli-');
    const dir = join(root, 'option-pricing');
    mkdirSync(dir);
    writeFileSync(join(dir, 'TOPIC-GRAPH.md'), `# Test Graph\n\n\`\`\`yaml\n${CANONICAL}\`\`\`\n`);

    const result = runCli(['scan', root, '--today', '2026-07-07']);
    expect(result.status).toBe(0);
    const out = JSON.parse(result.stdout);
    expect(out.root).toBe(root);
    expect(out.totals.workspaces).toBe(1);
    expect(out.workspaces[0].topic).toBe('Option Pricing');
  });

  it('lets bare scan --today use the HOME learning root', () => {
    const home = makeTempRoot('teach-scan-home-');
    const root = join(home, 'brain', 'learning');
    const dir = join(root, 'rust-ownership');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'TOPIC-GRAPH.md'), `# Test Graph\n\n\`\`\`yaml\n${CANONICAL}\`\`\`\n`);

    const result = runCli(['scan', '--today', '2026-07-07'], { env: { HOME: home } });
    expect(result.status).toBe(0);
    const out = JSON.parse(result.stdout);
    expect(out.root).toBe(root);
    expect(out.today).toBe('2026-07-07');
    expect(out.workspaces[0].topic).toBe('Rust Ownership');
  });

  it('emits status transitions from the result command', () => {
    const dir = makeWorkspace(CANONICAL);
    const result = runCli([
      'result',
      dir,
      issuedResultLine(dir, { node: 'advanced', score: '4/5', date: '2026-07-10' }),
      '--today',
      '2026-07-10',
    ]);
    expect(result.status).toBe(0);
    const out = JSON.parse(result.stdout);
    expect(out.ok).toBe(true);
    expect(out.mutation_scope).toEqual(['advanced']);
    expect(out.transitions).toEqual([
      { node: 'advanced', from: 'untaught', to: 'mastered' },
    ]);
    expect(out.frontier.today).toBe('2026-07-10');
  });

  it('accepts result input through stdin or a confined file without shell interpolation', () => {
    const stdinDir = makeWorkspace(CANONICAL);
    const stdinLine = issuedResultLine(stdinDir, { node: 'advanced', score: '4/5', date: '2026-07-10' });
    const stdinResult = runCli(
      ['result', stdinDir, '--stdin', '--today', '2026-07-10'],
      { input: `${stdinLine}\n` },
    );
    expect(stdinResult.status).toBe(0);
    expect(JSON.parse(stdinResult.stdout)).toMatchObject({ ok: true, applied: true, updated_node: 'advanced' });

    const fileDir = makeWorkspace(CANONICAL);
    const fileLine = issuedResultLine(fileDir, { node: 'advanced', score: '4/5', date: '2026-07-10' });
    writeFileSync(join(fileDir, 'pending-result.txt'), `${fileLine}\n`);
    const fileResult = runCli([
      'result', fileDir, '--from', 'pending-result.txt', '--today', '2026-07-10',
    ]);
    expect(fileResult.status).toBe(0);
    expect(JSON.parse(fileResult.stdout)).toMatchObject({ ok: true, applied: true, updated_node: 'advanced' });

    const linkedDir = makeWorkspace(CANONICAL);
    const linkedLine = issuedResultLine(linkedDir, { node: 'advanced', score: '4/5', date: '2026-07-10' });
    const outside = join(makeTempRoot('teach-result-outside-'), 'result.txt');
    writeFileSync(outside, linkedLine);
    symlinkSync(outside, join(linkedDir, 'pending-result.txt'));
    const linkedResult = runCli(['result', linkedDir, '--from', 'pending-result.txt']);
    expect(linkedResult.status).toBe(1);
    expect(linkedResult.stderr).toContain('symbolic links are not allowed');
  });

  it('wires --topic through the status command', () => {
    const dir = makeWorkspace(CANONICAL);
    const result = runCli(['status', dir, '--today', '2026-07-07', '--topic', 'CLI Topic']);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('title: "CLI Topic Status"');
    expect(result.stdout).toContain('# CLI Topic Status');
  });

  it('resolves a relative workspace before deriving its topic title', () => {
    const base = makeTempRoot();
    const dir = join(base, 'option-pricing');
    mkdirSync(dir);
    writeFileSync(join(dir, 'TOPIC-GRAPH.md'), `# Test Graph\n\n\`\`\`yaml\n${CANONICAL}\`\`\`\n`);
    const result = runCli(['status', '.', '--today', '2026-07-07'], { cwd: dir });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('title: "Option Pricing Status"');
  });

  it('reports an empty graph warning from validate', () => {
    const dir = makeWorkspace('nodes:\n');
    const result = runCli(['validate', dir]);
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).warnings).toEqual(['graph has zero nodes']);
  });

  it('rejects unknown, duplicate, missing-value, and extra CLI arguments by command', () => {
    const dir = makeWorkspace(CANONICAL);
    const cases: Array<{ args: string[]; message: string }> = [
      { args: ['scan', dir, 'extra-root'], message: 'unexpected scan argument' },
      { args: ['scan', '--today'], message: 'missing value for option: --today' },
      {
        args: ['status', dir, '--today', '2026-07-10', '--today', '2026-07-11'],
        message: 'duplicate option: --today',
      },
      { args: ['status', dir, '--bogus', 'value'], message: 'unknown status option: --bogus' },
      { args: ['frontier', dir, 'extra'], message: 'unexpected frontier argument: extra' },
      { args: ['validate', dir, '--today', '2026-07-10'], message: 'unknown validate option: --today' },
    ];
    for (const testCase of cases) {
      const result = runCli(testCase.args);
      expect(result.status, testCase.args.join(' ')).toBe(1);
      expect(result.stderr).toContain(testCase.message);
    }

    const line = issuedResultLine(dir);
    const graphBefore = readFileSync(join(dir, 'TOPIC-GRAPH.md'));
    const ledgerBefore = readdirSync(join(dir, 'assessment-ledger')).sort();
    const extraResult = runCli(['result', dir, line, 'extra']);
    expect(extraResult.status).toBe(1);
    expect(extraResult.stderr).toContain('unexpected result argument: extra');
    const unknownResult = runCli(['result', dir, line, '--topic', 'bad']);
    expect(unknownResult.status).toBe(1);
    expect(unknownResult.stderr).toContain('unknown result option: --topic');
    const conflictingResult = runCli(['result', dir, line, '--stdin'], { input: `${line}\n` });
    expect(conflictingResult.status).toBe(1);
    expect(conflictingResult.stderr).toContain('result accepts only one input');
    expect(readFileSync(join(dir, 'TOPIC-GRAPH.md')).equals(graphBefore)).toBe(true);
    expect(readdirSync(join(dir, 'assessment-ledger')).sort()).toEqual(ledgerBefore);
  });

  it('never writes the workspace for duplicate, topology, eligibility, or empty-field results', () => {
    const cases: Array<{ overrides?: Record<string, string | undefined>; duplicate?: string; message: string }> = [
      {
        duplicate: ' node=advanced',
        message: 'duplicate result field: node',
      },
      {
        overrides: { missed: 'basics,basics', exercised: 'basics' },
        message: 'missed contains duplicate id: basics',
      },
      {
        overrides: { missed: 'basics' },
        message: 'missed node must also appear in exercised: basics',
      },
      {
        overrides: { node: 'basics' },
        message: 'lesson target is already mastered: basics',
      },
      {
        overrides: { date: '' },
        message: 'date must be YYYY-MM-DD',
      },
      {
        overrides: { hints: '' },
        message: 'hints must be a non-negative integer',
      },
    ];

    for (const testCase of cases) {
      const dir = makeWorkspace(CANONICAL);
      const path = join(dir, 'TOPIC-GRAPH.md');
      const before = readFileSync(path, 'utf8');
      const line = issuedResultLine(dir, testCase.overrides) + (testCase.duplicate ?? '');
      const result = runCli(['result', dir, line, '--today', '2026-07-10']);
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain(testCase.message);
      expect(readFileSync(path, 'utf8')).toBe(before);
    }
  });
});

// ---- scheduler semantics (plan 003) ------------------------------------------

describe('teach-graph scheduler semantics', () => {
  // Workspace with 4 lesson artifacts -> next session number is 5 (cadence hit).
  function sessionFiveWorkspace(graphYaml: string): string {
    const dir = makeWorkspace(graphYaml);
    mkdirSync(join(dir, 'lessons'));
    for (let i = 1; i <= 4; i += 1) writeFileSync(join(dir, 'lessons', `lesson-${i}.html`), '<html></html>');
    return dir;
  }

  const OLD_MASTERED: NodeSpec = {
    id: 'node-old',
    status: 'mastered',
    requires: [],
    review_interval_days: 7,
    last_success: '2026-06-01',
    next_due: '2026-12-01',
    success_count: 1,
  };
  const NEW_MASTERED: NodeSpec = {
    id: 'node-new',
    status: 'mastered',
    requires: [],
    review_interval_days: 7,
    last_success: '2026-07-01',
    next_due: '2026-12-01',
    success_count: 1,
  };

  it('cadence quiz with zero due reviews targets mastered nodes, oldest last_success first', () => {
    // Graph order is node-new first; the expected target order proves sorting.
    const dir = sessionFiveWorkspace(buildGraphYaml([NEW_MASTERED, OLD_MASTERED]));
    const { graph } = loadGraph(dir);
    const f = computeFrontier(graph, dir, '2026-07-07');
    expect(f.session_number).toBe(5);
    expect(f.due_reviews).toEqual([]);
    expect(f.recommended_next.type).toBe('quiz');
    expect(f.recommended_next.target).toEqual(['node-old', 'node-new']);
  });

  it('cadence quiz with one due review puts the due id first and pads without duplicates', () => {
    const dueNew = { ...NEW_MASTERED, next_due: '2026-07-06' };
    const dir = sessionFiveWorkspace(buildGraphYaml([dueNew, OLD_MASTERED]));
    const { graph } = loadGraph(dir);
    const f = computeFrontier(graph, dir, '2026-07-07');
    expect(f.due_reviews).toEqual(['node-new']);
    expect(f.recommended_next.type).toBe('quiz');
    expect(f.recommended_next.target).toEqual(['node-new', 'node-old']);
  });

  it('sorts null last_success first (most decayed) when padding the quiz target', () => {
    const nullNode: NodeSpec = {
      id: 'node-null',
      status: 'mastered',
      requires: [],
      review_interval_days: 7,
      last_success: null,
      next_due: null,
      success_count: 1,
    };
    const dir = sessionFiveWorkspace(buildGraphYaml([NEW_MASTERED, nullNode, OLD_MASTERED]));
    const { graph } = loadGraph(dir);
    const f = computeFrontier(graph, dir, '2026-07-07');
    expect(f.recommended_next.type).toBe('quiz');
    expect(f.recommended_next.target).toEqual(['node-null', 'node-old', 'node-new']);
  });

  it('breaks equal last_success ties deterministically by node id', () => {
    const sameDayZ = { ...OLD_MASTERED, id: 'node-z', last_success: '2026-06-01' };
    const sameDayA = { ...OLD_MASTERED, id: 'node-a', last_success: '2026-06-01' };
    const dir = sessionFiveWorkspace(buildGraphYaml([sameDayZ, sameDayA]));
    const { graph } = loadGraph(dir);
    const f = computeFrontier(graph, dir, '2026-07-07');
    expect(f.recommended_next.type).toBe('quiz');
    expect(f.recommended_next.target).toEqual(['node-a', 'node-z']);
  });

  it('clears stalled_reason when a stalled node recovers to mastered', () => {
    const g = freshGraph();
    const advanced = find(g, 'advanced');
    applyResult(g, parseResult(resultLine({ node: 'advanced', score: '3/5', date: '2026-07-10' })));
    applyResult(g, parseResult(resultLine({ node: 'advanced', score: '2/5', date: '2026-07-12' })));
    expect(advanced.status).toBe('stalled');
    expect(advanced.stalled_reason).toBeTruthy();

    applyResult(g, parseResult(resultLine({ node: 'advanced', score: '5/5', date: '2026-07-15' })));
    expect(advanced.status).toBe('mastered');
    expect(advanced.stalled_reason).toBeNull();
    expect(serializeGraph(g)).not.toContain('stalled_reason');
  });
});

// ---- parser strictness (plan 002) --------------------------------------------

describe('teach-graph parser strictness', () => {
  // Re-indent the canonical fixture: node dashes to `dashIndent`, keys two
  // spaces deeper. Only lines in the canonical 2-space shape are transformed.
  function reindentYaml(yaml: string, dashIndent: number): string {
    const dash = ' '.repeat(dashIndent);
    const key = ' '.repeat(dashIndent + 2);
    return yaml
      .split('\n')
      .map((line) => {
        if (line.startsWith('  - ')) return `${dash}- ${line.slice(4)}`;
        if (line.startsWith('    ')) return `${key}${line.slice(4)}`;
        return line;
      })
      .join('\n');
  }

  it('parses a zero-indent graph identically to the canonical 2-space fixture', () => {
    expect(parseGraphYaml(reindentYaml(CANONICAL, 0))).toEqual(parseGraphYaml(CANONICAL));
  });

  it('parses a 4-space-dash graph identically to the canonical 2-space fixture', () => {
    expect(parseGraphYaml(reindentYaml(CANONICAL, 4))).toEqual(parseGraphYaml(CANONICAL));
  });

  it('throws on mixed dash indent between nodes', () => {
    const yaml = [
      'nodes:',
      ...nodeLines({ id: 'node-a' }),
      ...nodeLines({ id: 'node-b' }).map((l) => l.slice(2)), // dash at 0 after a dash at 2
    ].join('\n') + '\n';
    expect(() => parseGraphYaml(yaml)).toThrow('unparseable line');
  });

  it('throws on a stray unparseable line and names it', () => {
    const yaml = [
      'nodes:',
      ...nodeLines({ id: 'node-a' }),
      'banana',
      ...nodeLines({ id: 'node-b' }),
    ].join('\n') + '\n';
    expect(() => parseGraphYaml(yaml)).toThrow('banana');
  });

  it('throws when a key line sits at or above the dash indent', () => {
    const yaml = ['nodes:', '  - id: node-a', ' label: "Node A"'].join('\n') + '\n';
    expect(() => parseGraphYaml(yaml)).toThrow('unparseable line');
  });

  it('rejects a block-list item outdented from its owning key', () => {
    const valid = [
      'nodes:',
      ...nodeLines(BASICS),
      '  - id: advanced',
      '    label: "Advanced"',
      '    requires:',
      '    - basics',
      '    status: untaught',
      '    mastery_bar: "bar"',
      '    evidence: []',
      '    exercises: []',
    ].join('\n') + '\n';
    expect(find(parseGraphYaml(valid), 'advanced').requires).toEqual(['basics']);

    const outdented = valid.replace('    - basics', '   - basics');
    expect(() => parseGraphYaml(outdented)).toThrow('list item is outdented from requires');
  });

  it('accepts nodes: [] and bare nodes: as empty graphs', () => {
    expect(parseGraphYaml('nodes: []\n')).toEqual({ schema_version: LEGACY_GRAPH_SCHEMA_VERSION, nodes: [] });
    expect(parseGraphYaml('nodes:\n')).toEqual({ schema_version: LEGACY_GRAPH_SCHEMA_VERSION, nodes: [] });
  });

  it('throws when the yaml block is missing nodes: entirely', () => {
    expect(() => parseGraphYaml('')).toThrow('must start with nodes:');
    expect(() => parseGraphYaml('# only a comment\n')).toThrow('must start with nodes:');
  });

  it('throws on non-comment content before nodes:', () => {
    expect(() => parseGraphYaml('title: hello\nnodes:\n')).toThrow("unexpected content before 'nodes:'");
  });

  it('preserves commas inside quoted flow-array items across a round-trip', () => {
    const items = ['saw it once, liked it', 'second note'];
    const g1 = parseGraphYaml(buildGraphYaml([{ id: 'node-a', evidence: items }]));
    expect(find(g1, 'node-a').evidence).toEqual(items);
    const g2 = parseGraphYaml(serializeGraph(g1));
    expect(find(g2, 'node-a').evidence).toEqual(items);
  });

  it('throws on an unterminated quote in a flow array', () => {
    expect(() => scalar('["unclosed, item]')).toThrow('unterminated quote');
  });

  it('round-trips embedded single and escaped double quotes in flow arrays', () => {
    const items = ["it's fine", 'she said "hi"'];
    const g1 = parseGraphYaml(buildGraphYaml([{ id: 'node-a', evidence: items }]));
    expect(find(g1, 'node-a').evidence).toEqual(items);
    const g2 = parseGraphYaml(serializeGraph(g1));
    expect(find(g2, 'node-a').evidence).toEqual(items);
  });
});

describe('teach graph schema versions and migrations', () => {
  const LEGACY_CANONICAL = buildLegacyGraphYaml([BASICS, ADVANCED]);

  it('parses canonical v0/v1/v2 envelopes and serializes the version first', () => {
    const absent = parseGraphYaml(LEGACY_CANONICAL);
    const explicitZero = parseGraphYaml(`schema_version: 0\n${LEGACY_CANONICAL}`);
    const persistedV1 = parseGraphYaml(`schema_version: 1\n${LEGACY_CANONICAL}`);
    const current = parseGraphYaml(CANONICAL);
    expect(absent.schema_version).toBe(LEGACY_GRAPH_SCHEMA_VERSION);
    expect(explicitZero).toEqual(absent);
    expect(current.schema_version).toBe(CURRENT_GRAPH_SCHEMA_VERSION);
    expect(persistedV1.schema_version).toBe(1);
    expect(serializeGraph(absent).split('\n')[0]).toBe('schema_version: 0');
    expect(serializeGraph(current).split('\n').slice(0, 3)).toEqual([
      'schema_version: 2', 'ledger_cursor: 0', 'ledger_head_hash: null',
    ]);
  });

  it('rejects duplicate, misplaced, noncanonical, unsafe, and future versions', () => {
    expect(() => parseGraphYaml(`schema_version: 0\nschema_version: 0\n${LEGACY_CANONICAL}`)).toThrow(
      'duplicate top-level key: schema_version',
    );
    expect(() => parseGraphYaml(`nodes: []\nschema_version: 1\n`)).toThrow(
      'graph envelope keys must appear once before nodes:',
    );
    for (const token of ['true', 'null', '"1"', '1.0', '-0', '+0', '01']) {
      expect(() => parseGraphYaml(`schema_version: ${token}\nnodes: []\n`), token).toThrow(
        'must use a canonical non-negative integer token',
      );
    }
    expect(() => parseGraphYaml('schema_version: 9007199254740992\nnodes: []\n')).toThrow(
      'must be a non-negative safe integer',
    );
    const futureMessage =
      'unsupported TOPIC-GRAPH schema_version 3; this helper supports through 2; upgrade before writing';
    expect(() => parseGraphYaml('schema_version: 3\nnodes: []\n')).toThrow(futureMessage);
    expect(() => serializeGraph({ ...parseGraphYaml(CANONICAL), schema_version: 3 })).toThrow(futureMessage);
    expect(() => validateRawGraph({ nodes: [] })).toThrow('graph.schema_version: missing required key');
    for (const value of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      const runtime = { ...parseGraphYaml(CANONICAL), schema_version: value };
      expect(() => validateRawGraph(runtime), String(value)).toThrow('must be a non-negative safe integer');
      expect(() => serializeGraph(runtime), String(value)).toThrow('must be a non-negative safe integer');
    }
  });

  it('migrates adjacent versions purely and enforces the persisted-v1 barrier', () => {
    const legacy = parseGraphYaml(LEGACY_CANONICAL);
    const snapshot = structuredClone(legacy);
    const migration = migrateGraph(legacy, 1);
    expect(legacy).toEqual(snapshot);
    expect(migration.from_version).toBe(0);
    expect(migration.to_version).toBe(1);
    expect(migration.steps).toEqual(['0->1']);
    expect(migration.changed).toBe(true);
    expect(migration.graph.nodes).toEqual(legacy.nodes);
    expect(migration.graph).not.toBe(legacy);
    expect(serializeGraph(migration.graph).startsWith('schema_version: 1\nnodes:\n')).toBe(true);
    expect(() => migrateGraph(legacy)).toThrow('requires schema 1 to be persisted');
    const v1 = migration.graph;
    const v2 = migrateGraph(v1);
    expect(v2.steps).toEqual(['1->2']);
    expect(v2.graph).toMatchObject({ schema_version: 2, ledger_cursor: 0, ledger_head_hash: null });
    expect(v2.graph.nodes).toEqual(v1.nodes);

    const emptyStrings = parseGraphYaml(
      buildLegacyGraphYaml([{ id: 'empty-strings' }]).replace(
        '    failure_count: 0',
        '    failure_count: 0\n    last_result: ""\n    stalled_reason: ""',
      ),
    );
    const preserved = migrateGraph(emptyStrings, 1);
    expect(preserved.graph.nodes[0].last_result).toBe('');
    expect(preserved.graph.nodes[0].stalled_reason).toBe('');
    expect(parseGraphYaml(serializeGraph(preserved.graph)).nodes[0]).toEqual(preserved.graph.nodes[0]);
  });

  it('returns an independent current no-op and refuses downgrades or missing steps', () => {
    const current = parseGraphYaml(CANONICAL);
    const noop = migrateGraph(current);
    expect(noop).toEqual({
      graph: current,
      from_version: 2,
      to_version: 2,
      steps: [],
      changed: false,
    });
    expect(noop.graph).not.toBe(current);
    expect(noop.graph.nodes).not.toBe(current.nodes);
    expect(() => migrateGraph(current, 0)).toThrow('refusing TOPIC-GRAPH schema downgrade from 2 to 0');
    expect(() => migrateGraph(parseGraphYaml(LEGACY_CANONICAL), 1, { registry: new Map() })).toThrow(
      'missing TOPIC-GRAPH migration 0->1',
    );
  });

  it('reports legacy diagnostics while refusing result write-back byte-for-byte', () => {
    const dir = makeWorkspace(LEGACY_CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const beforeBytes = readFileSync(graphPath);
    const beforeStats = lstatSync(graphPath, { bigint: true });

    const validate = runCli(['validate', dir]);
    expect(validate.status).toBe(0);
    expect(JSON.parse(validate.stdout)).toMatchObject({
      schema_version: 0,
      current_schema_version: 2,
      migration_required: true,
    });
    const frontier = runCli(['frontier', dir, '--today', '2026-07-10']);
    expect(frontier.status).toBe(0);
    expect(JSON.parse(frontier.stdout)).toMatchObject({
      schema_version: 0,
      current_schema_version: 2,
      migration_required: true,
    });

    const result = runCli(['result', dir, resultLine(), '--today', '2026-07-10']);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('TOPIC-GRAPH schema_version 0 requires explicit migration');
    expect(result.stderr).toContain(`bun skills/teach/scripts/teach-graph.mjs migrate ${realpathSync(dir)}`);
    const afterStats = lstatSync(graphPath, { bigint: true });
    expect(readFileSync(graphPath).equals(beforeBytes)).toBe(true);
    expect(`${afterStats.dev}:${afterStats.ino}`).toBe(`${beforeStats.dev}:${beforeStats.ino}`);
    expect(mutationArtifacts(dir)).toEqual([]);
  });

  it('dry-runs, migrates atomically, applies results, and no-ops idempotently', () => {
    const dir = makeTempRoot('teach-migrate-');
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const before = `---\ntitle: Legacy\n---\n\nPreserve this prose.\n\n\`\`\`yaml\n${LEGACY_CANONICAL}\`\`\`\n\nPreserve the tail.\n`;
    writeFileSync(graphPath, before);
    const initialStats = lstatSync(graphPath, { bigint: true });

    const dryRun = runCli(['migrate', dir, '--dry-run']);
    expect(dryRun.status).toBe(0);
    expect(JSON.parse(dryRun.stdout)).toMatchObject({
      ok: true,
      dry_run: true,
      from_version: 0,
      to_version: 2,
      steps: ['0->1', '1->2'],
      stages: [
        { from_version: 0, to_version: 1, effect: null },
        { from_version: 1, to_version: 2, effect: 'legacy_baseline' },
      ],
      changed: true,
      migration_incomplete: true,
      wrote: false,
      graph_commit_state: 'not_written',
    });
    const afterDryStats = lstatSync(graphPath, { bigint: true });
    expect(readFileSync(graphPath, 'utf8')).toBe(before);
    expect(`${afterDryStats.dev}:${afterDryStats.ino}:${afterDryStats.mtimeNs}`).toBe(
      `${initialStats.dev}:${initialStats.ino}:${initialStats.mtimeNs}`,
    );

    const migrated = runCli(['migrate', dir]);
    expect(migrated.status).toBe(0);
    expect(JSON.parse(migrated.stdout)).toMatchObject({
      ok: true,
      dry_run: false,
      from_version: 0,
      to_version: 1,
      steps: ['0->1'],
      changed: true,
      migration_incomplete: true,
      wrote: true,
      graph_commit_state: 'durable',
      next_stage: 'run migrate again to persist schema v2 and its legacy baseline',
    });
    const migratedMarkdown = readFileSync(graphPath, 'utf8');
    expect(migratedMarkdown.startsWith('---\ntitle: Legacy\n---\n\nPreserve this prose.\n\n')).toBe(true);
    expect(migratedMarkdown.endsWith('\n\nPreserve the tail.\n')).toBe(true);
    expect(loadGraph(dir).graph.nodes).toEqual(parseGraphYaml(LEGACY_CANONICAL).nodes);
    expect(loadGraph(dir).graph.schema_version).toBe(1);

    const secondStage = runCli(['migrate', dir]);
    expect(secondStage.status).toBe(0);
    expect(JSON.parse(secondStage.stdout)).toMatchObject({
      ok: true,
      dry_run: false,
      from_version: 1,
      to_version: 2,
      steps: ['1->2'],
      changed: true,
      wrote: true,
      graph_commit_state: 'durable',
      effect: { kind: 'legacy_baseline', commit_state: 'durable' },
    });
    expect(loadGraph(dir).graph.schema_version).toBe(2);

    const beforeNoop = lstatSync(graphPath, { bigint: true });
    const noop = runCli(['migrate', dir]);
    expect(noop.status).toBe(0);
    expect(JSON.parse(noop.stdout)).toMatchObject({
      ok: true,
      dry_run: false,
      from_version: 2,
      to_version: 2,
      steps: [],
      changed: false,
      wrote: false,
      graph_commit_state: 'not_written',
    });
    const afterNoop = lstatSync(graphPath, { bigint: true });
    expect(`${afterNoop.dev}:${afterNoop.ino}:${afterNoop.mtimeNs}`).toBe(
      `${beforeNoop.dev}:${beforeNoop.ino}:${beforeNoop.mtimeNs}`,
    );

    const result = runCli(['result', dir, issuedResultLine(dir), '--today', '2026-07-10']);
    expect(result.status).toBe(0);
    const resultJson = JSON.parse(result.stdout);
    expect(resultJson.mutation_scope).toEqual(['advanced']);
    expect(resultJson.transitions).toEqual([{ node: 'advanced', from: 'untaught', to: 'mastered' }]);
  });

  it('returns a visible successful migration when post-rename durability is uncertain', () => {
    const dir = makeWorkspace(LEGACY_CANONICAL);
    const output = migrateWorkspace(dir, {
      transactionOptions: {
        fsyncDirectory: (fd: number, phase: string) => {
          if (phase === 'post_rename') throw new Error('migration post-rename fsync fault');
          fsyncSync(fd);
        },
      },
    });
    expect(output).toMatchObject({
      ok: true,
      dry_run: false,
      from_version: 0,
      to_version: 1,
      changed: true,
      wrote: true,
      graph_commit_state: 'visible_durability_uncertain',
    });
    expect(output.graph_durability_warning).toContain('already visible');
    expect(output.graph_durability_warning).toContain('do not replay');
    expect(loadGraph(dir).graph.schema_version).toBe(1);
  });

  it('propagates a durable lock-cleanup warning after visible migration', () => {
    const dir = makeWorkspace(LEGACY_CANONICAL);
    const output = migrateWorkspace(dir, {
      transactionOptions: {
        unlinkOwnedLock: () => { throw new Error('migration lock cleanup fault'); },
      },
    });
    expect(output).toMatchObject({
      wrote: true,
      graph_commit_state: 'durable',
    });
    expect(output.warnings?.join(' ')).toContain('migration lock cleanup fault');
    expect(loadGraph(dir).graph.schema_version).toBe(1);
    const lockPath = join(dir, '.teach-graph.lock');
    expect(lstatSync(lockPath).isFile()).toBe(true);
    unlinkSync(lockPath);
  });

  it('passes through stale locks and preserves legacy bytes and lock identity', () => {
    const dir = makeWorkspace(LEGACY_CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const lockPath = join(dir, '.teach-graph.lock');
    writeFileSync(lockPath, JSON.stringify(lockRecord(dir, { pid: 2_147_483_647 })));
    const graphBytes = readFileSync(graphPath);
    const lockBytes = readFileSync(lockPath);
    const lockStats = lstatSync(lockPath, { bigint: true });
    const stale = runCli(['migrate', dir]);
    expect(stale.status).not.toBe(0);
    expect(stale.stderr).toContain('TEACH_LOCK_STALE');
    expect(stale.stderr).toContain(lockPath);
    const afterLock = lstatSync(lockPath, { bigint: true });
    expect(readFileSync(graphPath).equals(graphBytes)).toBe(true);
    expect(readFileSync(lockPath).equals(lockBytes)).toBe(true);
    expect(`${afterLock.dev}:${afterLock.ino}`).toBe(`${lockStats.dev}:${lockStats.ino}`);
    unlinkSync(lockPath);
  });

  it('keeps legacy bytes on a pre-rename fault and succeeds on retry', () => {
    const dir = makeWorkspace(LEGACY_CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const before = readFileSync(graphPath);
    expect(() => migrateWorkspace(dir, {
      transactionOptions: { beforeRename: () => { throw new Error('migration before rename fault'); } },
    })).toThrow('migration before rename fault');
    expect(readFileSync(graphPath).equals(before)).toBe(true);
    expect(mutationArtifacts(dir)).toEqual([]);
    expect(migrateWorkspace(dir)).toMatchObject({ wrote: true, graph_commit_state: 'durable' });
    expect(loadGraph(dir).graph.schema_version).toBe(1);
  });

  it('rejects every migrate argument except one bare --dry-run', () => {
    const dir = makeWorkspace(LEGACY_CANONICAL);
    const before = readFileSync(join(dir, 'TOPIC-GRAPH.md'));
    for (const args of [
      ['--dry-run', '--dry-run'],
      ['--dry-run=true'],
      ['--dry-run', 'value'],
      ['--today', '2026-07-10'],
      ['--topic', 'Name'],
      ['--unknown'],
    ]) {
      const result = runCli(['migrate', dir, ...args]);
      expect(result.status, args.join(' ')).not.toBe(0);
      expect(readFileSync(join(dir, 'TOPIC-GRAPH.md')).equals(before)).toBe(true);
    }
  });

  it('isolates a future workspace while scanning mixed v0/v2 state', () => {
    const root = makeTempRoot('teach-mixed-scan-');
    const add = (name: string, yaml: string) => {
      const dir = join(root, name);
      mkdirSync(dir);
      writeFileSync(join(dir, 'TOPIC-GRAPH.md'), `# Graph\n\n\`\`\`yaml\n${yaml}\`\`\`\n`);
    };
    add('legacy-topic', buildLegacyGraphYaml([{ id: 'legacy-node' }]));
    add('current-topic', buildGraphYaml([{ id: 'current-node' }]));
    add('future-topic', 'schema_version: 3\nnodes: []\n');

    const scan = scanWorkspaces(root, '2026-07-10');
    expect(scan.totals).toEqual({ workspaces: 2, due_reviews: 0, stalled: 0, migration_required: 1 });
    expect(scan.workspaces.map((entry: any) => ({
      workspace: entry.workspace,
      schema_version: entry.schema_version,
      migration_required: entry.migration_required,
    })).sort((a: any, b: any) => a.workspace.localeCompare(b.workspace))).toEqual([
      { workspace: 'current-topic', schema_version: 2, migration_required: false },
      { workspace: 'legacy-topic', schema_version: 0, migration_required: true },
    ]);
    expect(scan.errors).toHaveLength(1);
    expect(scan.errors[0].workspace).toBe('future-topic');
    expect(scan.errors[0].message).toContain('upgrade before writing');
  });
});

describe('teach workspace write safety', () => {
  it('accepts an explicit cloned graph candidate and supports no-write outcomes', () => {
    const dir = makeWorkspace(CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const cloned = withWorkspaceMutation(dir, (loaded: any) => {
      const graph = structuredClone(loaded.graph);
      applyResult(graph, parseResult(resultLine()));
      return { value: 'cloned', write: true, graph };
    });
    expect(cloned).toEqual({ value: 'cloned', commit_state: 'durable' });

    const beforeBytes = readFileSync(graphPath);
    const beforeStats = lstatSync(graphPath, { bigint: true });
    const skipped = withWorkspaceMutation(dir, (loaded: any) => ({
      value: loaded.graph.nodes.length,
      write: false,
    }));
    const afterStats = lstatSync(graphPath, { bigint: true });
    expect(skipped).toEqual({ value: 2, commit_state: 'not_written' });
    expect(readFileSync(graphPath).equals(beforeBytes)).toBe(true);
    expect(`${afterStats.dev}:${afterStats.ino}`).toBe(`${beforeStats.dev}:${beforeStats.ino}`);
    expect(mutationArtifacts(dir)).toEqual([]);
  });

  it('atomically preserves surrounding prose and mode without lock/temp residue', () => {
    const dir = makeTempRoot('teach-safe-');
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const before = `---\ntitle: Safety\n---\n\nPreserve π exactly.\n\n\`\`\`yaml\n${CANONICAL}\`\`\`\n\nTrailing prose.\n`;
    writeFileSync(graphPath, before);
    chmodSync(graphPath, 0o640);

    const result = mutateWithResult(dir);
    const after = readFileSync(graphPath, 'utf8');
    expect(result.commit_state).toBe('durable');
    expect(after.startsWith('---\ntitle: Safety\n---\n\nPreserve π exactly.\n\n')).toBe(true);
    expect(after.endsWith('\n\nTrailing prose.\n')).toBe(true);
    expect(lstatSync(graphPath).mode & 0o777).toBe(0o640);
    expect(mutationArtifacts(dir)).toEqual([]);
  });

  it('refuses invalid UTF-8 bytes without rewriting the graph', () => {
    const dir = makeTempRoot('teach-utf8-');
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const bytes = Buffer.concat([
      Buffer.from(`# Invalid byte: `),
      Buffer.from([0xff]),
      Buffer.from(`\n\n\`\`\`yaml\n${CANONICAL}\`\`\`\n`),
    ]);
    writeFileSync(graphPath, bytes);
    expect(() => loadGraph(dir)).toThrow('TEACH_PATH_REJECTED');
    expect(readFileSync(graphPath).equals(bytes)).toBe(true);
    expect(mutationArtifacts(dir)).toEqual([]);
  });

  it('allows a symlinked workspace argument while updating its canonical graph', () => {
    const real = makeWorkspace(CANONICAL);
    const aliasRoot = makeTempRoot('teach-alias-');
    const alias = join(aliasRoot, 'workspace');
    symlinkSync(real, alias, 'dir');
    const result = mutateWithResult(alias);
    expect(result.commit_state).toBe('durable');
    expect(find(loadGraph(real).graph, 'advanced').status).toBe('mastered');
    expect(mutationArtifacts(real)).toEqual([]);
  });

  it('rejects a symlinked graph for direct and CLI reads without touching its target', () => {
    const outside = makeTempRoot('teach-outside-');
    const sentinel = join(outside, 'sentinel.md');
    const sentinelBytes = `# Outside\n\n\`\`\`yaml\n${CANONICAL}\`\`\`\n`;
    writeFileSync(sentinel, sentinelBytes);
    const dir = makeTempRoot('teach-graph-link-');
    symlinkSync(sentinel, join(dir, 'TOPIC-GRAPH.md'));

    expect(() => loadGraph(dir)).toThrow('TEACH_PATH_REJECTED');
    const cli = runCli(['result', dir, resultLine(), '--today', '2026-07-10']);
    expect(cli.status).not.toBe(0);
    expect(cli.stderr).toContain('TEACH_PATH_REJECTED');
    expect(readFileSync(sentinel, 'utf8')).toBe(sentinelBytes);
    expect(lstatSync(join(dir, 'TOPIC-GRAPH.md')).isSymbolicLink()).toBe(true);
  });

  it('rejects a symlinked lock without removing or modifying either object', () => {
    const dir = makeWorkspace(CANONICAL);
    const outside = makeTempRoot('teach-lock-outside-');
    const sentinel = join(outside, 'lock-sentinel');
    writeFileSync(sentinel, 'outside-lock');
    const lockPath = join(dir, '.teach-graph.lock');
    symlinkSync(sentinel, lockPath);

    expect(() => mutateWithResult(dir, resultLine(), { waitTimeoutMs: 0 })).toThrow();
    expect(lstatSync(lockPath).isSymbolicLink()).toBe(true);
    expect(readFileSync(sentinel, 'utf8')).toBe('outside-lock');
    expect(find(loadGraph(dir).graph, 'advanced').status).toBe('untaught');
  });

  it('refuses a deterministic temporary-path symlink collision', () => {
    const dir = makeWorkspace(CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const before = readFileSync(graphPath);
    const outside = makeTempRoot('teach-temp-outside-');
    const sentinel = join(outside, 'sentinel');
    writeFileSync(sentinel, 'outside-temp');
    const token = 'collisiontoken';
    const tempPath = join(dir, `.TOPIC-GRAPH.md.tmp.${process.pid}.${token}`);
    symlinkSync(sentinel, tempPath);

    expect(() => mutateWithResult(dir, resultLine(), { randomToken: () => token })).toThrow('TEACH_PATH_REJECTED');
    expect(readFileSync(graphPath).equals(before)).toBe(true);
    expect(readFileSync(sentinel, 'utf8')).toBe('outside-temp');
    expect(lstatSync(tempPath).isSymbolicLink()).toBe(true);
    expect(readdirSync(dir).filter((name) => name === '.teach-graph.lock')).toEqual([]);
  });

  it('keeps exact old bytes on a pre-rename fault and permits the next mutation', () => {
    const dir = makeWorkspace(CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    chmodSync(graphPath, 0o640);
    const before = readFileSync(graphPath);
    expect(() => mutateWithResult(dir, resultLine(), {
      beforeRename: () => { throw new Error('forced before rename'); },
    })).toThrow('forced before rename');
    expect(readFileSync(graphPath).equals(before)).toBe(true);
    expect(lstatSync(graphPath).mode & 0o777).toBe(0o640);
    expect(mutationArtifacts(dir)).toEqual([]);

    expect(mutateWithResult(dir).commit_state).toBe('durable');
    expect(mutationArtifacts(dir)).toEqual([]);
  });

  it('detects an out-of-band graph edit before rename and preserves it', () => {
    const dir = makeWorkspace(CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const edited = `${readFileSync(graphPath, 'utf8')}\nOUT-OF-BAND\n`;
    expect(() => mutateWithResult(dir, resultLine(), {
      beforeRename: () => writeFileSync(graphPath, edited),
    })).toThrow('TEACH_GRAPH_CHANGED');
    expect(readFileSync(graphPath, 'utf8')).toBe(edited);
    expect(mutationArtifacts(dir)).toEqual([]);
  });

  it('detects a concurrent chmod before rename', () => {
    const dir = makeWorkspace(CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    chmodSync(graphPath, 0o640);
    const before = readFileSync(graphPath);
    expect(() => mutateWithResult(dir, resultLine(), {
      beforeRename: () => chmodSync(graphPath, 0o600),
    })).toThrow('TEACH_GRAPH_CHANGED');
    expect(readFileSync(graphPath).equals(before)).toBe(true);
    expect(lstatSync(graphPath).mode & 0o777).toBe(0o600);
    expect(mutationArtifacts(dir)).toEqual([]);
  });

  it('detects canonical workspace path replacement and does not publish', () => {
    const dir = makeWorkspace(CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const before = readFileSync(graphPath);
    const moved = `${dir}-moved`;
    try {
      expect(() => mutateWithResult(dir, resultLine(), {
        beforeRename: () => {
          renameSync(dir, moved);
          symlinkSync(moved, dir, 'dir');
        },
      })).toThrow('TEACH_GRAPH_CHANGED');
      expect(readFileSync(join(moved, 'TOPIC-GRAPH.md')).equals(before)).toBe(true);
      expect(mutationArtifacts(moved)).toEqual([]);
    } finally {
      if (lstatSync(dir).isSymbolicLink()) unlinkSync(dir);
      renameSync(moved, dir);
    }
  });

  it('rejects an invalid candidate before creating a temporary graph', () => {
    const dir = makeWorkspace(CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const before = readFileSync(graphPath);
    expect(() => withWorkspaceMutation(dir, (loaded: any) => {
      const graph = structuredClone(loaded.graph);
      graph.nodes[0].id = 'NOT-KEBAB';
      return { value: null, write: true, graph };
    })).toThrow('id must be lowercase kebab-case');
    expect(readFileSync(graphPath).equals(before)).toBe(true);
    expect(mutationArtifacts(dir)).toEqual([]);
  });

  it('fails before commit when directory fsync preflight fails', () => {
    const dir = makeWorkspace(CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const before = readFileSync(graphPath);
    expect(() => mutateWithResult(dir, resultLine(), {
      fsyncDirectory: (_fd: number, phase: string) => {
        if (phase === 'preflight') throw new Error('preflight unavailable');
      },
    })).toThrow('preflight unavailable');
    expect(readFileSync(graphPath).equals(before)).toBe(true);
    expect(mutationArtifacts(dir)).toEqual([]);
  });

  it('never steals live, foreign, stale, corrupt, or symlinked existing locks', () => {
    const cases = [
      { name: 'live local past ttl', overrides: { refreshed_at_ms: 1, ttl_ms: 1 }, code: 'TEACH_LOCK_BUSY', opts: {} },
      { name: 'foreign past ttl', overrides: { hostname: 'foreign.example', pid: 999_999, refreshed_at_ms: 1, ttl_ms: 1 }, code: 'TEACH_LOCK_BUSY', opts: { isPidAlive: () => false } },
      { name: 'dead local', overrides: { pid: 999_999 }, code: 'TEACH_LOCK_STALE', opts: { isPidAlive: () => false } },
    ];
    for (const testCase of cases) {
      const dir = makeWorkspace(CANONICAL);
      const lockPath = join(dir, '.teach-graph.lock');
      const record = lockRecord(dir, testCase.overrides);
      writeFileSync(lockPath, JSON.stringify(record));
      const beforeBytes = readFileSync(lockPath);
      const beforeStats = lstatSync(lockPath, { bigint: true });
      expect(() => mutateWithResult(dir, resultLine(), { waitTimeoutMs: 0, ...testCase.opts })).toThrow(testCase.code);
      const afterStats = lstatSync(lockPath, { bigint: true });
      expect(`${afterStats.dev}:${afterStats.ino}`).toBe(`${beforeStats.dev}:${beforeStats.ino}`);
      expect(readFileSync(lockPath).equals(beforeBytes)).toBe(true);
      unlinkSync(lockPath);
    }

    const corruptDir = makeWorkspace(CANONICAL);
    const corruptPath = join(corruptDir, '.teach-graph.lock');
    writeFileSync(corruptPath, '{not json');
    const corruptBytes = readFileSync(corruptPath);
    expect(() => mutateWithResult(corruptDir, resultLine(), { waitTimeoutMs: 0 })).toThrow('TEACH_LOCK_INVALID');
    expect(readFileSync(corruptPath).equals(corruptBytes)).toBe(true);
    unlinkSync(corruptPath);

    const cliDir = makeWorkspace(CANONICAL);
    const cliLock = join(cliDir, '.teach-graph.lock');
    writeFileSync(cliLock, JSON.stringify(lockRecord(cliDir, { pid: 2_147_483_647 })));
    const cli = runCli(['result', cliDir, resultLine(), '--today', '2026-07-10']);
    expect(cli.status).not.toBe(0);
    expect(cli.stderr).toContain('TEACH_LOCK_STALE');
    expect(cli.stderr).toContain(cliLock);
    expect(lstatSync(cliLock).isFile()).toBe(true);
    unlinkSync(cliLock);
  });
});

describe('teach workspace concurrency', () => {
  it('serializes two processes and preserves both result updates', async () => {
    const dir = makeWorkspace(CANONICAL);
    const first = resultLine({ node: 'advanced', score: '5/5', mode: 'lesson', date: '2026-07-10' });
    const holder = spawnCode(holderCode(dir, first, 150));
    await holder.waitForOutput('READY');

    const second = mutateWithResult(
      dir,
      resultLine({ node: 'advanced', score: '5/5', mode: 'review', date: '2026-07-11' }),
    );
    const holderResult = await holder.done;
    expect(holderResult.status).toBe(0);
    expect(second.commit_state).toBe('durable');
    const advanced = find(loadGraph(dir).graph, 'advanced');
    expect(advanced.success_count).toBe(2);
    expect(advanced.evidence.filter((entry: string) => entry.startsWith('result:'))).toHaveLength(2);
    expect(mutationArtifacts(dir)).toEqual([]);
  });

  it('returns bounded TEACH_LOCK_BUSY without changing the graph', async () => {
    const dir = makeWorkspace(CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const before = readFileSync(graphPath);
    const holder = spawnCode(holderCode(dir, resultLine(), 250));
    await holder.waitForOutput('READY');
    const contenderCode = `
      import { withWorkspaceMutation } from ${JSON.stringify(SCRIPT_URL)};
      withWorkspaceMutation(${JSON.stringify(dir)}, () => { throw new Error('mutator must not run'); }, { waitTimeoutMs: 40 });
    `;
    const contender = spawnSync(process.execPath, ['-e', contenderCode], { encoding: 'utf8' });
    expect(contender.status).not.toBe(0);
    expect(contender.stderr).toContain('TEACH_LOCK_BUSY');
    expect(readFileSync(graphPath).equals(before)).toBe(true);
    expect((await holder.done).status).toBe(0);
    expect(find(loadGraph(dir).graph, 'advanced').success_count).toBe(1);
    expect(mutationArtifacts(dir)).toEqual([]);
  });

  it('reports a crashed holder as stale without automatic recovery', async () => {
    const dir = makeWorkspace(CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const beforeGraph = readFileSync(graphPath);
    const holder = spawnCode(holderCode(dir, resultLine(), 10_000));
    await holder.waitForOutput('READY');
    const lockPath = join(dir, '.teach-graph.lock');
    const beforeLock = readFileSync(lockPath);
    const beforeStats = lstatSync(lockPath, { bigint: true });
    holder.child.kill('SIGKILL');
    await holder.done;

    const observerCode = `
      import { withWorkspaceMutation } from ${JSON.stringify(SCRIPT_URL)};
      withWorkspaceMutation(${JSON.stringify(dir)}, () => ({ value: null, write: false }), { waitTimeoutMs: 0 });
    `;
    const observerA = spawnCode(observerCode);
    const observerB = spawnCode(observerCode);
    const [a, b] = await Promise.all([observerA.done, observerB.done]);
    expect(a.status).not.toBe(0);
    expect(b.status).not.toBe(0);
    expect(a.stderr).toContain('TEACH_LOCK_STALE');
    expect(b.stderr).toContain('TEACH_LOCK_STALE');
    expect(a.stderr).toContain(lockPath);
    const afterStats = lstatSync(lockPath, { bigint: true });
    expect(`${afterStats.dev}:${afterStats.ino}`).toBe(`${beforeStats.dev}:${beforeStats.ino}`);
    expect(readFileSync(lockPath).equals(beforeLock)).toBe(true);
    expect(readFileSync(graphPath).equals(beforeGraph)).toBe(true);

    unlinkSync(lockPath); // explicit operator action in this isolated scratch workspace
    expect(mutateWithResult(dir).commit_state).toBe('durable');
    expect(mutationArtifacts(dir)).toEqual([]);
  });

  it('preserves a replacement lock and forbids graph publication after ownership loss', () => {
    const dir = makeWorkspace(CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const beforeGraph = readFileSync(graphPath);
    const lockPath = join(dir, '.teach-graph.lock');
    const replacement = lockRecord(dir, { owner_token: 'replacement-owner-token' });
    expect(() => mutateWithResult(dir, resultLine(), {
      beforeRename: () => {
        unlinkSync(lockPath);
        writeFileSync(lockPath, JSON.stringify(replacement));
      },
    })).toThrow('TEACH_LOCK_LOST');
    expect(readFileSync(graphPath).equals(beforeGraph)).toBe(true);
    expect(JSON.parse(readFileSync(lockPath, 'utf8')).owner_token).toBe('replacement-owner-token');
    expect(readdirSync(dir).filter((name) => name.startsWith('.TOPIC-GRAPH.md.tmp.'))).toEqual([]);
    unlinkSync(lockPath);
  });

  it('does not steal a live local holder after TTL expiry', async () => {
    const dir = makeWorkspace(CANONICAL);
    const holder = spawnCode(holderCode(dir, resultLine(), 150, { ttlMs: 1 }));
    await holder.waitForOutput('READY');
    waitSync(20);
    expect(() => mutateWithResult(dir, resultLine(), { waitTimeoutMs: 0, ttlMs: 1 })).toThrow('TEACH_LOCK_BUSY');
    expect((await holder.done).status).toBe(0);
    expect(find(loadGraph(dir).graph, 'advanced').success_count).toBe(1);
    expect(mutationArtifacts(dir)).toEqual([]);
  });

  it('reports post-rename directory-fsync failure as visible and non-retryable', () => {
    const dir = makeWorkspace(CANONICAL);
    const result = mutateWithResult(dir, resultLine(), {
      fsyncDirectory: (fd: number, phase: string) => {
        if (phase === 'post_rename') throw new Error('post rename fsync fault');
        fsyncSync(fd);
      },
    });
    expect(result.commit_state).toBe('visible_durability_uncertain');
    expect(result.durability_warning).toContain('already visible');
    expect(result.durability_warning).toContain('do not replay');
    expect(find(loadGraph(dir).graph, 'advanced').success_count).toBe(1);
    expect(mutationArtifacts(dir)).toEqual([]);
  });

  it('still directory-fsyncs after a post-rename temp close failure', () => {
    const dir = makeWorkspace(CANONICAL);
    const phases: string[] = [];
    const result = mutateWithResult(dir, resultLine(), {
      closeFile: (fd: number, phase: string) => {
        if (phase === 'temp_after_rename') throw new Error('temp close fault');
        closeSync(fd);
      },
      fsyncDirectory: (fd: number, phase: string) => {
        phases.push(phase);
        fsyncSync(fd);
      },
    });
    expect(phases).toEqual(['preflight', 'post_rename']);
    expect(result.commit_state).toBe('visible_durability_uncertain');
    expect(result.durability_warning).toContain('temp close fault');
    expect(find(loadGraph(dir).graph, 'advanced').success_count).toBe(1);
    expect(mutationArtifacts(dir)).toEqual([]);
  });

  it('surfaces owned-lock release failure as a durable cleanup warning', () => {
    const dir = makeWorkspace(CANONICAL);
    const phases: string[] = [];
    const result = mutateWithResult(dir, resultLine(), {
      fsyncDirectory: (fd: number, phase: string) => {
        phases.push(phase);
        fsyncSync(fd);
      },
      unlinkOwnedLock: () => { throw new Error('lock unlink fault'); },
    });
    expect(phases).toEqual(['preflight', 'post_rename']);
    expect(result.commit_state).toBe('durable');
    expect(result.warnings?.join(' ')).toContain('lock unlink fault');
    expect(find(loadGraph(dir).graph, 'advanced').success_count).toBe(1);
    expect(lstatSync(join(dir, '.teach-graph.lock')).isFile()).toBe(true);
    expect(readdirSync(dir).filter((name) => name.startsWith('.TOPIC-GRAPH.md.tmp.'))).toEqual([]);
    unlinkSync(join(dir, '.teach-graph.lock'));
  });
});

describe('teach immutable assessment ledger', () => {
  it('canonicalizes JSON and semantic graph state without ambiguous values', () => {
    expect(canonicalJson({ b: 2, a: { d: 4, c: 3 } })).toBe('{"a":{"c":3,"d":4},"b":2}');
    expect(canonicalJson({ a: 1, b: 2 })).toBe(canonicalJson({ b: 2, a: 1 }));
    expect(() => canonicalJson([, 'x'])).toThrow('sparse arrays');
    const hidden = ['x'] as any;
    Object.defineProperty(hidden, 'hidden', { value: 'secret', enumerable: false });
    expect(() => canonicalJson(hidden)).toThrow('extra array properties');
    const symbolled = ['x'] as any;
    symbolled[Symbol('hidden')] = 'secret';
    expect(() => canonicalJson(symbolled)).toThrow('extra array properties');
    expect(() => canonicalJson({ bad: undefined })).toThrow('undefined');
    expect(() => canonicalJson({ bad: Number.NaN })).toThrow('non-finite');

    const normalized = parseGraphYaml(`schema_version: 1\n${buildLegacyGraphYaml([{ id: 'node' }])}`);
    const { last_success, next_due, review_interval_days, success_count, failure_count, last_result, stalled_reason, ...rawNode } = normalized.nodes[0];
    const raw = { schema_version: 1, nodes: [rawNode] };
    expect(semanticGraphHash(raw)).toBe(semanticGraphHash(normalized));
  });

  it('pins the lexical v2 graph envelope and result identity fields', () => {
    const digits = '1'.repeat(64);
    const graph = parseGraphYaml(`schema_version: 2\nledger_cursor: 1\nledger_head_hash: ${digits}\nnodes: []\n`);
    expect(graph.ledger_head_hash).toBe(digits);
    expect(parseGraphYaml(`schema_version: 2\nledger_cursor: 1\nledger_head_hash: "${digits}"\nnodes: []\n`).ledger_head_hash).toBe(digits);
    expect(() => parseGraphYaml('schema_version: 2\nledger_cursor: 0\nledger_head_hash: ~\nnodes: []\n')).toThrow(
      'must be null or a 64-character lower-case SHA-256',
    );
    expect(() => parseGraphYaml(`schema_version: 2\nledger_head_hash: "${digits}"\nledger_cursor: 1\nnodes: []\n`)).toThrow(
      'graph envelope order',
    );

    expect(() => parseResult(resultLine({ attempt_id: undefined }))).toThrow('issue identity before the attempt');
    expect(() => parseResult(resultLine({ provenance: undefined }))).toThrow('issue identity before the attempt');
    expect(() => parseResult(resultLine({ attempt_id: '11111111-1111-1111-8111-111111111111' }))).toThrow('UUID v4');
    expect(() => parseResult(resultLine({ score: '9007199254740993/9007199254740993' }))).toThrow('score values are invalid');
    expect(() => parseResult(resultLine({ hints: '9007199254740993' }))).toThrow('non-negative integer');
    expect(() => parseResult(resultLine({ provenance: `lessons/a\u0085b.html` }))).toThrow('normalized workspace-relative path');
    expect(peekAttemptId(resultLine())).toBe('11111111-1111-4111-8111-111111111111');
    expect(peekAttemptId(`${resultLine()} attempt_id=22222222-2222-4222-8222-222222222222`)).toBeNull();
  });

  it('appends audited topology after an assessment and preserves old and new assessment history', () => {
    const dir = makeWorkspace(CANONICAL);
    const firstLine = issuedResultLine(dir, { node: 'advanced', date: '2026-07-10' });
    const first = applyResultTransaction(dir, firstLine, {
      wallClockDate: '2026-07-10',
      recordedAt: new Date('2026-07-10T12:00:00.000Z'),
    });
    expect(first).toMatchObject({ ok: true, sequence: 1, applied: true });
    const graphBefore = loadGraph(dir).graph;
    const nodesBefore = canonicalJson(graphBefore.nodes);
    const source = writeExpansion(dir, [EXPERT]);

    const expanded = expandTopology(dir, source, {
      recordedAt: new Date('2026-07-10T12:05:00.000Z'),
    });
    expect(expanded).toMatchObject({
      ok: true,
      expanded: true,
      source_applied: true,
      sequence: 2,
      nodes_added: ['expert'],
      effect: { kind: 'graph_change_record', commit_state: 'durable' },
    });

    const graphAfter = loadGraph(dir).graph;
    expect(canonicalJson(graphAfter.nodes.slice(0, graphBefore.nodes.length))).toBe(nodesBefore);
    expect(graphAfter.nodes.at(-1)?.id).toBe('expert');
    const topologyName = '000000000002-topology-append.json';
    const topologyPath = join(dir, 'assessment-ledger', topologyName);
    const topology = JSON.parse(readFileSync(topologyPath, 'utf8'));
    validateTopologyAppendRecord(topology, { filename: topologyName });
    expect(topology).toMatchObject({
      ledger_schema: 'teach.graph-change.v1',
      kind: 'topology_append',
      sequence: 2,
      previous_hash: first.record_hash,
      nodes_added: [{ id: 'expert' }],
    });
    const topologyStats = lstatSync(topologyPath, { bigint: true });
    expect(topologyStats.nlink).toBe(1n);
    expect(Number(topologyStats.mode & 0o222n)).toBe(0);
    expect(verifyLedger(dir)).toMatchObject({
      record_count: 2,
      assessment_count: 1,
      topology_append_count: 1,
      cursor: 2,
      pending_sequence: null,
    });

    const expertLine = issuedResultLine(dir, { node: 'expert', date: '2026-07-11' });
    const expert = applyResultTransaction(dir, expertLine, { wallClockDate: '2026-07-11' });
    expect(expert).toMatchObject({ ok: true, applied: true, sequence: 3, updated_node: 'expert' });
    expect(applyResultTransaction(dir, firstLine, { wallClockDate: '2026-07-11' })).toMatchObject({
      ok: true,
      replayed: true,
      sequence: 1,
    });
    expect(verifyLedger(dir)).toMatchObject({ record_count: 3, assessment_count: 2, topology_append_count: 1, cursor: 3 });
  });

  it('keeps reservations issued before a topology append valid against their historical prefix', () => {
    const dir = makeWorkspace(CANONICAL);
    const issued = issueAttempt(dir, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' }, {
      recordedAt: new Date('2026-07-10T12:00:00.000Z'),
    });
    expect(issued).toMatchObject({ ok: true, attempt_ready: true });
    const source = writeExpansion(dir, [EXPERT]);
    expect(expandTopology(dir, source)).toMatchObject({ ok: true, sequence: 1, expanded: true });
    const line = resultLine({ attempt_id: issued.attempt_id, node: 'advanced', date: '2026-07-10' });
    expect(applyResultTransaction(dir, line, { wallClockDate: '2026-07-10' })).toMatchObject({
      ok: true,
      applied: true,
      sequence: 2,
    });
    expect(verifyLedger(dir)).toMatchObject({ record_count: 2, assessment_count: 1, topology_append_count: 1 });
  });

  it('rejects an unaudited post-ledger append instead of invalidating old records silently', () => {
    const dir = makeWorkspace(CANONICAL);
    const line = issuedResultLine(dir);
    applyResultTransaction(dir, line, { wallClockDate: '2026-07-10' });
    const expert = parseGraphYaml(buildLegacyGraphYaml([EXPERT])).nodes[0];
    withWorkspaceMutation(dir, (loaded: any) => ({
      value: null,
      write: true,
      graph: { ...loaded.graph, nodes: [...loaded.graph.nodes, expert] },
    }));
    expect(() => verifyLedger(dir)).toThrow('after-state hash does not match projected graph history');
  });

  it('recovers an exact pending topology append idempotently and defers a different source', () => {
    const exactDir = makeWorkspace(CANONICAL);
    const exactSource = writeExpansion(exactDir, [EXPERT]);
    const pending = expandTopology(exactDir, exactSource, {
      publisherOptions: { hooks: { after_effect: () => { throw new Error('stop after durable topology record'); } } },
    });
    expect(pending).toMatchObject({
      ok: false,
      expanded: false,
      projection_pending: true,
      graph_commit_state: 'not_written',
      effect: { kind: 'graph_change_record', commit_state: 'durable' },
    });
    expect(expandTopology(exactDir, exactSource, { dryRun: true })).toMatchObject({
      ok: false,
      recovery_required: true,
      pending_kind: 'topology_append',
      projection_pending: true,
      source_matches_pending: true,
    });
    expect(loadGraph(exactDir).graph.nodes.some((node: any) => node.id === 'expert')).toBe(false);
    const recovered = expandTopology(exactDir, exactSource);
    expect(recovered).toMatchObject({
      ok: true,
      recovered: true,
      recovery_only: true,
      expanded: true,
      source_applied: true,
      retry_required: false,
      sequence: 1,
    });
    expect(verifyLedger(exactDir)).toMatchObject({ record_count: 1, cursor: 1, pending_sequence: null });

    const differentDir = makeWorkspace(CANONICAL);
    const firstSource = writeExpansion(differentDir, [EXPERT], 'expert.yaml');
    expandTopology(differentDir, firstSource, {
      publisherOptions: { hooks: { after_effect: () => { throw new Error('stop after durable topology record'); } } },
    });
    const bonus: NodeSpec = { id: 'bonus', requires: ['advanced'] };
    const differentSource = writeExpansion(differentDir, [bonus], 'bonus.yaml');
    const recoveryOnly = expandTopology(differentDir, differentSource);
    expect(recoveryOnly).toMatchObject({
      ok: true,
      recovered: true,
      recovery_only: true,
      expanded: false,
      source_applied: false,
      retry_required: true,
      sequence: 1,
    });
    expect(loadGraph(differentDir).graph.nodes.map((node: any) => node.id)).toEqual(['basics', 'advanced', 'expert']);
    expect(expandTopology(differentDir, differentSource)).toMatchObject({ ok: true, expanded: true, sequence: 2 });
    expect(loadGraph(differentDir).graph.nodes.map((node: any) => node.id)).toEqual(['basics', 'advanced', 'expert', 'bonus']);
  });

  it('routes pending projections only through the command that owns their record kind', () => {
    const topologyDir = makeWorkspace(CANONICAL);
    const topologySource = writeExpansion(topologyDir, [EXPERT]);
    expandTopology(topologyDir, topologySource, {
      publisherOptions: { hooks: { after_effect: () => { throw new Error('leave topology pending'); } } },
    });
    const topologyBefore = readFileSync(join(topologyDir, 'TOPIC-GRAPH.md'));
    const wrongResult = applyResultTransaction(topologyDir, 'not-a-result');
    expect(wrongResult).toMatchObject({
      ok: false,
      code: 'TEACH_TOPOLOGY_RECOVERY_REQUIRED',
      recovery_required: true,
      recovery_command: 'expand',
      pending_kind: 'topology_append',
      projection_pending: true,
      retry_required: false,
    });
    expect(readFileSync(join(topologyDir, 'TOPIC-GRAPH.md')).equals(topologyBefore)).toBe(true);
    expect(expandTopology(topologyDir, topologySource)).toMatchObject({ ok: true, recovered: true, source_applied: true });

    const assessmentDir = makeWorkspace(CANONICAL);
    const line = issuedResultLine(assessmentDir);
    applyResultTransaction(assessmentDir, line, {
      wallClockDate: '2026-07-10',
      publisherOptions: { hooks: { after_effect: () => { throw new Error('leave assessment pending'); } } },
    });
    const assessmentBefore = readFileSync(join(assessmentDir, 'TOPIC-GRAPH.md'));
    const source = writeExpansion(assessmentDir, [EXPERT]);
    expect(expandTopology(assessmentDir, source, { dryRun: true })).toMatchObject({
      ok: false,
      recovery_required: true,
      pending_kind: 'assessment',
      projection_pending: true,
      source_matches_pending: false,
    });
    const wrongExpand = expandTopology(assessmentDir, source);
    expect(wrongExpand).toMatchObject({
      ok: false,
      code: 'TEACH_ASSESSMENT_RECOVERY_REQUIRED',
      recovery_required: true,
      recovery_command: 'result',
      pending_kind: 'assessment',
      projection_pending: true,
      retry_required: false,
    });
    expect(readFileSync(join(assessmentDir, 'TOPIC-GRAPH.md')).equals(assessmentBefore)).toBe(true);
    expect(applyResultTransaction(assessmentDir, line, { wallClockDate: '2026-07-10' })).toMatchObject({
      ok: true,
      recovered: true,
      recovery_only: true,
    });
    expect(expandTopology(assessmentDir, source)).toMatchObject({ ok: true, expanded: true, sequence: 2 });
  });

  it('verifies baseline-topology-assessment chains and reconciles topology temps exactly once', () => {
    const baselineDir = makeWorkspace(buildGraphYaml([BASICS, ADVANCED], 1));
    expect(migrateWorkspace(baselineDir)).toMatchObject({ ok: true, from_version: 1, to_version: 2 });
    const branch: NodeSpec = {
      id: 'practice-branch',
      requires: ['basics'],
      exercises: ['basics'],
    };
    const source = writeExpansion(baselineDir, [branch]);
    expect(expandTopology(baselineDir, source)).toMatchObject({ ok: true, sequence: 2 });
    const line = issuedResultLine(baselineDir, { node: 'practice-branch', date: '2026-07-10' });
    expect(applyResultTransaction(baselineDir, line, { wallClockDate: '2026-07-10' })).toMatchObject({
      ok: true,
      sequence: 3,
    });
    expect(verifyLedger(baselineDir)).toMatchObject({
      record_count: 3,
      baseline_count: 1,
      topology_append_count: 1,
      assessment_count: 1,
      cursor: 3,
    });

    const tempDir = makeWorkspace(CANONICAL);
    const tempSource = writeExpansion(tempDir, [EXPERT]);
    const leftTemp = expandTopology(tempDir, tempSource, {
      publisherOptions: { hooks: { after_link: () => { throw new Error('leave topology final and temp'); } } },
    });
    expect(leftTemp).toMatchObject({ ok: false, projection_pending: true, effect: { kind: 'graph_change_record' } });
    expect(verifyLedger(tempDir)).toMatchObject({ reconciliation_required: true, record_count: 1, pending_sequence: 1 });
    expect(expandTopology(tempDir, tempSource)).toMatchObject({
      ok: true,
      recovered: true,
      source_applied: true,
      sequence: 1,
    });
    expect(verifyLedger(tempDir)).toMatchObject({ reconciliation_required: false, record_count: 1, cursor: 1 });
    const ledgerNames = readdirSync(join(tempDir, 'assessment-ledger'));
    expect(ledgerNames.filter((name) => name.includes('.teach-tmp.'))).toEqual([]);
  });

  it('validates expansion sources and CLI options without dry-run side effects', () => {
    const dir = makeWorkspace(CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const before = readFileSync(graphPath);
    const source = writeExpansion(dir, [EXPERT]);
    expect(expandTopology(dir, source, { dryRun: true })).toMatchObject({
      ok: true,
      dry_run: true,
      would_expand: true,
      expanded: false,
      nodes_added: ['expert'],
    });
    expect(readFileSync(graphPath).equals(before)).toBe(true);
    expect(existsSync(join(dir, 'assessment-ledger'))).toBe(false);

    writeFileSync(join(dir, 'incomplete.yaml'), buildLegacyGraphYaml([EXPERT]));
    expect(() => expandTopology(dir, 'incomplete.yaml')).toThrow('missing required expansion key');
    const malformed = writeExpansion(dir, [{ id: 'orphan', requires: ['missing'] }], 'orphan.yaml');
    expect(() => expandTopology(dir, malformed)).toThrow('unresolved prerequisite missing');
    const reserved = writeExpansion(dir, [{ id: 'none' }], 'reserved.yaml');
    expect(() => expandTopology(dir, reserved)).toThrow('not reserved (none/null)');
    const cyclic = writeExpansion(dir, [
      { id: 'cycle-a', requires: ['cycle-b'] },
      { id: 'cycle-b', requires: ['cycle-a'] },
    ], 'cycle.yaml');
    expect(() => expandTopology(dir, cyclic)).toThrow('cycle detected');
    expect(readFileSync(graphPath).equals(before)).toBe(true);
    expect(existsSync(join(dir, 'assessment-ledger'))).toBe(false);

    const extra = runCli(['expand', dir, '--from', source, 'extra']);
    expect(extra.status).toBe(1);
    expect(extra.stderr).toContain('unexpected expand argument');
    const missing = runCli(['expand', dir, '--from']);
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain('missing value for option: --from');
    const cliDry = runCli(['expand', dir, '--from', source, '--dry-run']);
    expect(cliDry.status).toBe(0);
    expect(JSON.parse(cliDry.stdout)).toMatchObject({ ok: true, dry_run: true, would_expand: true });
    expect(readFileSync(graphPath).equals(before)).toBe(true);
    const cliApply = runCli(['expand', dir, '--from', source]);
    expect(cliApply.status).toBe(0);
    expect(JSON.parse(cliApply.stdout)).toMatchObject({ ok: true, expanded: true, nodes_added: ['expert'] });
  });

  it('preflights counter overflow across the full mutation scope before publishing or mutating', () => {
    const overflowGraph = buildGraphYaml([
      { ...BASICS, success_count: Number.MAX_SAFE_INTEGER },
      ADVANCED,
    ]);
    const dir = makeWorkspace(overflowGraph);
    const line = issuedResultLine(dir, { exercised: 'basics' });
    const graphBefore = readFileSync(join(dir, 'TOPIC-GRAPH.md'));
    const ledgerBefore = readdirSync(join(dir, 'assessment-ledger')).sort();
    expect(() => applyResultTransaction(dir, line, { wallClockDate: '2026-07-10' })).toThrow(
      'success counter overflow for basics',
    );
    expect(readFileSync(join(dir, 'TOPIC-GRAPH.md')).equals(graphBefore)).toBe(true);
    expect(readdirSync(join(dir, 'assessment-ledger')).sort()).toEqual(ledgerBefore);
    expect(verifyLedger(dir)).toMatchObject({ record_count: 0, cursor: 0 });
  });

  it('issues distinct durable immutable reservations without changing graph bytes', () => {
    const dir = makeWorkspace(CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const before = readFileSync(graphPath);
    const first = issueAttempt(dir, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' }, {
      recordedAt: new Date('2026-07-10T12:00:00.000Z'),
    });
    const second = issueAttempt(dir, { node: 'advanced', mode: 'lesson', provenance: 'lessons/future.html' }, {
      recordedAt: new Date('2026-07-10T12:01:00.000Z'),
    });
    expect(first).toMatchObject({ ok: true, attempt_ready: true, graph_commit_state: 'not_written', effect: { commit_state: 'durable' } });
    expect(second.attempt_id).not.toBe(first.attempt_id);
    expect(readFileSync(graphPath).equals(before)).toBe(true);
    for (const issued of [first, second]) {
      const path = join(dir, 'assessment-ledger', 'issued', `${issued.attempt_id}.json`);
      const stats = lstatSync(path, { bigint: true });
      expect(stats.isFile()).toBe(true);
      expect(stats.nlink).toBe(1n);
      expect(Number(stats.mode & 0o222n)).toBe(0);
      validateAttemptReservation(JSON.parse(readFileSync(path, 'utf8')), { filename: `${issued.attempt_id}.json` });
    }
    expect(verifyLedger(dir)).toMatchObject({ ok: true, reservation_count: 2, record_count: 0, cursor: 0 });
  });

  it('keeps an uncertain reservation unusable until a later locked reconciliation', () => {
    const dir = makeWorkspace(CANONICAL);
    const uncertain = issueAttempt(dir, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' }, {
      publisherOptions: {
        fsyncEffectDirectory: (fd: number, phase: string) => {
          if (phase === 'effect_final_linked') throw new Error('injected reservation directory uncertainty');
          fsyncSync(fd);
        },
      },
    });
    expect(uncertain).toMatchObject({
      ok: false,
      attempt_ready: false,
      effect_pending: true,
      graph_commit_state: 'not_written',
      effect: { commit_state: 'visible_durability_uncertain' },
    });
    expect(uncertain.result_prefix).toBeUndefined();
    const observed = verifyLedger(dir);
    expect(observed.reconciliation_required).toBe(true);
    const next = issueAttempt(dir, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' });
    expect(next.attempt_ready).toBe(true);
    expect(verifyLedger(dir)).toMatchObject({ reservation_count: 2, reconciliation_required: false });
    expect(lstatSync(join(dir, 'assessment-ledger', 'issued', `${uncertain.attempt_id}.json`), { bigint: true }).nlink).toBe(1n);
  });

  it('keeps a durable reconciled reservation pending after graph identity loss', () => {
    const dir = makeWorkspace(CANONICAL);
    const uncertain = issueAttempt(dir, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' }, {
      publisherOptions: {
        hooks: { after_link: () => { throw new Error('leave reservation final and temp'); } },
      },
    });
    expect(uncertain).toMatchObject({
      attempt_ready: false,
      effect_pending: true,
      effect: { kind: 'reservation', commit_state: 'visible_durability_uncertain' },
    });

    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const reconciled = issueAttempt(dir, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' }, {
      publisherOptions: {
        fsyncEffectDirectory: (fd: number, phase: string) => {
          fsyncSync(fd);
          if (phase === 'reconcile_temp_removed') chmodSync(graphPath, 0o600);
        },
      },
    });
    expect(reconciled).toMatchObject({
      ok: false,
      attempt_ready: false,
      graph_commit_state: 'not_written',
      effect: { kind: 'reservation', commit_state: 'durable' },
      effect_pending: true,
      projection_pending: false,
      projection_conflict: false,
      inspection_required: true,
      verification_required: true,
      retry_required: false,
    });
    expect(reconciled.attempt_id).toBeUndefined();
    expect(readdirSync(join(dir, 'assessment-ledger', 'issued')).filter((name) => name.includes('.teach-tmp.'))).toEqual([]);
  });

  it('rejects unreserved and reservation-mismatched results with zero assessment writes', () => {
    const dir = makeWorkspace(CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const before = readFileSync(graphPath);
    expect(() => applyResultTransaction(dir, resultLine(), { wallClockDate: '2026-07-10' })).toThrow('unreserved attempt_id');
    const issued = issueAttempt(dir, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' });
    expect(() => applyResultTransaction(dir, resultLine({
      attempt_id: issued.attempt_id,
      mode: 'review',
    }), { wallClockDate: '2026-07-10' })).toThrow('reservation binding mismatch');
    expect(readFileSync(graphPath).equals(before)).toBe(true);
    expect(verifyLedger(dir).record_count).toBe(0);
  });

  it('commits once, replays exactly, and rejects attempt-id collisions', () => {
    const dir = makeWorkspace(CANONICAL);
    const line = issuedResultLine(dir);
    const first = applyResultTransaction(dir, line, {
      wallClockDate: '2026-07-10',
      recordedAt: new Date('2026-07-10T12:05:00.000Z'),
      frontierToday: '2026-07-10',
    });
    expect(first).toMatchObject({
      ok: true, replayed: false, applied: true, sequence: 1,
      graph_commit_state: 'durable', effect: { kind: 'assessment_record', commit_state: 'durable' },
    });
    const graphBytes = readFileSync(join(dir, 'TOPIC-GRAPH.md'));
    const files = readdirSync(join(dir, 'assessment-ledger')).sort();
    const replay = applyResultTransaction(dir, line, { wallClockDate: '2026-07-10', frontierToday: '2026-07-10' });
    expect(replay).toMatchObject({ ok: true, replayed: true, applied: false, transitions: [], graph_commit_state: 'not_written' });
    expect(readFileSync(join(dir, 'TOPIC-GRAPH.md')).equals(graphBytes)).toBe(true);
    expect(readdirSync(join(dir, 'assessment-ledger')).sort()).toEqual(files);
    expect(() => applyResultTransaction(dir, line.replace('score=4/5', 'score=3/5'), {
      wallClockDate: '2026-07-10',
    })).toThrow('attempt_id collision');
    expect(verifyLedger(dir)).toMatchObject({ record_count: 1, cursor: 1 });
  });

  it('captures artifact provenance and does not re-read it for an exact replay', () => {
    const dir = makeWorkspace(CANONICAL);
    mkdirSync(join(dir, 'lessons'));
    const artifact = Buffer.from('<html>exact lesson bytes</html>');
    writeFileSync(join(dir, 'lessons', 'advanced.html'), artifact);
    const line = issuedResultLine(dir, { provenance: 'lessons/advanced.html' });
    const committed = applyResultTransaction(dir, line, { wallClockDate: '2026-07-10' });
    expect(committed.applied).toBe(true);
    const recordName = readdirSync(join(dir, 'assessment-ledger')).find((name) => /^\d{12}-.*\.json$/.test(name))!;
    const record = JSON.parse(readFileSync(join(dir, 'assessment-ledger', recordName), 'utf8'));
    expect(record.provenance).toEqual({
      kind: 'artifact', path: 'lessons/advanced.html', sha256: sha256Hex(artifact), size_bytes: artifact.length,
    });
    unlinkSync(join(dir, 'lessons', 'advanced.html'));
    expect(applyResultTransaction(dir, line, { wallClockDate: '2026-07-10' })).toMatchObject({ replayed: true });
  });

  it('enforces wall-clock and ledger-derived chronology without changing finals', () => {
    const preIssueDir = makeWorkspace(CANONICAL);
    const reservation = issueAttempt(
      preIssueDir,
      { node: 'advanced', mode: 'lesson', provenance: 'in-chat' },
      { recordedAt: new Date('2026-07-10T12:00:00.000Z') },
    );
    const preIssue = resultLine({ attempt_id: reservation.attempt_id, date: '2000-01-01' });
    const preIssueGraph = readFileSync(join(preIssueDir, 'TOPIC-GRAPH.md'));
    expect(() => applyResultTransaction(preIssueDir, preIssue, {
      wallClockDate: '2026-07-10',
      frontierToday: '2026-07-10',
    })).toThrow('predates attempt issuance');
    expect(readFileSync(join(preIssueDir, 'TOPIC-GRAPH.md')).equals(preIssueGraph)).toBe(true);
    expect(verifyLedger(preIssueDir)).toMatchObject({ reservation_count: 1, record_count: 0 });

    const futureDir = makeWorkspace(CANONICAL);
    const future = issuedResultLine(futureDir, { date: '2026-07-11' });
    expect(() => applyResultTransaction(futureDir, future, { wallClockDate: '2026-07-10', frontierToday: '2026-07-12' })).toThrow(
      'in the future relative to local wall clock',
    );
    expect(verifyLedger(futureDir).record_count).toBe(0);

    const dir = makeWorkspace(CANONICAL);
    const first = issuedResultLine(dir, { node: 'basics', mode: 'review', date: '2026-07-10' });
    applyResultTransaction(dir, first, { wallClockDate: '2026-07-10' });
    const older = issuedResultLine(dir, { node: 'basics', mode: 'review', date: '2026-07-09' });
    const before = readdirSync(join(dir, 'assessment-ledger')).sort();
    expect(() => applyResultTransaction(dir, older, { wallClockDate: '2026-07-10' })).toThrow('rebuild/import required');
    expect(readdirSync(join(dir, 'assessment-ledger')).sort()).toEqual(before);
  });

  it('recovers a durable write-ahead record once and leaves the incoming attempt unconsumed', () => {
    const dir = makeWorkspace(CANONICAL);
    const lineA = issuedResultLine(dir);
    const lineB = issuedResultLine(dir);
    const pending = applyResultTransaction(dir, lineA, {
      wallClockDate: '2026-07-10',
      publisherOptions: { hooks: { after_effect: () => { throw new Error('stop after durable record'); } } },
    });
    expect(pending).toMatchObject({
      ok: false, applied: false, projection_pending: true,
      graph_commit_state: 'not_written', effect: { commit_state: 'durable' },
    });
    const recovery = applyResultTransaction(dir, lineB, { wallClockDate: '2026-07-10' });
    expect(recovery).toMatchObject({
      ok: true, recovered: true, recovery_only: true, applied: false,
      not_processed_attempt_id: peekAttemptId(lineB), retry_required: true, transitions: [],
    });
    expect(verifyLedger(dir)).toMatchObject({ record_count: 1, cursor: 1, pending_sequence: null });
    expect(applyResultTransaction(dir, lineA, { wallClockDate: '2026-07-10' })).toMatchObject({ replayed: true });
  });

  it('uses inspection rather than a false receipt when a post-effect hook corrupts the final', () => {
    const dir = makeWorkspace(CANONICAL);
    const before = readFileSync(join(dir, 'TOPIC-GRAPH.md'));
    const output = issueAttempt(dir, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' }, {
      publisherOptions: {
        hooks: {
          after_effect: ({ finalPath }: { finalPath: string }) => {
            chmodSync(finalPath, 0o600);
            writeFileSync(finalPath, 'CORRUPTED');
            chmodSync(finalPath, 0o400);
          },
        },
      },
    });
    expect(output).toMatchObject({
      ok: false,
      attempt_ready: false,
      graph_commit_state: 'not_written',
      effect_status: 'inspection',
      expected_effect: { kind: 'reservation' },
      observed_effect: { final_visible: true },
      inspection_required: true,
      verification_required: true,
      retry_required: false,
    });
    expect(output.effect).toBeUndefined();
    expect(output.observed_effect.sha256).not.toBe(output.expected_effect.sha256);
    expect(readFileSync(join(dir, 'TOPIC-GRAPH.md')).equals(before)).toBe(true);
  });

  it('rejects exact-byte final inode swaps in direct publication and locked reconciliation', () => {
    const directDir = makeWorkspace(CANONICAL);
    let directInodes: [bigint, bigint] | undefined;
    const direct = issueAttempt(directDir, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' }, {
      publisherOptions: {
        hooks: {
          after_link: ({ finalPath }: { finalPath: string }) => {
            const bytes = readFileSync(finalPath);
            const before = lstatSync(finalPath, { bigint: true });
            unlinkSync(finalPath);
            writeFileSync(finalPath, bytes);
            chmodSync(finalPath, 0o400);
            directInodes = [before.ino, lstatSync(finalPath, { bigint: true }).ino];
          },
        },
      },
    });
    expect(directInodes?.[0]).not.toBe(directInodes?.[1]);
    expect(direct).toMatchObject({
      ok: false,
      effect_status: 'inspection',
      expected_effect: { kind: 'reservation' },
      observed_effect: { final_visible: true },
      inspection_required: true,
      projection_pending: false,
      projection_conflict: false,
      retry_required: false,
    });
    expect(direct.observed_effect.sha256).toBe(direct.expected_effect.sha256);
    expect(direct.effect).toBeUndefined();
    const directNames = readdirSync(join(directDir, 'assessment-ledger', 'issued'));
    expect(directNames.filter((name) => name.includes('.teach-tmp.'))).toHaveLength(1);
    expect(directNames.filter((name) => !name.includes('.teach-tmp.'))).toHaveLength(1);

    const afterEffectDir = makeWorkspace(CANONICAL);
    const afterEffect = issueAttempt(afterEffectDir, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' }, {
      publisherOptions: {
        hooks: {
          after_effect: ({ finalPath }: { finalPath: string }) => {
            const bytes = readFileSync(finalPath);
            unlinkSync(finalPath);
            writeFileSync(finalPath, bytes);
            chmodSync(finalPath, 0o400);
          },
        },
      },
    });
    expect(afterEffect).toMatchObject({
      ok: false,
      effect_status: 'inspection',
      observed_effect: { final_visible: true },
      inspection_required: true,
    });
    expect(afterEffect.observed_effect.sha256).toBe(afterEffect.expected_effect.sha256);
    expect(afterEffect.effect).toBeUndefined();

    const reconciliationDir = makeWorkspace(CANONICAL);
    const line = issuedResultLine(reconciliationDir);
    const first = applyResultTransaction(reconciliationDir, line, {
      wallClockDate: '2026-07-10',
      publisherOptions: {
        hooks: { after_link: () => { throw new Error('leave exact final and temp'); } },
      },
    });
    expect(first.effect?.commit_state).toBe('visible_durability_uncertain');
    let reconciliationInodes: [bigint, bigint] | undefined;
    const reconciled = applyResultTransaction(reconciliationDir, line, {
      wallClockDate: '2026-07-10',
      publisherOptions: {
        fsyncEffectDirectory: (fd: number, phase: string) => {
          fsyncSync(fd);
          if (phase === 'reconcile_temp_removed') {
            const ledgerDir = join(reconciliationDir, 'assessment-ledger');
            const recordName = readdirSync(ledgerDir).find((name) => /^\d{12}-.*\.json$/.test(name))!;
            const finalPath = join(ledgerDir, recordName);
            const bytes = readFileSync(finalPath);
            const before = lstatSync(finalPath, { bigint: true });
            unlinkSync(finalPath);
            writeFileSync(finalPath, bytes);
            chmodSync(finalPath, 0o400);
            reconciliationInodes = [before.ino, lstatSync(finalPath, { bigint: true }).ino];
          }
        },
      },
    });
    expect(reconciliationInodes?.[0]).not.toBe(reconciliationInodes?.[1]);
    expect(reconciled).toMatchObject({
      ok: false,
      graph_commit_state: 'not_written',
      effect_status: 'inspection',
      expected_effect: { kind: 'assessment_record' },
      observed_effect: { final_visible: true },
      inspection_required: true,
      projection_pending: false,
      projection_conflict: false,
      retry_required: false,
    });
    expect(reconciled.observed_effect.sha256).toBe(reconciled.expected_effect.sha256);
    expect(reconciled.effect).toBeUndefined();
    expect(reconciled.effect_pending).toBeUndefined();
  });

  it('does not read or attest through a replaced intermediate ledger parent', () => {
    const dir = makeWorkspace(CANONICAL);
    const external = makeTempRoot('teach-ledger-escape-');
    const issuedPath = join(dir, 'assessment-ledger', 'issued');
    const externalIssued = join(external, 'moved-issued');
    const inspected = issueAttempt(dir, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' }, {
      publisherOptions: {
        hooks: {
          after_link: () => {
            renameSync(issuedPath, externalIssued);
            symlinkSync(externalIssued, issuedPath);
          },
        },
      },
    });
    expect(inspected).toMatchObject({
      ok: false,
      attempt_ready: false,
      graph_commit_state: 'not_written',
      effect_status: 'inspection',
      expected_effect: { kind: 'reservation' },
      observed_effect: { final_visible: true, sha256: null },
      inspection_required: true,
      verification_required: true,
      projection_pending: false,
      projection_conflict: false,
      retry_required: false,
    });
    expect(inspected.effect).toBeUndefined();
    expect(lstatSync(issuedPath).isSymbolicLink()).toBe(true);
    expect(readdirSync(externalIssued).filter((name) => name.endsWith('.json'))).toHaveLength(1);
    expect(readdirSync(externalIssued).filter((name) => name.includes('.teach-tmp.'))).toHaveLength(1);
  });

  it('does not auto-repair a live inspection whose final was removed', () => {
    const dir = makeWorkspace(CANONICAL);
    const inspected = issueAttempt(dir, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' }, {
      publisherOptions: {
        hooks: { after_link: ({ finalPath }: { finalPath: string }) => unlinkSync(finalPath) },
      },
    });
    expect(inspected).toMatchObject({
      ok: false,
      effect_status: 'inspection',
      observed_effect: { final_visible: false, sha256: null },
      projection_pending: false,
      projection_conflict: false,
      retry_required: false,
    });
    expect(readdirSync(join(dir, 'assessment-ledger', 'issued'))).toEqual([]);
    const next = issueAttempt(dir, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' });
    expect(next.attempt_ready).toBe(true);
    expect(verifyLedger(dir)).toMatchObject({ reservation_count: 1, reconciliation_required: false });
  });

  it('re-observes inspection state after missing-final temp cleanup', () => {
    const dir = makeWorkspace(CANONICAL);
    const attemptId = '44444444-4444-4444-8444-444444444444';
    const finalPath = join(dir, 'assessment-ledger', 'issued', `${attemptId}.json`);
    const replacement = Buffer.from('REPLACED-DURING-CLEANUP');
    const inspected = issueAttempt(dir, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' }, {
      uuidFactory: () => attemptId,
      publisherOptions: {
        hooks: { after_link: ({ finalPath: path }: { finalPath: string }) => unlinkSync(path) },
        fsyncEffectDirectory: (fd: number, phase: string) => {
          fsyncSync(fd);
          if (phase === 'inspection_temp_cleanup') {
            writeFileSync(finalPath, replacement);
            chmodSync(finalPath, 0o400);
          }
        },
      },
    });
    expect(inspected).toMatchObject({
      ok: false,
      effect_status: 'inspection',
      observed_effect: { final_visible: true, sha256: sha256Hex(replacement) },
      inspection_required: true,
      projection_pending: false,
      projection_conflict: false,
    });
    expect(inspected.observed_effect.sha256).not.toBe(inspected.expected_effect.sha256);
    expect(readFileSync(finalPath).equals(replacement)).toBe(true);
    expect(readdirSync(join(dir, 'assessment-ledger', 'issued')).filter((name) => name.includes('.teach-tmp.'))).toEqual([]);
  });

  it('never overwrites an existing immutable final and verifier detects tampering', () => {
    const dir = makeWorkspace(CANONICAL);
    const issued = issueAttempt(dir, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' });
    const path = join(dir, 'assessment-ledger', 'issued', `${issued.attempt_id}.json`);
    const original = readFileSync(path);
    const changedBase = {
      ...JSON.parse(original.toString('utf8')),
      issued_at: '2026-07-10T23:59:59.000Z',
    };
    delete changedBase.reservation_hash;
    const changed = { ...changedBase, reservation_hash: sha256Hex(canonicalJson(changedBase)) };
    const changedBytes = Buffer.from(canonicalJson(changed));
    const exists = createImmutableLedgerRecord(dir, {
      kind: 'reservation',
      path: `assessment-ledger/issued/${issued.attempt_id}.json`,
      bytes: changedBytes,
      sha256: sha256Hex(changedBytes),
    });
    expect(exists).toMatchObject({ status: 'exists', identical: false });
    expect(readFileSync(path).equals(original)).toBe(true);

    const extra = join(dir, 'extra-hard-link.json');
    linkSync(path, extra);
    expect(() => verifyLedger(dir)).toThrow('hard-link count');
    unlinkSync(extra);
    chmodSync(path, 0o600);
    expect(() => verifyLedger(dir)).toThrow('read-only');
  });

  it('rejects same-inode graph-temp corruption before atomic rename', () => {
    const dir = makeWorkspace(CANONICAL);
    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const before = readFileSync(graphPath);
    expect(() => mutateWithResult(dir, resultLine(), {
      beforeRename: ({ tempPath }: { tempPath: string }) => writeFileSync(tempPath, 'CORRUPTED'),
    })).toThrow('temporary graph');
    expect(readFileSync(graphPath).equals(before)).toBe(true);
    expect(mutationArtifacts(dir)).toEqual([]);
  });

  it('pins effect and graph commit planes across injected publication boundaries', () => {
    const uncertainDir = makeWorkspace(CANONICAL);
    const uncertainLine = issuedResultLine(uncertainDir);
    const uncertain = applyResultTransaction(uncertainDir, uncertainLine, {
      wallClockDate: '2026-07-10',
      publisherOptions: {
        fsyncEffectDirectory: (fd: number, phase: string) => {
          if (phase === 'effect_final_linked') throw new Error('record link is visible but uncertain');
          fsyncSync(fd);
        },
      },
    });
    expect(uncertain).toMatchObject({
      ok: false,
      applied: false,
      graph_commit_state: 'not_written',
      effect: { commit_state: 'visible_durability_uncertain' },
      effect_pending: true,
      projection_pending: true,
      projection_conflict: false,
      verification_required: true,
      retry_required: false,
    });

    const preRenameDir = makeWorkspace(CANONICAL);
    const preRenameLine = issuedResultLine(preRenameDir);
    const preRename = applyResultTransaction(preRenameDir, preRenameLine, {
      wallClockDate: '2026-07-10',
      transactionOptions: { beforeRename: () => { throw new Error('stop before graph rename'); } },
    });
    expect(preRename).toMatchObject({
      ok: false,
      graph_commit_state: 'not_written',
      effect: { commit_state: 'durable' },
      effect_status: 'ok',
      projection_pending: true,
      projection_conflict: false,
    });
    expect(preRename.effect_pending).toBeUndefined();

    const graphUncertainDir = makeWorkspace(CANONICAL);
    const graphUncertainLine = issuedResultLine(graphUncertainDir);
    const graphUncertain = applyResultTransaction(graphUncertainDir, graphUncertainLine, {
      wallClockDate: '2026-07-10',
      transactionOptions: {
        fsyncDirectory: (fd: number, phase: string) => {
          if (phase === 'post_rename') throw new Error('graph directory uncertain');
          fsyncSync(fd);
        },
      },
    });
    expect(graphUncertain).toMatchObject({
      ok: true,
      applied: true,
      graph_commit_state: 'visible_durability_uncertain',
      effect: { commit_state: 'durable' },
      verification_required: true,
      retry_required: false,
    });
  });

  it('keeps the durable effect plane after reconciliation crosses its second directory fsync', () => {
    const dir = makeWorkspace(CANONICAL);
    const line = issuedResultLine(dir);
    const first = applyResultTransaction(dir, line, {
      wallClockDate: '2026-07-10',
      publisherOptions: {
        hooks: { after_link: () => { throw new Error('leave final and temp for reconciliation'); } },
      },
    });
    expect(first).toMatchObject({
      ok: false,
      effect: { commit_state: 'visible_durability_uncertain' },
      effect_pending: true,
      projection_pending: true,
    });

    const graphPath = join(dir, 'TOPIC-GRAPH.md');
    const reconciled = applyResultTransaction(dir, line, {
      wallClockDate: '2026-07-10',
      transactionOptions: {
        unlinkOwnedLock: () => { throw new Error('nested reconciliation lock cleanup fault'); },
      },
      publisherOptions: {
        fsyncEffectDirectory: (fd: number, phase: string) => {
          fsyncSync(fd);
          if (phase === 'reconcile_temp_removed') {
            writeFileSync(graphPath, `${readFileSync(graphPath, 'utf8')}\n# external edit\n`);
          }
        },
      },
    });
    expect(reconciled).toMatchObject({
      ok: false,
      code: 'TEACH_PROJECTION_CONFLICT',
      graph_commit_state: 'not_written',
      effect: { commit_state: 'durable' },
      projection_pending: false,
      projection_conflict: true,
      inspection_required: true,
      verification_required: true,
      retry_required: false,
    });
    expect(reconciled.warnings?.join(' ')).toContain('nested reconciliation lock cleanup fault');
    expect(reconciled.effect_pending).toBeUndefined();
    const ledgerNames = readdirSync(join(dir, 'assessment-ledger'));
    expect(ledgerNames.filter((name) => name.includes('.teach-tmp.'))).toEqual([]);
    const recordName = ledgerNames.find((name) => /^\d{12}-.*\.json$/.test(name))!;
    expect(lstatSync(join(dir, 'assessment-ledger', recordName), { bigint: true }).nlink).toBe(1n);
    unlinkSync(join(dir, '.teach-graph.lock'));
  });

  it('requires inspection when a post-durable reconciliation final gains another hard link', () => {
    const dir = makeWorkspace(CANONICAL);
    const line = issuedResultLine(dir);
    const first = applyResultTransaction(dir, line, {
      wallClockDate: '2026-07-10',
      publisherOptions: {
        hooks: { after_link: () => { throw new Error('leave final and temp for reconciliation'); } },
      },
    });
    expect(first.effect?.commit_state).toBe('visible_durability_uncertain');

    const extra = join(dir, 'extra-assessment-link.json');
    const inspected = applyResultTransaction(dir, line, {
      wallClockDate: '2026-07-10',
      publisherOptions: {
        fsyncEffectDirectory: (fd: number, phase: string) => {
          fsyncSync(fd);
          if (phase === 'reconcile_temp_removed') {
            const ledgerDir = join(dir, 'assessment-ledger');
            const recordName = readdirSync(ledgerDir).find((name) => /^\d{12}-.*\.json$/.test(name))!;
            linkSync(join(ledgerDir, recordName), extra);
          }
        },
      },
    });
    expect(inspected).toMatchObject({
      ok: false,
      graph_commit_state: 'not_written',
      effect_status: 'inspection',
      expected_effect: { kind: 'assessment_record' },
      observed_effect: { final_visible: true },
      inspection_required: true,
      projection_pending: false,
      projection_conflict: false,
      verification_required: true,
      retry_required: false,
    });
    expect(inspected.effect).toBeUndefined();
    expect(inspected.effect_pending).toBeUndefined();
    expect(lstatSync(extra, { bigint: true }).nlink).toBe(2n);
  });

  it('classifies post-effect raw conflicts separately from identity-only inspection', () => {
    const conflictDir = makeWorkspace(CANONICAL);
    const conflictLine = issuedResultLine(conflictDir);
    const conflict = applyResultTransaction(conflictDir, conflictLine, {
      wallClockDate: '2026-07-10',
      transactionOptions: {
        beforeRename: ({ graphPath }: { graphPath: string }) => writeFileSync(graphPath, `${readFileSync(graphPath, 'utf8')}\n# external edit\n`),
      },
    });
    expect(conflict).toMatchObject({
      ok: false,
      graph_commit_state: 'not_written',
      effect: { commit_state: 'durable' },
      projection_pending: false,
      projection_conflict: true,
      inspection_required: true,
      retry_required: false,
    });

    const identityDir = makeWorkspace(CANONICAL);
    const identityLine = issuedResultLine(identityDir);
    const identity = applyResultTransaction(identityDir, identityLine, {
      wallClockDate: '2026-07-10',
      transactionOptions: {
        beforeRename: ({ graphPath }: { graphPath: string }) => chmodSync(graphPath, 0o600),
      },
    });
    expect(identity).toMatchObject({
      ok: false,
      graph_commit_state: 'not_written',
      effect: { commit_state: 'durable' },
      projection_pending: true,
      projection_conflict: false,
      inspection_required: true,
      verification_required: true,
    });
    chmodSync(join(identityDir, 'TOPIC-GRAPH.md'), 0o644);
  });

  it('rejects unsafe and non-regular provenance before record publication', () => {
    const dir = makeWorkspace(CANONICAL);
    for (const provenance of ['/tmp/absolute.html', '../escape.html', 'lessons\\bad.html']) {
      expect(() => issueAttempt(dir, { node: 'advanced', mode: 'lesson', provenance })).toThrow();
    }
    const missing = issuedResultLine(dir, { provenance: 'lessons/missing.html' });
    expect(() => applyResultTransaction(dir, missing, { wallClockDate: '2026-07-10' })).toThrow('cannot inspect');
    mkdirSync(join(dir, 'lessons'));
    writeFileSync(join(dir, 'real.html'), 'real');
    symlinkSync(join(dir, 'real.html'), join(dir, 'lessons', 'linked.html'));
    const linked = issuedResultLine(dir, { provenance: 'lessons/linked.html' });
    expect(() => applyResultTransaction(dir, linked, { wallClockDate: '2026-07-10' })).toThrow('symbolic links are not allowed');
    expect(verifyLedger(dir).record_count).toBe(0);
  });

  it('verifies strict chain, filename, unknown-entry, and canonical-byte invariants', () => {
    const makeCommitted = () => {
      const dir = makeWorkspace(CANONICAL);
      applyResultTransaction(dir, issuedResultLine(dir), { wallClockDate: '2026-07-10' });
      const name = readdirSync(join(dir, 'assessment-ledger')).find((entry) => /^\d{12}-.*\.json$/.test(entry))!;
      return { dir, name, path: join(dir, 'assessment-ledger', name) };
    };

    const altered = makeCommitted();
    const record = JSON.parse(readFileSync(altered.path, 'utf8'));
    record.outcome.pass = !record.outcome.pass;
    chmodSync(altered.path, 0o600);
    writeFileSync(altered.path, canonicalJson(record));
    chmodSync(altered.path, 0o400);
    expect(() => verifyLedger(altered.dir)).toThrow();

    const renamed = makeCommitted();
    renameSync(renamed.path, join(renamed.dir, 'assessment-ledger', `000000000002-${renamed.name.slice(13)}`));
    expect(() => verifyLedger(renamed.dir)).toThrow();

    const unknown = makeCommitted();
    writeFileSync(join(unknown.dir, 'assessment-ledger', 'README.txt'), 'not a ledger record');
    expect(() => verifyLedger(unknown.dir)).toThrow('unknown assessment-ledger entry');

    const noncanonical = makeCommitted();
    const parsed = JSON.parse(readFileSync(noncanonical.path, 'utf8'));
    chmodSync(noncanonical.path, 0o600);
    writeFileSync(noncanonical.path, `${JSON.stringify(parsed, null, 2)}\n`);
    chmodSync(noncanonical.path, 0o400);
    expect(() => verifyLedger(noncanonical.dir)).toThrow('exact canonical JSON');
  });

  it('stages and recovers a durable legacy baseline with exact chronology floors', () => {
    const legacy = buildGraphYaml([
      { ...BASICS, last_result: '2026-07-08:review:4/5', last_success: '2026-07-01' },
      { ...ADVANCED, last_success: '2026-07-06' },
    ], 1);
    const dir = makeWorkspace(legacy);
    const pending = migrateWorkspace(dir, {
      recordedAt: new Date('2026-07-10T12:00:00.000Z'),
      publisherOptions: { hooks: { after_effect: () => { throw new Error('stop after baseline'); } } },
    });
    expect(pending).toMatchObject({
      ok: false,
      from_version: 1,
      graph_commit_state: 'not_written',
      effect: { kind: 'legacy_baseline', commit_state: 'durable' },
      projection_pending: true,
    });
    expect(loadGraph(dir).graph.schema_version).toBe(1);
    const baseline = JSON.parse(readFileSync(join(dir, 'assessment-ledger', '000000000001-legacy-baseline.json'), 'utf8'));
    validateLegacyBaselineRecord(baseline, { filename: '000000000001-legacy-baseline.json' });
    expect(baseline.chronology_floors).toEqual([
      { node: 'basics', date: '2026-07-08', source: 'last_result' },
      { node: 'advanced', date: '2026-07-06', source: 'last_success' },
    ]);
    const recovered = migrateWorkspace(dir);
    expect(recovered).toMatchObject({
      ok: true,
      recovered_baseline: true,
      graph_commit_state: 'durable',
      effect: { kind: 'legacy_baseline', commit_state: 'durable' },
    });
    expect(loadGraph(dir).graph).toMatchObject({ schema_version: 2, ledger_cursor: 1, ledger_head_hash: baseline.record_hash });
  });

  it('snapshots caller-owned effect bytes and converts malformed post-publication receipts to inspection', () => {
    const malformedDir = makeWorkspace(CANONICAL);
    const malformedFixture = reservationDescriptor(malformedDir);
    const malformed = withWorkspaceMutation(malformedDir, (loaded: any) => ({
      value: null,
      write: false,
      graph: loaded.graph,
      beforeCommit: {
        expected: malformedFixture.descriptor,
        publish: (expected: any) => {
          createImmutableLedgerRecord(malformedDir, expected);
          return { status: 'not-a-valid-receipt' };
        },
      },
    }));
    expect(malformed).toMatchObject({
      commit_state: 'not_written',
      effect_status: 'inspection',
      expected_effect: { sha256: malformedFixture.descriptor.sha256 },
      observed_effect: { final_visible: true, sha256: malformedFixture.descriptor.sha256 },
      inspection_required: true,
      verification_required: true,
      projection_pending: false,
      projection_conflict: false,
      retry_required: false,
    });
    expect(malformed.effect).toBeUndefined();

    const copyDir = makeWorkspace(CANONICAL);
    const copyFixture = reservationDescriptor(copyDir, '33333333-3333-4333-8333-333333333333');
    const originalBytes = Buffer.from(copyFixture.descriptor.bytes);
    const originalHash = copyFixture.descriptor.sha256;
    let armed = false;
    const copied = withWorkspaceMutation(copyDir, (loaded: any) => {
      const envelope = {
        value: null,
        write: false,
        graph: loaded.graph,
        beforeCommit: {
          expected: copyFixture.descriptor,
          publish: (expected: any) => createImmutableLedgerRecord(copyDir, expected),
        },
      };
      armed = true;
      return envelope;
    }, {
      now: () => {
        if (armed) {
          copyFixture.descriptor.bytes.fill(0x58);
          copyFixture.descriptor.sha256 = '0'.repeat(64);
        }
        return Date.now();
      },
    });
    expect(copied).toMatchObject({ effect: { commit_state: 'durable', sha256: originalHash } });
    expect(readFileSync(join(copyDir, copyFixture.descriptor.path)).equals(originalBytes)).toBe(true);
  });

  it('keeps temp-only crash recovery behind the stale-lock operator gate', async () => {
    const dir = makeWorkspace(CANONICAL);
    const child = spawnCode(`
      import { issueAttempt } from ${JSON.stringify(SCRIPT_URL)};
      issueAttempt(${JSON.stringify(dir)}, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' }, {
        publisherOptions: { hooks: { before_link: () => {
          console.log('READY');
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60_000);
        } } }
      });
    `);
    await child.waitForOutput('READY');
    child.child.kill('SIGKILL');
    await child.done;
    const lockPath = join(dir, '.teach-graph.lock');
    const lockBytes = readFileSync(lockPath);
    const observed = verifyLedger(dir);
    expect(observed).toMatchObject({ reconciliation_required: true, record_count: 0 });
    const blocked = runCli(['issue-attempt', dir, '--node', 'advanced', '--mode', 'lesson', '--provenance', 'in-chat']);
    expect(blocked.status).not.toBe(0);
    expect(blocked.stderr).toContain('TEACH_LOCK_STALE');
    expect(readFileSync(lockPath).equals(lockBytes)).toBe(true);
    unlinkSync(lockPath);
    const next = issueAttempt(dir, { node: 'advanced', mode: 'lesson', provenance: 'in-chat' });
    expect(next.attempt_ready).toBe(true);
    expect(verifyLedger(dir)).toMatchObject({ reservation_count: 2, reconciliation_required: false });
  });

  it('rejects duplicate assessment ids even in an otherwise rehashed contiguous record', () => {
    const dir = makeWorkspace(CANONICAL);
    applyResultTransaction(dir, issuedResultLine(dir), { wallClockDate: '2026-07-10' });
    const ledgerDir = join(dir, 'assessment-ledger');
    const firstName = readdirSync(ledgerDir).find((entry) => /^000000000001-.*\.json$/.test(entry))!;
    const first = JSON.parse(readFileSync(join(ledgerDir, firstName), 'utf8'));
    const duplicateBase = {
      ...first,
      sequence: 2,
      previous_hash: first.record_hash,
    };
    delete duplicateBase.record_hash;
    const duplicate = { ...duplicateBase, record_hash: sha256Hex(canonicalJson(duplicateBase)) };
    const duplicateName = `000000000002-${first.attempt_id}.json`;
    validateAssessmentRecord(duplicate, { filename: duplicateName });
    writeFileSync(join(ledgerDir, duplicateName), canonicalJson(duplicate));
    chmodSync(join(ledgerDir, duplicateName), 0o400);
    expect(() => verifyLedger(dir)).toThrow('duplicate assessment attempt_id');
  });

  it('uses every exercised node chronology floor for new attempts', () => {
    const masteredAdvanced = {
      ...ADVANCED,
      status: 'mastered',
      last_success: '2026-07-01',
      next_due: '2026-07-08',
      review_interval_days: 4,
      success_count: 1,
    };
    const dir = makeWorkspace(buildGraphYaml([BASICS, masteredAdvanced]));
    applyResultTransaction(dir, issuedResultLine(dir, {
      node: 'basics', mode: 'review', date: '2026-07-10',
    }), { wallClockDate: '2026-07-10' });
    const older = issuedResultLine(dir, {
      node: 'advanced', mode: 'review', date: '2026-07-09', exercised: 'basics',
    });
    expect(() => applyResultTransaction(dir, older, { wallClockDate: '2026-07-10' })).toThrow(
      'predates committed evidence 2026-07-10 for basics',
    );
    expect(verifyLedger(dir).record_count).toBe(1);
  });

  it('preserves a killed baseline publisher behind a stale lock before exact-once recovery', async () => {
    const dir = makeWorkspace(buildGraphYaml([BASICS, ADVANCED], 1));
    const child = spawnCode(`
      import { migrateWorkspace } from ${JSON.stringify(SCRIPT_URL)};
      migrateWorkspace(${JSON.stringify(dir)}, {
        publisherOptions: { hooks: { after_effect: () => {
          console.log('READY');
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60_000);
        } } }
      });
    `);
    await child.waitForOutput('READY');
    child.child.kill('SIGKILL');
    await child.done;
    const lockPath = join(dir, '.teach-graph.lock');
    const baselinePath = join(dir, 'assessment-ledger', '000000000001-legacy-baseline.json');
    expect(lstatSync(baselinePath).isFile()).toBe(true);
    expect(loadGraph(dir).graph.schema_version).toBe(1);
    const blocked = runCli(['migrate', dir]);
    expect(blocked.status).not.toBe(0);
    expect(blocked.stderr).toContain('TEACH_LOCK_STALE');
    expect(loadGraph(dir).graph.schema_version).toBe(1);
    unlinkSync(lockPath);
    expect(migrateWorkspace(dir)).toMatchObject({ ok: true, recovered_baseline: true, graph_commit_state: 'durable' });
    expect(loadGraph(dir).graph).toMatchObject({ schema_version: 2, ledger_cursor: 1 });
  });

  it('serializes unique attempts and deduplicates concurrent replay by attempt id', async () => {
    const uniqueDir = makeWorkspace(CANONICAL);
    const one = issuedResultLine(uniqueDir, { node: 'basics', mode: 'review' });
    const two = issuedResultLine(uniqueDir, { node: 'basics', mode: 'review' });
    const unique = await Promise.all([
      spawnCliProcess(['result', uniqueDir, one, '--today', '2026-07-10']),
      spawnCliProcess(['result', uniqueDir, two, '--today', '2026-07-10']),
    ]);
    expect(unique.every((entry) => entry.status === 0)).toBe(true);
    expect(verifyLedger(uniqueDir)).toMatchObject({ record_count: 2, cursor: 2 });
    expect(find(loadGraph(uniqueDir).graph, 'basics').success_count).toBe(3);

    const duplicateDir = makeWorkspace(CANONICAL);
    const line = issuedResultLine(duplicateDir, { node: 'basics', mode: 'review' });
    const duplicate = await Promise.all([
      spawnCliProcess(['result', duplicateDir, line, '--today', '2026-07-10']),
      spawnCliProcess(['result', duplicateDir, line, '--today', '2026-07-10']),
    ]);
    expect(duplicate.every((entry) => entry.status === 0)).toBe(true);
    expect(duplicate.map((entry) => JSON.parse(entry.stdout).replayed).sort()).toEqual([false, true]);
    expect(verifyLedger(duplicateDir)).toMatchObject({ record_count: 1, cursor: 1 });
    expect(find(loadGraph(duplicateDir).graph, 'basics').success_count).toBe(2);
  });
});

describe('teach-graph transactional save/load integration', () => {
  it('persists an applied result across a save/reload cycle', () => {
    const dir = makeWorkspace(CANONICAL);
    const transaction = withWorkspaceMutation(dir, (loaded: any) => {
      applyResult(loaded.graph, parseResult(resultLine({ node: 'advanced', score: '5/5', date: '2026-07-10' })));
      return { value: 'saved', write: true, graph: loaded.graph };
    });
    expect(transaction).toEqual({ value: 'saved', commit_state: 'durable' });

    const reloaded = loadGraph(dir);
    const advanced = reloaded.graph.nodes.find((n: any) => n.id === 'advanced');
    expect(advanced.status).toBe('mastered');
    expect(advanced.review_interval_days).toBe(2);
    expect(advanced.next_due).toBe('2026-07-12');
  });
});
