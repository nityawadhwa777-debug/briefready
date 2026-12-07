export type RequirementCategory =
  | 'functional'
  | 'non_functional'
  | 'page'
  | 'feature'
  | 'deliverable'
  | 'deadline'
  | 'constraint'
  | 'integration'
  | 'role'
  | 'responsibility';

export type RequirementState = 'confirmed' | 'unclear' | 'missing';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  company: string;
  role: string;
  authProvider: 'email' | 'google';
  createdAt: string;
}

export interface StructuredIntake {
  clientName: string;
  clientEmail: string;
  companyName: string;
  projectName: string;
  category: string;
  description: string;
  businessObjective: string;
  targetAudience: string;
  requiredPages: string;
  requiredFeatures: string;
  userRoles: string;
  authRequirements: string;
  thirdPartyIntegrations: string;
  techStack: string;
  designPreferences: string;
  contentOwnership: string;
  budgetRange: string;
  expectedDeadline: string;
  constraints: string;
  successCriteria: string;
}

export interface ExtractedRequirement {
  id: string;
  category: RequirementCategory;
  title: string;
  description: string;
  sourceQuote: string;
  confidence: 'high' | 'medium' | 'low';
  status: RequirementState;
  needsEvidenceVerification: boolean;
  verificationNote?: string;
}

export interface AmbiguityItem {
  id: string;
  term: string;
  sourceQuote: string;
  reasonUnclear: string;
  clarificationOptions: string[];
  resolutionStatus: 'open' | 'clarified';
  selectedClarification?: string;
}

export interface MissingInfoItem {
  id: string;
  domain: string;
  title: string;
  whyItMatters: string;
  severity: 'high' | 'medium' | 'low';
  status: 'missing' | 'provided';
  userResponse?: string;
}

export interface ClarificationQuestion {
  id: string;
  priority: 'High' | 'Medium' | 'Low';
  category: string;
  question: string;
  contextQuote: string;
  answered: boolean;
  answer?: string;
}

export interface ProjectBrief {
  overview: string;
  businessObjective: string;
  confirmedRequirements: string[];
  unclearRequirements: string[];
  missingInformation: string[];
  functionalSpecifications: string[];
  nonFunctionalSpecifications: string[];
  deliverables: string[];
  constraints: string[];
  pendingDecisions: string[];
  acceptanceCriteria: string[];
  richHtml?: string;
}

export interface ScopeChangeAnalysis {
  baselineVersion: number;
  comparedVersion: number;
  summary: string;
  addedRequirements: Array<{ item: string; impact: string }>;
  removedRequirements: Array<{ item: string; impact: string }>;
  modifiedRequirements: Array<{ before: string; after: string; impact: string }>;
  scopeExpansionLevel: 'none' | 'moderate' | 'significant';
  deadlineImpact: string;
  costImpact: string;
}

export interface EffortEstimate {
  totalHoursMin: number;
  totalHoursMax: number;
  durationWeeksMin: number;
  durationWeeksMax: number;
  complexity: 'Low' | 'Medium' | 'High' | 'Enterprise';
  recommendedTeam: Array<{ role: string; allocation: string }>;
  costRangeMinUsd: number;
  costRangeMaxUsd: number;
  confidence: 'Low' | 'Medium' | 'High';
  assumptions: string[];
  uncertaintyFactors: string[];
  isEstimateDisclaimer: string;
}

export interface ConflictItem {
  id: string;
  requirementA: string;
  evidenceA: string;
  requirementB: string;
  evidenceB: string;
  conflictReason: string;
  resolutionOptions: string[];
  status: 'pending' | 'resolved';
  selectedResolution?: string;
}

export interface SimulationAddedFeature {
  id: string;
  name: string;
  hours: number;
  costUsd: number;
  complexityDelta: number;
}

export interface SimulationScenario {
  id: string;
  name: string;
  addedFeatures: SimulationAddedFeature[];
  removedRequirementIds: string[];
  modifiedNotes: Array<{ id: string; note: string; hoursDelta: number }>;
  baselineHoursMin: number;
  baselineHoursMax: number;
  simulatedHoursMin: number;
  simulatedHoursMax: number;
  baselineDurationWeeks: number;
  simulatedDurationWeeks: number;
  baselineCostMin: number;
  baselineCostMax: number;
  simulatedCostMin: number;
  simulatedCostMax: number;
  dependencyImpacts: string[];
  complexityRating: 'Low' | 'Medium' | 'High' | 'Enterprise';
  createdAt: string;
}

export interface TestCaseItem {
  id: string;
  requirementId: string;
  requirementTitle: string;
  sourceQuote: string;
  testCaseId: string;
  description: string;
  expectedResult: string;
  status: 'pending' | 'pass' | 'fail';
}

export interface FullIntelligenceAnalysis {
  extractedRequirements: ExtractedRequirement[];
  ambiguities: AmbiguityItem[];
  missingInformation: MissingInfoItem[];
  clarificationQuestions: ClarificationQuestion[];
  projectBrief: ProjectBrief;
  scopeChangeRadar: ScopeChangeAnalysis | null;
  effortEstimate: EffortEstimate;
  conflicts: ConflictItem[];
  testCases: TestCaseItem[];
  integrityAuditNotes: string[];
}

export interface ProjectVersion {
  id: string;
  projectId: string;
  versionNumber: number;
  label: string;
  rawInputText: string;
  structuredIntake: StructuredIntake | null;
  analysis: FullIntelligenceAnalysis;
  createdAt: string;
}

export type ProjectStatus =
  | 'draft'
  | 'needs_clarification'
  | 'validated'
  | 'brief_ready';

export type IntakeMode = 'structured' | 'upload_paste' | 'demo_file';

export type AnalysisMode = 'live_ai' | 'deterministic_demo';

export interface ProjectRecord {
  id: string;
  userId: string;
  name: string;
  clientName: string;
  companyName: string;
  category: string;
  status: ProjectStatus;
  isDemo: boolean;
  analysisMode: AnalysisMode;
  completenessScore: number;
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  highRiskCount: number;
  currentVersionNumber: number;
  intakeMode: IntakeMode;
  rawInputText: string;
  structuredIntake: StructuredIntake | null;
  sourceFileName: string | null;
  analysis: FullIntelligenceAnalysis;
  simulations: SimulationScenario[];
  versions?: ProjectVersion[];
  createdAt: string;
  updatedAt: string;
}

export type ExportDocType =
  | 'project_brief'
  | 'requirement_checklist'
  | 'client_questionnaire'
  | 'risk_analysis'
  | 'test_cases';

export type ExportFormat = 'pdf' | 'docx';
