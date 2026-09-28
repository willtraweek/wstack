export type ResearchKind =
  | 'medical/scientific'
  | 'historical/geopolitical/economic'
  | 'business/investing/company/market'
  | 'technical/implementation'
  | 'general research';

export interface ClarifyingQuestionOptions {
  maxQuestions?: number;
}

export interface PdfStyleProfileOptions {
  bodyCandidates?: string[];
  displayCandidates?: string[];
  monoSource?: string;
}

export interface PdfStyleProfile {
  required: true;
  rendererSkill: string;
  visualLineage: string;
  pageMood: string;
  bodyCandidates: string[];
  displayCandidates: string[];
  monoSource: string;
  monoUsage: string;
  layout: Record<string, string>;
  citationStyle: Record<string, string>;
  colorNotes: string[];
}

export interface ResearchPlanOptions extends ClarifyingQuestionOptions {
  recency?: string;
  forcePerplexity?: boolean;
  minionModel?: string;
  pdfStyle?: PdfStyleProfileOptions;
}

export interface ResearchPlan {
  topic: string;
  kind: string;
  clarificationBudgetMinutes: string;
  questions: string[];
  sourceLayers: string[];
  usePerplexityResearch: boolean;
  perplexityRole: string;
  outputSections: string[];
  defaultWritesTo: string;
  brainRepoInvariant: string;
  backlinking: {
    required: boolean;
    intent: string;
    steps: string[];
  };
  executionMode: string;
  minionModel: string;
  browserResearch: Record<string, string | boolean>;
  minionHandoff: string;
  finalArtifact: string;
  pdfStyle: PdfStyleProfile;
}

export function classifyTopic(topic: unknown): string;
export function buildClarifyingQuestions(topic: unknown, opts?: ClarifyingQuestionOptions): string[];
export function buildPdfStyleProfile(opts?: PdfStyleProfileOptions): PdfStyleProfile;
export function buildResearchPlan(topic: unknown, opts?: ResearchPlanOptions): ResearchPlan;
export function run(input: unknown): ResearchPlan;
