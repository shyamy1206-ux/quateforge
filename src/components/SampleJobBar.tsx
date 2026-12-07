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
  return (
    <section
      aria-labelledby="sample-loader-heading"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#0b1730]" aria-hidden="true" />
          <h2
            id="sample-loader-heading"
            className="text-xs font-bold uppercase tracking-wider text-[#0b1730]"
          >
            One-Click Sample Workshop Jobs
          </h2>
        </div>

        <button
          type="button"
          onClick={onResetBlank}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#0b1730] transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1730]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          New Custom Job
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
        {sampleJobs.map((sample) => {
          const isActive = sample.id === activeJobId;
          return (
            <button
              key={sample.id}
              type="button"
              onClick={() => onSelectSample(sample)}
              aria-pressed={isActive}
              className={`flex flex-col items-start justify-between gap-2 rounded-lg border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1730] ${
                isActive
                  ? 'border-[#0b1730] bg-[#0b1730] text-white shadow-xs'
                  : 'border-slate-300 bg-slate-50/70 text-[#0b1730] hover:border-[#0b1730] hover:bg-white'
              }`}
            >
              <span className="text-sm font-semibold leading-snug">{sample.name}</span>
              <div className="flex w-full items-center justify-between gap-2">
                <span
                  className={`text-xs font-medium tabular-nums ${
                    isActive ? 'text-slate-200' : 'text-slate-600'
                  }`}
                >
                  Qty {sample.quantity} &middot; {sample.unitWeightKg} kg/pc
                </span>
                <span
                  className={`rounded border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                    isActive
                      ? 'border-white/30 bg-white/15 text-white'
                      : URGENCY_BADGE_CLASSES[sample.urgency]
                  }`}
                >
                  {sample.urgency}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
