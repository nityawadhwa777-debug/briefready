import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Info,
  Loader2,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { api } from '../lib/api';
import type { IntakeMode, ProjectRecord, StructuredIntake } from '../types/briefready';
import { useToast } from './ToastProvider';

interface ProjectIntakeProps {
  aiConfigured: boolean;
  onProjectCreated: (project: ProjectRecord) => void;
}

const EMPTY_STRUCTURED: StructuredIntake = {
  clientName: '',
  clientEmail: '',
  companyName: '',
  projectName: '',
  category: 'Web Application',
  description: '',
  businessObjective: '',
  targetAudience: '',
  requiredPages: '',
  requiredFeatures: '',
  userRoles: '',
  authRequirements: '',
  thirdPartyIntegrations: '',
  techStack: '',
  designPreferences: '',
  contentOwnership: '',
  budgetRange: '',
  expectedDeadline: '',
  constraints: '',
  successCriteria: '',
};

const EXAMPLE_GUIDANCE =
  'I want to build an e-commerce website for my clothing brand. Customers should be able to browse products, add items to their cart, register, log in and make payments. I need an admin dashboard to manage products and orders. The website should have Home, Shop, About and Contact pages. My target launch date is 30 days.';

const PIPELINE_STAGES_PREVIEW = [
  'Extracting explicit requirements & verbatim source quotes',
  'Running ambiguity & missing dependency detection',
  'Generating prioritized clarification questions',
  'Auditing scope conflicts, effort ranges & test traceability',
];

export function ProjectIntake({ aiConfigured, onProjectCreated }: ProjectIntakeProps) {
  const { notify } = useToast();
  const [intakeTab, setIntakeTab] = useState<IntakeMode>('upload_paste');
  const [submitting, setSubmitting] = useState(false);
  const [pipelineStepIdx, setPipelineStepIdx] = useState(0);

  // Option A: Structured 4-step form
  const [formStep, setFormStep] = useState(0);
  const [structured, setStructured] = useState<StructuredIntake>(EMPTY_STRUCTURED);

  // Option B: Upload / Paste
  const [projectName, setProjectName] = useState('');
  const [clientName, setClientName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [category, setCategory] = useState('Web Application');
  const [rawText, setRawText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [extractingFile, setExtractingFile] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Option C: Demo file upload
  const demoFileInputRef = useRef<HTMLInputElement | null>(null);

  const updateField = (key: keyof StructuredIntake, value: string) => {
    setStructured((prev) => ({ ...prev, [key]: value }));
  };

  const runWithProgress = async (fn: () => Promise<{ project: ProjectRecord }>) => {
    setSubmitting(true);
    setPipelineStepIdx(0);
    const interval = setInterval(() => {
      setPipelineStepIdx((prev) => (prev + 1) % PIPELINE_STAGES_PREVIEW.length);
    }, 1600);

    try {
      const { project } = await fn();
      notify('Requirement intelligence pipeline completed.', 'success');
      onProjectCreated(project);
    } catch (err: any) {
      notify(err.message || 'Analysis failed.', 'error');
    } finally {
      clearInterval(interval);
      setSubmitting(false);
    }
  };

  const handleFileUpload = async (file: File, targetMode: 'upload_paste' | 'demo_file') => {
    setExtractingFile(true);
    try {
      const result = await api.extractFile(file);
      if (targetMode === 'demo_file') {
        await runWithProgress(() =>
          api.createProject({
            intakeMode: 'demo_file',
            projectName: file.name.replace(/\.[^.]+$/, ''),
            clientName: 'Demo Client Submission',
            rawInputText: result.text,
            sourceFileName: result.fileName,
            isDemo: true,
            useDeterministicDemoFallback: true,
          })
        );
      } else {
        setRawText(result.text);
        setUploadedFileName(result.fileName);
        if (!projectName.trim()) {
          setProjectName(result.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
        }
        notify(`Extracted readable text from ${result.fileName}.`, 'success');
      }
    } catch (err: any) {
      notify(err.message || 'Could not extract file content.', 'error');
    } finally {
      setExtractingFile(false);
    }
  };

  const handleLoadSampleIntoEditor = async () => {
    try {
      const sample = await api.getDemoSample();
      setProjectName(sample.metadata.projectName);
      setClientName(sample.metadata.clientName);
      setCompanyName(sample.metadata.companyName);
      setCategory(sample.metadata.category);
      setRawText(sample.text);
      setUploadedFileName('demo_sample_brief.txt');
      notify('Sample client requirements loaded into editor.', 'info');
    } catch (err: any) {
      notify(err.message || 'Failed to fetch sample text.', 'error');
    }
  };

  const handleOneClickDemo = async () => {
    await runWithProgress(async () => {
      const sample = await api.getDemoSample();
      return api.createProject({
        intakeMode: 'demo_file',
        projectName: sample.metadata.projectName,
        clientName: sample.metadata.clientName,
        companyName: sample.metadata.companyName,
        category: sample.metadata.category,
        rawInputText: sample.text,
        sourceFileName: 'veloce_atelier_client_brief_demo.pdf',
        isDemo: true,
        useDeterministicDemoFallback: true,
      });
    });
  };

  const handleDownloadDemoFile = async (format: 'pdf' | 'docx' | 'txt') => {
    try {
      await api.downloadBlob(
        `/api/demo/download/${format}`,
        `veloce_atelier_client_brief_demo.${format}`
      );
      notify(`Downloaded sample ${format.toUpperCase()} requirements file.`, 'success');
    } catch (err: any) {
      notify(err.message || 'Download failed.', 'error');
    }
  };

  const handleStructuredSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!structured.projectName.trim() || !structured.description.trim()) {
      notify('Please provide at least a Project Name and Detailed Project Description.', 'error');
      return;
    }
    await runWithProgress(() =>
      api.createProject({
        intakeMode: 'structured',
        projectName: structured.projectName,
        clientName: structured.clientName,
        companyName: structured.companyName,
        category: structured.category,
        structuredIntake: structured,
        isDemo: false,
      })
    );
  };

  const handlePasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rawText.trim().length < 20) {
      notify('Please provide at least 20 characters describing the project requirements.', 'error');
      return;
    }
    await runWithProgress(() =>
      api.createProject({
        intakeMode: 'upload_paste',
        projectName: projectName.trim() || 'Client Scope Project',
        clientName: clientName.trim() || 'Client Stakeholder',
        companyName: companyName.trim(),
        category,
        rawInputText: rawText.trim(),
        sourceFileName: uploadedFileName,
        isDemo: false,
      })
    );
  };

  if (submitting) {
    return (
      <div className="max-w-2xl mx-auto py-16">
        <div className="rounded-2xl border border-[#E7E5F0] bg-white p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#F5F1FF] text-[#7C5DFA] flex items-center justify-center mx-auto mb-5">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
          <h2 className="font-display text-2xl text-[#242333] mb-2">
            Running Requirement Intelligence Pipeline
          </h2>
          <p className="text-sm text-[#5A5870] mb-8">
            Extracting verifiable requirements, auditing source evidence, and computing scope risks.
          </p>

          <div className="space-y-3 text-left max-w-md mx-auto">
            {PIPELINE_STAGES_PREVIEW.map((label, idx) => {
              const active = idx === pipelineStepIdx;
              const done = idx < pipelineStepIdx;
              return (
                <div
                  key={label}
                  className={`flex items-center gap-3 rounded-xl border px-4 py-2.5 text-sm transition-colors ${
                    active
                      ? 'border-[#A78BFA] bg-[#F5F1FF] text-[#242333]'
                      : done
                      ? 'border-[#BBF7D0] bg-[#ECFDF5] text-[#16A34A]'
                      : 'border-[#E7E5F0] bg-[#FAFAFA] text-[#5A5870]'
                  }`}
                >
                  {done ? (
                    <Check className="w-4 h-4 shrink-0" />
                  ) : active ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0 text-[#7C5DFA]" />
                  ) : (
                    <span className="w-4 h-4 shrink-0 text-center font-mono-tabular text-xs">
                      {idx + 1}
                    </span>
                  )}
                  <span>{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl text-[#242333]">New Client Project Intake</h1>
        <p className="text-sm text-[#5A5870] mt-1">
          Submit requirements using a structured questionnaire, upload/paste a client brief, or evaluate with a demo file.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-[#FAFAFA] border border-[#E7E5F0] rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setIntakeTab('upload_paste')}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
            intakeTab === 'upload_paste'
              ? 'bg-white text-[#242333] shadow-sm border border-[#E7E5F0]'
              : 'text-[#5A5870] hover:text-[#242333]'
          }`}
        >
          Upload or Paste Requirements
        </button>
        <button
          type="button"
          onClick={() => setIntakeTab('structured')}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
            intakeTab === 'structured'
              ? 'bg-white text-[#242333] shadow-sm border border-[#E7E5F0]'
              : 'text-[#5A5870] hover:text-[#242333]'
          }`}
        >
          Structured Client Form (20 Fields)
        </button>
        <button
          type="button"
          onClick={() => setIntakeTab('demo_file')}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
            intakeTab === 'demo_file'
              ? 'bg-[#F5F1FF] text-[#242333] shadow-sm border border-[#DDD6FE]'
              : 'text-[#5A5870] hover:text-[#242333]'
          }`}
        >
          Use Demo Project File
        </button>
      </div>

      {!aiConfigured && intakeTab !== 'demo_file' && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-sm text-[#92400E] flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
          <div>
            Live Gemini extraction requires <span className="font-mono-tabular">GEMINI_API_KEY</span>.
            Switch to <strong>Use Demo Project File</strong> to run the full 10-stage workflow in explicit
            deterministic demo mode without an API key.
          </div>
        </div>
      )}

      {/* OPTION B: Upload or Paste Existing Requirements */}
      {intakeTab === 'upload_paste' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <form onSubmit={handlePasteSubmit} className="lg:col-span-2 space-y-5 rounded-2xl border border-[#E7E5F0] bg-white p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#242333] mb-1.5">Project Name</label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="e.g., Aurelia Apparel Storefront"
                  className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#242333] mb-1.5">Client Name</label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g., Priya Nair"
                  className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#242333] mb-1.5">Company / Firm (Optional)</label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g., Aurelia Studio"
                  className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#242333] mb-1.5">Project Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#E7E5F0] bg-white px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                >
                  <option>Web Application</option>
                  <option>E-Commerce &amp; Retail</option>
                  <option>SaaS Platform</option>
                  <option>Mobile Application</option>
                  <option>Internal Operations Tool</option>
                </select>
              </div>
            </div>

            {/* Drag and Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileUpload(file, 'upload_paste');
              }}
              className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                dragOver
                  ? 'border-[#A78BFA] bg-[#F5F1FF]'
                  : 'border-[#E7E5F0] bg-[#FAFAFA]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,.md"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file, 'upload_paste');
                }}
              />
              <UploadCloud className="w-6 h-6 text-[#7C5DFA] mx-auto mb-2" />
              <div className="text-sm font-medium text-[#242333]">
                {extractingFile
                  ? 'Extracting text from uploaded document...'
                  : 'Drag and drop a PDF, DOCX, or TXT file here'}
              </div>
              <div className="text-xs text-[#5A5870] mt-1 mb-3">
                {uploadedFileName
                  ? `Loaded file: ${uploadedFileName}`
                  : 'Maximum 10 MB · Text is extracted directly on the server'}
              </div>
              <button
                type="button"
                disabled={extractingFile}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E7E5F0] bg-white hover:bg-[#F5F1FF] px-3.5 py-1.5 text-xs font-medium text-[#242333] transition-colors"
              >
                Browse Files
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="raw-reqs" className="text-xs font-medium text-[#242333]">
                  Client Requirements Document / Narrative
                </label>
                <button
                  type="button"
                  onClick={handleLoadSampleIntoEditor}
                  className="text-xs font-medium text-[#7C5DFA] hover:underline"
                >
                  Insert Sample Demo Input
                </button>
              </div>
              <textarea
                id="raw-reqs"
                rows={10}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Describe your project in your own words. Tell us what you want to build, what problem it solves, and what functionality you expect."
                className="w-full rounded-xl border border-[#E7E5F0] p-4 text-sm text-[#242333] leading-relaxed focus:outline-none focus:border-[#A78BFA] focus:ring-2 focus:ring-[#F5F1FF]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-[#242333] hover:bg-[#35344A] text-white px-5 py-2.5 text-sm font-medium transition-colors"
              >
                <Sparkles className="w-4 h-4 text-[#A78BFA]" />
                <span>Analyze Requirements</span>
              </button>
            </div>
          </form>

          {/* Input Guidance Sidebar */}
          <aside className="rounded-2xl border border-[#E7E5F0] bg-[#FAFAFA] p-6 space-y-5">
            <div>
              <h3 className="font-display text-lg text-[#242333] mb-1.5">Input Guidance</h3>
              <p className="text-xs text-[#5A5870] leading-relaxed">
                Clients can write in simple English, Hindi, or natural everyday language. Technical terminology is not required.
              </p>
            </div>

            <div className="rounded-xl border border-[#E7E5F0] bg-white p-4">
              <div className="text-xs font-medium text-[#7C5DFA] mb-1.5">Example Client Submission</div>
              <p className="text-xs text-[#242333] leading-relaxed italic">
                &ldquo;{EXAMPLE_GUIDANCE}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  setRawText(EXAMPLE_GUIDANCE);
                  if (!projectName) setProjectName('Clothing Brand E-Commerce Storefront');
                }}
                className="mt-3 text-xs font-medium text-[#7C5DFA] hover:underline"
              >
                Use this example
              </button>
            </div>

            <div className="border-t border-[#E7E5F0] pt-4">
              <div className="text-xs font-medium text-[#242333] mb-1">
                Don&apos;t have a project description?
              </div>
              <p className="text-xs text-[#5A5870] mb-3">
                Load our realistic demo client brief containing ambiguities, missing dependencies, and scope conflicts.
              </p>
              <button
                type="button"
                onClick={() => setIntakeTab('demo_file')}
                className="w-full rounded-xl border border-[#DDD6FE] bg-[#F5F1FF] hover:bg-[#EDE9FE] py-2 px-3 text-xs font-medium text-[#242333] transition-colors"
              >
                Open Demo Project Options
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* OPTION A: Structured 20-Field Multi-Step Form */}
      {intakeTab === 'structured' && (
        <form onSubmit={handleStructuredSubmit} className="rounded-2xl border border-[#E7E5F0] bg-white p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E7E5F0] pb-4">
            <div>
              <h2 className="font-display text-xl text-[#242333]">
                Step {formStep + 1} of 4 ·{' '}
                {formStep === 0 && 'Client & Project Identity'}
                {formStep === 1 && 'Scope, Audience & Pages'}
                {formStep === 2 && 'Roles, Auth, Integrations & Stack'}
                {formStep === 3 && 'Design, Budget, Timeline & Criteria'}
              </h2>
              <p className="text-xs text-[#5A5870] mt-0.5">
                Leave optional fields blank if unknown — skipped items are preserved as unconfirmed rather than assumed.
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              {[0, 1, 2, 3].map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => setFormStep(step)}
                  className={`h-2.5 w-8 rounded-full transition-colors ${
                    step === formStep
                      ? 'bg-[#7C5DFA]'
                      : step < formStep
                      ? 'bg-[#DDD6FE]'
                      : 'bg-[#E7E5F0]'
                  }`}
                  aria-label={`Go to form step ${step + 1}`}
                />
              ))}
            </div>
          </div>

          {formStep === 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">1. Client Name *</label>
                <input
                  type="text"
                  required
                  value={structured.clientName}
                  onChange={(e) => updateField('clientName', e.target.value)}
                  placeholder="Full name of client stakeholder"
                  className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">2. Client Email</label>
                <input
                  type="email"
                  value={structured.clientEmail}
                  onChange={(e) => updateField('clientEmail', e.target.value)}
                  placeholder="client@company.com"
                  className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">3. Company or Firm Name</label>
                <input
                  type="text"
                  value={structured.companyName}
                  onChange={(e) => updateField('companyName', e.target.value)}
                  placeholder="Organization name"
                  className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">4. Project Name *</label>
                <input
                  type="text"
                  required
                  value={structured.projectName}
                  onChange={(e) => updateField('projectName', e.target.value)}
                  placeholder="e.g., Customer Ordering Portal"
                  className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1.5">5. Project Category</label>
                <select
                  value={structured.category}
                  onChange={(e) => updateField('category', e.target.value)}
                  className="w-full rounded-xl border border-[#E7E5F0] bg-white px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                >
                  <option>Web Application</option>
                  <option>E-Commerce &amp; Retail</option>
                  <option>SaaS Platform</option>
                  <option>Mobile Application</option>
                  <option>Enterprise Portal</option>
                </select>
              </div>
            </div>
          )}

          {formStep === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">6. Detailed Project Description *</label>
                <textarea
                  rows={4}
                  required
                  value={structured.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  placeholder="Describe what you want to build, key user flows, and business problem..."
                  className="w-full rounded-xl border border-[#E7E5F0] p-3.5 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5">7. Main Business Objective</label>
                  <input
                    type="text"
                    value={structured.businessObjective}
                    onChange={(e) => updateField('businessObjective', e.target.value)}
                    placeholder="e.g., Increase online direct sales by 30%"
                    className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">8. Target Audience</label>
                  <input
                    type="text"
                    value={structured.targetAudience}
                    onChange={(e) => updateField('targetAudience', e.target.value)}
                    placeholder="e.g., Retail shoppers & B2B buyers"
                    className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">9. Required Website Pages / Screens</label>
                <input
                  type="text"
                  value={structured.requiredPages}
                  onChange={(e) => updateField('requiredPages', e.target.value)}
                  placeholder="e.g., Home, Shop, Product Details, Cart, Checkout, Admin"
                  className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">10. Required Features and Functionalities</label>
                <textarea
                  rows={3}
                  value={structured.requiredFeatures}
                  onChange={(e) => updateField('requiredFeatures', e.target.value)}
                  placeholder="List core capabilities expected by users and staff..."
                  className="w-full rounded-xl border border-[#E7E5F0] p-3.5 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
            </div>
          )}

          {formStep === 2 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">11. User Roles (Admin, Customer, Employee, etc.)</label>
                <input
                  type="text"
                  value={structured.userRoles}
                  onChange={(e) => updateField('userRoles', e.target.value)}
                  placeholder="e.g., Super Admin, Store Manager, Customer"
                  className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">12. Authentication Requirements</label>
                <input
                  type="text"
                  value={structured.authRequirements}
                  onChange={(e) => updateField('authRequirements', e.target.value)}
                  placeholder="e.g., Email/Password, Google SSO, 2FA"
                  className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">13. Third-Party Integrations</label>
                <input
                  type="text"
                  value={structured.thirdPartyIntegrations}
                  onChange={(e) => updateField('thirdPartyIntegrations', e.target.value)}
                  placeholder="e.g., Stripe, Razorpay, Shiprocket, Zoho CRM"
                  className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">14. Preferred Technology Stack (Optional)</label>
                <input
                  type="text"
                  value={structured.techStack}
                  onChange={(e) => updateField('techStack', e.target.value)}
                  placeholder="e.g., Next.js, PostgreSQL, or No preference"
                  className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
            </div>
          )}

          {formStep === 3 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">15. Design Preferences &amp; Reference Websites</label>
                <input
                  type="text"
                  value={structured.designPreferences}
                  onChange={(e) => updateField('designPreferences', e.target.value)}
                  placeholder="e.g., Minimalist, Linear/Stripe aesthetic"
                  className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">16. Content &amp; Image Ownership</label>
                <input
                  type="text"
                  value={structured.contentOwnership}
                  onChange={(e) => updateField('contentOwnership', e.target.value)}
                  placeholder="e.g., Client provides copy & product photography"
                  className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">17. Project Budget or Range</label>
                <input
                  type="text"
                  value={structured.budgetRange}
                  onChange={(e) => updateField('budgetRange', e.target.value)}
                  placeholder="e.g., $10,000 - $18,000"
                  className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">18. Expected Deadline</label>
                <input
                  type="text"
                  value={structured.expectedDeadline}
                  onChange={(e) => updateField('expectedDeadline', e.target.value)}
                  placeholder="e.g., 45 days from kickoff"
                  className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">19. Special Instructions &amp; Constraints</label>
                <textarea
                  rows={2}
                  value={structured.constraints}
                  onChange={(e) => updateField('constraints', e.target.value)}
                  placeholder="Compliance, hosting region, offline constraints..."
                  className="w-full rounded-xl border border-[#E7E5F0] p-3 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">20. Project Success Criteria</label>
                <textarea
                  rows={2}
                  value={structured.successCriteria}
                  onChange={(e) => updateField('successCriteria', e.target.value)}
                  placeholder="How launch success will be measured..."
                  className="w-full rounded-xl border border-[#E7E5F0] p-3 text-sm focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-[#E7E5F0]">
            <button
              type="button"
              disabled={formStep === 0}
              onClick={() => setFormStep((s) => Math.max(0, s - 1))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E5F0] px-4 py-2 text-sm font-medium text-[#242333] hover:bg-[#FAFAFA] disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            {formStep < 3 ? (
              <button
                type="button"
                onClick={() => setFormStep((s) => Math.min(3, s + 1))}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#242333] hover:bg-[#35344A] text-white px-5 py-2 text-sm font-medium"
              >
                <span>Next Step</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-[#7C5DFA] hover:bg-[#6D4CE8] text-white px-5 py-2 text-sm font-medium"
              >
                <Sparkles className="w-4 h-4" />
                <span>Submit &amp; Run Intelligence Pipeline</span>
              </button>
            )}
          </div>
        </form>
      )}

      {/* OPTION C: Demo Project File */}
      {intakeTab === 'demo_file' && (
        <div className="rounded-2xl border border-[#DDD6FE] bg-[#F5F1FF]/55 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-[#7C5DFA] mb-1">DEMO EVALUATION MODE</div>
              <h2 className="font-display text-2xl text-[#242333]">
                Don&apos;t have a project description? Use a Demo Project File.
              </h2>
              <p className="text-sm text-[#5A5870] mt-1 max-w-2xl">
                Load the realistic Veloce Atelier client brief (complete with subjective adjectives, missing
                ERP/payment specs, and offline-vs-realtime conflicts) to explore all ten workflow stages.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOneClickDemo}
              className="inline-flex items-center gap-2 rounded-xl bg-[#242333] hover:bg-[#35344A] text-white px-5 py-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4 text-[#A78BFA]" />
              <span>One-Click Load Demo Project</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-xl border border-[#E7E5F0] bg-white p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <Download className="w-4 h-4 text-[#7C5DFA]" />
                <h3 className="font-display text-lg text-[#242333]">
                  1. Download Sample Requirements File
                </h3>
              </div>
              <p className="text-xs text-[#5A5870] leading-relaxed">
                Download a real formatted document in PDF, DOCX, or TXT to inspect or test uploading it directly.
              </p>
              <div className="flex flex-wrap gap-2">
                {(['pdf', 'docx', 'txt'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => handleDownloadDemoFile(fmt)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5F0] bg-[#FAFAFA] hover:bg-[#F5F1FF] px-3.5 py-2 text-xs font-medium text-[#242333] transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#7C5DFA]" />
                    <span>Download Demo {fmt.toUpperCase()}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#E7E5F0] bg-white p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <UploadCloud className="w-4 h-4 text-[#7C5DFA]" />
                <h3 className="font-display text-lg text-[#242333]">
                  2. Upload Provided Demo File Directly
                </h3>
              </div>
              <p className="text-xs text-[#5A5870] leading-relaxed">
                Upload the downloaded PDF, DOCX, or TXT file here to verify server-side text extraction and run
                the intelligence pipeline.
              </p>
              <input
                ref={demoFileInputRef}
                type="file"
                accept=".pdf,.docx,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file, 'demo_file');
                }}
              />
              <button
                type="button"
                disabled={extractingFile}
                onClick={() => demoFileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-[#DDD6FE] bg-[#F5F1FF] hover:bg-[#EDE9FE] px-4 py-2 text-xs font-medium text-[#242333] transition-colors"
              >
                {extractingFile ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="w-3.5 h-3.5 text-[#7C5DFA]" />
                )}
                <span>Upload Demo File (PDF / DOCX / TXT)</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#E7E5F0] bg-white px-4 py-3 text-xs text-[#5A5870] flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#7C5DFA] shrink-0 mt-0.5" />
            <span>
              Demo projects are permanently labeled <strong>DEMO DATA</strong> across dashboards, intelligence stages,
              and exports so they stay cleanly separated from real client submissions.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
