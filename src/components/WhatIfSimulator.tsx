import React, { useMemo, useState } from 'react';
import { Loader2, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import type { ProjectRecord, SimulationAddedFeature } from '../types/briefready';
import { useToast } from './ToastProvider';

interface WhatIfSimulatorProps {
  project: ProjectRecord;
  onProjectUpdated: (project: ProjectRecord) => void;
}

const PRESET_ADDITIONS: Array<{ name: string; hours: number; costUsd: number; complexityDelta: number }> = [
  { name: 'Multi-Language Localization (EN/HI)', hours: 32, costUsd: 2600, complexityDelta: 1 },
  { name: 'Automated Invoice & GST PDF Engine', hours: 28, costUsd: 2200, complexityDelta: 1 },
  { name: 'Role-Based Audit Log & Export Trail', hours: 24, costUsd: 1900, complexityDelta: 1 },
  { name: 'Two-Factor Authentication (SMS / TOTP)', hours: 20, costUsd: 1600, complexityDelta: 1 },
];

export function WhatIfSimulator({ project, onProjectUpdated }: WhatIfSimulatorProps) {
  const { notify } = useToast();
  const base = project.analysis.effortEstimate;
  const reqs = project.analysis.extractedRequirements;

  const [scenarioName, setScenarioName] = useState('Phase 1 Lean Scope Simulation');
  const [addedFeatures, setAddedFeatures] = useState<SimulationAddedFeature[]>([]);
  const [removedReqIds, setRemovedReqIds] = useState<string[]>([]);
  const [customName, setCustomName] = useState('');
  const [customHours, setCustomHours] = useState(24);
  const [customCost, setCustomCost] = useState(2000);
  const [saving, setSaving] = useState(false);

  const preview = useMemo(() => {
    const hourlyMin = Math.round(base.costRangeMinUsd / Math.max(1, base.totalHoursMin));
    const hourlyMax = Math.round(base.costRangeMaxUsd / Math.max(1, base.totalHoursMax));
    const addedH = addedFeatures.reduce((s, f) => s + f.hours, 0);
    const addedC = addedFeatures.reduce((s, f) => s + f.costUsd, 0);
    const removedH = removedReqIds.length * 24;

    const simHoursMin = Math.max(24, Math.round(base.totalHoursMin + addedH - removedH));
    const simHoursMax = Math.max(simHoursMin + 20, Math.round(base.totalHoursMax + addedH * 1.25 - removedH * 0.8));
    const baseWeeks = Math.round((base.durationWeeksMin + base.durationWeeksMax) / 2);
    const simWeeks = Math.max(1, Math.round(baseWeeks * (simHoursMax / Math.max(1, base.totalHoursMax))));
    const simCostMin = Math.max(1800, Math.round(base.costRangeMinUsd + addedC - removedH * hourlyMin));
    const simCostMax = Math.max(simCostMin + 1500, Math.round(base.costRangeMaxUsd + addedC * 1.25 - removedH * hourlyMax * 0.8));

    return {
      baseWeeks,
      simHoursMin,
      simHoursMax,
      simWeeks,
      simCostMin,
      simCostMax,
    };
  }, [base, addedFeatures, removedReqIds]);

  const addFeatureItem = (item: { name: string; hours: number; costUsd: number; complexityDelta: number }) => {
    setAddedFeatures((prev) => [
      ...prev,
      { ...item, id: Math.random().toString(36).slice(2) },
    ]);
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    addFeatureItem({
      name: customName.trim(),
      hours: Math.max(4, Number(customHours) || 16),
      costUsd: Math.max(200, Number(customCost) || 1200),
      complexityDelta: customHours >= 40 ? 2 : 1,
    });
    setCustomName('');
  };

  const toggleRequirement = (reqId: string) => {
    setRemovedReqIds((prev) =>
      prev.includes(reqId) ? prev.filter((id) => id !== reqId) : [...prev, reqId]
    );
  };

  const handleSaveScenario = async () => {
    setSaving(true);
    try {
      const res = await api.runSimulation(project.id, {
        name: scenarioName,
        addedFeatures,
        removedRequirementIds: removedReqIds,
        modifiedNotes: [],
      });
      onProjectUpdated(res.project);
      notify('Simulation scenario saved.', 'success');
    } catch (err: any) {
      notify(err.message || 'Could not save simulation.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSaved = async (simId: string) => {
    try {
      const res = await api.deleteSimulation(project.id, simId);
      onProjectUpdated(res.project);
      notify('Simulation removed.', 'info');
    } catch (err: any) {
      notify(err.message || 'Could not delete simulation.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#DDD6FE] bg-[#F5F1FF] px-4 py-3 text-xs text-[#242333] flex items-center justify-between gap-3">
        <span>
          <strong>All simulated metrics are informational estimates only</strong> — derived from requirement deltas
          and baseline effort ranges, never binding commitments.
        </span>
      </div>

      {/* Original Plan vs Simulated Plan Side-by-Side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#E7E5F0] bg-[#FAFAFA] p-5 space-y-3">
          <div className="text-xs font-medium text-[#5A5870]">Original Baseline Plan (Estimate)</div>
          <div className="grid grid-cols-3 gap-3 pt-1">
            <div>
              <div className="text-xs text-[#5A5870]">Effort</div>
              <div className="font-mono-tabular text-base font-semibold text-[#242333]">
                {base.totalHoursMin}–{base.totalHoursMax}h
              </div>
            </div>
            <div>
              <div className="text-xs text-[#5A5870]">Duration</div>
              <div className="font-mono-tabular text-base font-semibold text-[#242333]">
                ~{preview.baseWeeks} wks
              </div>
            </div>
            <div>
              <div className="text-xs text-[#5A5870]">Est. Cost</div>
              <div className="font-mono-tabular text-base font-semibold text-[#242333]">
                ${Math.round(base.costRangeMinUsd / 1000)}k–${Math.round(base.costRangeMaxUsd / 1000)}k
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#A78BFA] bg-white p-5 space-y-3">
          <div className="text-xs font-medium text-[#7C5DFA]">Simulated Plan (Estimate)</div>
          <div className="grid grid-cols-3 gap-3 pt-1">
            <div>
              <div className="text-xs text-[#5A5870]">Effort</div>
              <div className="font-mono-tabular text-base font-semibold text-[#242333]">
                {preview.simHoursMin}–{preview.simHoursMax}h
              </div>
            </div>
            <div>
              <div className="text-xs text-[#5A5870]">Duration</div>
              <div className="font-mono-tabular text-base font-semibold text-[#242333]">
                ~{preview.simWeeks} wks
              </div>
            </div>
            <div>
              <div className="text-xs text-[#5A5870]">Est. Cost</div>
              <div className="font-mono-tabular text-base font-semibold text-[#242333]">
                ${Math.round(preview.simCostMin / 1000)}k–${Math.round(preview.simCostMax / 1000)}k
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Scope Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[#E7E5F0] bg-white p-5 space-y-4">
          <h3 className="font-display text-lg text-[#242333]">1. Add Potential Scope Additions</h3>

          <div className="flex flex-wrap gap-2">
            {PRESET_ADDITIONS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => addFeatureItem(preset)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E5F0] bg-[#FAFAFA] hover:bg-[#F5F1FF] px-3 py-1.5 text-xs font-medium text-[#242333]"
              >
                <Plus className="w-3.5 h-3.5 text-[#7C5DFA]" />
                <span>{preset.name} (+{preset.hours}h)</span>
              </button>
            ))}
          </div>

          <form onSubmit={handleAddCustom} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Custom feature name"
              className="sm:col-span-2 rounded-lg border border-[#E7E5F0] px-3 py-1.5 text-xs focus:outline-none focus:border-[#A78BFA]"
            />
            <input
              type="number"
              min={4}
              value={customHours}
              onChange={(e) => setCustomHours(Number(e.target.value))}
              placeholder="Hours"
              className="rounded-lg border border-[#E7E5F0] px-3 py-1.5 text-xs font-mono-tabular"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#242333] text-white px-3 py-1.5 text-xs font-medium hover:bg-[#35344A]"
            >
              Add Feature
            </button>
          </form>

          {addedFeatures.length > 0 && (
            <ul className="divide-y divide-[#E7E5F0] border-t border-[#E7E5F0] pt-2">
              {addedFeatures.map((f) => (
                <li key={f.id} className="py-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#242333]">{f.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono-tabular text-[#5A5870]">
                      +{f.hours}h · +${f.costUsd.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAddedFeatures((prev) => prev.filter((x) => x.id !== f.id))}
                      className="text-[#DC2626] hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-[#E7E5F0] bg-white p-5 space-y-4">
          <h3 className="font-display text-lg text-[#242333]">2. Toggle Existing Requirements Out of Scope</h3>
          <div className="max-h-60 overflow-y-auto divide-y divide-[#F4F3F8]">
            {reqs.map((r) => {
              const removed = removedReqIds.includes(r.id);
              return (
                <label
                  key={r.id}
                  className="py-2.5 flex items-start gap-3 cursor-pointer text-xs"
                >
                  <input
                    type="checkbox"
                    checked={!removed}
                    onChange={() => toggleRequirement(r.id)}
                    className="mt-0.5 rounded border-[#E7E5F0] accent-[#7C5DFA]"
                  />
                  <div className={removed ? 'line-through text-[#9CA3AF]' : 'text-[#242333]'}>
                    <span className="font-mono-tabular font-semibold mr-1.5">{r.id}</span>
                    <span>{r.title}</span>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      </div>

      {/* Save Scenario Action */}
      <div className="rounded-2xl border border-[#E7E5F0] bg-[#FAFAFA] p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <SlidersHorizontal className="w-4 h-4 text-[#7C5DFA] hidden sm:block shrink-0" />
        <input
          type="text"
          value={scenarioName}
          onChange={(e) => setScenarioName(e.target.value)}
          placeholder="Scenario title"
          className="flex-1 rounded-xl border border-[#E7E5F0] bg-white px-3.5 py-2 text-sm focus:outline-none focus:border-[#A78BFA]"
        />
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveScenario}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#242333] hover:bg-[#35344A] text-white px-4 py-2 text-sm font-medium whitespace-nowrap disabled:opacity-60"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Save Simulation Snapshot</span>
        </button>
      </div>

      {/* Saved Scenarios */}
      {project.simulations.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-display text-lg text-[#242333]">Saved Simulation Scenarios</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {project.simulations.map((sim) => (
              <div key={sim.id} className="rounded-xl border border-[#E7E5F0] bg-white p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-medium text-sm text-[#242333]">{sim.name}</div>
                    <div className="text-xs text-[#5A5870]">
                      Simulated Estimate · Complexity: {sim.complexityRating}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteSaved(sim.id)}
                    aria-label="Delete simulation"
                    className="p-1.5 rounded-lg text-[#5A5870] hover:text-[#DC2626]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#F4F3F8] text-xs font-mono-tabular">
                  <div>
                    <span className="text-[#5A5870] block">Hours</span>
                    {sim.simulatedHoursMin}–{sim.simulatedHoursMax}h
                  </div>
                  <div>
                    <span className="text-[#5A5870] block">Duration</span>
                    ~{sim.simulatedDurationWeeks} wks
                  </div>
                  <div>
                    <span className="text-[#5A5870] block">Est. Cost</span>
                    ${Math.round(sim.simulatedCostMin / 1000)}k–${Math.round(sim.simulatedCostMax / 1000)}k
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
