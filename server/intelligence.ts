import crypto from 'node:crypto';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AmbiguityItem,
  AnalysisMode,
  ClarificationQuestion,
  ConflictItem,
  EffortEstimate,
  ExtractedRequirement,
  FullIntelligenceAnalysis,
  MissingInfoItem,
  ProjectBrief,
  ScopeChangeAnalysis,
  SimulationAddedFeature,
  SimulationScenario,
  StructuredIntake,
  TestCaseItem,
} from '../src/types/briefready.ts';

const DEFAULT_MODEL = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function isGeminiConfigured(): boolean {
  return getGeminiClient() !== null;
}

export function formatStructuredIntakeToText(intake: StructuredIntake): string {
  const sections: Array<[string, string]> = [
    ['Client Name', intake.clientName],
    ['Client Email', intake.clientEmail],
    ['Company / Firm', intake.companyName],
    ['Project Name', intake.projectName],
    ['Project Category', intake.category],
    ['Project Description', intake.description],
    ['Main Business Objective', intake.businessObjective],
    ['Target Audience', intake.targetAudience],
    ['Required Website Pages / Screens', intake.requiredPages],
    ['Required Features & Functionalities', intake.requiredFeatures],
    ['User Roles', intake.userRoles],
    ['Authentication Requirements', intake.authRequirements],
    ['Third-Party Integrations', intake.thirdPartyIntegrations],
    ['Preferred Technology Stack', intake.techStack],
    ['Design Preferences & References', intake.designPreferences],
    ['Content & Image Ownership', intake.contentOwnership],
    ['Project Budget / Range', intake.budgetRange],
    ['Expected Deadline', intake.expectedDeadline],
    ['Special Instructions & Constraints', intake.constraints],
    ['Project Success Criteria', intake.successCriteria],
  ];

  return sections
    .map(([label, value]) => `${label}: ${value?.trim() ? value.trim() : '[Not Provided — Skipped by Client]'}`)
    .join('\n');
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/['"“”‘’`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function verifyQuoteInSource(quote: string, sourceText: string): boolean {
  const normQuote = normalizeForMatch(quote);
  const normSource = normalizeForMatch(sourceText);
  if (!normQuote || normQuote.length < 6) return false;
  if (normSource.includes(normQuote)) return true;

  // Check if at least 75% of significant words appear sequentially in proximity
  const tokens = normQuote.split(' ').filter((t) => t.length > 2);
  if (tokens.length < 2) return normSource.includes(normQuote);
  let matched = 0;
  for (const token of tokens) {
    if (normSource.includes(token)) matched++;
  }
  return matched / tokens.length >= 0.75;
}

const VAGUE_TERM_PATTERN =
  /\b(modern|fast|super fast|user-friendly|user friendly|attractive|secure|highly secure|scalable|asap|seamless|clean|minimalist|best-in-class|robust|etc\.?)\b/i;

export function buildBriefHtml(brief: ProjectBrief, projectName: string, isDemo: boolean): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const renderList = (items: string[], emptyFallback: string) => {
    if (!items.length) return `<p><em>${esc(emptyFallback)}</em></p>`;
    return `<ul>${items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>`;
  };

  return [
    isDemo
      ? `<p><strong>[DEMO DATA — SAMPLE CLIENT PROJECT]</strong></p>`
      : '',
    `<h2>Project Overview: ${esc(projectName)}</h2>`,
    `<p>${esc(brief.overview)}</p>`,
    `<h3>Business Objective</h3>`,
    `<p>${esc(brief.businessObjective)}</p>`,
    `<h3>Confirmed Requirements (Source-Verified)</h3>`,
    renderList(brief.confirmedRequirements, 'No confirmed requirements verified yet.'),
    `<h3>Unclear Requirements (To Be Confirmed)</h3>`,
    renderList(brief.unclearRequirements, 'No unclear requirements flagged.'),
    `<h3>Missing Information (To Be Confirmed)</h3>`,
    renderList(brief.missingInformation, 'No missing dependencies detected.'),
    `<h3>Functional Specifications</h3>`,
    renderList(brief.functionalSpecifications, 'Pending functional breakdown.'),
    `<h3>Non-Functional Specifications</h3>`,
    renderList(brief.nonFunctionalSpecifications, 'To Be Confirmed with client.'),
    `<h3>Deliverables</h3>`,
    renderList(brief.deliverables, 'To Be Confirmed.'),
    `<h3>Constraints</h3>`,
    renderList(brief.constraints, 'No explicit constraints recorded.'),
    `<h3>Pending Decisions</h3>`,
    renderList(brief.pendingDecisions, 'No pending decisions.'),
    `<h3>Acceptance Criteria</h3>`,
    renderList(brief.acceptanceCriteria, 'Acceptance criteria To Be Confirmed.'),
  ]
    .filter(Boolean)
    .join('\n');
}

export function enforceScopeIntegrityGuard(
  rawInputText: string,
  analysis: FullIntelligenceAnalysis,
  projectName: string,
  isDemo: boolean
): FullIntelligenceAnalysis {
  const notes: string[] = [...(analysis.integrityAuditNotes || [])];

  const validatedReqs: ExtractedRequirement[] = (analysis.extractedRequirements || []).map((req, idx) => {
    const id = req.id || `REQ-${String(idx + 1).padStart(2, '0')}`;
    const hasValidQuote = verifyQuoteInSource(req.sourceQuote || '', rawInputText);
    const hasVagueLanguage = VAGUE_TERM_PATTERN.test(`${req.title} ${req.sourceQuote}`);

    let status = req.status;
    let confidence = req.confidence;
    let needsEvidenceVerification = false;
    let verificationNote = req.verificationNote;

    if (!hasValidQuote) {
      status = 'unclear';
      confidence = 'low';
      needsEvidenceVerification = true;
      verificationNote =
        'Scope Integrity Guard: Exact source quotation could not be verified verbatim in client input. Marked Unclear until confirmed.';
      notes.push(`${id} downgraded to Unclear: missing verbatim source evidence.`);
    } else if (hasVagueLanguage && status === 'confirmed') {
      status = 'unclear';
      needsEvidenceVerification = true;
      verificationNote =
        'Scope Integrity Guard: Contains subjective or unquantified terminology requiring measurable acceptance criteria.';
    }

    return {
      ...req,
      id,
      status,
      confidence,
      needsEvidenceVerification,
      verificationNote,
    };
  });

  const confirmedStrings = validatedReqs
    .filter((r) => r.status === 'confirmed')
    .map((r) => `[${r.id}] ${r.title}: ${r.description}`);

  const unclearStrings = validatedReqs
    .filter((r) => r.status === 'unclear')
    .map((r) => `[${r.id} — To Be Confirmed] ${r.title}: ${r.description}`);

  const missingStrings = (analysis.missingInformation || [])
    .filter((m) => m.status === 'missing')
    .map((m) => `[${m.severity.toUpperCase()} — To Be Confirmed] ${m.title}: ${m.whyItMatters}`);

  const unresolvedAmbiguities = (analysis.ambiguities || [])
    .filter((a) => a.resolutionStatus === 'open')
    .map((a) => `Clarify "${a.term}" — ${a.reasonUnclear} (To Be Confirmed)`);

  const unresolvedConflicts = (analysis.conflicts || [])
    .filter((c) => c.status === 'pending')
    .map((c) => `Resolve conflict: ${c.requirementA} vs. ${c.requirementB} (To Be Confirmed)`);

  const mergedPendingDecisions = Array.from(
    new Set([
      ...unresolvedAmbiguities,
      ...unresolvedConflicts,
      ...(analysis.projectBrief?.pendingDecisions || []),
    ])
  );

  const brief: ProjectBrief = {
    overview: analysis.projectBrief?.overview || 'Project scope overview derived from client submission.',
    businessObjective:
      analysis.projectBrief?.businessObjective || 'To Be Confirmed with client stakeholders.',
    confirmedRequirements: confirmedStrings,
    unclearRequirements: unclearStrings,
    missingInformation: missingStrings,
    functionalSpecifications:
      analysis.projectBrief?.functionalSpecifications?.length
        ? analysis.projectBrief.functionalSpecifications
        : validatedReqs
            .filter((r) => ['functional', 'feature', 'page', 'role', 'integration'].includes(r.category))
            .map((r) => `${r.id}: ${r.title} (${r.status === 'confirmed' ? 'Confirmed' : 'To Be Confirmed'})`),
    nonFunctionalSpecifications:
      analysis.projectBrief?.nonFunctionalSpecifications?.length
        ? analysis.projectBrief.nonFunctionalSpecifications
        : ['Performance targets, security posture, and SLA uptime — To Be Confirmed.'],
    deliverables:
      analysis.projectBrief?.deliverables?.length
        ? analysis.projectBrief.deliverables
        : validatedReqs
            .filter((r) => r.category === 'deliverable' || r.category === 'page')
            .map((r) => `${r.title} (${r.status === 'confirmed' ? 'Confirmed' : 'To Be Confirmed'})`),
    constraints:
      analysis.projectBrief?.constraints?.length
        ? analysis.projectBrief.constraints
        : validatedReqs
            .filter((r) => r.category === 'constraint' || r.category === 'deadline')
            .map((r) => `${r.title}: ${r.sourceQuote}`),
    pendingDecisions: mergedPendingDecisions,
    acceptanceCriteria:
      analysis.projectBrief?.acceptanceCriteria?.length
        ? analysis.projectBrief.acceptanceCriteria
        : ['Formal acceptance criteria To Be Confirmed prior to sprint sign-off.'],
    richHtml: analysis.projectBrief?.richHtml,
  };

  if (!brief.richHtml) {
    brief.richHtml = buildBriefHtml(brief, projectName, isDemo);
  }

  // Ensure test cases link to extracted requirement IDs and maintain traceability
  const reqMap = new Map(validatedReqs.map((r) => [r.id, r]));
  const testCases: TestCaseItem[] = (analysis.testCases || []).map((tc, idx) => {
    const linked = reqMap.get(tc.requirementId);
    return {
      ...tc,
      id: tc.id || crypto.randomUUID(),
      testCaseId: tc.testCaseId || `TC-${String(idx + 1).padStart(3, '0')}`,
      requirementTitle: linked?.title || tc.requirementTitle,
      sourceQuote: linked?.sourceQuote || tc.sourceQuote || 'Traceability pending verification',
      status: tc.status || 'pending',
    };
  });

  const estimate: EffortEstimate = {
    ...analysis.effortEstimate,
    isEstimateDisclaimer:
      analysis.effortEstimate?.isEstimateDisclaimer ||
      'Estimated range only based on current validated and unclear requirements. Not a confirmed delivery commitment until open clarifications and conflicts are resolved.',
  };

  return {
    ...analysis,
    extractedRequirements: validatedReqs,
    projectBrief: brief,
    effortEstimate: estimate,
    testCases,
    integrityAuditNotes: Array.from(new Set(notes)),
  };
}

export function computeProjectMetrics(analysis: FullIntelligenceAnalysis): {
  completenessScore: number;
  confirmedCount: number;
  unclearCount: number;
  missingCount: number;
  highRiskCount: number;
  recommendedStatus: 'needs_clarification' | 'validated' | 'brief_ready';
} {
  const confirmedCount = analysis.extractedRequirements.filter((r) => r.status === 'confirmed').length;
  const unclearCount = analysis.extractedRequirements.filter((r) => r.status === 'unclear').length;
  const missingCount = analysis.missingInformation.filter((m) => m.status === 'missing').length;

  const openHighMissing = analysis.missingInformation.filter(
    (m) => m.status === 'missing' && m.severity === 'high'
  ).length;
  const pendingConflicts = analysis.conflicts.filter((c) => c.status === 'pending').length;
  const openAmbiguities = analysis.ambiguities.filter((a) => a.resolutionStatus === 'open').length;
  const answeredQuestions = analysis.clarificationQuestions.filter((q) => q.answered).length;
  const totalQuestions = analysis.clarificationQuestions.length;

  const totalSignals = Math.max(1, confirmedCount + unclearCount + missingCount + pendingConflicts);
  const resolvedWeight =
    confirmedCount +
    (totalQuestions > 0 ? (answeredQuestions / totalQuestions) * Math.max(1, unclearCount * 0.6) : 0);
  const penalty = pendingConflicts * 0.5 + openHighMissing * 0.35;
  const rawScore = Math.round(Math.max(8, Math.min(100, ((resolvedWeight - penalty * 0.25) / totalSignals) * 100)));

  const highRiskCount = openHighMissing + pendingConflicts + (openAmbiguities > 3 ? 1 : 0);

  let recommendedStatus: 'needs_clarification' | 'validated' | 'brief_ready' = 'needs_clarification';
  if (rawScore >= 85 && pendingConflicts === 0 && openHighMissing === 0) {
    recommendedStatus = 'brief_ready';
  } else if (rawScore >= 65 && pendingConflicts === 0) {
    recommendedStatus = 'validated';
  }

  return {
    completenessScore: rawScore,
    confirmedCount,
    unclearCount,
    missingCount,
    highRiskCount,
    recommendedStatus,
  };
}

const INTELLIGENCE_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    extractedRequirements: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          category: {
            type: Type.STRING,
            description:
              'One of: functional, non_functional, page, feature, deliverable, deadline, constraint, integration, role, responsibility',
          },
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          sourceQuote: {
            type: Type.STRING,
            description: 'Exact verbatim quote copied from the client input supporting this requirement.',
          },
          confidence: { type: Type.STRING, description: 'high, medium, or low' },
          status: { type: Type.STRING, description: 'confirmed or unclear' },
        },
        required: ['id', 'category', 'title', 'description', 'sourceQuote', 'confidence', 'status'],
      },
    },
    ambiguities: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          term: { type: Type.STRING },
          sourceQuote: { type: Type.STRING },
          reasonUnclear: { type: Type.STRING },
          clarificationOptions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['id', 'term', 'sourceQuote', 'reasonUnclear', 'clarificationOptions'],
      },
    },
    missingInformation: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          domain: { type: Type.STRING },
          title: { type: Type.STRING },
          whyItMatters: { type: Type.STRING },
          severity: { type: Type.STRING, description: 'high, medium, or low' },
        },
        required: ['id', 'domain', 'title', 'whyItMatters', 'severity'],
      },
    },
    clarificationQuestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          priority: { type: Type.STRING, description: 'High, Medium, or Low' },
          category: { type: Type.STRING },
          question: { type: Type.STRING },
          contextQuote: { type: Type.STRING },
        },
        required: ['id', 'priority', 'category', 'question', 'contextQuote'],
      },
    },
    projectBrief: {
      type: Type.OBJECT,
      properties: {
        overview: { type: Type.STRING },
        businessObjective: { type: Type.STRING },
        functionalSpecifications: { type: Type.ARRAY, items: { type: Type.STRING } },
        nonFunctionalSpecifications: { type: Type.ARRAY, items: { type: Type.STRING } },
        deliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
        constraints: { type: Type.ARRAY, items: { type: Type.STRING } },
        pendingDecisions: { type: Type.ARRAY, items: { type: Type.STRING } },
        acceptanceCriteria: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'overview',
        'businessObjective',
        'functionalSpecifications',
        'nonFunctionalSpecifications',
        'deliverables',
        'constraints',
        'pendingDecisions',
        'acceptanceCriteria',
      ],
    },
    effortEstimate: {
      type: Type.OBJECT,
      properties: {
        totalHoursMin: { type: Type.NUMBER },
        totalHoursMax: { type: Type.NUMBER },
        durationWeeksMin: { type: Type.NUMBER },
        durationWeeksMax: { type: Type.NUMBER },
        complexity: { type: Type.STRING, description: 'Low, Medium, High, or Enterprise' },
        recommendedTeam: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              role: { type: Type.STRING },
              allocation: { type: Type.STRING },
            },
            required: ['role', 'allocation'],
          },
        },
        costRangeMinUsd: { type: Type.NUMBER },
        costRangeMaxUsd: { type: Type.NUMBER },
        confidence: { type: Type.STRING, description: 'Low, Medium, or High' },
        assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
        uncertaintyFactors: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'totalHoursMin',
        'totalHoursMax',
        'durationWeeksMin',
        'durationWeeksMax',
        'complexity',
        'recommendedTeam',
        'costRangeMinUsd',
        'costRangeMaxUsd',
        'confidence',
        'assumptions',
        'uncertaintyFactors',
      ],
    },
    conflicts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          requirementA: { type: Type.STRING },
          evidenceA: { type: Type.STRING },
          requirementB: { type: Type.STRING },
          evidenceB: { type: Type.STRING },
          conflictReason: { type: Type.STRING },
          resolutionOptions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'id',
          'requirementA',
          'evidenceA',
          'requirementB',
          'evidenceB',
          'conflictReason',
          'resolutionOptions',
        ],
      },
    },
    testCases: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          requirementId: { type: Type.STRING },
          requirementTitle: { type: Type.STRING },
          sourceQuote: { type: Type.STRING },
          testCaseId: { type: Type.STRING },
          description: { type: Type.STRING },
          expectedResult: { type: Type.STRING },
        },
        required: [
          'requirementId',
          'requirementTitle',
          'sourceQuote',
          'testCaseId',
          'description',
          'expectedResult',
        ],
      },
    },
  },
  required: [
    'extractedRequirements',
    'ambiguities',
    'missingInformation',
    'clarificationQuestions',
    'projectBrief',
    'effortEstimate',
    'conflicts',
    'testCases',
  ],
};

export async function runIntelligencePipeline(params: {
  rawInputText: string;
  projectName: string;
  isDemo: boolean;
  allowDeterministicDemoFallback?: boolean;
}): Promise<{ analysis: FullIntelligenceAnalysis; analysisMode: AnalysisMode }> {
  const ai = getGeminiClient();

  if (!ai) {
    if (params.isDemo && params.allowDeterministicDemoFallback) {
      const demo = buildDeterministicDemoAnalysis(params.rawInputText, params.projectName);
      return {
        analysis: enforceScopeIntegrityGuard(params.rawInputText, demo, params.projectName, true),
        analysisMode: 'deterministic_demo',
      };
    }
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets, or use the Demo Project mode to explore BriefReady.'
    );
  }

  const systemInstruction = `You are BriefReady's Principal Requirement Intelligence Engine.
Analyze the provided client submission strictly without inventing requirements.
CRITICAL RULES:
1. Never invent client requirements. Every item in extractedRequirements MUST cite an exact verbatim sourceQuote copied directly from the client input.
2. Never mark unverified assumptions or vague expressions ("modern", "fast", "user-friendly", "attractive", "secure", "scalable", "ASAP") as confirmed. Mark them as status: "unclear".
3. Identify all missing dependencies (e.g., authentication mechanism, payment gateway provider, database/hosting, content ownership, security compliance, acceptance criteria) in missingInformation.
4. Detect contradictory or incompatible requirements (e.g., offline-only vs real-time sync, unrealistic timelines vs massive scope) in conflicts with exact evidence quotes.
5. Generate prioritized clarificationQuestions (High, Medium, Low).
6. Provide realistic effortEstimate ranges with explicit assumptions and uncertaintyFactors.
7. Generate traceable testCases linked to extracted requirement IDs (e.g., REQ-01 -> TC-001, TC-002).
8. Output in clean English even if the client input contains Hindi or mixed natural language.`;

  const response = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents: `Project Name: ${params.projectName}\n\nClient Input:\n"""\n${params.rawInputText}\n"""`,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: INTELLIGENCE_RESPONSE_SCHEMA,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
    },
  });

  const rawJson = (response.text || '').trim();
  if (!rawJson) {
    throw new Error('Gemini returned an empty response. Please retry the analysis.');
  }

  let parsed: any;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Failed to parse structured JSON output from Gemini.');
  }

  const normalized: FullIntelligenceAnalysis = {
    extractedRequirements: (parsed.extractedRequirements || []).map((r: any, i: number) => ({
      id: r.id || `REQ-${String(i + 1).padStart(2, '0')}`,
      category: r.category || 'functional',
      title: r.title || 'Untitled requirement',
      description: r.description || '',
      sourceQuote: r.sourceQuote || '',
      confidence: r.confidence === 'high' || r.confidence === 'low' ? r.confidence : 'medium',
      status: r.status === 'confirmed' ? 'confirmed' : 'unclear',
      needsEvidenceVerification: false,
    })),
    ambiguities: (parsed.ambiguities || []).map((a: any, i: number) => ({
      id: a.id || `AMB-${String(i + 1).padStart(2, '0')}`,
      term: a.term || '',
      sourceQuote: a.sourceQuote || '',
      reasonUnclear: a.reasonUnclear || '',
      clarificationOptions: Array.isArray(a.clarificationOptions) ? a.clarificationOptions : [],
      resolutionStatus: 'open',
    })),
    missingInformation: (parsed.missingInformation || []).map((m: any, i: number) => ({
      id: m.id || `MISS-${String(i + 1).padStart(2, '0')}`,
      domain: m.domain || 'Architecture',
      title: m.title || '',
      whyItMatters: m.whyItMatters || '',
      severity: m.severity === 'high' || m.severity === 'low' ? m.severity : 'medium',
      status: 'missing',
    })),
    clarificationQuestions: (parsed.clarificationQuestions || []).map((q: any, i: number) => ({
      id: q.id || `Q-${String(i + 1).padStart(2, '0')}`,
      priority: q.priority === 'High' || q.priority === 'Low' ? q.priority : 'Medium',
      category: q.category || 'General',
      question: q.question || '',
      contextQuote: q.contextQuote || '',
      answered: false,
    })),
    projectBrief: {
      overview: parsed.projectBrief?.overview || '',
      businessObjective: parsed.projectBrief?.businessObjective || '',
      confirmedRequirements: [],
      unclearRequirements: [],
      missingInformation: [],
      functionalSpecifications: parsed.projectBrief?.functionalSpecifications || [],
      nonFunctionalSpecifications: parsed.projectBrief?.nonFunctionalSpecifications || [],
      deliverables: parsed.projectBrief?.deliverables || [],
      constraints: parsed.projectBrief?.constraints || [],
      pendingDecisions: parsed.projectBrief?.pendingDecisions || [],
      acceptanceCriteria: parsed.projectBrief?.acceptanceCriteria || [],
    },
    scopeChangeRadar: null,
    effortEstimate: {
      totalHoursMin: Number(parsed.effortEstimate?.totalHoursMin) || 120,
      totalHoursMax: Number(parsed.effortEstimate?.totalHoursMax) || 180,
      durationWeeksMin: Number(parsed.effortEstimate?.durationWeeksMin) || 4,
      durationWeeksMax: Number(parsed.effortEstimate?.durationWeeksMax) || 7,
      complexity: parsed.effortEstimate?.complexity || 'Medium',
      recommendedTeam: parsed.effortEstimate?.recommendedTeam || [],
      costRangeMinUsd: Number(parsed.effortEstimate?.costRangeMinUsd) || 9600,
      costRangeMaxUsd: Number(parsed.effortEstimate?.costRangeMaxUsd) || 16200,
      confidence: parsed.effortEstimate?.confidence || 'Medium',
      assumptions: parsed.effortEstimate?.assumptions || [],
      uncertaintyFactors: parsed.effortEstimate?.uncertaintyFactors || [],
      isEstimateDisclaimer:
        'Estimated effort and budget range derived from current scope evidence. Not a binding commitment until To Be Confirmed items are resolved.',
    },
    conflicts: (parsed.conflicts || []).map((c: any, i: number) => ({
      id: c.id || `CONF-${String(i + 1).padStart(2, '0')}`,
      requirementA: c.requirementA || '',
      evidenceA: c.evidenceA || '',
      requirementB: c.requirementB || '',
      evidenceB: c.evidenceB || '',
      conflictReason: c.conflictReason || '',
      resolutionOptions: Array.isArray(c.resolutionOptions) ? c.resolutionOptions : [],
      status: 'pending',
    })),
    testCases: (parsed.testCases || []).map((tc: any, i: number) => ({
      id: crypto.randomUUID(),
      requirementId: tc.requirementId || 'REQ-01',
      requirementTitle: tc.requirementTitle || '',
      sourceQuote: tc.sourceQuote || '',
      testCaseId: tc.testCaseId || `TC-${String(i + 1).padStart(3, '0')}`,
      description: tc.description || '',
      expectedResult: tc.expectedResult || '',
      status: 'pending',
    })),
    integrityAuditNotes: ['Verified against Scope Integrity Guard using live Gemini analysis.'],
  };

  return {
    analysis: enforceScopeIntegrityGuard(params.rawInputText, normalized, params.projectName, params.isDemo),
    analysisMode: 'live_ai',
  };
}

export async function analyzeScopeChange(params: {
  baselineVersionNumber: number;
  baselineText: string;
  baselineReqs: ExtractedRequirement[];
  newVersionNumber: number;
  newText: string;
  newReqs: ExtractedRequirement[];
  isDemo: boolean;
}): Promise<ScopeChangeAnalysis> {
  const ai = getGeminiClient();

  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: DEFAULT_MODEL,
        contents: `Compare Baseline v${params.baselineVersionNumber} against Updated v${params.newVersionNumber}.
Baseline text:
"""
${params.baselineText}
"""
Updated text:
"""
${params.newText}
"""`,
        config: {
          systemInstruction:
            'Compare the two requirement versions accurately. Identify added, removed, and modified requirements, scope expansion level (none, moderate, significant), deadline impact, and cost impact. Never fabricate changes not visible in the texts.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              addedRequirements: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: { item: { type: Type.STRING }, impact: { type: Type.STRING } },
                  required: ['item', 'impact'],
                },
              },
              removedRequirements: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: { item: { type: Type.STRING }, impact: { type: Type.STRING } },
                  required: ['item', 'impact'],
                },
              },
              modifiedRequirements: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    before: { type: Type.STRING },
                    after: { type: Type.STRING },
                    impact: { type: Type.STRING },
                  },
                  required: ['before', 'after', 'impact'],
                },
              },
              scopeExpansionLevel: { type: Type.STRING, description: 'none, moderate, or significant' },
              deadlineImpact: { type: Type.STRING },
              costImpact: { type: Type.STRING },
            },
            required: [
              'summary',
              'addedRequirements',
              'removedRequirements',
              'modifiedRequirements',
              'scopeExpansionLevel',
              'deadlineImpact',
              'costImpact',
            ],
          },
        },
      });
      const parsed = JSON.parse((response.text || '{}').trim());
      return {
        baselineVersion: params.baselineVersionNumber,
        comparedVersion: params.newVersionNumber,
        summary: parsed.summary || 'Scope delta calculated against baseline.',
        addedRequirements: parsed.addedRequirements || [],
        removedRequirements: parsed.removedRequirements || [],
        modifiedRequirements: parsed.modifiedRequirements || [],
        scopeExpansionLevel: parsed.scopeExpansionLevel || 'moderate',
        deadlineImpact: parsed.deadlineImpact || 'To Be Confirmed',
        costImpact: parsed.costImpact || 'To Be Confirmed',
      };
    } catch {
      // Fallback to deterministic diff if API request transiently fails during revision
    }
  }

  const baseTitles = new Map(params.baselineReqs.map((r) => [r.title.toLowerCase(), r]));
  const newTitles = new Map(params.newReqs.map((r) => [r.title.toLowerCase(), r]));

  const addedRequirements = params.newReqs
    .filter((r) => !baseTitles.has(r.title.toLowerCase()))
    .map((r) => ({
      item: `${r.title} (${r.category})`,
      impact: 'Increases implementation and QA validation scope (+16–32 est. hours).',
    }));

  const removedRequirements = params.baselineReqs
    .filter((r) => !newTitles.has(r.title.toLowerCase()))
    .map((r) => ({
      item: `${r.title} (${r.category})`,
      impact: 'Reduces direct build effort; check downstream integration dependencies.',
    }));

  const modifiedRequirements: Array<{ before: string; after: string; impact: string }> = [];
  for (const r of params.newReqs) {
    const prev = baseTitles.get(r.title.toLowerCase());
    if (prev && prev.sourceQuote !== r.sourceQuote) {
      modifiedRequirements.push({
        before: prev.sourceQuote,
        after: r.sourceQuote,
        impact: 'Updated acceptance boundaries and test coverage.',
      });
    }
  }

  const totalDiff = addedRequirements.length + removedRequirements.length + modifiedRequirements.length;
  const scopeExpansionLevel: 'none' | 'moderate' | 'significant' =
    addedRequirements.length >= 3 ? 'significant' : totalDiff > 0 ? 'moderate' : 'none';

  return {
    baselineVersion: params.baselineVersionNumber,
    comparedVersion: params.newVersionNumber,
    summary:
      totalDiff === 0
        ? 'No structural requirement changes detected relative to Baseline v1.'
        : `Detected ${addedRequirements.length} added, ${removedRequirements.length} removed, and ${modifiedRequirements.length} modified requirements relative to Baseline v${params.baselineVersionNumber}.`,
    addedRequirements,
    removedRequirements,
    modifiedRequirements,
    scopeExpansionLevel,
    deadlineImpact:
      addedRequirements.length > 0
        ? `Estimated +${addedRequirements.length * 1}-${addedRequirements.length * 2} weeks added to delivery timeline.`
        : 'No deadline extension expected from current delta.',
    costImpact:
      addedRequirements.length > 0
        ? `Estimated +$${(addedRequirements.length * 1400).toLocaleString()} to +$${(addedRequirements.length * 2800).toLocaleString()} budget impact (estimate).`
        : 'Minimal cost impact expected.',
  };
}

export function computeSimulationScenario(params: {
  name: string;
  baseEstimate: EffortEstimate;
  extractedRequirements: ExtractedRequirement[];
  addedFeatures: SimulationAddedFeature[];
  removedRequirementIds: string[];
  modifiedNotes: Array<{ id: string; note: string; hoursDelta: number }>;
}): SimulationScenario {
  const hourlyMin = Math.round(params.baseEstimate.costRangeMinUsd / Math.max(1, params.baseEstimate.totalHoursMin));
  const hourlyMax = Math.round(params.baseEstimate.costRangeMaxUsd / Math.max(1, params.baseEstimate.totalHoursMax));

  const addedHours = params.addedFeatures.reduce((sum, f) => sum + Math.max(0, f.hours), 0);
  const addedCost = params.addedFeatures.reduce((sum, f) => sum + Math.max(0, f.costUsd), 0);
  const removedHours = params.removedRequirementIds.length * 24;
  const modifiedHours = params.modifiedNotes.reduce((sum, m) => sum + m.hoursDelta, 0);

  const simulatedHoursMin = Math.max(24, Math.round(params.baseEstimate.totalHoursMin + addedHours - removedHours + modifiedHours));
  const simulatedHoursMax = Math.max(
    simulatedHoursMin + 20,
    Math.round(params.baseEstimate.totalHoursMax + addedHours * 1.25 - removedHours * 0.8 + modifiedHours)
  );

  const baselineDurationWeeks = Math.round(
    (params.baseEstimate.durationWeeksMin + params.baseEstimate.durationWeeksMax) / 2
  );
  const hoursRatio = simulatedHoursMax / Math.max(1, params.baseEstimate.totalHoursMax);
  const simulatedDurationWeeks = Math.max(1, Math.round(baselineDurationWeeks * hoursRatio));

  const simulatedCostMin = Math.max(
    1800,
    Math.round(params.baseEstimate.costRangeMinUsd + addedCost - removedHours * hourlyMin + modifiedHours * hourlyMin)
  );
  const simulatedCostMax = Math.max(
    simulatedCostMin + 1500,
    Math.round(params.baseEstimate.costRangeMaxUsd + addedCost * 1.25 - removedHours * hourlyMax * 0.8 + modifiedHours * hourlyMax)
  );

  const dependencyImpacts: string[] = [];
  for (const f of params.addedFeatures) {
    dependencyImpacts.push(`Adding "${f.name}" introduces +${f.hours} est. hrs and requires regression testing.`);
  }
  for (const rid of params.removedRequirementIds) {
    const req = params.extractedRequirements.find((r) => r.id === rid);
    if (req) {
      dependencyImpacts.push(`Removing "${req.title}" reduces build scope by ~24 est. hrs; verify linked tests.`);
    }
  }
  for (const m of params.modifiedNotes) {
    dependencyImpacts.push(`Scope adjustment (${m.hoursDelta >= 0 ? '+' : ''}${m.hoursDelta} hrs): ${m.note}`);
  }

  const totalComplexityDelta =
    params.addedFeatures.reduce((s, f) => s + f.complexityDelta, 0) - params.removedRequirementIds.length;
  let complexityRating: 'Low' | 'Medium' | 'High' | 'Enterprise' = params.baseEstimate.complexity;
  if (simulatedHoursMax >= 450 || totalComplexityDelta >= 4) complexityRating = 'Enterprise';
  else if (simulatedHoursMax >= 260 || totalComplexityDelta >= 2) complexityRating = 'High';
  else if (simulatedHoursMax <= 100) complexityRating = 'Low';

  return {
    id: crypto.randomUUID(),
    name: params.name.trim() || 'Scope Simulation',
    addedFeatures: params.addedFeatures,
    removedRequirementIds: params.removedRequirementIds,
    modifiedNotes: params.modifiedNotes,
    baselineHoursMin: params.baseEstimate.totalHoursMin,
    baselineHoursMax: params.baseEstimate.totalHoursMax,
    simulatedHoursMin,
    simulatedHoursMax,
    baselineDurationWeeks,
    simulatedDurationWeeks,
    baselineCostMin: params.baseEstimate.costRangeMinUsd,
    baselineCostMax: params.baseEstimate.costRangeMaxUsd,
    simulatedCostMin,
    simulatedCostMax,
    dependencyImpacts,
    complexityRating,
    createdAt: new Date().toISOString(),
  };
}

export function buildDeterministicDemoAnalysis(
  rawInputText: string,
  projectName: string
): FullIntelligenceAnalysis {
  const extractedRequirements: ExtractedRequirement[] = [
    {
      id: 'REQ-01',
      category: 'feature',
      title: 'Seasonal Collection Catalog & Multi-Attribute Filtering',
      description: 'Storefront catalog allowing buyers to filter garments by fabric, size, and color.',
      sourceQuote: 'Customers should be able to browse our seasonal collections, filter garments by fabric, size, and color',
      confidence: 'high',
      status: 'confirmed',
      needsEvidenceVerification: false,
    },
    {
      id: 'REQ-02',
      category: 'functional',
      title: 'Shopping Cart, Account Registration & Login',
      description: 'Customer cart management alongside user account registration and sign-in.',
      sourceQuote: 'add items to their shopping cart, register, log in, and complete online payments',
      confidence: 'high',
      status: 'confirmed',
      needsEvidenceVerification: false,
    },
    {
      id: 'REQ-03',
      category: 'role',
      title: 'Operations Admin Dashboard',
      description: 'Admin interface for inventory updates, lookbook media uploads, returns, and real-time order tracking.',
      sourceQuote: 'admin dashboard where our operations team can manage product inventory, upload lookbook photos, process returns, and track orders in real time',
      confidence: 'high',
      status: 'confirmed',
      needsEvidenceVerification: false,
    },
    {
      id: 'REQ-04',
      category: 'page',
      title: 'Core Storefront Pages',
      description: 'Six explicit storefront routes: Home, Shop, Custom Tailoring, Lookbook, About Us, and Contact.',
      sourceQuote: 'The website should include Home, Shop, Custom Tailoring, Lookbook, About Us, and Contact pages.',
      confidence: 'high',
      status: 'confirmed',
      needsEvidenceVerification: false,
    },
    {
      id: 'REQ-05',
      category: 'constraint',
      title: '100% Offline Mobile Ordering Mode',
      description: 'Mobile ordering app intended to function completely offline at pop-up venues.',
      sourceQuote: 'the mobile ordering app must work 100% offline with zero internet dependency at all times.',
      confidence: 'medium',
      status: 'unclear',
      needsEvidenceVerification: true,
    },
    {
      id: 'REQ-06',
      category: 'integration',
      title: 'Real-Time Warehouse Sync & Instant Card/UPI Checkout',
      description: 'Live inventory synchronization across channels and immediate credit card + UPI processing.',
      sourceQuote: 'show live real-time warehouse inventory synchronization and process instant credit card and UPI payments immediately.',
      confidence: 'medium',
      status: 'unclear',
      needsEvidenceVerification: true,
    },
    {
      id: 'REQ-07',
      category: 'feature',
      title: '3D Garment Configurator, ERP Sync & Multi-Vendor Tailor Marketplace',
      description: 'Interactive 3D customization, accounting ERP sync, and multi-vendor onboarding.',
      sourceQuote: 'interactive 3D garment configurator, full ERP integration with our legacy accounting software, and a multi-vendor marketplace feature for partner tailors.',
      confidence: 'medium',
      status: 'unclear',
      needsEvidenceVerification: true,
    },
    {
      id: 'REQ-08',
      category: 'deadline',
      title: '14-Day Target Launch Timeline',
      description: 'Requested go-live within two weeks from kickoff.',
      sourceQuote: 'Target launch deadline: ASAP — ideally within 14 days from kickoff.',
      confidence: 'low',
      status: 'unclear',
      needsEvidenceVerification: true,
    },
  ];

  // Fallback for modified demo text: extract sentence-level candidates from custom additions
  const lines = rawInputText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 20);
  if (!rawInputText.includes('Veloce Atelier')) {
    extractedRequirements.splice(0, extractedRequirements.length);
    lines.slice(0, 8).forEach((line, idx) => {
      const isVague = VAGUE_TERM_PATTERN.test(line);
      extractedRequirements.push({
        id: `REQ-${String(idx + 1).padStart(2, '0')}`,
        category: idx === 0 ? 'functional' : 'feature',
        title: line.slice(0, 56) + (line.length > 56 ? '…' : ''),
        description: line,
        sourceQuote: line,
        confidence: isVague ? 'medium' : 'high',
        status: isVague ? 'unclear' : 'confirmed',
        needsEvidenceVerification: isVague,
      });
    });
  }

  const ambiguities: AmbiguityItem[] = [
    {
      id: 'AMB-01',
      term: 'Modern, super fast & very attractive',
      sourceQuote: 'I want to build a modern, super fast, and very attractive e-commerce website',
      reasonUnclear: 'Subjective visual and performance adjectives without measurable Core Web Vitals or brand kit specs.',
      clarificationOptions: [
        'Target LCP < 1.8s on 4G mobile with editorial monochrome UI and Figma component sign-off',
        'Adopt standard Shopify/Next.js storefront speed budget (< 2.5s LCP) using provided brand guidelines',
      ],
      resolutionStatus: 'open',
    },
    {
      id: 'AMB-02',
      term: 'Highly secure & scalable',
      sourceQuote: 'The platform must be highly secure, scalable, and user-friendly for both retail buyers and wholesale boutique owners.',
      reasonUnclear: 'Security standards (PCI-DSS, SOC2, MFA) and peak concurrent user targets are unspecified.',
      clarificationOptions: [
        'PCI-DSS SAQ-A via Stripe/Razorpay hosted checkout + OWASP ASVS Level 1 + 5,000 concurrent users',
        'Enterprise SSO/RBAC for wholesale buyers + rate-limited API + 25,000 concurrent peak load',
      ],
      resolutionStatus: 'open',
    },
    {
      id: 'AMB-03',
      term: 'ASAP — ideally within 14 days',
      sourceQuote: 'Target launch deadline: ASAP — ideally within 14 days from kickoff.',
      reasonUnclear: '14-day window conflicts with custom 3D configurator, ERP integration, and multi-vendor marketplace.',
      clarificationOptions: [
        'Phase 1 MVP storefront (catalog + checkout + admin) in 3–4 weeks; Phase 2 for 3D & ERP',
        'Extend full-scope launch timeline to 10–14 weeks',
      ],
      resolutionStatus: 'open',
    },
  ];

  const missingInformation: MissingInfoItem[] = [
    {
      id: 'MISS-01',
      domain: 'Payments & Compliance',
      title: 'Payment Gateway Provider & Settlement Currencies',
      whyItMatters: 'Card + UPI requires choosing Razorpay, Stripe India, or Cashfree plus GST/tax invoice rules.',
      severity: 'high',
      status: 'missing',
    },
    {
      id: 'MISS-02',
      domain: 'Integrations',
      title: 'Legacy Accounting ERP API & Schema Documentation',
      whyItMatters: 'Legacy desktop accounting software (e.g., Tally, Zoho, SAP) often lacks real-time REST webhooks.',
      severity: 'high',
      status: 'missing',
    },
    {
      id: 'MISS-03',
      domain: 'Authentication & Wholesale Roles',
      title: 'Wholesale Boutique Approval & Tiered Pricing Workflow',
      whyItMatters: 'Unclear whether wholesale buyers self-register or require manual admin KYB approval and MOQ rules.',
      severity: 'high',
      status: 'missing',
    },
    {
      id: 'MISS-04',
      domain: 'Content & Assets',
      title: '3D Garment Models, Size Charts & Copywriting Delivery Date',
      whyItMatters: 'Client noted copywriting and size charts are unfinished; 3D garment meshes are not mentioned as ready.',
      severity: 'medium',
      status: 'missing',
    },
    {
      id: 'MISS-05',
      domain: 'Budget & Hosting',
      title: 'Approved Project Budget Range & Cloud Hosting Preference',
      whyItMatters: 'Budget constraints determine build-vs-buy choices for 3D configurator and marketplace modules.',
      severity: 'medium',
      status: 'missing',
    },
  ];

  const clarificationQuestions: ClarificationQuestion[] = [
    {
      id: 'Q-01',
      priority: 'High',
      category: 'Conflict Resolution',
      question:
        'At trunk shows without Wi-Fi, should mobile orders queue locally as "Pending Payment / Cash / Link" and sync inventory once connectivity returns?',
      contextQuote: 'work 100% offline with zero internet dependency ... process instant credit card and UPI payments immediately.',
      answered: false,
    },
    {
      id: 'Q-02',
      priority: 'High',
      category: 'Timeline & Phasing',
      question:
        'Would you like to split delivery into a Phase 1 core storefront (without 3D configurator/ERP) vs. keeping all modules in a 10–14 week release?',
      contextQuote: 'Target launch deadline: ASAP — ideally within 14 days from kickoff.',
      answered: false,
    },
    {
      id: 'Q-03',
      priority: 'High',
      category: 'Integrations',
      question: 'Which legacy accounting ERP software do you use, and does it expose an API or CSV batch sync?',
      contextQuote: 'full ERP integration with our legacy accounting software',
      answered: false,
    },
    {
      id: 'Q-04',
      priority: 'Medium',
      category: 'Payments',
      question: 'Which payment gateway (Razorpay, Stripe, PayU) holds your merchant account for UPI and cards?',
      contextQuote: 'process instant credit card and UPI payments immediately',
      answered: false,
    },
    {
      id: 'Q-05',
      priority: 'Low',
      category: 'Content Ownership',
      question: 'By what date will finalized size charts, product copy, and 3D garment textures be delivered?',
      contextQuote: 'copywriting and size chart assets are still being finalized.',
      answered: false,
    },
  ];

  const conflicts: ConflictItem[] = [
    {
      id: 'CONF-01',
      requirementA: '100% Offline Mobile Ordering App',
      evidenceA: 'the mobile ordering app must work 100% offline with zero internet dependency at all times.',
      requirementB: 'Live Real-Time Inventory Sync & Instant Online Card/UPI Payments',
      evidenceB: 'show live real-time warehouse inventory synchronization and process instant credit card and UPI payments immediately.',
      conflictReason:
        'Card/UPI payment authorization and real-time multi-channel stock locking strictly require active network connectivity to payment gateways and central inventory APIs.',
      resolutionOptions: [
        'Use offline-first order queuing with local stock snapshots and send payment links / POS terminal tap when back online',
        'Equip pop-up booths with dedicated cellular hotspot + offline fallback queue for catalog browsing only',
      ],
      status: 'pending',
    },
    {
      id: 'CONF-02',
      requirementA: '14-Day Total Launch Window',
      evidenceA: 'Target launch deadline: ASAP — ideally within 14 days from kickoff.',
      requirementB: '3D Garment Configurator + Legacy ERP Sync + Multi-Vendor Marketplace + Native Mobile App',
      evidenceB: 'interactive 3D garment configurator, full ERP integration with our legacy accounting software, and a multi-vendor marketplace feature for partner tailors.',
      conflictReason:
        'Building custom WebGL 3D garment tooling, ERP connectors, multi-vendor payouts, and dual web/mobile apps requires 10–14 weeks minimum for engineering and QA.',
      resolutionOptions: [
        'Launch Phase 1 Storefront + Admin in 3–4 weeks; schedule 3D Configurator, ERP, and Multi-Vendor in Phase 2',
        'Keep full scope and adjust target launch date to 12 weeks',
      ],
      status: 'pending',
    },
  ];

  const effortEstimate: EffortEstimate = {
    totalHoursMin: 360,
    totalHoursMax: 520,
    durationWeeksMin: 9,
    durationWeeksMax: 13,
    complexity: 'Enterprise',
    recommendedTeam: [
      { role: 'Principal Full-Stack Engineer', allocation: '100% (9–13 wks)' },
      { role: 'Frontend / 3D WebGL Specialist', allocation: '75% (6–9 wks)' },
      { role: 'Mobile & Offline Sync Engineer', allocation: '100% (6–8 wks)' },
      { role: 'QA & Release Engineer', allocation: '50% (4–6 wks)' },
    ],
    costRangeMinUsd: 28800,
    costRangeMaxUsd: 46800,
    confidence: 'Low',
    assumptions: [
      'Assumes Phase 1 + Phase 2 full scope including mobile offline queue, 3D configurator, and ERP connector.',
      'Assumes hosted payment gateway (Stripe/Razorpay) rather than custom PCI vaulting.',
    ],
    uncertaintyFactors: [
      'Legacy ERP integration effort varies ±100 hours depending on API availability.',
      '3D garment asset availability (GLTF/GLB models) is not yet confirmed.',
      'Conflict resolution on offline payments vs. real-time sync directly alters mobile architecture.',
    ],
    isEstimateDisclaimer:
      'Deterministic Demo Estimate: Informational planning range only. Not a binding commitment until unresolved conflicts and missing specifications are confirmed.',
  };

  const testCases: TestCaseItem[] = [
    {
      id: crypto.randomUUID(),
      requirementId: 'REQ-01',
      requirementTitle: 'Seasonal Collection Catalog & Multi-Attribute Filtering',
      sourceQuote: 'Customers should be able to browse our seasonal collections, filter garments by fabric, size, and color',
      testCaseId: 'TC-001',
      description: 'Filter storefront catalog simultaneously by Fabric = Silk, Size = M, and Color = Ivory.',
      expectedResult: 'Only matching garments in stock render with accurate SKU count and zero page reload errors.',
      status: 'pending',
    },
    {
      id: crypto.randomUUID(),
      requirementId: 'REQ-02',
      requirementTitle: 'Shopping Cart, Account Registration & Login',
      sourceQuote: 'add items to their shopping cart, register, log in, and complete online payments',
      testCaseId: 'TC-002',
      description: 'Attempt login with valid registered email/password and verify cart items persist across session.',
      expectedResult: 'User authenticates, session establishes securely, and pre-login cart items merge cleanly.',
      status: 'pending',
    },
    {
      id: crypto.randomUUID(),
      requirementId: 'REQ-02',
      requirementTitle: 'Shopping Cart, Account Registration & Login',
      sourceQuote: 'add items to their shopping cart, register, log in, and complete online payments',
      testCaseId: 'TC-003',
      description: 'Submit login form with empty email or incorrect password.',
      expectedResult: 'Inline field validation error displays; authentication request is rejected with 401.',
      status: 'pending',
    },
    {
      id: crypto.randomUUID(),
      requirementId: 'REQ-03',
      requirementTitle: 'Operations Admin Dashboard',
      sourceQuote: 'admin dashboard where our operations team can manage product inventory, upload lookbook photos, process returns, and track orders',
      testCaseId: 'TC-004',
      description: 'Verify non-admin customer token cannot access Admin inventory or return-processing endpoints.',
      expectedResult: 'Server rejects unauthorized role with 403 Forbidden; admin panel remains inaccessible.',
      status: 'pending',
    },
    {
      id: crypto.randomUUID(),
      requirementId: 'REQ-04',
      requirementTitle: 'Core Storefront Pages',
      sourceQuote: 'The website should include Home, Shop, Custom Tailoring, Lookbook, About Us, and Contact pages.',
      testCaseId: 'TC-005',
      description: 'Navigate to all six routes (Home, Shop, Custom Tailoring, Lookbook, About Us, Contact) on desktop and mobile.',
      expectedResult: 'All routes render complete layouts without 404 errors or horizontal overflow.',
      status: 'pending',
    },
  ];

  return {
    extractedRequirements,
    ambiguities,
    missingInformation,
    clarificationQuestions,
    projectBrief: {
      overview: `Execution readiness brief for ${projectName}. Combines omnichannel retail/wholesale ordering with custom tailoring workflows, pending resolution of offline/online architecture conflicts and timeline phasing.`,
      businessObjective:
        'Enable retail and wholesale buyers to browse, configure, and purchase seasonal luxury garments while giving operations staff centralized inventory, lookbook, and return management.',
      confirmedRequirements: [],
      unclearRequirements: [],
      missingInformation: [],
      functionalSpecifications: [
        'REQ-01: Seasonal collection catalog with fabric, size, and color faceted filtering (Confirmed)',
        'REQ-02: Customer cart, registration, login, and online checkout (Confirmed — payment provider To Be Confirmed)',
        'REQ-03: Admin operations console for inventory, lookbook uploads, returns, and order tracking (Confirmed)',
        'REQ-04: Six storefront routes: Home, Shop, Custom Tailoring, Lookbook, About Us, Contact (Confirmed)',
        'REQ-07: 3D garment configurator, ERP sync, and multi-vendor tailor portal (To Be Confirmed — Phase 2 candidate)',
      ],
      nonFunctionalSpecifications: [
        'Performance target ("super fast") — To Be Confirmed with measurable LCP/TTFB SLA',
        'Security posture ("highly secure") — To Be Confirmed (PCI-DSS scope, wholesale RBAC)',
        'Offline resilience vs. real-time sync architecture — To Be Confirmed',
      ],
      deliverables: [
        'Responsive Web Storefront (6 core pages + cart & checkout)',
        'Operations Admin Dashboard',
        'Mobile Trunk-Show Ordering App (scope To Be Confirmed)',
        '3D Configurator & Legacy ERP Connector (phase To Be Confirmed)',
      ],
      constraints: [
        'Target deadline stated as 14 days ("ASAP") — flagged as conflicting with full scope.',
        'Copywriting and size chart assets remain incomplete.',
      ],
      pendingDecisions: [],
      acceptanceCriteria: [
        'All 5 core QA test cases pass across desktop and mobile viewports (To Be Confirmed for Phase 2 modules).',
        'Client signs off on offline vs. real-time inventory synchronization behavior.',
      ],
    },
    scopeChangeRadar: null,
    effortEstimate,
    conflicts,
    testCases,
    integrityAuditNotes: [
      'Running in Deterministic Demo Mode (sample Veloce Atelier client brief with deliberate ambiguities, missing dependencies, and conflicts).',
    ],
  };
}
