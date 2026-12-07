import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  FolderOpen,
  Play,
  Search,
  Sparkles,
} from 'lucide-react';
import type { ProjectRecord } from '../types/briefready';

interface OverviewDashboardProps {
  projects: ProjectRecord[];
  loading: boolean;
  aiConfigured: boolean;
  onNewProject: () => void;
  onOpenProject: (projectId: string, destination?: 'intelligence' | 'briefs') => void;
  onLoadOneClickDemo: () => Promise<void>;
}

const STATUS_LABELS: Record<ProjectRecord['status'], string> = {
  draft: 'Draft',
  needs_clarification: 'Needs Clarification',
  validated: 'Validated',
  brief_ready: 'Brief Ready',
};

export function OverviewDashboard({
  projects,
  loading,
  aiConfigured,
  onNewProject,
  onOpenProject,
  onLoadOneClickDemo,
}: OverviewDashboardProps) {
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'real' | 'demo'>('all');
  const [demoLoading, setDemoLoading] = useState(false);

  const metrics = useMemo(() => {
    const total = projects.length;
    const completedAnalyses = projects.filter(
      (p) => p.status === 'validated' || p.status === 'brief_ready'
    ).length;
    const pendingClarifications = projects.reduce(
      (sum, p) =>
        sum +
        p.analysis.clarificationQuestions.filter((q) => !q.answered).length +
        p.missingCount,
      0
    );
    const highPriorityRisks = projects.reduce((sum, p) => sum + p.highRiskCount, 0);
    const avgCompleteness =
      total > 0
        ? Math.round(projects.reduce((sum, p) => sum + p.completenessScore, 0) / total)
        : 0;

    return {
      total,
      completedAnalyses,
      pendingClarifications,
      highPriorityRisks,
      avgCompleteness,
    };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (scopeFilter === 'real' && p.isDemo) return false;
      if (scopeFilter === 'demo' && !p.isDemo) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q) ||
        p.companyName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [projects, search, scopeFilter]);

  const latestActiveProject = projects[0];

  const handleQuickDemo = async () => {
    setDemoLoading(true);
    try {
      await onLoadOneClickDemo();
    } finally {
      setDemoLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 rounded-lg bg-[#F5F1FF]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-24 rounded-xl border border-[#E7E5F0] bg-[#FAFAFA]" />
          ))}
        </div>
        <div className="h-72 rounded-xl border border-[#E7E5F0] bg-[#FAFAFA]" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header & Primary Workflow Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-[#242333]">Workspace Overview</h1>
          <p className="text-sm text-[#5A5870] mt-1">
            Monitor requirement completeness, unresolved client clarifications, and active scope risks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {latestActiveProject && (
            <button
              type="button"
              onClick={() => onOpenProject(latestActiveProject.id, 'intelligence')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E7E5F0] bg-white hover:bg-[#F5F1FF] text-[#242333] px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4 text-[#7C5DFA]" />
              <span>Continue Analysis</span>
            </button>
          )}
          <button
            type="button"
            onClick={onNewProject}
            className="inline-flex items-center gap-2 rounded-xl bg-[#242333] hover:bg-[#35344A] text-white px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>Quick Create Project</span>
          </button>
        </div>
      </div>

      {!aiConfigured && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-sm text-[#92400E] flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
          <div>
            <span className="font-medium">Gemini API key not configured:</span> Configure{' '}
            <span className="font-mono-tabular">GEMINI_API_KEY</span> in Settings &gt; Secrets for live AI
            extraction on real client submissions. You can explore the full workflow right now using the
            explicitly labeled Demo Project mode.
          </div>
        </div>
      )}

      {/* Five Real Aggregated KPIs */}
      <section aria-label="Workspace metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-[#E7E5F0] bg-white p-4">
          <div className="text-xs text-[#5A5870] font-medium">Total Projects</div>
          <div className="mt-2 text-2xl font-semibold text-[#242333] tabular-nums">{metrics.total}</div>
        </div>
        <div className="rounded-xl border border-[#E7E5F0] bg-white p-4">
          <div className="text-xs text-[#5A5870] font-medium">Completed Analyses</div>
          <div className="mt-2 text-2xl font-semibold text-[#242333] tabular-nums">
            {metrics.completedAnalyses}
          </div>
        </div>
        <div className="rounded-xl border border-[#E7E5F0] bg-white p-4">
          <div className="text-xs text-[#5A5870] font-medium">Pending Clarifications</div>
          <div className="mt-2 text-2xl font-semibold text-[#D97706] tabular-nums">
            {metrics.pendingClarifications}
          </div>
        </div>
        <div className="rounded-xl border border-[#E7E5F0] bg-white p-4">
          <div className="text-xs text-[#5A5870] font-medium">High-Priority Risks</div>
          <div className="mt-2 text-2xl font-semibold text-[#DC2626] tabular-nums">
            {metrics.highPriorityRisks}
          </div>
        </div>
        <div className="rounded-xl border border-[#E7E5F0] bg-[#F5F1FF] p-4">
          <div className="text-xs text-[#5A5870] font-medium">Avg. Completeness</div>
          <div className="mt-2 text-2xl font-semibold text-[#242333] tabular-nums">
            {metrics.avgCompleteness}%
          </div>
        </div>
      </section>

      {/* Recently Updated Projects & Filter Controls */}
      <section className="rounded-2xl border border-[#E7E5F0] bg-white overflow-hidden">
        <div className="p-5 border-b border-[#E7E5F0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="font-display text-xl text-[#242333]">Recently Updated Projects</h2>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#5A5870] absolute left-3 top-2.5" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects or clients..."
                aria-label="Search projects"
                className="rounded-lg border border-[#E7E5F0] pl-9 pr-3 py-1.5 text-sm text-[#242333] w-56 focus:outline-none focus:border-[#A78BFA]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#FAFAFA] border border-[#E7E5F0] rounded-lg">
              {(['all', 'real', 'demo'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setScopeFilter(tab)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    scopeFilter === tab
                      ? 'bg-white text-[#242333] shadow-sm border border-[#E7E5F0]'
                      : 'text-[#5A5870] hover:text-[#242333]'
                  }`}
                >
                  {tab === 'all' ? 'All' : tab === 'real' ? 'Client Projects' : 'Demo Data'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {projects.length === 0 ? (
          <div className="p-10 text-center max-w-lg mx-auto">
            <div className="w-11 h-11 rounded-xl bg-[#F5F1FF] text-[#7C5DFA] flex items-center justify-center mx-auto mb-4">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="font-display text-xl text-[#242333] mb-2">No projects analyzed yet</h3>
            <p className="text-sm text-[#5A5870] mb-6">
              Submit client requirements via structured intake, upload a PDF/DOCX/TXT document, or load the
              sample demo project to test all ten intelligence stages.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onNewProject}
                className="inline-flex items-center gap-2 rounded-xl bg-[#242333] hover:bg-[#35344A] text-white px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>Create First Project</span>
              </button>
              <button
                type="button"
                disabled={demoLoading}
                onClick={handleQuickDemo}
                className="inline-flex items-center gap-2 rounded-xl border border-[#DDD6FE] bg-[#F5F1FF] hover:bg-[#EDE9FE] text-[#242333] px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <FolderOpen className="w-4 h-4 text-[#7C5DFA]" />
                <span>{demoLoading ? 'Loading Demo...' : 'Load Demo Project'}</span>
              </button>
            </div>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5A5870]">
            No projects match your current search or filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7E5F0] bg-[#FAFAFA] text-xs font-medium text-[#5A5870]">
                  <th className="py-3 px-5">Project &amp; Client</th>
                  <th className="py-3 px-4">Classification</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Completeness</th>
                  <th className="py-3 px-4 text-right">Updated</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5F0] text-sm">
                {filteredProjects.map((project) => (
                  <tr
                    key={project.id}
                    className="hover:bg-[#FAFAFA] transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-[#242333] flex items-center gap-2">
                        <span>{project.name}</span>
                        {project.isDemo && (
                          <span className="text-[11px] font-semibold text-[#7C5DFA]">DEMO DATA</span>
                        )}
                      </div>
                      <div className="text-xs text-[#5A5870] mt-0.5">
                        {project.clientName}
                        {project.companyName ? ` · ${project.companyName}` : ''} · {project.category} · v
                        {project.currentVersionNumber}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3 text-xs font-mono-tabular">
                        <span className="text-[#16A34A] inline-flex items-center gap-1" title="Confirmed">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {project.confirmedCount}
                        </span>
                        <span className="text-[#D97706]" title="Unclear">
                          {project.unclearCount} unclear
                        </span>
                        <span className="text-[#DC2626]" title="Missing">
                          {project.missingCount} missing
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs font-medium text-[#242333]">
                        {STATUS_LABELS[project.status]}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular font-medium text-[#242333]">
                      {project.completenessScore}%
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs text-[#5A5870] tabular-nums whitespace-nowrap">
                      {new Date(project.updatedAt).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenProject(project.id, 'intelligence')}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7C5DFA] hover:text-[#242333] transition-colors whitespace-nowrap"
                      >
                        <span>Open Workflow</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
