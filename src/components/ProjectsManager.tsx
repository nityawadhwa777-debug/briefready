import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Copy,
  Edit3,
  FilePlus2,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import type { ProjectRecord, ProjectStatus } from '../types/briefready';
import { useToast } from './ToastProvider';

interface ProjectsManagerProps {
  projects: ProjectRecord[];
  onRefresh: () => Promise<void>;
  onOpenProject: (id: string, destination?: 'intelligence' | 'briefs') => void;
  onNewProject: () => void;
}

export function ProjectsManager({
  projects,
  onRefresh,
  onOpenProject,
  onNewProject,
}: ProjectsManagerProps) {
  const { notify, confirmAction } = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [editingProject, setEditingProject] = useState<ProjectRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editClient, setEditClient] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q) ||
        p.companyName.toLowerCase().includes(q)
      );
    });
  }, [projects, search, statusFilter]);

  const startEdit = (p: ProjectRecord) => {
    setEditingProject(p);
    setEditName(p.name);
    setEditClient(p.clientName);
    setEditCompany(p.companyName);
    setEditCategory(p.category);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    setSavingMeta(true);
    try {
      await api.updateProjectMeta(editingProject.id, {
        name: editName,
        clientName: editClient,
        companyName: editCompany,
        category: editCategory,
      });
      await onRefresh();
      setEditingProject(null);
      notify('Project details updated.', 'success');
    } catch (err: any) {
      notify(err.message || 'Failed to update project.', 'error');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleDuplicate = async (p: ProjectRecord) => {
    try {
      await api.duplicateProject(p.id);
      await onRefresh();
      notify(`Duplicated "${p.name}".`, 'success');
    } catch (err: any) {
      notify(err.message || 'Could not duplicate project.', 'error');
    }
  };

  const handleDelete = async (p: ProjectRecord) => {
    const confirmed = await confirmAction({
      title: `Delete "${p.name}"?`,
      description:
        'This permanently deletes the project, baseline versions, simulations, and generated test cases.',
      confirmLabel: 'Delete Project',
      destructive: true,
    });
    if (!confirmed) return;

    try {
      await api.deleteProject(p.id);
      await onRefresh();
      notify('Project deleted.', 'info');
    } catch (err: any) {
      notify(err.message || 'Could not delete project.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-[#242333]">My Projects</h1>
          <p className="text-sm text-[#5A5870] mt-1">
            Manage client project baselines, duplicate scopes, and reopen requirement analyses.
          </p>
        </div>

        <button
          type="button"
          onClick={onNewProject}
          className="inline-flex items-center gap-2 rounded-xl bg-[#242333] hover:bg-[#35344A] text-white px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>New Project</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#5A5870] absolute left-3 top-2.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by project or client..."
            className="rounded-xl border border-[#E7E5F0] pl-9 pr-3.5 py-2 text-sm w-72 focus:outline-none focus:border-[#A78BFA]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#FAFAFA] border border-[#E7E5F0] rounded-xl">
          {(
            [
              ['all', 'All'],
              ['needs_clarification', 'Needs Clarification'],
              ['validated', 'Validated'],
              ['brief_ready', 'Brief Ready'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                statusFilter === val
                  ? 'bg-white text-[#242333] shadow-sm border border-[#E7E5F0]'
                  : 'text-[#5A5870] hover:text-[#242333]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E7E5F0] bg-white p-10 text-center">
          <p className="text-sm text-[#5A5870]">
            {projects.length === 0
              ? 'No projects stored yet. Create a new project or load the Demo Project to get started.'
              : 'No projects match your current filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((project) => (
            <article
              key={project.id}
              className="rounded-2xl border border-[#E7E5F0] bg-white p-5 flex flex-col justify-between gap-4 hover:border-[#C4B5FD] transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl text-[#242333] leading-snug">
                      {project.name}
                    </h2>
                    <div className="text-xs text-[#5A5870] mt-1">
                      {project.clientName}
                      {project.companyName ? ` · ${project.companyName}` : ''} · {project.category}
                      {project.isDemo ? ' · DEMO DATA' : ''}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-tabular text-lg font-semibold text-[#242333]">
                      {project.completenessScore}%
                    </div>
                    <div className="text-[11px] text-[#5A5870]">Completeness</div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-mono-tabular border-t border-[#F4F3F8] pt-3">
                  <span className="text-[#16A34A]">{project.confirmedCount} Confirmed</span>
                  <span className="text-[#D97706]">{project.unclearCount} Unclear</span>
                  <span className="text-[#DC2626]">{project.missingCount} Missing</span>
                  <span className="text-[#5A5870] ml-auto">v{project.currentVersionNumber}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E7E5F0]">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEdit(project)}
                    title="Edit project metadata"
                    className="p-2 rounded-lg text-[#5A5870] hover:text-[#242333] hover:bg-[#FAFAFA]"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicate(project)}
                    title="Duplicate project"
                    className="p-2 rounded-lg text-[#5A5870] hover:text-[#242333] hover:bg-[#FAFAFA]"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(project)}
                    title="Delete project"
                    className="p-2 rounded-lg text-[#5A5870] hover:text-[#DC2626] hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenProject(project.id, 'briefs')}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E7E5F0] text-[#242333] hover:bg-[#FAFAFA] whitespace-nowrap"
                  >
                    View Brief &amp; Export
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenProject(project.id, 'intelligence')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#F5F1FF] text-[#242333] hover:bg-[#EDE9FE] whitespace-nowrap"
                  >
                    <span>Intelligence</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#7C5DFA]" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editingProject && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#242333]/35 p-4"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-2xl border border-[#E7E5F0] bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl text-[#242333]">Edit Project Details</h3>
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="p-1 text-[#5A5870] hover:text-[#242333]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Project Name</label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Client Name</label>
              <input
                type="text"
                required
                value={editClient}
                onChange={(e) => setEditClient(e.target.value)}
                className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Company</label>
              <input
                type="text"
                value={editCompany}
                onChange={(e) => setEditCompany(e.target.value)}
                className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <input
                type="text"
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
                className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="px-4 py-2 text-sm rounded-xl border border-[#E7E5F0] text-[#242333]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingMeta}
                className="px-4 py-2 text-sm font-medium rounded-xl bg-[#242333] text-white"
              >
                {savingMeta ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
