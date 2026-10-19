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
  required: false;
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
  briefComplete?: boolean;
  saveToBrain?: boolean;
  model?: string;
  /** Legacy caller override; never a default model. Prefer model. */
  minionModel?: string;
  pdfStyle?: PdfStyleProfileOptions;
}

export interface ResearchPlan {
  topic: string;
  kind: string;
  clarificationMode: string;
  questions: string[];
  sourceLayers: string[];
  usePerplexityResearch: boolean;
  perplexityRole: string;
  outputSections: string[];
  saveToBrain: boolean;
  defaultWritesTo: string;
  brainRepoInvariant: string;
  backlinking: {
    required: boolean;
    intent: string;
    steps: string[];
  };
  executionMode: string;
  modelRole: 'researcher';
  modelOverride: string | null;
  browserResearch: Record<string, string | boolean>;
  delegation: string;
  finalArtifact: string;
  pdfStyle: PdfStyleProfile;
}

export function classifyTopic(topic: unknown): string;
export function buildClarifyingQuestions(topic: unknown, opts?: ClarifyingQuestionOptions): string[];
export function buildPdfStyleProfile(opts?: PdfStyleProfileOptions): PdfStyleProfile;
export function buildResearchPlan(topic: unknown, opts?: ResearchPlanOptions): ResearchPlan;
export function run(input: unknown): ResearchPlan;
