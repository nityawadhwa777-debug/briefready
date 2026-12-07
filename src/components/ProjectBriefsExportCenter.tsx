import React, { useEffect, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Download,
  FileText,
  Heading2,
  Italic,
  List,
  Loader2,
  RefreshCw,
  Save,
} from 'lucide-react';
import { api } from '../lib/api';
import type { ExportDocType, ExportFormat, ProjectRecord } from '../types/briefready';
import { useToast } from './ToastProvider';

interface ProjectBriefsExportCenterProps {
  projects: ProjectRecord[];
  activeProject: ProjectRecord | null;
  onSelectProject: (id: string) => void;
  onProjectUpdated: (project: ProjectRecord) => void;
  onNewProject: () => void;
}

const EXPORT_OPTIONS: Array<{ docType: ExportDocType; title: string; description: string }> = [
  {
    docType: 'project_brief',
    title: 'Complete Project Brief',
    description: 'Overview, confirmed vs. To Be Confirmed requirements, deliverables, constraints, and acceptance criteria.',
  },
  {
    docType: 'requirement_checklist',
    title: 'Requirement Checklist',
    description: 'Full table of extracted requirements with statuses and verbatim client source quotes.',
  },
  {
    docType: 'client_questionnaire',
    title: 'Client Questionnaire',
    description: 'Prioritized High/Medium/Low clarification questions with recorded stakeholder answers.',
  },
  {
    docType: 'risk_analysis',
    title: 'Risk Analysis Report',
    description: 'Detected ambiguities, missing dependencies, and incompatible requirement conflicts.',
  },
  {
    docType: 'test_cases',
    title: 'Test Case Document',
    description: 'Requirement-to-test traceability matrix with expected results and verification statuses.',
  },
];

export function ProjectBriefsExportCenter({
  projects,
  activeProject,
  onSelectProject,
  onProjectUpdated,
  onNewProject,
}: ProjectBriefsExportCenterProps) {
  const { notify } = useToast();
  const [saving, setSaving] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  const editor = useEditor({
    extensions: [StarterKit],
    content: activeProject?.analysis.projectBrief.richHtml || '',
    editorProps: {
      attributes: {
        class: 'brief-editor-prose min-h-[420px] p-5',
      },
    },
  });

  useEffect(() => {
    if (editor && activeProject?.analysis.projectBrief.richHtml !== undefined) {
      const current = editor.getHTML();
      if (current !== activeProject.analysis.projectBrief.richHtml) {
        editor.commands.setContent(activeProject.analysis.projectBrief.richHtml || '');
      }
    }
  }, [activeProject?.id, activeProject?.analysis.projectBrief.richHtml, editor]);

  if (!activeProject) {
    return (
      <div className="rounded-2xl border border-[#E7E5F0] bg-white p-12 text-center max-w-lg mx-auto my-8">
        <h2 className="font-display text-2xl text-[#242333] mb-2">No Project Brief Available</h2>
        <p className="text-sm text-[#5A5870] mb-6">
          Create a project or load the Demo Project to generate an editable project brief and download PDF/DOCX specifications.
        </p>
        <button
          type="button"
          onClick={onNewProject}
          className="rounded-xl bg-[#242333] hover:bg-[#35344A] text-white px-5 py-2.5 text-sm font-medium"
        >
          New Project Intake
        </button>
      </div>
    );
  }

  const handleSaveBrief = async () => {
    if (!editor) return;
    setSaving(true);
    try {
      const updatedAnalysis = {
        ...activeProject.analysis,
        projectBrief: {
          ...activeProject.analysis.projectBrief,
          richHtml: editor.getHTML(),
        },
      };
      const res = await api.updateProjectIntelligence(activeProject.id, updatedAnalysis, false);
      onProjectUpdated(res.project);
      notify('Project brief saved.', 'success');
    } catch (err: any) {
      notify(err.message || 'Could not save brief.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerateBrief = async () => {
    setSaving(true);
    try {
      const res = await api.updateProjectIntelligence(
        activeProject.id,
        activeProject.analysis,
        true
      );
      onProjectUpdated(res.project);
      notify('Brief synchronized with latest requirement statuses.', 'success');
    } catch (err: any) {
      notify(err.message || 'Could not synchronize brief.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (docType: ExportDocType, format: ExportFormat) => {
    const key = `${docType}:${format}`;
    setDownloadingKey(key);
    try {
      const url = api.downloadExportUrl(activeProject.id, docType, format);
      await api.downloadBlob(url, `${docType}.${format}`);
      notify(`Exported ${format.toUpperCase()} document.`, 'success');
    } catch (err: any) {
      notify(err.message || 'Export failed.', 'error');
    } finally {
      setDownloadingKey(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs text-[#5A5870] mb-1">
            Stage 5 &amp; Document Export Center
            {activeProject.isDemo ? ' · DEMO DATA' : ''}
          </div>
          <h1 className="font-display text-3xl text-[#242333]">{activeProject.name}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {projects.length > 1 && (
            <select
              aria-label="Select project brief"
              value={activeProject.id}
              onChange={(e) => onSelectProject(e.target.value)}
              className="rounded-xl border border-[#E7E5F0] bg-white px-3 py-2 text-xs font-medium text-[#242333]"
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
            disabled={saving}
            onClick={handleRegenerateBrief}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E5F0] bg-white hover:bg-[#FAFAFA] px-3.5 py-2 text-xs font-medium text-[#242333]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${saving ? 'animate-spin' : ''}`} />
            <span>Sync from Pipeline</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveBrief}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#242333] hover:bg-[#35344A] text-white px-4 py-2 text-xs font-medium"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Save Brief</span>
          </button>
        </div>
      </div>

      {/* TipTap Rich-Text Project Brief Editor */}
      <section className="rounded-2xl border border-[#E7E5F0] bg-white overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[#E7E5F0] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => editor?.chain().focus().toggleBold().run()}
              className={`p-2 rounded-lg text-xs ${
                editor?.isActive('bold') ? 'bg-[#F5F1FF] text-[#7C5DFA]' : 'text-[#5A5870] hover:text-[#242333]'
              }`}
              aria-label="Bold"
            >
              <Bold className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().toggleItalic().run()}
              className={`p-2 rounded-lg text-xs ${
                editor?.isActive('italic') ? 'bg-[#F5F1FF] text-[#7C5DFA]' : 'text-[#5A5870] hover:text-[#242333]'
              }`}
              aria-label="Italic"
            >
              <Italic className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
              className={`p-2 rounded-lg text-xs ${
                editor?.isActive('heading', { level: 3 })
                  ? 'bg-[#F5F1FF] text-[#7C5DFA]'
                  : 'text-[#5A5870] hover:text-[#242333]'
              }`}
              aria-label="Section heading"
            >
              <Heading2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
              className={`p-2 rounded-lg text-xs ${
                editor?.isActive('bulletList')
                  ? 'bg-[#F5F1FF] text-[#7C5DFA]'
                  : 'text-[#5A5870] hover:text-[#242333]'
              }`}
              aria-label="Bullet list"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
          <span className="text-xs text-[#5A5870]">
            Unconfirmed specifications remain labeled &ldquo;To Be Confirmed&rdquo;
          </span>
        </div>

        <EditorContent editor={editor} />
      </section>

      {/* Document Export Center */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl text-[#242333]">Document Export Center</h2>
          <p className="text-xs text-[#5A5870]">
            Export formatted client-ready specifications and QA artifacts as PDF or DOCX.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {EXPORT_OPTIONS.map((opt) => (
            <div
              key={opt.docType}
              className="rounded-2xl border border-[#E7E5F0] bg-white p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <FileText className="w-4 h-4 text-[#7C5DFA]" />
                  <h3 className="font-display text-lg text-[#242333]">{opt.title}</h3>
                </div>
                <p className="text-xs text-[#5A5870] leading-relaxed">{opt.description}</p>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-[#F4F3F8]">
                {(['pdf', 'docx'] as const).map((fmt) => {
                  const isDownloading = downloadingKey === `${opt.docType}:${fmt}`;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      disabled={Boolean(downloadingKey)}
                      onClick={() => handleExport(opt.docType, fmt)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E7E5F0] bg-[#FAFAFA] hover:bg-[#F5F1FF] py-2 px-3 text-xs font-medium text-[#242333] transition-colors disabled:opacity-60"
                    >
                      {isDownloading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5 text-[#7C5DFA]" />
                      )}
                      <span>{fmt.toUpperCase()}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
