'use client';

import { BookmarkPlus, Check, Copy, IndianRupee, ShieldAlert } from 'lucide-react';
import { formatInr } from '@/lib/formatters';
import type { PricingBreakdown } from '@/lib/pricingEngine';

interface QuoteSummaryPanelProps {
  breakdown: PricingBreakdown | null;
  isValid: boolean;
  hasVisibleErrors: boolean;
  justSaved: boolean;
  justCopied: boolean;
  onSaveQuote: () => void;
  onCopySummary: () => void;
}

export function QuoteSummaryPanel({
  breakdown,
  isValid,
  hasVisibleErrors,
  justSaved,
  justCopied,
  onSaveQuote,
  onCopySummary,
}: QuoteSummaryPanelProps) {
  if (!isValid || !breakdown) {
    if (hasVisibleErrors) {
      return (
        <section
          aria-label="Quote calculation blocked"
          className="rounded-xl border border-red-300 bg-white p-6 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-[#0b1730]">
                Fix Job Inputs to Calculate Live Quote
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Correct the highlighted validation errors in the job specification form to generate
                costing, walk-away floor pricing, and margin-leakage alerts.
              </p>
            </div>
          </div>
        </section>
      );
    }

    return (
      <section
        aria-label="Awaiting job specifications"
        className="rounded-xl border border-[#1d3566]/30 bg-white p-6 shadow-xs"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0b1730] text-white">
            <IndianRupee className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#0b1730]">
              Enter Job Specs or Load a Scenario
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Fill in your part name, unit weight, batch quantity, and machine hours on the left —
              or select one of the 6 real-world Indian MSME scenarios above — to see live INR
              pricing, walk-away floor protection, and margin-leakage alerts.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const marginBadgeStyle =
    breakdown.netProfitMarginPct < 5
      ? 'border-red-400 bg-red-500/20 text-red-100'
      : breakdown.netProfitMarginPct < 15
        ? 'border-amber-400 bg-amber-500/20 text-amber-100'
        : 'border-emerald-400 bg-emerald-500/20 text-emerald-100';

  const costRows = [
    {
      label: 'Raw Material',
      detail: `${breakdown.quantity} pcs · ₹${breakdown.effectiveMaterialCostPerKgInr}/kg`,
      amount: breakdown.materialCostInr,
    },
    {
      label: 'Scrap Loss',
      detail: `${breakdown.effectiveScrapRatePct}% effective scrap rate`,
      amount: breakdown.scrapLossCostInr,
    },
    {
      label: 'Machine Setup (Amortized)',
      detail: `${formatInr(breakdown.setupCostPerUnitInr)} / unit across ${breakdown.quantity} pcs`,
      amount: breakdown.setupCostTotalInr,
    },
    {
      label: 'Labor & Machine Run',
      detail: `${breakdown.totalMachineHours} adjusted machine hrs`,
      amount: breakdown.laborAndMachineRunCostInr,
    },
    {
      label: 'Rush / Express Overhead',
      detail:
        breakdown.urgency === 'standard'
          ? 'Standard turnaround (0% surcharge)'
          : `${breakdown.urgency.toUpperCase()} tier (${breakdown.urgencyMultiplier}x)`,
      amount: breakdown.rushSurchargeInr,
    },
  ];

  return (
    <section
      aria-labelledby="quote-summary-heading"
      className="overflow-hidden rounded-xl border border-[#1d3566] bg-white shadow-xs"
    >
      {/* Hero High-Contrast Deep-Navy Header */}
      <div className="bg-[#060e1f] p-5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IndianRupee className="h-4 w-4 text-slate-300" aria-hidden="true" />
            <h2
              id="quote-summary-heading"
              className="text-xs font-bold uppercase tracking-wider text-slate-200"
            >
              Live Quote &amp; Floor Protection
            </h2>
          </div>

          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums ${marginBadgeStyle}`}
          >
            Net Margin: {breakdown.netProfitMarginPct.toFixed(2)}%
          </span>
        </div>

        {/* Primary KPI Grid */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-white/15 bg-[#13254b] p-3.5 sm:col-span-2 lg:col-span-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">
              Recommended Quote
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-white">
              {formatInr(breakdown.recommendedQuotePriceInr)}
            </div>
            <div className="mt-0.5 text-xs tabular-nums text-slate-300">
              {formatInr(breakdown.recommendedUnitQuotePriceInr)} / unit
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-white/5 p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">
              Unit Cost
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums text-white">
              {formatInr(breakdown.unitCostInr)}
            </div>
            <div className="mt-0.5 text-xs tabular-nums text-slate-300">
              Batch: {formatInr(breakdown.totalProductionCostInr)}
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-white/5 p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">
              Net Profit Margin
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums text-white">
              {breakdown.netProfitMarginPct.toFixed(2)}%
            </div>
            <div className="mt-0.5 text-xs tabular-nums text-slate-300">
              {breakdown.isUsingCustomQuotePrice
                ? `At capped ${formatInr(breakdown.activeQuotePriceInr)}`
                : `Profit: ${formatInr(breakdown.netProfitInr)}`}
            </div>
          </div>

          <div className="rounded-lg border border-white/10 bg-white/5 p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">
              Min Walk-Away Floor
            </div>
            <div className="mt-1 text-xl font-bold tabular-nums text-white">
              {formatInr(breakdown.minimumWalkAwayFloorPriceInr)}
            </div>
            <div className="mt-0.5 text-xs tabular-nums text-slate-300">
              Cost + 5% ({formatInr(breakdown.minimumWalkAwayUnitFloorPriceInr)}/pc)
            </div>
          </div>
        </div>
      </div>

      {/* Itemized Cost Breakdown */}
      <div className="p-5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#0b1730]">
          Itemized Production Cost Breakdown
        </h3>

        <div className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200">
          {costRows.map((row) => {
            const sharePct =
              breakdown.totalProductionCostInr > 0
                ? (row.amount / breakdown.totalProductionCostInr) * 100
                : 0;
            return (
              <div key={row.label} className="px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-[#0b1730]">{row.label}</div>
                    <div className="text-xs text-slate-600">{row.detail}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold tabular-nums text-[#0b1730]">
                      {formatInr(row.amount)}
                    </div>
                    <div className="text-[11px] font-medium tabular-nums text-slate-500">
                      {sharePct.toFixed(1)}% of cost
                    </div>
                  </div>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#0b1730]"
                    style={{ width: `${Math.min(100, Math.max(0, sharePct))}%` }}
                  />
                </div>
              </div>
            );
          })}

          <div className="flex items-center justify-between bg-slate-50 px-3.5 py-3">
            <span className="text-sm font-bold uppercase tracking-wide text-[#0b1730]">
              Total Production Cost
            </span>
            <span className="text-base font-extrabold tabular-nums text-[#0b1730]">
              {formatInr(breakdown.totalProductionCostInr)}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onSaveQuote}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0b1730] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#13254b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1730]"
          >
            {justSaved ? (
              <>
                <Check className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                <span>Saved to History</span>
              </>
            ) : (
              <>
                <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                <span>Save Quote</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onCopySummary}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-[#0b1730] bg-white px-4 py-2.5 text-sm font-semibold text-[#0b1730] transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1730]"
          >
            {justCopied ? (
              <>
                <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span>Summary Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copy Quote Summary</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
