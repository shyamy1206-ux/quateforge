'use client';

import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { formatInr } from '@/lib/formatters';
import {
  summarizeLeakageAlerts,
  type LeakageAlert,
  type LeakageSeverity,
} from '@/lib/leakageDetector';

interface LeakageAlertsPanelProps {
  alerts: readonly LeakageAlert[];
  isValid: boolean;
}

const SEVERITY_STYLES: Record<
  LeakageSeverity,
  {
    card: string;
    badge: string;
    label: string;
    Icon: typeof ShieldAlert;
  }
> = {
  high: {
    card: 'border-red-600 bg-red-50 text-red-950',
    badge: 'bg-red-700 text-white',
    label: 'High Risk',
    Icon: ShieldAlert,
  },
  medium: {
    card: 'border-amber-600 bg-amber-50 text-amber-950',
    badge: 'bg-amber-700 text-white',
    label: 'Medium Risk',
    Icon: AlertTriangle,
  },
  low: {
    card: 'border-blue-600 bg-blue-50 text-blue-950',
    badge: 'bg-blue-700 text-white',
    label: 'Advisory',
    Icon: Info,
  },
};

export function LeakageAlertsPanel({ alerts, isValid }: LeakageAlertsPanelProps) {
  if (!isValid) {
    return null;
  }

  const summary = summarizeLeakageAlerts(alerts);

  return (
    <section
      aria-labelledby="leakage-alerts-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="leakage-alerts-heading"
            className="text-sm font-bold uppercase tracking-wider text-[#0b1730]"
          >
            Margin-Leakage Diagnostics
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Rule-based cost &amp; bottleneck alerts prioritized by severity and INR impact.
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-xs font-bold tabular-nums">
          <span className="rounded bg-red-100 px-2 py-0.5 text-red-900">
            {summary.highCount} High
          </span>
          <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-900">
            {summary.mediumCount} Med
          </span>
          <span className="rounded bg-blue-100 px-2 py-0.5 text-blue-900">
            {summary.lowCount} Low
          </span>
        </div>
      </div>

      {alerts.length === 0 ? (
        <div className="flex items-start gap-3 rounded-lg border border-emerald-600 bg-emerald-50 p-4 text-emerald-950">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <div>
            <div className="text-sm font-bold">Healthy Margin Profile</div>
            <p className="mt-0.5 text-xs text-emerald-900">
              No setup amortization, scrap waste, rush bottleneck, or margin-floor leakage risks
              detected under current parameters.
            </p>
          </div>
        </div>
      ) : (
        <ul className="space-y-3">
          {alerts.map((alert) => {
            const style = SEVERITY_STYLES[alert.severity];
            const Icon = style.Icon;
            return (
              <li
                key={alert.id}
                className={`rounded-lg border-l-4 border border-slate-200 p-4 ${style.card}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <h3 className="text-sm font-bold">{alert.title}</h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="rounded border border-current/20 bg-white/70 px-2 py-0.5 text-[11px] font-bold tabular-nums">
                      Impact: {formatInr(alert.impactInr)}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${style.badge}`}
                    >
                      {style.label}
                    </span>
                  </div>
                </div>

                <p className="mt-2 text-xs leading-relaxed">{alert.message}</p>
                <p className="mt-1.5 rounded bg-white/75 px-2.5 py-1.5 text-xs font-semibold">
                  Action: {alert.recommendation}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
