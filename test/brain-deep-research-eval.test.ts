import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildResearchPlan } from '../skills/brain-deep-research/scripts/brain-deep-research.mjs';

// Entrypoint plus conditional references form the research contract. These are
// static contract checks, not a claim of model execution or live source coverage.
const readSkill = (path: string) => readFileSync(join(import.meta.dir, '../skills/brain-deep-research', path), 'utf8');
const skillText = readSkill('SKILL.md');
const researchText = readSkill('references/research.md');
const persistenceText = readSkill('references/persistence.md');
const presentationText = readSkill('references/presentation.md');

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

describe('brain-deep-research planning and documented contract', () => {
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
    expect(researchText).toContain('For medical, legal, or financial topics');
    expect(skillText).toContain('Every durable factual claim needs inline provenance');
  });

  it('preserves scoped risk and privacy standards in the research reference', () => {
    expect(skillText).toContain('For each clarifying question, provide a recommendation or default');
    expect(researchText).toContain('professional oversight are present');
    expect(researchText).toContain('Do not add boilerplate');
    expect(researchText).toContain('Include relevant private brain context by default');
    expect(researchText).toContain('informed speculation is welcome');
  });

  it('uses shared research roles and existing authority instead of a fixed minion recipe', () => {
    expect(skillText).toContain('models.md');
    expect(skillText).toContain('researcher');
    expect(skillText).toContain('selected host guidance');
    expect(skillText).not.toMatch(/gemma4:|hermes chat|browser-use\/browser-harness/);
    expect(skillText).toContain('save to GBrain when requested or already authorized');
  });

  it('keeps presentation and filing requirements available without forcing them on every answer', () => {
    expect(presentationText).toContain('Willipedia/Wikiwand-style reading-room aesthetic');
    expect(presentationText).toContain('Source Serif 4');
    expect(presentationText).toContain('Berkeley Mono');
    expect(presentationText).toContain('0.55–0.70in margins');
    expect(presentationText).toContain('Never render long raw URLs in every paragraph');
    expect(persistenceText).toContain('Brain repo invariant');
    expect(persistenceText).toContain('backlink/link pass');
    expect(persistenceText).toContain('gbrain check-backlinks fix --dir <brain-repo> --dry-run');
    expect(persistenceText).toContain('Retrieve the exact saved slug');
  });
});
