'use client';

import Link from 'next/link';
import { Calculator, History, Wrench } from 'lucide-react';

interface TopBarProps {
  savedCount: number;
  activePage?: 'calculator' | 'history';
}

export function TopBar({ savedCount, activePage = 'calculator' }: TopBarProps) {
  return (
    <header className="border-b border-[#1d3566] bg-[#060e1f] text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <div
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-[#13254b] text-white"
            aria-hidden="true"
          >
            <Wrench className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-white sm:text-xl">
                QuoteForge
              </span>
              <span className="rounded border border-white/25 bg-white/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-100">
                CNC &amp; Fab Costing
              </span>
            </div>
            <p className="text-xs text-slate-300">
              Precision job-costing, floor protection &amp; margin-leakage analyzer
            </p>
          </div>
        </Link>

        <nav aria-label="Primary navigation" className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            aria-current={activePage === 'calculator' ? 'page' : undefined}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              activePage === 'calculator'
                ? 'border-white bg-white text-[#060e1f]'
                : 'border-white/25 bg-[#13254b] text-white hover:border-white/50 hover:bg-[#1d3566]'
            }`}
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            <span>Calculator</span>
          </Link>

          <Link
            href="/history"
            aria-current={activePage === 'history' ? 'page' : undefined}
            className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              activePage === 'history'
                ? 'border-white bg-white text-[#060e1f]'
                : 'border-white/25 bg-[#13254b] text-white hover:border-white/50 hover:bg-[#1d3566]'
            }`}
          >
            <History className="h-4 w-4" aria-hidden="true" />
            <span>Saved Quotes</span>
            <span
              className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-bold tabular-nums ${
                activePage === 'history'
                  ? 'bg-[#060e1f] text-white'
                  : 'bg-white text-[#060e1f]'
              }`}
            >
              {savedCount}
            </span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
