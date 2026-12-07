'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { buildClientQuoteSummary } from '@/lib/formatters';
import { detectMarginLeakage } from '@/lib/leakageDetector';
import { calculatePricingBreakdown, findMaterialById } from '@/lib/pricingEngine';
import {
  getServerSavedQuotesSnapshot,
  loadSavedQuotes,
  saveQuoteToStorage,
  subscribeToSavedQuotes,
} from '@/lib/quoteStorage';
import {
  validateJobInput,
  type JobSpecInput,
  type JobValidationField,
  type MaterialSpec,
  type SensitivityOverrides,
} from '@/lib/validators';
import { JobInputForm } from './JobInputForm';
import { LeakageAlertsPanel } from './LeakageAlertsPanel';
import { QuoteSummaryPanel } from './QuoteSummaryPanel';
import { SampleJobBar } from './SampleJobBar';
import { SensitivitySimulator } from './SensitivitySimulator';
import { TopBar } from './TopBar';

interface QuoteForgeWorkspaceProps {
  materials: readonly MaterialSpec[];
  sampleJobs: readonly JobSpecInput[];
}

const DEFAULT_OVERRIDES: Required<SensitivityOverrides> = {
  materialPriceDeltaPct: 0,
  scrapRateDriftPct: 0,
};

function createBlankJob(materials: readonly MaterialSpec[]): JobSpecInput {
  return {
    id: 'custom-draft',
    name: '',
    materialId: materials[0]?.id ?? 'mild-steel',
    processType: 'CNC',
    quantity: Number.NaN,
    unitWeightKg: Number.NaN,
    machineHoursPerUnit: Number.NaN,
    setupHours: 1.5,
    machineHourlyRateInr: 950,
    laborHourlyRateInr: 350,
    urgency: 'standard',
    targetMarginPct: 20,
  };
}

export function QuoteForgeWorkspace({
  materials,
  sampleJobs,
}: QuoteForgeWorkspaceProps) {
  const [job, setJob] = useState<JobSpecInput>(() => createBlankJob(materials));
  const [touchedFields, setTouchedFields] = useState<Set<JobValidationField>>(
    () => new Set()
  );
  const [showAllErrors, setShowAllErrors] = useState(false);
  const [overrides, setOverrides] = useState<Required<SensitivityOverrides>>(
    DEFAULT_OVERRIDES
  );
  const savedQuotes = useSyncExternalStore(
    subscribeToSavedQuotes,
    loadSavedQuotes,
    getServerSavedQuotesSnapshot
  );
  const savedCount = savedQuotes.length;
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [justCopied, setJustCopied] = useState(false);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  function showToast(message: string) {
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }

  const validMaterialIds = useMemo(() => materials.map((m) => m.id), [materials]);

  const validation = useMemo(
    () => validateJobInput(job, { validMaterialIds }),
    [job, validMaterialIds]
  );

  const hasVisibleErrors = useMemo(() => {
    if (showAllErrors) return !validation.valid;
    return validation.errors.some((err) => touchedFields.has(err.field));
  }, [showAllErrors, validation, touchedFields]);

  const selectedMaterial = useMemo(() => {
    try {
      return findMaterialById(job.materialId, materials);
    } catch {
      return null;
    }
  }, [job.materialId, materials]);

  const breakdown = useMemo(() => {
    if (!validation.valid || !selectedMaterial) {
      return null;
    }
    return calculatePricingBreakdown(job, selectedMaterial, overrides);
  }, [validation.valid, selectedMaterial, job, overrides]);

  const alerts = useMemo(() => {
    if (!breakdown || !selectedMaterial) {
      return [];
    }
    return detectMarginLeakage(breakdown, {
      job,
      material: selectedMaterial,
      overrides,
    });
  }, [breakdown, job, selectedMaterial, overrides]);

  function handleSelectSample(sample: JobSpecInput) {
    setJob({ ...sample });
    setTouchedFields(new Set());
    setShowAllErrors(false);
    setOverrides(DEFAULT_OVERRIDES);
    setJustSaved(false);
    setJustCopied(false);
  }

  function handleResetBlank() {
    setJob(createBlankJob(materials));
    setTouchedFields(new Set());
    setShowAllErrors(false);
    setOverrides(DEFAULT_OVERRIDES);
    setJustSaved(false);
    setJustCopied(false);
  }

  function handleFormChange(updated: JobSpecInput, changedField: JobValidationField) {
    setJob(updated);
    setJustSaved(false);
    setTouchedFields((prev) => {
      if (prev.has(changedField)) return prev;
      const next = new Set(prev);
      next.add(changedField);
      return next;
    });
  }

  function handleSaveQuote() {
    if (!breakdown) {
      setShowAllErrors(true);
      return;
    }
    saveQuoteToStorage({
      jobName: breakdown.jobName,
      job: { ...job, id: job.id === 'custom-draft' ? `custom-${Date.now()}` : job.id },
      overrides: { ...overrides },
      breakdown,
      alerts,
    });
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2000);
    showToast(`Saved "${breakdown.jobName}" to quote history.`);
  }

  async function handleCopySummary() {
    if (!breakdown) return;
    const summaryText = buildClientQuoteSummary(job, breakdown);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(summaryText);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = summaryText;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setJustCopied(true);
      setTimeout(() => setJustCopied(false), 2000);
      showToast('Client-ready quote summary copied to clipboard.');
    } catch {
      showToast('Unable to access clipboard. Please copy manually.');
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f6f9]">
      <TopBar savedCount={savedCount} />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <h1 className="sr-only">
          QuoteForge CNC and Fabrication Job Costing and Margin-Leakage Analyzer
        </h1>
        <SampleJobBar
          sampleJobs={sampleJobs}
          activeJobId={job.id}
          onSelectSample={handleSelectSample}
          onResetBlank={handleResetBlank}
        />

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <JobInputForm
              job={job}
              materials={materials}
              validation={validation}
              visibleErrorFields={touchedFields}
              showAllErrors={showAllErrors}
              onChange={handleFormChange}
            />
          </div>

          <div className="space-y-6 lg:col-span-7">
            <QuoteSummaryPanel
              breakdown={breakdown}
              isValid={validation.valid}
              hasVisibleErrors={hasVisibleErrors}
              justSaved={justSaved}
              justCopied={justCopied}
              onSaveQuote={handleSaveQuote}
              onCopySummary={handleCopySummary}
            />

            <SensitivitySimulator
              overrides={overrides}
              breakdown={breakdown}
              onChange={setOverrides}
              onReset={() => setOverrides(DEFAULT_OVERRIDES)}
            />

            <LeakageAlertsPanel alerts={alerts} isValid={validation.valid} />
          </div>
        </div>
      </main>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-lg border border-white/20 bg-[#060e1f] px-4 py-3 text-sm font-semibold text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
