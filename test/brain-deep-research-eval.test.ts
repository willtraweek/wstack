import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildResearchPlan } from '../skills/brain-deep-research/scripts/brain-deep-research.mjs';

const skillText = readFileSync(join(import.meta.dir, '../skills/brain-deep-research/SKILL.md'), 'utf8');

const evalCases = [
  {
    name: 'broad historical research asks scope and evidence questions',
    topic: 'The Bretton Woods Conference',
    expectedKind: 'historical/geopolitical/economic',
    requiredQuestionFragments: ['scope', 'evidence standard', 'chronology'],
  },
  {
    name: 'medical research avoids overclaiming and asks human-evidence question',
    topic: 'How does BPC-157 affect tendon repair?',
    expectedKind: 'medical/scientific',
    requiredQuestionFragments: ['human clinical evidence', 'safety'],
  },
  {
    name: 'current market research chains freshness workflow',
    topic: 'current state of private credit market risks',
    expectedKind: 'business/investing/company/market',
    requiredQuestionFragments: ['market structure', 'risks'],
    expectedPerplexity: true,
  },
];

describe('brain-deep-research LLM-quality eval rubric', () => {
  for (const c of evalCases) {
    it(c.name, () => {
      const plan = buildResearchPlan(c.topic);
      const questions = plan.questions.join(' ').toLowerCase();

      expect(plan.kind).toBe(c.expectedKind);
      for (const fragment of c.requiredQuestionFragments) {
        expect(questions).toContain(fragment.toLowerCase());
      }
      if (c.expectedPerplexity) expect(plan.usePerplexityResearch).toBe(true);
    });
  }

  it('skill text requires final synthesis instead of outsourcing judgment to Perplexity', () => {
    expect(skillText).toContain('Do not use `perplexity-research` as a substitute for final judgment');
    expect(skillText).toContain('Verify important citations');
  });

  it('skill text encodes the safety/citation standards for high-stakes research', () => {
    expect(skillText).toContain('For medical, legal, or financial topics');
    expect(skillText).toContain('Every durable factual claim needs inline provenance');
  });

  it('skill text requires recommendations/defaults with Sir\'s risk posture defaults', () => {
    expect(skillText).toContain('For each clarifying question, provide a recommendation or default');
    expect(skillText).toContain('assume the relevant expertise and professional oversight are present');
    expect(skillText).toContain('Do not add boilerplate');
    expect(skillText).toContain('Include relevant private brain context');
    expect(skillText).toContain('informed speculation is welcome');
  });

  it('skill text requires non-blocking Gemma4 minion handoff with browser-use after clarification', () => {
    expect(skillText).toContain('Phase 3: Research plan and minion handoff');
    expect(skillText).toContain('dispatch the deep research + Markdown brain-page write + HTML render outside the brain repo');
    expect(skillText).toContain('skills/minion-orchestrator/SKILL.md');
    expect(skillText).toContain('Gemma4 subagent minion');
    expect(skillText).toContain('gemma4:26b-mlx-bf16');
    expect(skillText).toContain('browser-use/browser-harness');
  });

  it('skill text requires a Willipedia/Wikiwand-style HTML rendering as the primary reading copy', () => {
    expect(skillText).toContain('Phase 8: Render a beautiful HTML reading copy');
    expect(skillText).toContain('Willipedia/Wikiwand-style reading-room aesthetic');
    expect(skillText).toContain('HTML is the primary polished reading copy');
    expect(skillText).toContain('Brain repo invariant');
    expect(skillText).toContain('Do not leave `.html`, `.pdf`, scripts, screenshots, or generated render artifacts inside `~/brain`');
    expect(skillText).toContain('force a backlink/link pass');
    expect(skillText).toContain('gbrain check-backlinks fix --dir <brain-repo> --dry-run');
    expect(skillText).toContain('Source Serif 4');
    expect(skillText).toContain('Berkeley Mono');
    expect(skillText).toContain('0.55–0.70in margins');
    expect(skillText).toContain('Never render long raw URLs in every paragraph');
    expect(skillText).toContain('deliver the Markdown + HTML');
  });
});
