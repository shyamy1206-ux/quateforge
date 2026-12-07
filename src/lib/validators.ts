export type UrgencyLevel = 'standard' | 'express' | 'rush';

export type ProcessType =
  | 'CNC Milling'
  | 'CNC Turning'
  | 'Sheet Metal & Laser'
  | 'Welding & Fabrication';

export const PROCESS_TYPES: readonly ProcessType[] = [
  'CNC Milling',
  'CNC Turning',
  'Sheet Metal & Laser',
  'Welding & Fabrication',
];

export interface MaterialSpec {
  id: string;
  name: string;
  grade?: string;
  costPerKgInr: number;
  baseScrapRatePct: number;
  /**
   * Relative cycle-time and tool-wear multiplier compared to Mild Steel (1.0).
   * Values < 1.0 machine faster (e.g. Aluminum 0.8, Brass 0.7);
   * values > 1.0 require slower feeds/tooling (e.g. SS 304 1.4).
   */
  machinabilityFactor: number;
}

export interface JobSpecInput {
  id: string;
  name: string;
  materialId: string;
  processType?: ProcessType;
  quantity: number;
  unitWeightKg: number;
  machineHoursPerUnit: number;
  setupHours: number;
  machineHourlyRateInr: number;
  laborHourlyRateInr: number;
  setupHourlyRateInr?: number;
  urgency: UrgencyLevel;
  targetMarginPct: number;
  quotedPriceInr?: number;
  customScrapRatePct?: number;
  notes?: string;
}

export interface SensitivityOverrides {
  /** Percentage change in raw material price per kg (e.g. 15 for +15%, -10 for -10%). */
  materialPriceDeltaPct?: number;
  /** Additive percentage-point drift in scrap rate (e.g. 5 raises 12% scrap to 17%). */
  scrapRateDriftPct?: number;
}

export type JobValidationField =
  | 'name'
  | 'materialId'
  | 'quantity'
  | 'unitWeightKg'
  | 'machineHoursPerUnit'
  | 'setupHours'
  | 'machineHourlyRateInr'
  | 'laborHourlyRateInr'
  | 'setupHourlyRateInr'
  | 'urgency'
  | 'targetMarginPct'
  | 'quotedPriceInr'
  | 'customScrapRatePct';

export type ValidationErrorCode =
  | 'REQUIRED'
  | 'MUST_BE_POSITIVE'
  | 'MUST_BE_NON_NEGATIVE'
  | 'MUST_BE_INTEGER'
  | 'OUT_OF_RANGE'
  | 'INVALID_VALUE';

export interface FieldValidationError {
  field: JobValidationField;
  code: ValidationErrorCode;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: FieldValidationError[];
  fieldErrors: Partial<Record<JobValidationField, string>>;
}

export interface ValidateJobOptions {
  validMaterialIds?: readonly string[];
}

export const VALID_URGENCIES: readonly UrgencyLevel[] = ['standard', 'express', 'rush'];

export const MARGIN_PCT_BOUNDS = {
  min: 0,
  max: 90,
} as const;

export const SCRAP_RATE_PCT_BOUNDS = {
  min: 0,
  max: 95,
} as const;

export const SENSITIVITY_BOUNDS = {
  materialPriceDeltaPct: { min: -90, max: 500 },
  scrapRateDriftPct: { min: -50, max: 95 },
} as const;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function addError(
  errors: FieldValidationError[],
  fieldErrors: Partial<Record<JobValidationField, string>>,
  field: JobValidationField,
  code: ValidationErrorCode,
  message: string
): void {
  errors.push({ field, code, message });
  if (!(field in fieldErrors)) {
    fieldErrors[field] = message;
  }
}

function validatePositiveNumber(
  value: unknown,
  field: JobValidationField,
  label: string,
  errors: FieldValidationError[],
  fieldErrors: Partial<Record<JobValidationField, string>>
): void {
  if (value === undefined || value === null) {
    addError(errors, fieldErrors, field, 'REQUIRED', `${label} is required.`);
    return;
  }
  if (!isFiniteNumber(value) || value <= 0) {
    addError(errors, fieldErrors, field, 'MUST_BE_POSITIVE', `${label} must be greater than 0.`);
  }
}

function validateNonNegativeNumber(
  value: unknown,
  field: JobValidationField,
  label: string,
  required: boolean,
  errors: FieldValidationError[],
  fieldErrors: Partial<Record<JobValidationField, string>>
): void {
  if (value === undefined || value === null) {
    if (required) {
      addError(errors, fieldErrors, field, 'REQUIRED', `${label} is required.`);
    }
    return;
  }
  if (!isFiniteNumber(value) || value < 0) {
    addError(
      errors,
      fieldErrors,
      field,
      'MUST_BE_NON_NEGATIVE',
      `${label} must be 0 or greater.`
    );
  }
}

/**
 * Validates workshop job inputs for costing and quoting calculations.
 * Rejects zero/negative weight, quantity, machine hours, rates, or out-of-range margins,
 * returning structured field-level errors with zero UI dependencies.
 */
export function validateJobInput(
  input: Partial<JobSpecInput>,
  options?: ValidateJobOptions
): ValidationResult {
  const errors: FieldValidationError[] = [];
  const fieldErrors: Partial<Record<JobValidationField, string>> = {};

  if (typeof input.name !== 'string' || input.name.trim().length === 0) {
    addError(errors, fieldErrors, 'name', 'REQUIRED', 'Job name is required.');
  }

  if (typeof input.materialId !== 'string' || input.materialId.trim().length === 0) {
    addError(errors, fieldErrors, 'materialId', 'REQUIRED', 'Material selection is required.');
  } else if (
    options?.validMaterialIds &&
    !options.validMaterialIds.includes(input.materialId)
  ) {
    addError(
      errors,
      fieldErrors,
      'materialId',
      'INVALID_VALUE',
      `Unknown material "${input.materialId}".`
    );
  }

  if (input.quantity === undefined || input.quantity === null) {
    addError(errors, fieldErrors, 'quantity', 'REQUIRED', 'Quantity is required.');
  } else if (!isFiniteNumber(input.quantity) || input.quantity <= 0) {
    addError(
      errors,
      fieldErrors,
      'quantity',
      'MUST_BE_POSITIVE',
      'Quantity must be greater than 0.'
    );
  } else if (!Number.isInteger(input.quantity)) {
    addError(
      errors,
      fieldErrors,
      'quantity',
      'MUST_BE_INTEGER',
      'Quantity must be a whole number.'
    );
  }

  validatePositiveNumber(input.unitWeightKg, 'unitWeightKg', 'Unit weight (kg)', errors, fieldErrors);
  validatePositiveNumber(
    input.machineHoursPerUnit,
    'machineHoursPerUnit',
    'Machine hours per unit',
    errors,
    fieldErrors
  );
  validateNonNegativeNumber(input.setupHours, 'setupHours', 'Setup hours', true, errors, fieldErrors);
  validatePositiveNumber(
    input.machineHourlyRateInr,
    'machineHourlyRateInr',
    'Machine hourly rate (INR)',
    errors,
    fieldErrors
  );
  validateNonNegativeNumber(
    input.laborHourlyRateInr,
    'laborHourlyRateInr',
    'Labor hourly rate (INR)',
    true,
    errors,
    fieldErrors
  );
  validateNonNegativeNumber(
    input.setupHourlyRateInr,
    'setupHourlyRateInr',
    'Setup hourly rate (INR)',
    false,
    errors,
    fieldErrors
  );

  if (input.urgency === undefined || input.urgency === null) {
    addError(errors, fieldErrors, 'urgency', 'REQUIRED', 'Urgency tier is required.');
  } else if (!VALID_URGENCIES.includes(input.urgency)) {
    addError(
      errors,
      fieldErrors,
      'urgency',
      'INVALID_VALUE',
      `Urgency must be one of: ${VALID_URGENCIES.join(', ')}.`
    );
  }

  if (input.targetMarginPct === undefined || input.targetMarginPct === null) {
    addError(errors, fieldErrors, 'targetMarginPct', 'REQUIRED', 'Target margin (%) is required.');
  } else if (
    !isFiniteNumber(input.targetMarginPct) ||
    input.targetMarginPct < MARGIN_PCT_BOUNDS.min ||
    input.targetMarginPct > MARGIN_PCT_BOUNDS.max
  ) {
    addError(
      errors,
      fieldErrors,
      'targetMarginPct',
      'OUT_OF_RANGE',
      `Target margin (%) must be between ${MARGIN_PCT_BOUNDS.min}% and ${MARGIN_PCT_BOUNDS.max}%.`
    );
  }

  if (input.quotedPriceInr !== undefined && input.quotedPriceInr !== null) {
    validatePositiveNumber(
      input.quotedPriceInr,
      'quotedPriceInr',
      'Quoted price (INR)',
      errors,
      fieldErrors
    );
  }

  if (input.customScrapRatePct !== undefined && input.customScrapRatePct !== null) {
    if (
      !isFiniteNumber(input.customScrapRatePct) ||
      input.customScrapRatePct < SCRAP_RATE_PCT_BOUNDS.min ||
      input.customScrapRatePct > SCRAP_RATE_PCT_BOUNDS.max
    ) {
      addError(
        errors,
        fieldErrors,
        'customScrapRatePct',
        'OUT_OF_RANGE',
        `Custom scrap rate (%) must be between ${SCRAP_RATE_PCT_BOUNDS.min}% and ${SCRAP_RATE_PCT_BOUNDS.max}%.`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    fieldErrors,
  };
}

export interface SensitivityValidationError {
  field: keyof SensitivityOverrides;
  code: ValidationErrorCode;
  message: string;
}

export interface SensitivityValidationResult {
  valid: boolean;
  errors: SensitivityValidationError[];
}

/**
 * Validates sensitivity override sliders/inputs.
 */
export function validateSensitivityOverrides(
  overrides?: SensitivityOverrides
): SensitivityValidationResult {
  const errors: SensitivityValidationError[] = [];
  if (!overrides) {
    return { valid: true, errors };
  }

  if (overrides.materialPriceDeltaPct !== undefined) {
    const { min, max } = SENSITIVITY_BOUNDS.materialPriceDeltaPct;
    if (
      !isFiniteNumber(overrides.materialPriceDeltaPct) ||
      overrides.materialPriceDeltaPct < min ||
      overrides.materialPriceDeltaPct > max
    ) {
      errors.push({
        field: 'materialPriceDeltaPct',
        code: 'OUT_OF_RANGE',
        message: `Material price delta (%) must be between ${min}% and ${max}%.`,
      });
    }
  }

  if (overrides.scrapRateDriftPct !== undefined) {
    const { min, max } = SENSITIVITY_BOUNDS.scrapRateDriftPct;
    if (
      !isFiniteNumber(overrides.scrapRateDriftPct) ||
      overrides.scrapRateDriftPct < min ||
      overrides.scrapRateDriftPct > max
    ) {
      errors.push({
        field: 'scrapRateDriftPct',
        code: 'OUT_OF_RANGE',
        message: `Scrap rate drift (%) must be between ${min}% and ${max}%.`,
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
