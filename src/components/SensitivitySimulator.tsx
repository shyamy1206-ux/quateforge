'use client';

import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { PricingBreakdown } from '@/lib/pricingEngine';
import type { SensitivityOverrides } from '@/lib/validators';

interface SensitivitySimulatorProps {
  overrides: Required<SensitivityOverrides>;
  breakdown: PricingBreakdown | null;
  onChange: (next: Required<SensitivityOverrides>) => void;
  onReset: () => void;
}

export function SensitivitySimulator({
  overrides,
  breakdown,
  onChange,
  onReset,
}: SensitivitySimulatorProps) {
  const isModified =
    overrides.materialPriceDeltaPct !== 0 || overrides.scrapRateDriftPct !== 0;

  return (
    <section
      aria-labelledby="sensitivity-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#0b1730]" aria-hidden="true" />
            <h2
              id="sensitivity-heading"
              className="text-sm font-bold uppercase tracking-wider text-[#0b1730]"
            >
              Live &ldquo;What-If&rdquo; Sensitivity Simulator
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-600">
            Stress-test quote margin against alloy price volatility and shop-floor scrap drift.
          </p>
        </div>

        <button
          type="button"
          onClick={onReset}
          disabled={!isModified}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#0b1730] transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1730]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Sliders
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="slider-material-delta"
              className="text-xs font-semibold text-[#0b1730]"
            >
              Raw Material Price Change
            </label>
            <span
              className={`rounded px-2 py-0.5 text-xs font-bold tabular-nums ${
                overrides.materialPriceDeltaPct > 0
                  ? 'bg-red-100 text-red-900'
                  : overrides.materialPriceDeltaPct < 0
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-slate-100 text-slate-800'
              }`}
            >
              {overrides.materialPriceDeltaPct > 0 ? '+' : ''}
              {overrides.materialPriceDeltaPct}%
            </span>
          </div>
          <input
            id="slider-material-delta"
            type="range"
            min={-10}
            max={30}
            step={1}
            value={overrides.materialPriceDeltaPct}
            aria-valuetext={`${overrides.materialPriceDeltaPct > 0 ? '+' : ''}${overrides.materialPriceDeltaPct}%`}
            onChange={(e) =>
              onChange({
                ...overrides,
                materialPriceDeltaPct: Number(e.target.value),
              })
            }
            className="qf-slider w-full"
          />
          <div className="mt-1 flex justify-between text-[11px] font-medium tabular-nums text-slate-500">
            <span>-10%</span>
            <span>0%</span>
            <span>+30%</span>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="slider-scrap-drift"
              className="text-xs font-semibold text-[#0b1730]"
            >
              Scrap Rate Drift
            </label>
            <span
              className={`rounded px-2 py-0.5 text-xs font-bold tabular-nums ${
                overrides.scrapRateDriftPct > 0
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-slate-100 text-slate-800'
              }`}
            >
              +{overrides.scrapRateDriftPct}%
            </span>
          </div>
          <input
            id="slider-scrap-drift"
            type="range"
            min={0}
            max={15}
            step={0.5}
            value={overrides.scrapRateDriftPct}
            aria-valuetext={`+${overrides.scrapRateDriftPct}%`}
            onChange={(e) =>
              onChange({
                ...overrides,
                scrapRateDriftPct: Number(e.target.value),
              })
            }
            className="qf-slider w-full"
          />
          <div className="mt-1 flex justify-between text-[11px] font-medium tabular-nums text-slate-500">
            <span>0%</span>
            <span>+7.5%</span>
            <span>+15%</span>
          </div>
        </div>
      </div>

      {isModified && breakdown && !breakdown.isUsingCustomQuotePrice && (
        <div className="mt-4 rounded-lg border border-[#1d3566]/25 bg-[#0b1730]/5 px-3 py-2 text-xs text-[#0b1730]">
          <span className="font-semibold">Baseline Quote Stress Check:</span> Holding the unadjusted{' '}
          <span className="font-bold tabular-nums">
            INR {breakdown.baselineQuotePriceInr.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>{' '}
          quote under these conditions reduces net margin from{' '}
          <span className="font-bold tabular-nums">{breakdown.targetMarginPct}%</span> to{' '}
          <span
            className={`font-bold tabular-nums ${
              breakdown.marginAtBaselineQuotePct < 10 ? 'text-red-700' : 'text-[#0b1730]'
            }`}
          >
            {breakdown.marginAtBaselineQuotePct.toFixed(2)}%
          </span>
          .
        </div>
      )}
    </section>
  );
}
