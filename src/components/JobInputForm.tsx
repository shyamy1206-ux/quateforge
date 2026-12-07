'use client';

import { AlertCircle, Factory } from 'lucide-react';
import {
  PROCESS_TYPES,
  type JobSpecInput,
  type JobValidationField,
  type MaterialSpec,
  type ProcessType,
  type UrgencyLevel,
  type ValidationResult,
} from '@/lib/validators';

interface JobInputFormProps {
  job: JobSpecInput;
  materials: readonly MaterialSpec[];
  validation: ValidationResult;
  visibleErrorFields: ReadonlySet<JobValidationField>;
  showAllErrors: boolean;
  onChange: (updated: JobSpecInput, changedField: JobValidationField) => void;
}

const URGENCY_OPTIONS: ReadonlyArray<{
  value: UrgencyLevel;
  label: string;
  sublabel: string;
}> = [
  { value: 'standard', label: 'Standard', sublabel: '1.00x base' },
  { value: 'express', label: 'Express', sublabel: '1.15x (+15%)' },
  { value: 'rush', label: 'Rush', sublabel: '1.35x (+35%)' },
];

export function JobInputForm({
  job,
  materials,
  validation,
  visibleErrorFields,
  showAllErrors,
  onChange,
}: JobInputFormProps) {
  const selectedMaterial = materials.find((m) => m.id === job.materialId);

  function getError(field: JobValidationField): string | undefined {
    if (!showAllErrors && !visibleErrorFields.has(field)) {
      return undefined;
    }
    return validation.fieldErrors[field];
  }

  function updateNumberField(
    field:
      | 'quantity'
      | 'unitWeightKg'
      | 'machineHoursPerUnit'
      | 'setupHours'
      | 'machineHourlyRateInr'
      | 'laborHourlyRateInr'
      | 'targetMarginPct',
    raw: string
  ) {
    const parsed = raw.trim() === '' ? Number.NaN : Number(raw);
    onChange({ ...job, [field]: parsed }, field);
  }

  function updateOptionalQuotedPrice(raw: string) {
    if (raw.trim() === '') {
      const next: JobSpecInput = { ...job };
      delete next.quotedPriceInr;
      onChange(next, 'quotedPriceInr');
      return;
    }
    const parsed = Number(raw);
    onChange(
      { ...job, quotedPriceInr: Number.isNaN(parsed) ? Number.NaN : parsed },
      'quotedPriceInr'
    );
  }

  function inputClasses(field: JobValidationField): string {
    const hasError = Boolean(getError(field));
    return `mt-1 block w-full rounded-lg border px-3 py-2 text-sm font-medium tabular-nums text-[#0b1730] bg-white transition focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-red-600 focus:border-red-600 focus:ring-red-200'
        : 'border-slate-300 focus:border-[#0b1730] focus:ring-[#0b1730]/15'
    }`;
  }

  function renderError(field: JobValidationField) {
    const msg = getError(field);
    if (!msg) return null;
    return (
      <p
        id={`error-${field}`}
        role="alert"
        className="mt-1 flex items-center gap-1 text-xs font-medium text-red-700"
      >
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{msg}</span>
      </p>
    );
  }

  const visibleErrorCount = showAllErrors
    ? validation.errors.length
    : validation.errors.filter((e) => visibleErrorFields.has(e.field)).length;

  return (
    <section
      aria-labelledby="job-form-heading"
      className="rounded-xl border border-slate-200 bg-white shadow-xs"
    >
      <div className="flex items-center justify-between rounded-t-xl border-b border-slate-200 bg-[#0b1730] px-5 py-3.5 text-white">
        <div className="flex items-center gap-2">
          <Factory className="h-4 w-4 text-slate-200" aria-hidden="true" />
          <h2 id="job-form-heading" className="text-sm font-bold uppercase tracking-wider">
            Job Specifications
          </h2>
        </div>
        <span className="text-xs font-medium text-slate-300">
          {validation.valid
            ? 'Ready'
            : visibleErrorCount > 0
              ? `${visibleErrorCount} validation error(s)`
              : 'Enter specs'}
        </span>
      </div>

      <form
        noValidate
        onSubmit={(e) => e.preventDefault()}
        className="space-y-5 p-5"
      >
        {/* Job Name */}
        <div>
          <label
            htmlFor="field-name"
            className="block text-xs font-bold uppercase tracking-wide text-[#0b1730]"
          >
            Job / Part Name
          </label>
          <input
            id="field-name"
            type="text"
            value={job.name}
            onChange={(e) => onChange({ ...job, name: e.target.value }, 'name')}
            aria-invalid={Boolean(getError('name'))}
            aria-describedby={getError('name') ? 'error-name' : undefined}
            placeholder="e.g. Precision Mounting Bracket"
            className={inputClasses('name')}
          />
          {renderError('name')}
        </div>

        {/* Material & Process Type */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="field-materialId"
              className="block text-xs font-bold uppercase tracking-wide text-[#0b1730]"
            >
              Raw Material
            </label>
            <select
              id="field-materialId"
              value={job.materialId}
              onChange={(e) =>
                onChange({ ...job, materialId: e.target.value }, 'materialId')
              }
              aria-invalid={Boolean(getError('materialId'))}
              aria-describedby={getError('materialId') ? 'error-materialId' : 'material-hint'}
              className={inputClasses('materialId')}
            >
              {materials.map((mat) => (
                <option key={mat.id} value={mat.id}>
                  {mat.name} (₹{mat.costPerKgInr}/kg)
                </option>
              ))}
            </select>
            {selectedMaterial && (
              <p id="material-hint" className="mt-1 text-[11px] text-slate-600">
                {selectedMaterial.grade ? `${selectedMaterial.grade} · ` : ''}
                Base scrap {selectedMaterial.baseScrapRatePct}% · Machinability{' '}
                {selectedMaterial.machinabilityFactor}x
              </p>
            )}
            {renderError('materialId')}
          </div>

          <div>
            <label
              htmlFor="field-processType"
              className="block text-xs font-bold uppercase tracking-wide text-[#0b1730]"
            >
              Process Type
            </label>
            <select
              id="field-processType"
              value={job.processType ?? 'CNC'}
              onChange={(e) =>
                onChange({ ...job, processType: e.target.value as ProcessType }, 'name')
              }
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-[#0b1730] transition focus:border-[#0b1730] focus:outline-none focus:ring-2 focus:ring-[#0b1730]/15"
            >
              {PROCESS_TYPES.map((proc) => (
                <option key={proc} value={proc}>
                  {proc}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Unit Weight, Batch Quantity, Machine Hours */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="field-unitWeightKg"
              className="block text-xs font-bold uppercase tracking-wide text-[#0b1730]"
            >
              Unit Weight (kg)
            </label>
            <input
              id="field-unitWeightKg"
              type="number"
              step="0.05"
              placeholder="e.g. 1.25"
              value={Number.isNaN(job.unitWeightKg) ? '' : job.unitWeightKg}
              onChange={(e) => updateNumberField('unitWeightKg', e.target.value)}
              aria-invalid={Boolean(getError('unitWeightKg'))}
              aria-describedby={getError('unitWeightKg') ? 'error-unitWeightKg' : undefined}
              className={inputClasses('unitWeightKg')}
            />
            {renderError('unitWeightKg')}
          </div>

          <div>
            <label
              htmlFor="field-quantity"
              className="block text-xs font-bold uppercase tracking-wide text-[#0b1730]"
            >
              Batch Quantity
            </label>
            <input
              id="field-quantity"
              type="number"
              step="1"
              placeholder="e.g. 25"
              value={Number.isNaN(job.quantity) ? '' : job.quantity}
              onChange={(e) => updateNumberField('quantity', e.target.value)}
              aria-invalid={Boolean(getError('quantity'))}
              aria-describedby={getError('quantity') ? 'error-quantity' : undefined}
              className={inputClasses('quantity')}
            />
            {renderError('quantity')}
          </div>

          <div>
            <label
              htmlFor="field-machineHoursPerUnit"
              className="block text-xs font-bold uppercase tracking-wide text-[#0b1730]"
            >
              Machine Hrs / Unit
            </label>
            <input
              id="field-machineHoursPerUnit"
              type="number"
              step="0.05"
              placeholder="e.g. 0.50"
              value={Number.isNaN(job.machineHoursPerUnit) ? '' : job.machineHoursPerUnit}
              onChange={(e) => updateNumberField('machineHoursPerUnit', e.target.value)}
              aria-invalid={Boolean(getError('machineHoursPerUnit'))}
              aria-describedby={
                getError('machineHoursPerUnit') ? 'error-machineHoursPerUnit' : undefined
              }
              className={inputClasses('machineHoursPerUnit')}
            />
            {renderError('machineHoursPerUnit')}
          </div>
        </div>

        {/* Deadline Urgency */}
        <fieldset>
          <legend className="block text-xs font-bold uppercase tracking-wide text-[#0b1730]">
            Deadline Urgency
          </legend>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {URGENCY_OPTIONS.map((option) => {
              const selected = job.urgency === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => onChange({ ...job, urgency: option.value }, 'urgency')}
                  aria-pressed={selected}
                  className={`rounded-lg border px-3 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1730] ${
                    selected
                      ? 'border-[#0b1730] bg-[#0b1730] text-white'
                      : 'border-slate-300 bg-white text-[#0b1730] hover:border-[#0b1730] hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold">{option.label}</div>
                  <div
                    className={`text-[11px] tabular-nums ${
                      selected ? 'text-slate-200' : 'text-slate-600'
                    }`}
                  >
                    {option.sublabel}
                  </div>
                </button>
              );
            })}
          </div>
          {renderError('urgency')}
        </fieldset>

        {/* Target Profit Margin & Optional Customer Cap */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="field-targetMarginPct"
              className="block text-xs font-bold uppercase tracking-wide text-[#0b1730]"
            >
              Target Profit Margin (%)
            </label>
            <input
              id="field-targetMarginPct"
              type="number"
              step="0.5"
              value={Number.isNaN(job.targetMarginPct) ? '' : job.targetMarginPct}
              onChange={(e) => updateNumberField('targetMarginPct', e.target.value)}
              aria-invalid={Boolean(getError('targetMarginPct'))}
              aria-describedby={
                getError('targetMarginPct') ? 'error-targetMarginPct' : 'margin-range-hint'
              }
              className={inputClasses('targetMarginPct')}
            />
            <p id="margin-range-hint" className="mt-1 text-[11px] text-slate-500">
              Allowed range: 0% to 90%
            </p>
            {renderError('targetMarginPct')}
          </div>

          <div>
            <label
              htmlFor="field-quotedPriceInr"
              className="block text-xs font-bold uppercase tracking-wide text-[#0b1730]"
            >
              Fixed Customer Quote (₹, Optional)
            </label>
            <input
              id="field-quotedPriceInr"
              type="number"
              step="100"
              placeholder="Auto (Recommended)"
              value={
                job.quotedPriceInr === undefined || Number.isNaN(job.quotedPriceInr)
                  ? ''
                  : job.quotedPriceInr
              }
              onChange={(e) => updateOptionalQuotedPrice(e.target.value)}
              aria-invalid={Boolean(getError('quotedPriceInr'))}
              aria-describedby={getError('quotedPriceInr') ? 'error-quotedPriceInr' : undefined}
              className={inputClasses('quotedPriceInr')}
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Leave blank to use Recommended Quote Price
            </p>
            {renderError('quotedPriceInr')}
          </div>
        </div>

        {/* Setup & Shop Hourly Rates */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
          <div className="mb-2.5 text-xs font-bold uppercase tracking-wide text-[#0b1730]">
            Setup &amp; Workshop Hourly Rates
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="field-setupHours"
                className="block text-[11px] font-semibold text-slate-700"
              >
                Setup Hours (Batch)
              </label>
              <input
                id="field-setupHours"
                type="number"
                step="0.25"
                value={Number.isNaN(job.setupHours) ? '' : job.setupHours}
                onChange={(e) => updateNumberField('setupHours', e.target.value)}
                aria-invalid={Boolean(getError('setupHours'))}
                aria-describedby={getError('setupHours') ? 'error-setupHours' : undefined}
                className={inputClasses('setupHours')}
              />
              {renderError('setupHours')}
            </div>

            <div>
              <label
                htmlFor="field-machineHourlyRateInr"
                className="block text-[11px] font-semibold text-slate-700"
              >
                Machine Rate (₹/hr)
              </label>
              <input
                id="field-machineHourlyRateInr"
                type="number"
                step="50"
                value={Number.isNaN(job.machineHourlyRateInr) ? '' : job.machineHourlyRateInr}
                onChange={(e) => updateNumberField('machineHourlyRateInr', e.target.value)}
                aria-invalid={Boolean(getError('machineHourlyRateInr'))}
                aria-describedby={
                  getError('machineHourlyRateInr') ? 'error-machineHourlyRateInr' : undefined
                }
                className={inputClasses('machineHourlyRateInr')}
              />
              {renderError('machineHourlyRateInr')}
            </div>

            <div>
              <label
                htmlFor="field-laborHourlyRateInr"
                className="block text-[11px] font-semibold text-slate-700"
              >
                Labor Rate (₹/hr)
              </label>
              <input
                id="field-laborHourlyRateInr"
                type="number"
                step="25"
                value={Number.isNaN(job.laborHourlyRateInr) ? '' : job.laborHourlyRateInr}
                onChange={(e) => updateNumberField('laborHourlyRateInr', e.target.value)}
                aria-invalid={Boolean(getError('laborHourlyRateInr'))}
                aria-describedby={
                  getError('laborHourlyRateInr') ? 'error-laborHourlyRateInr' : undefined
                }
                className={inputClasses('laborHourlyRateInr')}
              />
              {renderError('laborHourlyRateInr')}
            </div>
          </div>
        </div>
      </form>
    </section>
  );
}
