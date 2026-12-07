'use client';

import Link from 'next/link';
import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  FileSpreadsheet,
  Filter,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { formatInr } from '@/lib/formatters';
import type { LeakageSeverity } from '@/lib/leakageDetector';
import {
  deleteSavedQuote,
  getServerSavedQuotesSnapshot,
  loadSavedQuotes,
  subscribeToSavedQuotes,
  type SavedQuoteRecord,
} from '@/lib/quoteStorage';
import type { UrgencyLevel } from '@/lib/validators';
import { TopBar } from './TopBar';

type UrgencyFilter = 'all' | UrgencyLevel;
type SortOption = 'newest' | 'highest-value' | 'lowest-margin' | 'highest-risk';

const SEVERITY_PRIORITY: Readonly<Record<LeakageSeverity, number>> = {
  high: 3,
  medium: 2,
  low: 1,
};

function getHighestRisk(quote: SavedQuoteRecord): LeakageSeverity | 'healthy' {
  if (quote.alerts.some((a) => a.severity === 'high')) return 'high';
  if (quote.alerts.some((a) => a.severity === 'medium')) return 'medium';
  if (quote.alerts.some((a) => a.severity === 'low')) return 'low';
  return 'healthy';
}

function getRiskRank(quote: SavedQuoteRecord): number {
  const highest = getHighestRisk(quote);
  if (highest === 'healthy') return 0;
  return SEVERITY_PRIORITY[highest];
}

const RISK_BADGE_MAP: Record<
  LeakageSeverity | 'healthy',
  { label: string; classes: string }
> = {
  high: {
    label: 'High Risk',
    classes: 'border-red-300 bg-red-100 text-red-900',
  },
  medium: {
    label: 'Medium Risk',
    classes: 'border-amber-300 bg-amber-100 text-amber-900',
  },
  low: {
    label: 'Advisory',
    classes: 'border-blue-300 bg-blue-100 text-blue-900',
  },
  healthy: {
    label: 'Healthy',
    classes: 'border-emerald-300 bg-emerald-100 text-emerald-900',
  },
};

const URGENCY_FILTER_OPTIONS: ReadonlyArray<{ value: UrgencyFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'standard', label: 'Standard' },
  { value: 'express', label: 'Express' },
  { value: 'rush', label: 'Rush' },
];

function formatSavedTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const subscribeNoop = () => () => {};

export function HistoryDashboard() {
  const quotes = useSyncExternalStore(
    subscribeToSavedQuotes,
    loadSavedQuotes,
    getServerSavedQuotesSnapshot
  );
  const isLoaded = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>('all');
  const [highRiskOnly, setHighRiskOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const kpis = useMemo(() => {
    const totalQuotes = quotes.length;
    const totalPipelineValueInr = quotes.reduce(
      (sum, q) => sum + q.breakdown.recommendedQuotePriceInr,
      0
    );
    const averageMarginPct =
      totalQuotes > 0
        ? quotes.reduce((sum, q) => sum + q.breakdown.netProfitMarginPct, 0) / totalQuotes
        : 0;
    const highRiskCount = quotes.filter((q) =>
      q.alerts.some((a) => a.severity === 'high')
    ).length;

    return {
      totalQuotes,
      totalPipelineValueInr,
      averageMarginPct,
      highRiskCount,
    };
  }, [quotes]);

  const filteredAndSortedQuotes = useMemo(() => {
    const filtered = quotes.filter((q) => {
      if (urgencyFilter !== 'all' && q.breakdown.urgency !== urgencyFilter) {
        return false;
      }
      if (highRiskOnly && !q.alerts.some((a) => a.severity === 'high')) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'highest-value') {
        return (
          b.breakdown.recommendedQuotePriceInr - a.breakdown.recommendedQuotePriceInr
        );
      }
      if (sortBy === 'lowest-margin') {
        return a.breakdown.netProfitMarginPct - b.breakdown.netProfitMarginPct;
      }
      if (sortBy === 'highest-risk') {
        const riskDiff = getRiskRank(b) - getRiskRank(a);
        if (riskDiff !== 0) return riskDiff;
        return (
          new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
        );
      }
      return new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime();
    });
  }, [quotes, urgencyFilter, highRiskOnly, sortBy]);

  function handleDelete(quoteId: string) {
    deleteSavedQuote(quoteId);
  }

  return (
    <div className="min-h-screen bg-[#f4f6f9]">
      <TopBar savedCount={quotes.length} activePage="history" />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#0b1730] sm:text-2xl">
              Saved Quotes Dashboard
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">
              Review saved workshop quotations, pipeline value, walk-away floors, and risk alerts.
            </p>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0b1730] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#13254b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1730]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Quote Calculator</span>
          </Link>
        </div>

        {/* Top Summary KPI Cards */}
        <section
          aria-label="Saved quotes summary metrics"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="rounded-xl border border-[#1d3566] bg-[#060e1f] p-4 text-white shadow-xs">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Total Saved Quotes
            </div>
            <div className="mt-1.5 text-2xl font-extrabold tabular-nums">
              {isLoaded ? kpis.totalQuotes : '—'}
            </div>
            <div className="mt-0.5 text-xs text-slate-300">Stored in browser history</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Total Pipeline Value
            </div>
            <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#0b1730]">
              {isLoaded ? formatInr(kpis.totalPipelineValueInr) : '—'}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Sum of recommended quote prices
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Average Net Profit Margin
            </div>
            <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-[#0b1730]">
              {isLoaded ? `${kpis.averageMarginPct.toFixed(2)}%` : '—'}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Across {isLoaded ? kpis.totalQuotes : 0} saved quote(s)
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                High-Risk Quotes
              </span>
              <ShieldAlert className="h-4 w-4 text-red-700" aria-hidden="true" />
            </div>
            <div
              className={`mt-1.5 text-2xl font-extrabold tabular-nums ${
                kpis.highRiskCount > 0 ? 'text-red-700' : 'text-[#0b1730]'
              }`}
            >
              {isLoaded ? kpis.highRiskCount : '—'}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Flagged with high-severity leakage
            </div>
          </div>
        </section>

        {!isLoaded ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm font-medium text-slate-600 shadow-xs">
            Loading saved quotes...
          </div>
        ) : quotes.length === 0 ? (
          <section
            aria-label="No saved quotes"
            className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-xs"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#0b1730]/10 text-[#0b1730]">
              <FileSpreadsheet className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-[#0b1730]">No Saved Quotes Yet</h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
              Configure a workshop job in the calculator and click &ldquo;Save Quote&rdquo; to
              track pipeline value, walk-away floors, and margin risks here.
            </p>
            <div className="mt-6">
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0b1730] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#13254b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1730]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Create Your First Quote</span>
              </Link>
            </div>
          </section>
        ) : (
          <section
            aria-labelledby="saved-quotes-list-heading"
            className="space-y-4"
          >
            {/* Filter & Sort Controls */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0b1730]">
                  <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Urgency:</span>
                </div>

                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by urgency">
                  {URGENCY_FILTER_OPTIONS.map((option) => {
                    const active = urgencyFilter === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setUrgencyFilter(option.value)}
                        aria-pressed={active}
                        className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1730] ${
                          active
                            ? 'border-[#0b1730] bg-[#0b1730] text-white'
                            : 'border-slate-300 bg-white text-[#0b1730] hover:bg-slate-100'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#0b1730] hover:bg-slate-100">
                  <input
                    type="checkbox"
                    checked={highRiskOnly}
                    onChange={(e) => setHighRiskOnly(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-400 text-[#0b1730] focus:ring-[#0b1730]"
                  />
                  <span>High-Risk Only</span>
                </label>
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="sort-quotes"
                  className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#0b1730]"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sort:</span>
                </label>
                <select
                  id="sort-quotes"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0b1730] focus:border-[#0b1730] focus:outline-none focus:ring-2 focus:ring-[#0b1730]/15"
                >
                  <option value="newest">Newest First</option>
                  <option value="highest-value">Highest Quote Value (₹)</option>
                  <option value="lowest-margin">Lowest Margin (%)</option>
                  <option value="highest-risk">Highest Risk First</option>
                </select>
              </div>
            </div>

            {filteredAndSortedQuotes.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs">
                <p className="text-sm font-semibold text-[#0b1730]">
                  No saved quotes match the selected filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setUrgencyFilter('all');
                    setHighRiskOnly(false);
                  }}
                  className="mt-3 rounded-lg border border-[#0b1730] px-4 py-1.5 text-xs font-semibold text-[#0b1730] hover:bg-slate-100"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <>
                <h2 id="saved-quotes-list-heading" className="sr-only">
                  Saved Quotes List
                </h2>

                {/* Desktop Table View */}
                <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs lg:block">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-slate-200 bg-[#0b1730] text-[11px] font-bold uppercase tracking-wider text-white">
                          <th className="px-4 py-3">Job Name</th>
                          <th className="px-4 py-3">Material</th>
                          <th className="px-4 py-3">Process</th>
                          <th className="px-4 py-3 text-right">Qty</th>
                          <th className="px-4 py-3 text-right">Recommended Quote</th>
                          <th className="px-4 py-3 text-right">Walk-Away Floor</th>
                          <th className="px-4 py-3 text-right">Margin</th>
                          <th className="px-4 py-3">Risk</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-sm">
                        {filteredAndSortedQuotes.map((q) => {
                          const risk = getHighestRisk(q);
                          const badge = RISK_BADGE_MAP[risk];
                          const marginColor =
                            q.breakdown.netProfitMarginPct < 5
                              ? 'text-red-700'
                              : q.breakdown.netProfitMarginPct < 15
                                ? 'text-amber-700'
                                : 'text-emerald-800';

                          return (
                            <tr key={q.id} className="hover:bg-slate-50">
                              <td className="px-4 py-3">
                                <div className="font-bold text-[#0b1730]">{q.jobName}</div>
                                <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                                  <span className="uppercase font-semibold text-slate-700">
                                    {q.breakdown.urgency}
                                  </span>
                                  <span>&middot;</span>
                                  <span>{formatSavedTimestamp(q.savedAt)}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3 font-medium text-slate-800">
                                {q.breakdown.materialName}
                              </td>
                              <td className="px-4 py-3 text-slate-700">
                                {q.job.processType ?? 'CNC'}
                              </td>
                              <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#0b1730]">
                                {q.breakdown.quantity}
                              </td>
                              <td className="px-4 py-3 text-right font-bold tabular-nums text-[#0b1730]">
                                {formatInr(q.breakdown.recommendedQuotePriceInr)}
                              </td>
                              <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-700">
                                {formatInr(q.breakdown.minimumWalkAwayFloorPriceInr)}
                              </td>
                              <td
                                className={`px-4 py-3 text-right font-bold tabular-nums ${marginColor}`}
                              >
                                {q.breakdown.netProfitMarginPct.toFixed(2)}%
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${badge.classes}`}
                                >
                                  {badge.label}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDelete(q.id)}
                                  aria-label={`Delete quote ${q.jobName}`}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 transition hover:border-red-400 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Delete</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Mobile & Tablet Card View */}
                <ul className="space-y-3 lg:hidden">
                  {filteredAndSortedQuotes.map((q) => {
                    const risk = getHighestRisk(q);
                    const badge = RISK_BADGE_MAP[risk];
                    const marginColor =
                      q.breakdown.netProfitMarginPct < 5
                        ? 'text-red-700'
                        : q.breakdown.netProfitMarginPct < 15
                          ? 'text-amber-700'
                          : 'text-emerald-800';

                    return (
                      <li
                        key={q.id}
                        className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-base font-bold text-[#0b1730]">{q.jobName}</h3>
                            <p className="mt-0.5 text-xs text-slate-600">
                              {q.breakdown.materialName} &middot;{' '}
                              {q.job.processType ?? 'CNC'} &middot; Qty{' '}
                              <span className="font-semibold tabular-nums">
                                {q.breakdown.quantity}
                              </span>{' '}
                              &middot;{' '}
                              <span className="uppercase font-semibold">{q.breakdown.urgency}</span>
                            </p>
                          </div>

                          <span
                            className={`shrink-0 rounded border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${badge.classes}`}
                          >
                            {badge.label}
                          </span>
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                          <div>
                            <div className="text-slate-500">Recommended</div>
                            <div className="mt-0.5 font-bold tabular-nums text-[#0b1730]">
                              {formatInr(q.breakdown.recommendedQuotePriceInr)}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Walk-Away Floor</div>
                            <div className="mt-0.5 font-semibold tabular-nums text-slate-700">
                              {formatInr(q.breakdown.minimumWalkAwayFloorPriceInr)}
                            </div>
                          </div>
                          <div>
                            <div className="text-slate-500">Net Margin</div>
                            <div className={`mt-0.5 font-bold tabular-nums ${marginColor}`}>
                              {q.breakdown.netProfitMarginPct.toFixed(2)}%
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span>Saved {formatSavedTimestamp(q.savedAt)}</span>
                          <button
                            type="button"
                            onClick={() => handleDelete(q.id)}
                            aria-label={`Delete quote ${q.jobName}`}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 transition hover:border-red-400 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
