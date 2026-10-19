#!/usr/bin/env bun
// Deterministic intake helper for the brain-deep-research skill.
// It does not perform research. It turns a raw topic into a compact
// optional clarification scaffold and output plan; it performs no external work.

const CLASSIFIERS = [
  { kind: 'medical/scientific', terms: ['bpc', 'tendon', 'clinical', 'trial', 'mechanism', 'peptide', 'disease', 'therapy', 'repair'] },
  { kind: 'historical/geopolitical/economic', terms: ['conference', 'war', 'treaty', 'bretton', 'woods', 'monetary', 'empire', 'policy'] },
  { kind: 'business/investing/company/market', terms: ['company', 'market', 'deal', 'investment', 'fund', 'revenue', 'startup', 'competitor'] },
  { kind: 'technical/implementation', terms: ['api', 'code', 'architecture', 'protocol', 'system', 'software', 'model', 'benchmark'] },
];

export function classifyTopic(topic) {
  const text = String(topic ?? '').toLowerCase();
  for (const classifier of CLASSIFIERS) {
    if (classifier.terms.some((term) => text.includes(term))) return classifier.kind;
  }
  return 'general research';
}

export function buildClarifyingQuestions(topic, opts = {}) {
  const kind = classifyTopic(topic);
  const questions = [
    `What do you want to use the ${JSON.stringify(String(topic).trim()).slice(1, -1) || 'topic'} research for: learning, decision support, writing, investing, medical discussion, or implementation? Recommendation/default: decision-grade learning brief unless you specify a concrete use.`,
    'What scope should I include or exclude: timeframe, geography, mechanisms, actors, or adjacent debates? Recommendation/default: include the main mechanism/history plus the two most important adjacent debates; exclude rabbit holes unless they change the conclusion.',
    'What output shape do you want: executive brief, deep dossier, chronology, literature review, practical protocol, or opposing-views memo? Recommendation/default: deep dossier with executive summary, key takeaways, evidence notes, and practical implications.',
    'What evidence standard should govern: primary sources, academic papers, trials, official data, reputable journalism, market data, or expert commentary? Recommendation/default: strongest available primary sources plus high-quality secondary synthesis, with source strength labeled.',
    'Any risk posture or sensitivities: medical/legal/financial caution, privacy, or uncertainty tolerance? Recommendation/default: assume expert oversight is present, avoid boilerplate professional-advice disclaimers, include relevant private context by default, and allow speculation when clearly labeled.',
  ];

  if (kind === 'medical/scientific') {
    questions.push('Should I emphasize mechanisms, animal/preclinical evidence, human clinical evidence, safety, dosing/legal status, or practical implications? Recommendation/default: separate animal/preclinical evidence from human clinical evidence, state safety/regulatory constraints plainly, and avoid boilerplate clinician-disclaimer language.');
  } else if (kind === 'historical/geopolitical/economic') {
    questions.push('Should I emphasize chronology, major actors, institutional design, economic consequences, historiography, or present-day relevance? Recommendation/default: chronology + institutional design + present-day relevance.');
  } else if (kind === 'business/investing/company/market') {
    questions.push('Should I emphasize market structure, unit economics, competitive landscape, risks, valuation implications, or monitoring signals? Recommendation/default: market structure + risks + monitoring signals, with valuation implications separated as analysis or speculation when appropriate.');
  } else if (kind === 'technical/implementation') {
    questions.push('Should I emphasize architecture, tradeoffs, implementation steps, benchmarks, failure modes, or build-vs-buy implications? Recommendation/default: architecture + tradeoffs + failure modes first, implementation steps second.');
  }

  const maxQuestions = Number.isInteger(opts.maxQuestions) ? opts.maxQuestions : 6;
  return questions.slice(0, Math.max(1, Math.min(maxQuestions, questions.length)));
}

export function buildPdfStyleProfile(opts = {}) {
  return {
    required: false,
    rendererSkill: 'host HTML rendering when useful; PDF optional when visually acceptable',
    visualLineage: 'Willipedia / Wikiwand-style responsive reading room',
    pageMood: 'warm paper, bistre ink, oxblood accents, dense-but-readable scholarly layout',
    bodyCandidates: opts.bodyCandidates ?? ['Source Serif 4', 'Fraunces', 'EB Garamond', 'Iowan Old Style', 'Charter'],
    displayCandidates: opts.displayCandidates ?? ['Fraunces', 'Source Serif 4 Display'],
    monoSource: opts.monoSource ?? 'available licensed BerkeleyMono; system monospace fallback',
    monoUsage: 'code blocks, citations/debug blocks, data snippets, and command transcripts only',
    layout: {
      proseWidth: '68-72ch equivalent',
      lineHeight: '1.42-1.55 for reports; avoid ornamental looseness',
      htmlShell: 'responsive article shell with warm paper, readable max-width, optional sticky reader-aid TOC, and no ornamental whitespace',
      pdfMargins: '0.55-0.70in on Letter only if PDF is rendered; preserve readability without wasting pages',
      toc: 'HTML sidebar/sticky TOC only when useful; PDF TOC off by default and never as a corporate-looking whitespace page',
    },
    citationStyle: {
      inline: 'short source keys such as [S01] or [Source: S01], not full URLs',
      registry: 'full titles, URLs/slugs, publishers, dates, and access context collected in a Source Registry / References section',
    },
    colorNotes: ['cream paper', 'near-black/bistre text', 'subtle rules', 'oxblood accent for section furniture'],
  };
}

export function buildResearchPlan(topic, opts = {}) {
  const kind = classifyTopic(topic);
  const recency = opts.recency ?? (kind.includes('business') || kind.includes('technical') ? 'month' : 'none');
  return {
    topic: String(topic ?? '').trim(),
    kind,
    clarificationMode: 'only material unresolved gaps; reuse a sufficient brief',
    questions: opts.briefComplete ? [] : buildClarifyingQuestions(topic, opts),
    sourceLayers: [
      'brain-first lookup with gbrain search/query',
      'primary or high-authority sources',
      'secondary synthesis and expert interpretation',
      'contrarian or critical sources',
      'currentness check for mutable facts',
    ],
    usePerplexityResearch: recency !== 'none' || opts.forcePerplexity === true,
    perplexityRole: 'Use perplexity-research for freshness deltas against brain context; do not use it as a substitute for final synthesis or citation verification.',
    outputSections: [
      'Executive Summary',
      'Key Takeaways',
      'Scope and Assumptions',
      'Background / Context',
      'Main Analysis',
      'Evidence and Source Notes',
      'Open Questions / Uncertainties',
      'Practical Implications',
      'Further Reading',
    ],
    saveToBrain: opts.saveToBrain === true,
    defaultWritesTo: 'when authorized, file by primary subject; research/ fallback as Markdown only',
    brainRepoInvariant: 'Do not leave generated HTML/PDF/scripts/images in the brain repo; store reading artifacts outside the resolved brain repository.',
    backlinking: {
      required: true,
      intent: 'force possible backlinking after the Markdown report is complete so it joins the brain graph',
      steps: [
        'search/query brain for major entities, concepts, projects, companies, people, and prior notes',
        'add high-confidence explicit [[wikilinks]] to existing pages where useful',
        'run gbrain extract links on the saved page or research type when available',
        'run gbrain check-backlinks fix --dry-run, then apply safe fixes or report blockers',
      ],
    },
    executionMode: 'owner-led research; optionally delegate bounded source gathering through the host',
    modelRole: 'researcher',
    modelOverride: opts.model ?? opts.minionModel ?? null,
    browserResearch: {
      requiredForWebResearch: false,
      requiredForDynamicEvidence: true,
      toolPreference: 'available host browser when rendered or authenticated evidence requires it',
      purpose: 'inspect rendered pages, follow source trails, capture citation metadata, and verify important web claims beyond static fetches',
    },
    delegation: 'Resolve researcher through shared models.md and hosts.md; pass the scoped delegation capsule. The owner verifies sources, synthesizes, and saves only when requested or already authorized.',
    finalArtifact: 'cited Markdown brief/report; HTML reading copy for substantial or requested work; PDF optional only when visually acceptable',
    pdfStyle: buildPdfStyleProfile(opts.pdfStyle ?? {}),
  };
}

export function run(input) {
  if (input == null || String(input).trim() === '') {
    throw new Error('topic is required');
  }
  return buildResearchPlan(String(input));
}

if (import.meta.main) {
  const topic = process.argv.slice(2).join(' ');
  console.log(JSON.stringify(run(topic), null, 2));
}
