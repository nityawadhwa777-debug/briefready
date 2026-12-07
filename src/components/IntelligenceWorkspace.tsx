import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  FileText,
  GitCompare,
  HelpCircle,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { api } from '../lib/api';
import type {
  ClarificationQuestion,
  FullIntelligenceAnalysis,
  ProjectRecord,
  RequirementState,
} from '../types/briefready';
import { useToast } from './ToastProvider';
import { WhatIfSimulator } from './WhatIfSimulator';

export type WorkflowStageId =
  | 'extraction'
  | 'ambiguity'
  | 'missing'
  | 'questions'
  | 'brief_link'
  | 'scope_radar'
  | 'estimator'
  | 'conflicts'
  | 'simulator'
  | 'tests';

interface IntelligenceWorkspaceProps {
  projects: ProjectRecord[];
  activeProject: ProjectRecord | null;
  onSelectProject: (id: string) => void;
  onProjectUpdated: (project: ProjectRecord) => void;
  onOpenBriefCenter: () => void;
  onNewProject: () => void;
}

const STAGES: Array<{ id: WorkflowStageId; step: string; label: string }> = [
  { id: 'extraction', step: '01', label: 'Extraction' },
  { id: 'ambiguity', step: '02', label: 'Ambiguities' },
  { id: 'missing', step: '03', label: 'Missing Info' },
  { id: 'questions', step: '04', label: 'Questions' },
  { id: 'brief_link', step: '05', label: 'Project Brief' },
  { id: 'scope_radar', step: '06', label: 'Scope Radar' },
  { id: 'estimator', step: '07', label: 'Effort & Cost' },
  { id: 'conflicts', step: '08', label: 'Conflicts' },
  { id: 'simulator', step: '09', label: 'Simulator' },
  { id: 'tests', step: '10', label: 'Test Cases' },
];

export function IntelligenceWorkspace({
  projects,
  activeProject,
  onSelectProject,
  onProjectUpdated,
  onOpenBriefCenter,
  onNewProject,
}: IntelligenceWorkspaceProps) {
  const { notify } = useToast();
  const [stage, setStage] = useState<WorkflowStageId>('extraction');
  const [saving, setSaving] = useState(false);

  // Stage 4: custom question
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newQuestionPriority, setNewQuestionPriority] = useState<'High' | 'Medium' | 'Low'>('High');

  // Stage 6: revision input
  const [revisionText, setRevisionText] = useState('');
  const [revisionLabel, setRevisionLabel] = useState('');
  const [revising, setRevising] = useState(false);

  if (!activeProject) {
    return (
      <div className="rounded-2xl border border-[#E7E5F0] bg-white p-12 text-center max-w-lg mx-auto my-8">
        <h2 className="font-display text-2xl text-[#242333] mb-2">No Active Project Selected</h2>
        <p className="text-sm text-[#5A5870] mb-6">
          Create a new client intake or load the Demo Project to explore the 10-stage requirement intelligence pipeline.
        </p>
        <button
          type="button"
          onClick={onNewProject}
          className="rounded-xl bg-[#242333] hover:bg-[#35344A] text-white px-5 py-2.5 text-sm font-medium"
        >
          Start Client Intake
        </button>
      </div>
    );
  }

  const analysis = activeProject.analysis;

  const persistAnalysis = async (nextAnalysis: FullIntelligenceAnalysis, msg?: string) => {
    setSaving(true);
    try {
      const res = await api.updateProjectIntelligence(activeProject.id, nextAnalysis, true);
      onProjectUpdated(res.project);
      if (msg) notify(msg, 'success');
    } catch (err: any) {
      notify(err.message || 'Could not save changes.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRequirementStatusChange = (reqId: string, status: RequirementState) => {
    const next: FullIntelligenceAnalysis = {
      ...analysis,
      extractedRequirements: analysis.extractedRequirements.map((r) =>
        r.id === reqId ? { ...r, status } : r
      ),
    };
    persistAnalysis(next, `Requirement ${reqId} marked ${status}.`);
  };

  const handleClarifyAmbiguity = (ambId: string, clarification: string) => {
    const next: FullIntelligenceAnalysis = {
      ...analysis,
      ambiguities: analysis.ambiguities.map((a) =>
        a.id === ambId
          ? { ...a, resolutionStatus: 'clarified', selectedClarification: clarification }
          : a
      ),
    };
    persistAnalysis(next, 'Ambiguity clarified.');
  };

  const handleProvideMissingInfo = (missId: string, responseText: string) => {
    const next: FullIntelligenceAnalysis = {
      ...analysis,
      missingInformation: analysis.missingInformation.map((m) =>
        m.id === missId
          ? {
              ...m,
              status: responseText.trim() ? 'provided' : 'missing',
              userResponse: responseText,
            }
          : m
      ),
    };
    persistAnalysis(next, responseText.trim() ? 'Missing detail recorded.' : 'Marked missing.');
  };

  const handleUpdateQuestion = (qId: string, patch: Partial<ClarificationQuestion>) => {
    const next: FullIntelligenceAnalysis = {
      ...analysis,
      clarificationQuestions: analysis.clarificationQuestions.map((q) =>
        q.id === qId ? { ...q, ...patch } : q
      ),
    };
    persistAnalysis(next);
  };

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestionText.trim()) return;
    const nextQ: ClarificationQuestion = {
      id: `Q-${String(analysis.clarificationQuestions.length + 1).padStart(2, '0')}`,
      priority: newQuestionPriority,
      category: 'Consultant Follow-up',
      question: newQuestionText.trim(),
      contextQuote: 'Added manually during scope validation',
      answered: false,
    };
    setNewQuestionText('');
    persistAnalysis(
      { ...analysis, clarificationQuestions: [...analysis.clarificationQuestions, nextQ] },
      'Clarification question added.'
    );
  };

  const handleCopyQuestionnaire = async () => {
    const formatted = analysis.clarificationQuestions
      .map(
        (q, i) =>
          `${i + 1}. [${q.priority} Priority · ${q.category}] ${q.question}${
            q.answered && q.answer ? `\n   Answer: ${q.answer}` : ''
          }`
      )
      .join('\n\n');
    await navigator.clipboard.writeText(formatted);
    notify('Client questionnaire copied to clipboard.', 'success');
  };

  const handleResolveConflict = (confId: string, resolution: string) => {
    const next: FullIntelligenceAnalysis = {
      ...analysis,
      conflicts: analysis.conflicts.map((c) =>
        c.id === confId
          ? {
              ...c,
              status: c.status === 'resolved' && !resolution ? 'pending' : 'resolved',
              selectedResolution: resolution,
            }
          : c
      ),
    };
    persistAnalysis(next, 'Conflict resolution updated.');
  };

  const handleReopenConflict = (confId: string) => {
    const next: FullIntelligenceAnalysis = {
      ...analysis,
      conflicts: analysis.conflicts.map((c) =>
        c.id === confId ? { ...c, status: 'pending', selectedResolution: undefined } : c
      ),
    };
    persistAnalysis(next, 'Conflict marked pending.');
  };

  const handleTestStatusChange = (tcId: string, status: 'pending' | 'pass' | 'fail') => {
    const next: FullIntelligenceAnalysis = {
      ...analysis,
      testCases: analysis.testCases.map((t) => (t.id === tcId ? { ...t, status } : t)),
    };
    persistAnalysis(next);
  };

  const handleSubmitRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = revisionText.trim();
    if (text.length < 20) {
      notify('Enter updated requirements (at least 20 characters) to run Scope Change Radar.', 'error');
      return;
    }
    setRevising(true);
    try {
      const res = await api.reviseProject(activeProject.id, {
        newInputText: text,
        versionLabel: revisionLabel.trim() || undefined,
      });
      onProjectUpdated(res.project);
      setRevisionText('');
      setRevisionLabel('');
      notify('Scope Change Radar updated against Baseline v1.', 'success');
    } catch (err: any) {
      notify(err.message || 'Scope comparison failed.', 'error');
    } finally {
      setRevising(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Project Header & Completeness Meter */}
      <div className="rounded-2xl border border-[#E7E5F0] bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A5870]">
              {activeProject.isDemo && (
                <span className="font-semibold text-[#7C5DFA]">DEMO DATA · SAMPLE PROJECT</span>
              )}
              {activeProject.isDemo && <span aria-hidden="true">·</span>}
              <span>
                {activeProject.analysisMode === 'deterministic_demo'
                  ? 'Deterministic Demo Analysis'
                  : 'Live Gemini AI Analysis'}
              </span>
              <span aria-hidden="true">·</span>
              <span>Version v{activeProject.currentVersionNumber}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl text-[#242333]">{activeProject.name}</h1>
            <div className="text-xs text-[#5A5870]">
              Client: {activeProject.clientName}
              {activeProject.companyName ? ` · ${activeProject.companyName}` : ''} · {activeProject.category}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {projects.length > 1 && (
              <select
                aria-label="Switch active project"
                value={activeProject.id}
                onChange={(e) => onSelectProject(e.target.value)}
                className="rounded-xl border border-[#E7E5F0] bg-white px-3 py-2 text-xs font-medium text-[#242333] focus:outline-none focus:border-[#A78BFA]"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.isDemo ? '(Demo)' : ''}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={onOpenBriefCenter}
              className="inline-flex items-center gap-2 rounded-xl bg-[#242333] hover:bg-[#35344A] text-white px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Open Project Brief &amp; Exports</span>
            </button>
          </div>
        </div>

        {/* Dynamic Completeness Meter + 3-State Legend */}
        <div className="pt-4 border-t border-[#E7E5F0] grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <div className="md:col-span-2 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#242333]">Overall Project Completeness</span>
              <span className="font-mono-tabular font-semibold text-[#242333]">
                {activeProject.completenessScore}%
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#F4F3F8] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#A78BFA] transition-all duration-300"
                style={{ width: `${activeProject.completenessScore}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap md:justify-end items-center gap-4 text-xs font-mono-tabular">
            <span className="text-[#16A34A] inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {activeProject.confirmedCount} Confirmed
            </span>
            <span className="text-[#D97706] inline-flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              {activeProject.unclearCount} Unclear
            </span>
            <span className="text-[#DC2626] inline-flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              {activeProject.missingCount} Missing
            </span>
          </div>
        </div>
      </div>

      {/* 10-Stage Connected Pipeline Stepper */}
      <nav aria-label="10-stage workflow" className="overflow-x-auto pb-1">
        <div className="flex items-center gap-1.5 min-w-max p-1.5 rounded-2xl border border-[#E7E5F0] bg-[#FAFAFA]">
          {STAGES.map((s) => {
            const active = stage === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  if (s.id === 'brief_link') {
                    onOpenBriefCenter();
                  } else {
                    setStage(s.id);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#242333] shadow-sm border border-[#DDD6FE]'
                    : 'text-[#5A5870] hover:text-[#242333]'
                }`}
              >
                <span className="font-mono-tabular text-[11px] text-[#7C5DFA]">{s.step}</span>
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {saving && (
        <div className="text-xs text-[#7C5DFA] flex items-center gap-1.5">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>Syncing intelligence state &amp; recalculating completeness...</span>
        </div>
      )}

      {/* STAGE 1: Smart Requirement Extraction */}
      {stage === 'extraction' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl text-[#242333]">
                Stage 1 · Smart Requirement Extraction
              </h2>
              <p className="text-xs text-[#5A5870]">
                Every extracted item is anchored to an exact client quotation. Unverified inferences are locked to Unclear by the Scope Integrity Guard.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {analysis.extractedRequirements.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl border border-[#E7E5F0] bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#5A5870] font-mono-tabular">
                      {req.id} · {req.category} · Confidence: {req.confidence}
                    </div>
                    <h3 className="font-display text-lg text-[#242333] mt-0.5">{req.title}</h3>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(['confirmed', 'unclear', 'missing'] as const).map((state) => (
                      <button
                        key={state}
                        type="button"
                        onClick={() => handleRequirementStatusChange(req.id, state)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                          req.status === state
                            ? state === 'confirmed'
                              ? 'border-[#16A34A] bg-[#ECFDF5] text-[#16A34A]'
                              : state === 'unclear'
                              ? 'border-[#D97706] bg-[#FFFBEB] text-[#D97706]'
                              : 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                            : 'border-[#E7E5F0] text-[#5A5870] hover:text-[#242333]'
                        }`}
                      >
                        {state.charAt(0).toUpperCase() + state.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-sm text-[#5A5870]">{req.description}</p>

                <div className="rounded-xl border border-[#E7E5F0] bg-[#FAFAFA] px-4 py-2.5 text-xs text-[#242333]">
                  <span className="font-medium text-[#5A5870] mr-1.5">Source Evidence:</span>
                  &ldquo;{req.sourceQuote}&rdquo;
                </div>

                {req.verificationNote && (
                  <div className="text-xs text-[#D97706] flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{req.verificationNote}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* STAGE 2: Ambiguity Detection */}
      {stage === 'ambiguity' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-2xl text-[#242333]">Stage 2 · Ambiguity Detection</h2>
            <p className="text-xs text-[#5A5870]">
              Vague or unmeasurable phrases flagged for stakeholder sign-off. Suggestions never become confirmed requirements automatically.
            </p>
          </div>

          {analysis.ambiguities.length === 0 ? (
            <div className="rounded-2xl border border-[#E7E5F0] bg-white p-8 text-sm text-[#5A5870]">
              No subjective ambiguities flagged in the current submission.
            </div>
          ) : (
            <div className="space-y-4">
              {analysis.ambiguities.map((amb) => (
                <div key={amb.id} className="rounded-2xl border border-[#E7E5F0] bg-white p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono-tabular text-xs text-[#5A5870] mr-2">{amb.id}</span>
                      <span className="font-display text-lg text-[#242333]">&ldquo;{amb.term}&rdquo;</span>
                    </div>
                    <span
                      className={`text-xs font-medium ${
                        amb.resolutionStatus === 'clarified' ? 'text-[#16A34A]' : 'text-[#D97706]'
                      }`}
                    >
                      {amb.resolutionStatus === 'clarified' ? 'Clarified' : 'Open Ambiguity'}
                    </span>
                  </div>

                  <p className="text-sm text-[#5A5870]">{amb.reasonUnclear}</p>
                  <div className="text-xs text-[#5A5870] bg-[#FAFAFA] rounded-lg px-3 py-2 border border-[#E7E5F0]">
                    Evidence: &ldquo;{amb.sourceQuote}&rdquo;
                  </div>

                  <div className="space-y-2 pt-1">
                    <div className="text-xs font-medium text-[#242333]">
                      Select or enter measurable clarification:
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {amb.clarificationOptions.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleClarifyAmbiguity(amb.id, opt)}
                          className={`text-left text-xs rounded-xl border px-3 py-2 transition-colors ${
                            amb.selectedClarification === opt
                              ? 'border-[#16A34A] bg-[#ECFDF5] text-[#16A34A]'
                              : 'border-[#E7E5F0] hover:border-[#A78BFA] hover:bg-[#F5F1FF] text-[#242333]'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* STAGE 3: Missing Information Detection */}
      {stage === 'missing' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-2xl text-[#242333]">
              Stage 3 · Missing Information Detection
            </h2>
            <p className="text-xs text-[#5A5870]">
              Critical dependencies omitted from the client brief. These remain marked Missing until explicit details are supplied.
            </p>
          </div>

          <div className="space-y-3">
            {analysis.missingInformation.map((item) => (
              <MissingItemCard
                key={item.id}
                item={item}
                onSave={(val) => handleProvideMissingInfo(item.id, val)}
              />
            ))}
          </div>
        </section>
      )}

      {/* STAGE 4: Smart Question Generator */}
      {stage === 'questions' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl text-[#242333]">
                Stage 4 · Smart Client Clarification Questionnaire
              </h2>
              <p className="text-xs text-[#5A5870]">
                Prioritized questions ready to send to the client. Edit questions, record responses, or copy the full list.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyQuestionnaire}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E7E5F0] bg-white hover:bg-[#F5F1FF] px-3.5 py-2 text-xs font-medium text-[#242333]"
            >
              <ClipboardCopy className="w-3.5 h-3.5 text-[#7C5DFA]" />
              <span>Copy All Questions</span>
            </button>
          </div>

          <form onSubmit={handleAddQuestion} className="rounded-2xl border border-[#E7E5F0] bg-[#FAFAFA] p-4 flex flex-col sm:flex-row gap-3">
            <select
              value={newQuestionPriority}
              onChange={(e) => setNewQuestionPriority(e.target.value as 'High' | 'Medium' | 'Low')}
              className="rounded-xl border border-[#E7E5F0] bg-white px-3 py-2 text-xs font-medium"
            >
              <option value="High">High Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="Low">Low Priority</option>
            </select>
            <input
              type="text"
              value={newQuestionText}
              onChange={(e) => setNewQuestionText(e.target.value)}
              placeholder="Add custom clarification question for the client..."
              className="flex-1 rounded-xl border border-[#E7E5F0] bg-white px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#242333] text-white px-4 py-2 text-xs font-medium whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Question</span>
            </button>
          </form>

          <div className="space-y-3">
            {analysis.clarificationQuestions.map((q) => (
              <QuestionCard
                key={q.id}
                question={q}
                onUpdate={(patch) => handleUpdateQuestion(q.id, patch)}
              />
            ))}
          </div>
        </section>
      )}

      {/* STAGE 6: Scope Change Radar */}
      {stage === 'scope_radar' && (
        <section className="space-y-6">
          <div>
            <h2 className="font-display text-2xl text-[#242333]">Stage 6 · Scope Change Radar</h2>
            <p className="text-xs text-[#5A5870]">
              Submit updated client emails or revised requirements to detect scope creep against Baseline v1 while preserving original version history.
            </p>
          </div>

          <form onSubmit={handleSubmitRevision} className="rounded-2xl border border-[#E7E5F0] bg-white p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={revisionLabel}
                onChange={(e) => setRevisionLabel(e.target.value)}
                placeholder="Revision label (e.g., Client Call #2 Update)"
                className="rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
              />
              <div className="sm:col-span-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setRevisionText(
                      `${activeProject.rawInputText}\n\nAdditional Client Request: Add multi-currency checkout (USD, EUR, INR), automated WhatsApp order alerts, and an affiliate influencer commission dashboard.`
                    )
                  }
                  className="text-xs font-medium text-[#7C5DFA] hover:underline"
                >
                  Load sample scope expansion update
                </button>
              </div>
            </div>
            <textarea
              rows={5}
              value={revisionText}
              onChange={(e) => setRevisionText(e.target.value)}
              placeholder="Paste the updated full client requirements or email addendum to compare against Baseline v1..."
              className="w-full rounded-xl border border-[#E7E5F0] p-3.5 text-sm focus:outline-none focus:border-[#A78BFA]"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={revising}
                className="inline-flex items-center gap-2 rounded-xl bg-[#242333] hover:bg-[#35344A] text-white px-4 py-2 text-sm font-medium disabled:opacity-60"
              >
                {revising ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitCompare className="w-4 h-4" />}
                <span>Compare Against Baseline v1</span>
              </button>
            </div>
          </form>

          {analysis.scopeChangeRadar ? (
            <div className="rounded-2xl border border-[#E7E5F0] bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E5F0] pb-4">
                <div>
                  <div className="text-xs font-mono-tabular text-[#7C5DFA]">
                    Baseline v{analysis.scopeChangeRadar.baselineVersion} → Version v
                    {analysis.scopeChangeRadar.comparedVersion}
                  </div>
                  <h3 className="font-display text-xl text-[#242333] mt-0.5">
                    Scope Delta Summary ({analysis.scopeChangeRadar.scopeExpansionLevel} expansion)
                  </h3>
                </div>
              </div>

              <p className="text-sm text-[#242333]">{analysis.scopeChangeRadar.summary}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#E7E5F0] bg-[#FAFAFA] p-4">
                  <div className="text-xs font-medium text-[#5A5870] mb-1">Deadline Impact</div>
                  <div className="text-sm text-[#242333]">{analysis.scopeChangeRadar.deadlineImpact}</div>
                </div>
                <div className="rounded-xl border border-[#E7E5F0] bg-[#FAFAFA] p-4">
                  <div className="text-xs font-medium text-[#5A5870] mb-1">Cost Impact (Estimate)</div>
                  <div className="text-sm text-[#242333]">{analysis.scopeChangeRadar.costImpact}</div>
                </div>
              </div>

              {analysis.scopeChangeRadar.addedRequirements.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-[#16A34A] mb-2">Newly Added Requirements</h4>
                  <ul className="space-y-2">
                    {analysis.scopeChangeRadar.addedRequirements.map((a, idx) => (
                      <li key={idx} className="rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] p-3 text-xs">
                        <div className="font-medium text-[#242333]">{a.item}</div>
                        <div className="text-[#5A5870] mt-0.5">{a.impact}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {analysis.scopeChangeRadar.removedRequirements.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-[#DC2626] mb-2">Removed Requirements</h4>
                  <ul className="space-y-2">
                    {analysis.scopeChangeRadar.removedRequirements.map((r, idx) => (
                      <li key={idx} className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs">
                        <div className="font-medium text-[#242333]">{r.item}</div>
                        <div className="text-[#5A5870] mt-0.5">{r.impact}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E7E5F0] bg-[#FAFAFA] p-6 text-sm text-[#5A5870]">
              Baseline v1 is active. Submit an updated client scope above to generate a before-and-after Scope Change Radar comparison.
            </div>
          )}

          {activeProject.versions && activeProject.versions.length > 0 && (
            <div className="rounded-2xl border border-[#E7E5F0] bg-white p-5 space-y-3">
              <h3 className="font-display text-lg text-[#242333]">Preserved Version History</h3>
              <div className="divide-y divide-[#E7E5F0] text-xs">
                {activeProject.versions.map((v) => (
                  <div key={v.id} className="py-2.5 flex items-center justify-between">
                    <div>
                      <span className="font-mono-tabular font-semibold text-[#242333] mr-2">
                        v{v.versionNumber}
                      </span>
                      <span className="font-medium text-[#242333]">{v.label}</span>
                    </div>
                    <span className="text-[#5A5870] tabular-nums">
                      {new Date(v.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* STAGE 7: Smart Effort & Cost Estimator */}
      {stage === 'estimator' && (
        <section className="space-y-5">
          <div>
            <h2 className="font-display text-2xl text-[#242333]">
              Stage 7 · Smart Effort &amp; Cost Estimator
            </h2>
            <p className="text-xs text-[#5A5870]">
              Planning ranges based on current scope evidence. Never presented as confirmed delivery commitments.
            </p>
          </div>

          <div className="rounded-xl border border-[#DDD6FE] bg-[#F5F1FF] px-4 py-3 text-xs text-[#242333]">
            {analysis.effortEstimate.isEstimateDisclaimer}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-[#E7E5F0] bg-white p-5">
              <div className="text-xs text-[#5A5870]">Estimated Effort</div>
              <div className="mt-2 font-mono-tabular text-2xl font-semibold text-[#242333]">
                {analysis.effortEstimate.totalHoursMin}–{analysis.effortEstimate.totalHoursMax}h
              </div>
            </div>
            <div className="rounded-2xl border border-[#E7E5F0] bg-white p-5">
              <div className="text-xs text-[#5A5870]">Estimated Duration</div>
              <div className="mt-2 font-mono-tabular text-2xl font-semibold text-[#242333]">
                {analysis.effortEstimate.durationWeeksMin}–{analysis.effortEstimate.durationWeeksMax} wks
              </div>
            </div>
            <div className="rounded-2xl border border-[#E7E5F0] bg-white p-5">
              <div className="text-xs text-[#5A5870]">Approx. Cost Range</div>
              <div className="mt-2 font-mono-tabular text-2xl font-semibold text-[#242333]">
                ${analysis.effortEstimate.costRangeMinUsd.toLocaleString()}–$
                {analysis.effortEstimate.costRangeMaxUsd.toLocaleString()}
              </div>
            </div>
            <div className="rounded-2xl border border-[#E7E5F0] bg-white p-5">
              <div className="text-xs text-[#5A5870]">Complexity &amp; Confidence</div>
              <div className="mt-2 text-lg font-semibold text-[#242333]">
                {analysis.effortEstimate.complexity} · {analysis.effortEstimate.confidence} Conf.
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-[#E7E5F0] bg-white p-5 space-y-3">
              <h3 className="font-display text-lg text-[#242333]">Recommended Team</h3>
              <ul className="divide-y divide-[#F4F3F8] text-xs">
                {analysis.effortEstimate.recommendedTeam.map((m, i) => (
                  <li key={i} className="py-2 flex items-center justify-between gap-2">
                    <span className="font-medium text-[#242333]">{m.role}</span>
                    <span className="font-mono-tabular text-[#5A5870]">{m.allocation}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[#E7E5F0] bg-white p-5 space-y-3">
              <h3 className="font-display text-lg text-[#242333]">Explicit Assumptions</h3>
              <ul className="list-disc pl-4 space-y-1.5 text-xs text-[#5A5870]">
                {analysis.effortEstimate.assumptions.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-[#E7E5F0] bg-white p-5 space-y-3">
              <h3 className="font-display text-lg text-[#242333]">Uncertainty Factors</h3>
              <ul className="list-disc pl-4 space-y-1.5 text-xs text-[#D97706]">
                {analysis.effortEstimate.uncertaintyFactors.map((u, i) => (
                  <li key={i}>{u}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* STAGE 8: Requirement Conflict Detector */}
      {stage === 'conflicts' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-2xl text-[#242333]">
              Stage 8 · Requirement Conflict Detector
            </h2>
            <p className="text-xs text-[#5A5870]">
              Incompatible technical or timeline demands surfaced directly from client statements.
            </p>
          </div>

          {analysis.conflicts.length === 0 ? (
            <div className="rounded-2xl border border-[#E7E5F0] bg-white p-8 text-sm text-[#5A5870]">
              No contradictory requirements detected.
            </div>
          ) : (
            <div className="space-y-4">
              {analysis.conflicts.map((conf) => (
                <div key={conf.id} className="rounded-2xl border border-[#E7E5F0] bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tabular text-xs text-[#5A5870]">{conf.id}</span>
                    {conf.status === 'resolved' ? (
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-medium text-[#16A34A]">
                          Resolved: {conf.selectedResolution}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleReopenConflict(conf.id)}
                          className="text-xs text-[#5A5870] hover:text-[#242333] underline"
                        >
                          Reopen
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs font-medium text-[#DC2626]">Pending Resolution</span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[#E7E5F0] bg-[#FAFAFA] p-3.5 text-xs space-y-1">
                      <div className="font-semibold text-[#242333]">{conf.requirementA}</div>
                      <div className="text-[#5A5870]">&ldquo;{conf.evidenceA}&rdquo;</div>
                    </div>
                    <div className="rounded-xl border border-[#E7E5F0] bg-[#FAFAFA] p-3.5 text-xs space-y-1">
                      <div className="font-semibold text-[#242333]">{conf.requirementB}</div>
                      <div className="text-[#5A5870]">&ldquo;{conf.evidenceB}&rdquo;</div>
                    </div>
                  </div>

                  <p className="text-sm text-[#242333]">{conf.conflictReason}</p>

                  <div className="space-y-2">
                    <div className="text-xs font-medium text-[#5A5870]">Resolution Options:</div>
                    <div className="flex flex-wrap gap-2">
                      {conf.resolutionOptions.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleResolveConflict(conf.id, opt)}
                          className={`text-left text-xs rounded-xl border px-3 py-2 transition-colors ${
                            conf.selectedResolution === opt
                              ? 'border-[#16A34A] bg-[#ECFDF5] text-[#16A34A]'
                              : 'border-[#E7E5F0] hover:border-[#A78BFA] hover:bg-[#F5F1FF] text-[#242333]'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* STAGE 9: What-If Project Simulator */}
      {stage === 'simulator' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-2xl text-[#242333]">
              Stage 9 · What-If Project Simulator
            </h2>
            <p className="text-xs text-[#5A5870]">
              Experiment with adding or removing features to preview estimated duration, effort, cost, and complexity changes.
            </p>
          </div>
          <WhatIfSimulator project={activeProject} onProjectUpdated={onProjectUpdated} />
        </section>
      )}

      {/* STAGE 10: Requirement-to-Test Intelligence */}
      {stage === 'tests' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-2xl text-[#242333]">
              Stage 10 · Requirement-to-Test Intelligence
            </h2>
            <p className="text-xs text-[#5A5870]">
              QA verification cases traced back to requirement IDs and original client quotations.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E7E5F0] bg-white overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7E5F0] bg-[#FAFAFA] text-xs font-medium text-[#5A5870]">
                  <th className="py-3 px-4">Test ID</th>
                  <th className="py-3 px-4">Req ID &amp; Traceability</th>
                  <th className="py-3 px-4">Test Condition</th>
                  <th className="py-3 px-4">Expected Result</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5F0] text-xs">
                {analysis.testCases.map((tc) => (
                  <tr key={tc.id} className="hover:bg-[#FAFAFA]">
                    <td className="py-3.5 px-4 font-mono-tabular font-semibold text-[#242333] whitespace-nowrap">
                      {tc.testCaseId}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-mono-tabular font-medium text-[#7C5DFA]">
                        {tc.requirementId} · {tc.requirementTitle}
                      </div>
                      <div className="text-[#5A5870] mt-0.5 line-clamp-2">
                        &ldquo;{tc.sourceQuote}&rdquo;
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[#242333]">{tc.description}</td>
                    <td className="py-3.5 px-4 text-[#5A5870]">{tc.expectedResult}</td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 p-0.5 rounded-lg border border-[#E7E5F0] bg-[#FAFAFA]">
                        {(['pending', 'pass', 'fail'] as const).map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => handleTestStatusChange(tc.id, s)}
                            className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                              tc.status === s
                                ? s === 'pass'
                                  ? 'bg-[#ECFDF5] text-[#16A34A]'
                                  : s === 'fail'
                                  ? 'bg-[#FEF2F2] text-[#DC2626]'
                                  : 'bg-white text-[#242333] shadow-sm'
                                : 'text-[#5A5870]'
                            }`}
                          >
                            {s.charAt(0).toUpperCase() + s.slice(1)}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function MissingItemCard({
  item,
  onSave,
}: {
  item: FullIntelligenceAnalysis['missingInformation'][number];
  onSave: (val: string) => void;
}) {
  const [val, setVal] = useState(item.userResponse || '');
  return (
    <div className="rounded-2xl border border-[#E7E5F0] bg-white p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono-tabular text-xs text-[#5A5870] mr-2">
            {item.id} · {item.domain} · {item.severity.toUpperCase()} SEVERITY
          </span>
          <h3 className="font-display text-lg text-[#242333] mt-0.5">{item.title}</h3>
        </div>
        <span
          className={`text-xs font-medium ${
            item.status === 'provided' ? 'text-[#16A34A]' : 'text-[#DC2626]'
          }`}
        >
          {item.status === 'provided' ? 'Provided' : 'Missing'}
        </span>
      </div>
      <p className="text-sm text-[#5A5870]">{item.whyItMatters}</p>
      <div className="flex flex-col sm:flex-row gap-2 pt-1">
        <input
          type="text"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          placeholder="Record confirmed client answer or specification..."
          className="flex-1 rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
        />
        <button
          type="button"
          onClick={() => onSave(val)}
          className="rounded-xl bg-[#242333] hover:bg-[#35344A] text-white px-4 py-2 text-xs font-medium whitespace-nowrap"
        >
          Save Specification
        </button>
      </div>
    </div>
  );
}

function QuestionCard({
  question,
  onUpdate,
}: {
  question: ClarificationQuestion;
  onUpdate: (patch: Partial<ClarificationQuestion>) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [qText, setQText] = useState(question.question);
  const [answerText, setAnswerText] = useState(question.answer || '');

  return (
    <div className="rounded-2xl border border-[#E7E5F0] bg-white p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono-tabular font-semibold text-[#242333]">{question.id}</span>
          <span
            className={`font-medium ${
              question.priority === 'High'
                ? 'text-[#DC2626]'
                : question.priority === 'Medium'
                ? 'text-[#D97706]'
                : 'text-[#5A5870]'
            }`}
          >
            {question.priority} Priority
          </span>
          <span className="text-[#5A5870]">· {question.category}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (editing) {
                onUpdate({ question: qText });
              }
              setEditing((v) => !v);
            }}
            className="text-xs text-[#7C5DFA] hover:underline"
          >
            {editing ? 'Save Question' : 'Edit'}
          </button>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(question.question);
            }}
            className="text-xs text-[#5A5870] hover:text-[#242333]"
          >
            Copy
          </button>
        </div>
      </div>

      {editing ? (
        <input
          type="text"
          value={qText}
          onChange={(e) => setQText(e.target.value)}
          className="w-full rounded-xl border border-[#A78BFA] px-3 py-2 text-sm"
        />
      ) : (
        <p className="text-sm font-medium text-[#242333]">{question.question}</p>
      )}

      <div className="text-xs text-[#5A5870]">Context: &ldquo;{question.contextQuote}&rdquo;</div>

      <div className="flex flex-col sm:flex-row gap-2 pt-1">
        <input
          type="text"
          value={answerText}
          onChange={(e) => setAnswerText(e.target.value)}
          placeholder="Record client answer..."
          className="flex-1 rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
        />
        <button
          type="button"
          onClick={() => onUpdate({ answer: answerText, answered: Boolean(answerText.trim()) })}
          className={`rounded-xl px-4 py-2 text-xs font-medium whitespace-nowrap border transition-colors ${
            question.answered
              ? 'border-[#16A34A] bg-[#ECFDF5] text-[#16A34A]'
              : 'border-[#E7E5F0] bg-[#FAFAFA] hover:bg-[#F5F1FF] text-[#242333]'
          }`}
        >
          {question.answered ? 'Answered (Update)' : 'Mark Answered'}
        </button>
      </div>
    </div>
  );
}
