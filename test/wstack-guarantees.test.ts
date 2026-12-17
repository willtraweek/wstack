import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const read = (path: string) => readFileSync(resolve(import.meta.dir, '../skills', path), 'utf8');

// Static loss-prevention contracts, not live skill execution or model evals.
test('ingestion and longform declare the established filing authority with explicit overrides', () => {
  for (const name of ['ingestion-thread', 'longform-digest']) {
    const entry = read(`${name}/SKILL.md`);
    const persistence = read(`${name}/references/persistence.md`);
    expect(entry).toMatch(/authorizes filing to Will's\s+configured brain\s+repo/);
    expect(entry).toContain('"don\'t save"');
    expect(entry).toMatch(/draft only/);
    expect(persistence).toMatch(/commit only scoped\s+changed paths/);
    expect(persistence).toMatch(/push to its configured\s+remote and verify the remote contains that\s+commit/);
    expect(persistence).toContain('target has no remote');
    expect(persistence).toMatch(/other audience|another audience/);
  }
  expect(read('brain-deep-research/SKILL.md')).toContain('save to GBrain when requested or already authorized');
});

test('source analysis and X roles use shared latest defaults with task precedence', () => {
  const models = read('conventions/models.md');
  expect(models).toMatch(/`source_analyst`.*`gpt-astra`/);
  expect(models).toMatch(/`x_research`.*`grok`.*actual X access/);
  expect(models).toMatch(/unless\s+Will names another model/);
  expect(read('ingestion-thread/SKILL.md')).toContain('`source_analyst`');
  expect(read('longform-digest/references/workers.md')).toContain('`source_analyst`');
});

test('model roles resolve latest across the board via models.toml, restrict Google models to the roster and gate Fable', () => {
  const raw = read('conventions/models.md');
  const models = raw.replace(/\s+/g, ' ');
  expect(models).toContain('Every model selector resolves to the **latest** version of that model family in the live host catalog');
  expect(models).toContain('All subagents default to the latest GPT Astra (`gpt-astra`), including skill-spawned researchers, source analysts, implementers, and non-OpenAI-authored code reviews (`reviewer_non_openai`)');
  expect(models).toContain('OpenAI-authored code reviews use the latest Claude Opus (`claude-opus`) instead so every review is cross-family');
  expect(models).toContain('X/Twitter research (`x_research`, including `look-at-this-tweet`) uses the latest Grok (`grok`, with actual X access');
  expect(models).toContain('`interrogate` reviewers, `auto-council` seats and `hill-climb` judges use the council roster below instead.');
  expect(models).toContain('`interrogate` reviewers, `auto-council` seats and `hill-climb` judges draw from it');
  for (const member of ['`gpt-astra`', '`claude-opus`', '`muse-wonder-full`', '`grok`', '`gemini-neon`']) expect(models).toContain(member);
  expect(models).toContain('`council` uses all five');
  expect(models).toContain('Will added Neon as a full, scored member on 2026-11-20');
  expect(models).toContain('starting with Astra');
  expect(read('auto-council/SKILL.md').replace(/\s+/g, ' ')).toContain('Seats draw from the council roster');
  expect(models).toContain('Never use any Google model, including Gemini');
  expect(models).toContain('except the latest Gemini Neon (`gemini-neon`) as a council roster member (below), including its required `ship` review. That includes Gemini Argon and anything else served through Antigravity.');
  expect(models).toContain('Neon is the only Google model allowed, and only in this roster');
  expect(models).toContain('in any role, alone or alongside another model, except the latest Gemini Neon');
  expect(models).toContain("only with Will's manual approval for the task");
  expect(models).toContain('a parent already on Fable is not approval');
  expect(models).toContain('When Will authorizes another model choice for which Fable would otherwise be selected, use the latest Claude Opus instead.');
  expect(models).toContain("These restrictions remain from Will's 2026-10-19 ship instructions (scope: global)");
  for (const superseded of ['another model runs alongside it', 'Never run Gemini Argon']) expect(models).not.toContain(superseded);
  // No role default may name a banned or approval-gated model.
  for (const row of raw.split('\n').filter(line => line.startsWith('| `'))) {
    if (row.startsWith('| `ship_additional_reviewer`')) {
      expect(row).toContain('`gemini-neon`');
      expect(row.replace('`gemini-neon`', '').replace('Gemini Neon', '')).not.toMatch(/gemini|fable/i);
      continue;
    }
    expect(row).not.toMatch(/gemini|fable/i);
    if (row.startsWith('| `council_seat`')) expect(row).toContain('council roster');
    else if (row.startsWith('| `x_research`')) expect(row).toContain('`grok`');
    else expect(row).toContain('`gpt-astra`');
  }
});

test('ship, full-send and full-stop hand off at the 60-turn checkpoint instead of stalling', () => {
  const policy = read('conventions/policy.md').replace(/\s+/g, ' ');
  expect(policy).toContain('While `ship`, `full-send` or `full-stop` is running, write them at PR open and keep watching instead.');
  expect(policy).toContain('At about 60 turns such a run writes both files, stops watching and hands off');
  expect(policy).toContain('hands off to a fresh thread on the same worktree that continues the run under its recorded grant');
  expect(policy).toContain('record the handoff count in STATUS');
  expect(policy).toContain('After two handoffs, or on a host that cannot launch threads, stop and ask with the question tool instead.');
  const t3 = read('conventions/t3-code.md');
  expect(t3).toContain('"existing_worktree"');
  expect(t3).toContain('handles existing feedback first, then watches it');
  expect(t3).toContain('ship, full-send or full-stop');
  for (const path of ['ship/SKILL.md', 'ship/references/pr-handoff.md', 'ship/references/evidence.md', 'show-me-your-work/SKILL.md', 'figure-it-out/references/autonomous-run.md']) {
    expect(read(path).replace(/\s+/g, ' '), path).toContain('as the shared policy describes');
  }
});

test('ship merges the PR when the merge gate passes while honoring no-merge limits', () => {
  const ship = read('ship/SKILL.md').replace(/\s+/g, ' ');
  const handoff = read('ship/references/pr-handoff.md').replace(/\s+/g, ' ');
  const policy = read('conventions/policy.md').replace(/\s+/g, ' ');
  expect(ship).toContain('authorizes the task\'s commits, branch push, PR creation or update, and merging that PR');
  expect(ship).toContain('under a local-only or no-push limit, stop with local verification evidence');
  expect(ship).toContain('under a draft-only limit, open or preserve the PR as a draft');
  expect(ship).toContain('**Watch and merge.**');
  expect(ship).toContain('until: "merged"');
  expect(ship).toContain('When a parent workflow such as `full-send` invokes `ship` for filing or babysitting, return the open PR and current evidence');
  expect(ship).toContain('do not arm carry-forward auto-merge that can land later pushes');
  expect(ship).toContain('never `--admin` or other bypasses');
  expect(ship).toContain('Honor explicit no-merge (including `full-stop` or PR-only requests)');
  expect(ship).toContain('Release publication (tags/releases/artifacts) and deployment still need an explicit grant');
  expect(handoff).toContain('When `ship` owns landing, the merge gate passes and no no-merge limit applies, merge the verified `expectedHeadSha` directly');
  expect(handoff).toContain('leave auto-merge disabled where it can carry forward to later pushes');
  expect(handoff).toContain('never `--admin`');
  expect(handoff).toContain('When a no-merge limit (`full-stop`, PR-only, draft-only, or explicit no-merge) applies');
  expect(policy).toContain('An explicit `ship` invocation or request to ship authorizes scoped commits, branch push, PR creation or update, and merging that PR');
  expect(policy).toContain('never carry-forward auto-merge');
  expect(policy).toContain('Outside `ship` and `full-send`, merging still requires its own explicit grant');
});

test('ship runs no-comments on its own diff before review and reviews behavior changes from cleanup', () => {
  const ship = read('ship/SKILL.md').replace(/\s+/g, ' ');
  const cleanup = ship.indexOf("Before review, run `no-comments` in cleanup mode on the change's own diff");
  expect(cleanup).toBeGreaterThan(-1);
  expect(cleanup).toBeLessThan(ship.indexOf('**Review independently.**'));
  expect(ship).toContain('Pure comment removals or formatting-only edits do not invalidate a review from before the cleanup');
  expect(ship).toContain('the next step reviews the files whose code or test behavior changed');
  const noComments = read('no-comments/SKILL.md').replace(/\s+/g, ' ');
  expect(noComments).toContain('`ship` runs this in cleanup mode on its own diff before review');
  expect(noComments).toContain('never a blanket deletion pass');
  expect(noComments).toContain('ambiguity never authorizes deletion');
  expect(noComments).not.toContain('Never run this as an automatic deletion pass');
  const { capabilities } = JSON.parse(read('wstack/references/capabilities.json'));
  const edges = capabilities.find((entry: { name: string }) => entry.name === 'no-comments').automatic_edges;
  expect(edges.some((edge: { caller: string }) => edge.caller === 'ship')).toBe(true);
});

test('ship and interrogate enforce cross-family review with an additional Neon seat for ship', () => {
  const models = read('conventions/models.md').replace(/\s+/g, ' ');
  expect(models).toContain('Always choose at least one reviewer from a different model family than the model that wrote the changes');
  expect(models).toContain('latest `claude-opus` when an OpenAI model authored the changes');
  expect(models).toContain('`gpt-astra` (latest GPT Astra) for non-OpenAI authors, `claude-opus` (latest Claude Opus) for OpenAI authors');
  const delegation = read('conventions/delegation.md').replace(/\s+/g, ' ');
  expect(delegation).toContain('every code review must use a reviewer from a different model family than the author');
  const ship = read('ship/SKILL.md').replace(/\s+/g, ' ');
  expect(ship).toContain('First determine required review coverage from the change\'s risk/complexity and any explicit user request');
  expect(ship).toContain('require two independent reviewers by default');
  expect(ship).toContain('latest `claude-opus` for OpenAI authors or latest `gpt-astra` for non-OpenAI authors, plus the latest Gemini Neon');
  expect(ship).toContain('escalate to multi-seat `interrogate` (with scratch repro runs) or `council` when risk or complexity warrants it');
  expect(ship).toContain('Credit prior reviews of the current diff only toward matching seats');
  expect(ship).toContain('and base commits did not touch callers or interfaces the PR depends on');
  const interrogate = read('interrogate/SKILL.md').replace(/\s+/g, ' ');
  expect(interrogate).toContain('Always include at least one reviewer from a different model family than the model that authored the changes');
  const fullSend = read('full-send/SKILL.md').replace(/\s+/g, ' ');
  expect(fullSend).toContain('Run `no-comments` and `prune-tests`');
  const catalog = Bun.TOML.parse(read('conventions/models.toml')) as { roles: Record<string, string> };
  expect(catalog.roles.ship_additional_reviewer).toBe('gemini-neon');
  expect(ship).toContain('Keep both seats when you escalate');
  expect(ship).toContain('Prior credit never bypasses risk escalation');
  for (const caller of [fullSend, read('full-stop/SKILL.md').replace(/\s+/g, ' ')]) {
    expect(caller).toContain('cross-family review plus a separate Gemini Neon review');
  }
  for (const file of ['policy.md', 'delegation.md', 'models.md']) {
    expect(read('conventions/' + file)).toMatch(/(?:Neon[^.]{0,100}`ship`|`ship`[^.]{0,100}Neon)/);
  }
});

test('council loads intake rules in time and permits a fully briefed fresh synthesizer', () => {
  const entry = read('auto-council/SKILL.md');
  const panel = read('auto-council/references/panel.md');
  expect(entry).toMatch(/panel procedure.*\n.*before drafting the brief or intake/);
  expect(entry).toContain('A view he holds is context, not evidence');
  const synthesis = panel.split('### 7. Synthesize')[1].split('### 8.')[0];
  for (const required of ['fresh agent', 'common brief', 'intake answers', 'seat briefs', 'outputs', 'replies', 'sources', 'shared method', 'this section', '§8', 'never sits']) expect(synthesis).toContain(required);
});

test('teaching diagnoses unknown prior knowledge and loads issuance rules before lesson checks', () => {
  const entry = read('teach/SKILL.md');
  expect(entry).toMatch(/prior knowledge is unknown[\s\S]*self-report[\s\S]*closed-book diagnostic probes/);
  const lesson = entry.split('**Lesson or practice:**')[1].split('- **Assessment')[0];
  expect(lesson).toContain('references/graph-operations.md');
  expect(lesson).toContain('before issuing its check');
});

test('taste extraction and research privacy/delivery guarantees stay discoverable', () => {
  expect(read('adversarial-thinking/SKILL.md')).toContain('Taste Extraction mode');
  expect(read('adversarial-thinking/references/method.md')).toMatch(/Taste Extraction mode[\s\S]*durable preferences, standards, language and\s+thinking patterns/);
  expect(read('brain-deep-research/references/research.md')).toContain('Include relevant private brain context by default');
  expect(read('brain-deep-research/SKILL.md')).toMatch(/Confirm that no render\s+artifacts remain in the brain repo/);
});

test('principle consumers load the canonical library while keeping their workflow references', () => {
  const consumers: Record<string, string[]> = {
    'figure-it-out/references/bug-fix.md': ['attack-the-premise', 'fix-root-causes'],
    'figure-it-out/references/feature.md': ['outcome-oriented-execution'],
    'architect/references/design-lenses.md': ['experience-first', 'exhaust-the-design-space', 'redesign-from-first-principles'],
    'benchmark-checklist/SKILL.md': ['explain-the-number'],
    'correct/SKILL.md': ['encode-lessons-in-structure'],
    'codebase-design/references/design-rules.md': ['boundary-discipline', 'foundational-thinking', 'make-operations-idempotent', 'migrate-callers-then-delete-legacy-apis', 'subtract-before-you-add'],
    'domain-modeling/SKILL.md': ['model-the-domain'],
    'tdd/SKILL.md': ['test-behavior-not-implementation'],
  };
  for (const [consumer, principles] of Object.entries(consumers)) {
    for (const principle of principles) {
      expect(read(consumer), consumer).toContain(`conventions/principles/${principle}.md`);
      expect(read(`conventions/principles/${principle}.md`).length).toBeGreaterThan(0);
    }
  }
});

test('interrogate proves Act-on findings with reruns and keeps unprovable findings visible', () => {
  const entry = read('interrogate/SKILL.md').replace(/\s+/g, ' ');
  expect(entry).toContain('proves each defect with a run against the real code');
  expect(entry).toContain('A claim without a run is reported as unproven, not dropped.');
  expect(entry).toContain('Rerun the command behind each proven finding');
  expect(entry).toContain('**Act on** holds only findings whose rerun confirmed the failure');
  const lead = read('interrogate/references/lead-judgment.md').replace(/\s+/g, ' ');
  expect(lead).toContain('whose run you reran yourself');
  expect(lead).toContain('defect claims no run has yet shown');
  expect(read('interrogate/references/reviewer-prompt.md')).toContain('Mark a claim you could not run as unproven');
});

test('children start with a fresh context window and council fixes known issues before the audit', () => {
  const delegation = read('conventions/delegation.md').replace(/\s+/g, ' ');
  expect(delegation).toContain('Start every child with a fresh context window, never a fork of the parent conversation.');
  const council = read('council/SKILL.md').replace(/\s+/g, ' ');
  expect(council).toContain('Before auditing, address outstanding PR comments, fix known issues, and run checks');
  expect(council).toContain('Verify each delegate\'s findings against the code as results arrive, but do not edit files until all delegates finish the round.');
  const fullStop = read('full-stop/SKILL.md').replace(/\s+/g, ' ');
  expect(fullStop).toContain('even as a closing "Full stop." that reads like emphasis');
  expect(fullStop).toContain('## WIP on pushback');
  expect(fullStop).toContain('Use the `ship` skill with an explicit **no-merge** limit');
});

test('hill-climb confirms the hill and models, enforces target blindness, and ratchets from a baseline', () => {
  const entry = read('hill-climb/SKILL.md').replace(/\s+/g, ' ');
  expect(entry).toContain('pitch a concise **Climb Spec** and wait for Will\'s confirmation before starting Round 1');
  expect(entry).toContain('*Programmatic oracle:*');
  expect(entry).toContain('*Blind judge panel:*');
  expect(entry).toContain('**Target blindness (mandatory):**');
  expect(entry).toContain('never tell any judge the target score');
  expect(entry).toContain('hill-baseline/<slug>');
  expect(entry).toContain('commit or snapshot the intended in-scope baseline state **before** tagging');
  expect(entry).toContain('**Ratchet immediately after scoring (before any stop rule):**');
  expect(entry).toContain('compute round deltas, ratchet decisions and plateau checks over **common seats**');
  expect(entry).toContain('**Lead triage ("judge of the judges"):**');
  expect(entry).toContain('Never let an aggregate mean hide a lagging category or failed check.');
  expect(entry).toContain('default to `council_roster` in `skills/conventions/models.toml`');
  expect(entry).toContain('default to the parent spawning subagents of its **own type/model**');
  expect(entry).toContain('explicitly offer the latest OpenAI implementer option from `skills/conventions/models.toml`');
  expect(entry).toContain('Verify arrived judge findings against the code or rendered artifacts as results come in, but **do not edit files** until every active judge finishes the round.');
  expect(entry).toContain('Never add tests, wrappers or speculative helpers solely to chase nits or nudge a score once real gaps are addressed');
  const protocol = read('hill-climb/references/protocol.md').replace(/\s+/g, ' ');
  expect(protocol).toContain('Never include any target score');
  expect(protocol).toContain('Never include other judges\' scores');
  expect(protocol).toContain('Audit the oracle first');
  expect(protocol).toContain('`skills/conventions/models.toml`');
  expect(protocol).toContain('flag low-value, redundant or over-engineered tests and abstractions');

  const catalog = Bun.TOML.parse(read('conventions/models.toml')) as {
    roles: Record<string, string>;
    hill_climb: Record<string, string>;
    council_roster: { id: string; provider: string }[];
    approval_gated: Record<string, string>;
  };
  expect(catalog.roles.default_subagent).toBe('gpt-astra');
  expect(catalog.roles.implementer).toBe('gpt-astra');
  expect(catalog.roles.researcher).toBe('gpt-astra');
  expect(catalog.roles.source_analyst).toBe('gpt-astra');
  expect(catalog.roles.x_research).toBe('grok');
  expect(catalog.hill_climb.default_implementer).toBe('parent');
  expect(catalog.hill_climb.openai_implementer_option).toBe('gpt-astra');
  expect(catalog.council_roster.map(seat => seat.id)).toEqual([
    'gpt-astra',
    'claude-opus',
    'muse-wonder-full',
    'grok',
    'gemini-neon',
  ]);
  expect(catalog.approval_gated.claude_fable).toBe('claude-fable');
  expect(catalog.roles.reviewer_non_openai).toBe('gpt-astra');
  for (const [, id] of [
    ...Object.entries(catalog.roles),
    ...Object.entries(catalog.hill_climb),
    ...catalog.council_roster.map(seat => ['council_roster', seat.id] as const),
    ...Object.entries(catalog.approval_gated),
  ]) {
    expect(id).not.toMatch(/\d/);
  }
  expect(read('conventions/models.md')).toContain('[models.toml](models.toml)');
});

test('owning lead can override adversarial review pushback with guardrails across ship, interrogate and full-send', () => {
  const ship = read('ship/SKILL.md').replace(/\s+/g, ' ');
  expect(ship).toContain('Cap ship\'s review loop at **3 rounds**');
  expect(ship).toContain('Decline nits, minor preferences and out-of-scope follow-ups by default');
  expect(ship).toContain('**diff-growth brake**');
  expect(ship).toContain('**50% or 300 LOC**');
  expect(ship).toContain('**"judge of the judges"**');
  expect(ship).toContain('proceed without waiting for reviewer `APPROVE`');
  expect(ship).toContain('reported to the user (what, why, and a confidence interval) and logged under `REVIEW_OVERRIDE` with lead model, reviewer model, confidence interval, and T3 thread');

  const triage = read('ship/references/finding-triage.md').replace(/\s+/g, ' ');
  expect(triage).toContain('**Override (lead decision):**');
  expect(triage).toContain('REVIEW_OVERRIDE | id=<id> | lead=<lead-model> | reviewer=<reviewer-model> | confidence=<low-high%> | thread=<t3-thread-link-or-id> | claim=<what> | why=<reason>');
  expect(triage).toContain('Cap ship review loops at **3 rounds**');
  expect(triage).toContain('**50% or 300 LOC**');
  expect(triage).toContain('Never override a genuine, reproducible correctness, security or data-loss defect in the intended case');

  const fullSend = read('full-send/SKILL.md').replace(/\s+/g, ' ');
  expect(fullSend).toContain('let `ship` run the independent cross-family review');
  expect(fullSend).toContain('any `REVIEW_OVERRIDE` entries for booted findings');
  expect(fullSend).toContain('`Tests kept: none` is fine');

  const interrogate = read('interrogate/SKILL.md').replace(/\s+/g, ' ');
  expect(interrogate).toContain('A passing repro script for a contrived or synthetic edge case outside the stated intent does not qualify for **Act on**—route it to **Noted** or **Dismissed**');
  expect(interrogate).toContain('**"judge of the judges"**');
  expect(interrogate).toContain('logged under `REVIEW_OVERRIDE` with lead model, reviewer model, confidence interval, and T3 thread');
  const lead = read('interrogate/references/lead-judgment.md').replace(/\s+/g, ' ');
  expect(lead).toContain('A passing repro script alone does not make a finding **Act on**');
  expect(lead).toContain('Route contrived or out-of-scope repros to **Noted** or **Dismissed**');
  expect(lead).toContain('REVIEW_OVERRIDE | id=<id> | lead=<lead-model> | reviewer=<reviewer-model> | confidence=<low-high%> | thread=<t3-thread-link-or-id> | claim=<what> | why=<reason>');
  const reviewerPrompt = read('interrogate/references/reviewer-prompt.md').replace(/\s+/g, ' ');
  expect(reviewerPrompt).toContain('do not manufacture contrived or synthetic edge cases outside the stated intent');

  const policy = read('conventions/policy.md').replace(/\s+/g, ' ');
  expect(policy).toContain('adversarial-review lead-override rule');
  expect(policy).toContain('logged in the final reply and PR description under `REVIEW_OVERRIDE`');
});

test('latest GPT Astra (gpt-astra) replaces GPT Sol across all wstack roles and council', () => {
  const catalog = Bun.TOML.parse(read('conventions/models.toml')) as {
    roles: Record<string, string>;
    hill_climb: Record<string, string>;
    council_roster: { id: string }[];
  };
  expect(catalog.roles.default_subagent).toBe('gpt-astra');
  expect(catalog.roles.implementer).toBe('gpt-astra');
  expect(catalog.roles.reviewer_non_openai).toBe('gpt-astra');
  expect(catalog.roles.researcher).toBe('gpt-astra');
  expect(catalog.roles.source_analyst).toBe('gpt-astra');
  expect(catalog.hill_climb.openai_implementer_option).toBe('gpt-astra');
  expect(catalog.council_roster[0]?.id).toBe('gpt-astra');

  const models = read('conventions/models.md').replace(/\s+/g, ' ');
  expect(models).toContain('replacing GPT Sol everywhere');
  expect(models).toContain('GPT Astra leads the council roster');

  const policy = read('conventions/policy.md').replace(/\s+/g, ' ');
  expect(policy).toContain('Latest GPT Astra (`gpt-astra`');
  expect(policy).toContain('replaces GPT Sol across all wstack roles');

  const delegation = read('conventions/delegation.md').replace(/\s+/g, ' ');
  expect(delegation).toContain('Select the latest GPT Astra (`gpt-astra`, from [models.toml](models.toml))');
  expect(delegation).toContain('latest `gpt-astra` for non-OpenAI authors; the latest Claude Opus for OpenAI authors');
});
