import React, { useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import type { UserProfile } from '../types/briefready';
import { useToast } from './ToastProvider';

export function ProfileSettingsView({
  user,
  aiConfigured,
  mode,
  onUserUpdated,
  onLogout,
}: {
  user: UserProfile;
  aiConfigured: boolean;
  mode: 'profile' | 'settings';
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
}) {
  const { notify } = useToast();
  const [name, setName] = useState(user.name);
  const [company, setCompany] = useState(user.company);
  const [role, setRole] = useState(user.role);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updateProfile({ name, company, role });
      onUserUpdated(res.user);
      notify('Profile updated.', 'success');
    } catch (err: any) {
      notify(err.message || 'Could not update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-3xl text-[#242333]">
          {mode === 'profile' ? 'User Profile' : 'Account Settings'}
        </h1>
        <p className="text-sm text-[#5A5870] mt-1">
          Manage your workspace identity, organization details, and session preferences.
        </p>
      </div>

      <form onSubmit={handleSave} className="rounded-2xl border border-[#E7E5F0] bg-white p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#242333] mb-1.5">Email Address</label>
          <input
            type="email"
            disabled
            value={user.email}
            className="w-full rounded-xl border border-[#E7E5F0] bg-[#FAFAFA] px-3.5 py-2 text-sm text-[#5A5870]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#242333] mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#242333] mb-1.5">Role</label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#242333] mb-1.5">Company / Agency</label>
          <input
            type="text"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-[#5A5870]">
            Auth provider: {user.authProvider === 'google' ? 'Google Sign-In' : 'Email & Password'}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#242333] hover:bg-[#35344A] text-white px-4 py-2 text-sm font-medium disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Save Changes</span>
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-[#E7E5F0] bg-[#FAFAFA] p-6 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#7C5DFA]" />
          <h2 className="font-display text-lg text-[#242333]">AI Engine &amp; Session Status</h2>
        </div>
        <p className="text-xs text-[#5A5870] leading-relaxed">
          {aiConfigured
            ? 'Server-side Gemini API key is active. Live requirement extraction and Scope Change Radar use structured JSON validation with Scope Integrity Guard.'
            : 'No GEMINI_API_KEY detected in environment secrets. Real client submissions require a configured key in Settings > Secrets; Demo Project mode remains fully available for evaluation.'}
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={onLogout}
            className="rounded-xl border border-[#FECACA] bg-white hover:bg-[#FEF2F2] text-[#DC2626] px-4 py-2 text-xs font-medium transition-colors"
          >
            Sign Out of Session
          </button>
        </div>
      </div>
    </div>
  );
}

export function HelpSupportView() {
  const principles = [
    {
      title: '1. Source-Anchored Extraction',
      body: 'Every requirement extracted by BriefReady carries a verbatim quotation from the client input. If an AI inference cannot be matched to client text, the Scope Integrity Guard downgrades it to Unclear.',
    },
    {
      title: '2. Three-State Scope Classification',
      body: 'Requirements and dependencies are strictly partitioned into Confirmed (Green), Unclear (Amber), and Missing (Red). Unconfirmed specifications are labeled "To Be Confirmed" in exported briefs.',
    },
    {
      title: '3. Baseline Protection & Scope Radar',
      body: 'Submitting revised client emails preserves Baseline v1 in version history and generates a before-and-after Scope Change Radar report highlighting additions, removals, timeline pressure, and cost impact.',
    },
    {
      title: '4. Demo Project Evaluation',
      body: 'Use New Project > Use Demo Project File to download real PDF, DOCX, or TXT briefs, upload them back into the parser, or launch the one-click Veloce Atelier sample to test all 10 stages.',
    },
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl text-[#242333]">Help &amp; Workflow Guide</h1>
        <p className="text-sm text-[#5A5870] mt-1">
          How BriefReady turns incomplete client conversations into execution-ready project specifications.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {principles.map((p) => (
          <div key={p.title} className="rounded-2xl border border-[#E7E5F0] bg-white p-5 space-y-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#7C5DFA] shrink-0" />
              <h2 className="font-display text-lg text-[#242333]">{p.title}</h2>
            </div>
            <p className="text-xs text-[#5A5870] leading-relaxed">{p.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
