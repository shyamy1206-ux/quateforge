'use client';

import { Layers, RotateCcw } from 'lucide-react';
import type { JobSpecInput } from '@/lib/validators';

interface SampleJobBarProps {
  sampleJobs: readonly JobSpecInput[];
  activeJobId: string;
  onSelectSample: (job: JobSpecInput) => void;
  onResetBlank: () => void;
}

const URGENCY_BADGE_CLASSES: Record<JobSpecInput['urgency'], string> = {
  rush: 'border-red-300 bg-red-50 text-red-900',
  express: 'border-amber-300 bg-amber-50 text-amber-900',
  standard: 'border-slate-300 bg-slate-100 text-slate-800',
};

export function SampleJobBar({
  sampleJobs,
  activeJobId,
  onSelectSample,
  onResetBlank,
}: SampleJobBarProps) {
  const selectedSampleValue = sampleJobs.some((s) => s.id === activeJobId)
    ? activeJobId
    : '';

  return (
    <section
      aria-labelledby="sample-loader-heading"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#0b1730]" aria-hidden="true" />
          <h2
            id="sample-loader-heading"
            className="text-xs font-bold uppercase tracking-wider text-[#0b1730]"
          >
            Load Real-World Scenario
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="scenario-select" className="sr-only">
            Load Real-World Scenario
          </label>
          <select
            id="scenario-select"
            value={selectedSampleValue}
            onChange={(e) => {
              const chosen = sampleJobs.find((s) => s.id === e.target.value);
              if (chosen) {
                onSelectSample(chosen);
              }
            }}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0b1730] focus:border-[#0b1730] focus:outline-none focus:ring-2 focus:ring-[#0b1730]/15"
          >
            <option value="" disabled>
              Select a scenario...
            </option>
            {sampleJobs.map((sample) => (
              <option key={sample.id} value={sample.id}>
                {sample.name} (Qty {sample.quantity} · {sample.urgency})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onResetBlank}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0b1730] transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1730]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Clear Form
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {sampleJobs.map((sample) => {
          const isActive = sample.id === activeJobId;
          return (
            <button
              key={sample.id}
              type="button"
              onClick={() => onSelectSample(sample)}
              aria-pressed={isActive}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1730] ${
                isActive
                  ? 'border-[#0b1730] bg-[#0b1730] text-white shadow-xs'
                  : 'border-slate-300 bg-slate-50/70 text-[#0b1730] hover:border-[#0b1730] hover:bg-white'
              }`}
            >
              <div className="min-w-0">
                <div className="truncate text-xs font-bold">{sample.name}</div>
                <div
                  className={`mt-0.5 text-[11px] font-medium tabular-nums ${
                    isActive ? 'text-slate-200' : 'text-slate-600'
                  }`}
                >
                  {sample.processType ?? 'CNC'} &middot; Qty {sample.quantity} &middot;{' '}
                  {sample.targetMarginPct}% margin
                </div>
              </div>
              <span
                className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                  isActive
                    ? 'border-white/30 bg-white/15 text-white'
                    : URGENCY_BADGE_CLASSES[sample.urgency]
                }`}
              >
                {sample.urgency}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
