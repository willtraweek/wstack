import { describe, expect, it } from 'bun:test';
import { buildClarifyingQuestions, buildPdfStyleProfile, buildResearchPlan, classifyTopic, run } from '../skills/brain-deep-research/scripts/brain-deep-research.mjs';

describe('brain-deep-research intake helper', () => {
  it('requires a topic', () => {
    expect(() => run('')).toThrow('topic is required');
    expect(() => run(null)).toThrow('topic is required');
  });

  it('classifies medical/scientific topics and asks evidence-specific questions', () => {
    expect(classifyTopic('How does BPC-157 affect tendon repair?')).toBe('medical/scientific');
    const questions = buildClarifyingQuestions('How does BPC-157 affect tendon repair?');
    expect(questions.length).toBeGreaterThanOrEqual(5);
    expect(questions.join(' ')).toContain('human clinical evidence');
    expect(questions.every((q) => q.includes('Recommendation/default:'))).toBe(true);
  });

  it('classifies historical/economic topics', () => {
    expect(classifyTopic('The Bretton Woods Conference')).toBe('historical/geopolitical/economic');
    const plan = buildResearchPlan('The Bretton Woods Conference');
    expect(plan.sourceLayers[0]).toContain('brain-first');
    expect(plan.defaultWritesTo).toContain('research/');
    expect(plan.defaultWritesTo).toContain('Markdown only');
    expect(plan.brainRepoInvariant).toContain('Do not leave generated HTML/PDF');
    expect(plan.backlinking.required).toBe(true);
    expect(plan.backlinking.intent).toContain('force possible backlinking');
    expect(plan.backlinking.steps.join(' ')).toContain('[[wikilinks]]');
    expect(plan.backlinking.steps.join(' ')).toContain('gbrain check-backlinks fix --dry-run');
  });

  it('uses Perplexity for freshness deltas when recency is requested', () => {
    const plan = buildResearchPlan('current state of a private credit market', { recency: 'week' });
    expect(plan.usePerplexityResearch).toBe(true);
    expect(plan.perplexityRole).toContain('freshness deltas');
  });

  it('plans source-first research through shared roles with conditional browser and presentation', () => {
    const plan = buildResearchPlan('The Bretton Woods Conference');
    expect(plan.modelRole).toBe('researcher');
    expect(plan.modelOverride).toBeNull();
    expect(plan.browserResearch.requiredForWebResearch).toBe(false);
    expect(plan.browserResearch.requiredForDynamicEvidence).toBe(true);
    expect(plan.pdfStyle.required).toBe(false);
    expect(plan.pdfStyle.visualLineage).toContain('Willipedia');
    expect(plan.pdfStyle.layout.htmlShell).toContain('responsive article shell');
    expect(plan.pdfStyle.layout.pdfMargins).toContain('0.55-0.70in');
    expect(plan.pdfStyle.citationStyle.inline).toContain('not full URLs');
    expect(plan.pdfStyle.citationStyle.registry).toContain('Source Registry');
  });

  it('reuses a complete brief without asking another questionnaire or authorizing a save', () => {
    const plan = buildResearchPlan('Bretton Woods', { briefComplete: true });
    expect(plan.questions).toEqual([]);
    expect(plan.saveToBrain).toBe(false);
    expect(buildResearchPlan('Bretton Woods', { saveToBrain: true }).saveToBrain).toBe(true);
  });

  it('preserves explicit model overrides without making a provider a default', () => {
    expect(buildResearchPlan('topic', { model: 'explicit-model' }).modelOverride).toBe('explicit-model');
    expect(buildResearchPlan('topic', { minionModel: 'legacy-explicit-model' }).modelOverride).toBe('legacy-explicit-model');
    expect(buildResearchPlan('topic', { model: 'current', minionModel: 'legacy' }).modelOverride).toBe('current');
  });

  it('keeps Berkeley Mono scoped to mono blocks', () => {
    const profile = buildPdfStyleProfile();
    expect(profile.monoSource).toContain('BerkeleyMono');
    expect(profile.monoUsage).toContain('code blocks');
  });

  it('includes the scoped research risk posture defaults', () => {
    const questions = buildClarifyingQuestions('current state of a private credit market', { maxQuestions: 6 });
    const riskQuestion = questions.find((q) => q.includes('risk posture'));
    expect(riskQuestion).toContain('medical/legal/financial caution');
    expect(riskQuestion).toContain('assume expert oversight is present');
    expect(riskQuestion).toContain('avoid boilerplate professional-advice disclaimers');
    expect(riskQuestion).toContain('include relevant private context by default');
    expect(riskQuestion).toContain('allow speculation when clearly labeled');
  });
});
