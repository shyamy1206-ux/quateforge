import {
  SCRAP_RATE_PCT_BOUNDS,
  validateJobInput,
  validateSensitivityOverrides,
  type JobSpecInput,
  type MaterialSpec,
  type SensitivityOverrides,
  type UrgencyLevel,
} from './validators';

export type { JobSpecInput, MaterialSpec, SensitivityOverrides, UrgencyLevel };

export const URGENCY_MULTIPLIERS: Readonly<Record<UrgencyLevel, number>> = {
  standard: 1.0,
  express: 1.15,
  rush: 1.35,
} as const;

export const WALK_AWAY_BUFFER_PCT = 5;

export interface PricingBreakdown {
  jobId: string;
  jobName: string;
  materialId: string;
  materialName: string;
  quantity: number;
  urgency: UrgencyLevel;
  urgencyMultiplier: number;

  effectiveMaterialCostPerKgInr: number;
  effectiveScrapRatePct: number;
  effectiveMachineHoursPerUnit: number;
  totalMachineHours: number;

  materialCostInr: number;
  scrapLossCostInr: number;
  setupCostTotalInr: number;
  setupCostPerUnitInr: number;
  machineRunCostInr: number;
  laborRunCostInr: number;
  laborAndMachineRunCostInr: number;
  rushSurchargeInr: number;

  baseProductionCostInr: number;
  totalProductionCostInr: number;
  unitCostInr: number;
  recommendedQuotePriceInr: number;
  recommendedUnitQuotePriceInr: number;
  minimumWalkAwayFloorPriceInr: number;
  minimumWalkAwayUnitFloorPriceInr: number;

  targetMarginPct: number;
  activeQuotePriceInr: number;
  isUsingCustomQuotePrice: boolean;
  netProfitInr: number;
  netProfitMarginPct: number;
  baselineQuotePriceInr: number;
  marginAtBaselineQuotePct: number;
}

export interface BatchSimulationPoint {
  quantity: number;
  totalProductionCostInr: number;
  unitCostInr: number;
  setupCostPerUnitInr: number;
  recommendedQuotePriceInr: number;
  recommendedUnitQuotePriceInr: number;
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundPct(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getUrgencyMultiplier(urgency: UrgencyLevel): number {
  return URGENCY_MULTIPLIERS[urgency];
}

export function findMaterialById(
  materialId: string,
  materials: readonly MaterialSpec[]
): MaterialSpec {
  const material = materials.find((item) => item.id === materialId);
  if (!material) {
    throw new Error(`Material "${materialId}" not found.`);
  }
  return material;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function assertValidMaterial(material: MaterialSpec): void {
  if (!Number.isFinite(material.costPerKgInr) || material.costPerKgInr <= 0) {
    throw new Error(`Material "${material.name}" must have a positive costPerKgInr.`);
  }
  if (
    !Number.isFinite(material.baseScrapRatePct) ||
    material.baseScrapRatePct < SCRAP_RATE_PCT_BOUNDS.min ||
    material.baseScrapRatePct > SCRAP_RATE_PCT_BOUNDS.max
  ) {
    throw new Error(`Material "${material.name}" has an out-of-range baseScrapRatePct.`);
  }
  if (!Number.isFinite(material.machinabilityFactor) || material.machinabilityFactor <= 0) {
    throw new Error(`Material "${material.name}" must have a positive machinabilityFactor.`);
  }
}

function assertValidInputs(
  job: JobSpecInput,
  material: MaterialSpec,
  overrides?: SensitivityOverrides
): void {
  const jobValidation = validateJobInput(job);
  if (!jobValidation.valid) {
    const details = jobValidation.errors.map((e) => `${e.field}: ${e.message}`).join(' ');
    throw new Error(`Invalid job input: ${details}`);
  }

  const sensitivityValidation = validateSensitivityOverrides(overrides);
  if (!sensitivityValidation.valid) {
    const details = sensitivityValidation.errors
      .map((e) => `${e.field}: ${e.message}`)
      .join(' ');
    throw new Error(`Invalid sensitivity overrides: ${details}`);
  }

  assertValidMaterial(material);
}

interface CoreCostComputation {
  urgencyMultiplier: number;
  effectiveMaterialCostPerKgInr: number;
  effectiveScrapRatePct: number;
  effectiveMachineHoursPerUnit: number;
  totalMachineHours: number;
  materialCostInr: number;
  scrapLossCostInr: number;
  setupCostTotalInr: number;
  setupCostPerUnitInr: number;
  machineRunCostInr: number;
  laborRunCostInr: number;
  laborAndMachineRunCostInr: number;
  baseProductionCostInr: number;
  rushSurchargeInr: number;
  totalProductionCostInr: number;
  unitCostInr: number;
  recommendedQuotePriceInr: number;
  recommendedUnitQuotePriceInr: number;
}

function computeCoreCosts(
  job: JobSpecInput,
  material: MaterialSpec,
  materialPriceDeltaPct: number,
  scrapRateDriftPct: number
): CoreCostComputation {
  const urgencyMultiplier = getUrgencyMultiplier(job.urgency);

  const effectiveMaterialCostPerKgInr = roundCurrency(
    material.costPerKgInr * Math.max(0, 1 + materialPriceDeltaPct / 100)
  );

  const baseScrapPct = job.customScrapRatePct ?? material.baseScrapRatePct;
  const effectiveScrapRatePct = roundPct(
    clamp(baseScrapPct + scrapRateDriftPct, SCRAP_RATE_PCT_BOUNDS.min, SCRAP_RATE_PCT_BOUNDS.max)
  );

  const totalNetWeightKg = job.quantity * job.unitWeightKg;
  const materialCostInr = roundCurrency(totalNetWeightKg * effectiveMaterialCostPerKgInr);
  const scrapLossCostInr = roundCurrency(materialCostInr * (effectiveScrapRatePct / 100));

  const setupHourlyRate =
    job.setupHourlyRateInr ?? job.machineHourlyRateInr + job.laborHourlyRateInr;
  const setupCostTotalInr = roundCurrency(job.setupHours * setupHourlyRate);
  const setupCostPerUnitInr = roundCurrency(setupCostTotalInr / job.quantity);

  const effectiveMachineHoursPerUnit =
    Math.round((job.machineHoursPerUnit * material.machinabilityFactor + Number.EPSILON) * 10000) /
    10000;
  const totalMachineHours =
    Math.round((job.quantity * effectiveMachineHoursPerUnit + Number.EPSILON) * 1000) / 1000;

  const machineRunCostInr = roundCurrency(totalMachineHours * job.machineHourlyRateInr);
  const laborRunCostInr = roundCurrency(totalMachineHours * job.laborHourlyRateInr);
  const laborAndMachineRunCostInr = roundCurrency(machineRunCostInr + laborRunCostInr);

  const baseProductionCostInr = roundCurrency(
    materialCostInr + scrapLossCostInr + setupCostTotalInr + laborAndMachineRunCostInr
  );
  const rushSurchargeInr = roundCurrency(baseProductionCostInr * (urgencyMultiplier - 1));
  const totalProductionCostInr = roundCurrency(baseProductionCostInr + rushSurchargeInr);
  const unitCostInr = roundCurrency(totalProductionCostInr / job.quantity);

  const recommendedQuotePriceInr = roundCurrency(
    totalProductionCostInr / (1 - job.targetMarginPct / 100)
  );
  const recommendedUnitQuotePriceInr = roundCurrency(recommendedQuotePriceInr / job.quantity);

  return {
    urgencyMultiplier,
    effectiveMaterialCostPerKgInr,
    effectiveScrapRatePct,
    effectiveMachineHoursPerUnit,
    totalMachineHours,
    materialCostInr,
    scrapLossCostInr,
    setupCostTotalInr,
    setupCostPerUnitInr,
    machineRunCostInr,
    laborRunCostInr,
    laborAndMachineRunCostInr,
    baseProductionCostInr,
    rushSurchargeInr,
    totalProductionCostInr,
    unitCostInr,
    recommendedQuotePriceInr,
    recommendedUnitQuotePriceInr,
  };
}

/**
 * Computes the complete job costing, quote pricing, walk-away floor, and margin breakdown.
 * Pure function with optional sensitivity overrides for raw material price delta and scrap drift.
 */
export function calculatePricingBreakdown(
  job: JobSpecInput,
  material: MaterialSpec,
  overrides?: SensitivityOverrides
): PricingBreakdown {
  assertValidInputs(job, material, overrides);

  const materialPriceDeltaPct = overrides?.materialPriceDeltaPct ?? 0;
  const scrapRateDriftPct = overrides?.scrapRateDriftPct ?? 0;

  const core = computeCoreCosts(job, material, materialPriceDeltaPct, scrapRateDriftPct);

  const floorMultiplier = 1 + WALK_AWAY_BUFFER_PCT / 100;
  const minimumWalkAwayFloorPriceInr = roundCurrency(
    core.totalProductionCostInr * floorMultiplier
  );
  const minimumWalkAwayUnitFloorPriceInr = roundCurrency(core.unitCostInr * floorMultiplier);

  const isUsingCustomQuotePrice =
    job.quotedPriceInr !== undefined && job.quotedPriceInr > 0;
  const activeQuotePriceInr = isUsingCustomQuotePrice
    ? roundCurrency(job.quotedPriceInr as number)
    : core.recommendedQuotePriceInr;

  const netProfitInr = roundCurrency(activeQuotePriceInr - core.totalProductionCostInr);
  const netProfitMarginPct = roundPct((netProfitInr / activeQuotePriceInr) * 100);

  const hasSensitivityDelta = materialPriceDeltaPct !== 0 || scrapRateDriftPct !== 0;
  let baselineQuotePriceInr = activeQuotePriceInr;
  let marginAtBaselineQuotePct = netProfitMarginPct;

  if (hasSensitivityDelta) {
    const baselineCore = computeCoreCosts(job, material, 0, 0);
    baselineQuotePriceInr = isUsingCustomQuotePrice
      ? activeQuotePriceInr
      : baselineCore.recommendedQuotePriceInr;
    marginAtBaselineQuotePct = roundPct(
      ((baselineQuotePriceInr - core.totalProductionCostInr) / baselineQuotePriceInr) * 100
    );
  }

  return {
    jobId: job.id,
    jobName: job.name,
    materialId: material.id,
    materialName: material.name,
    quantity: job.quantity,
    urgency: job.urgency,
    urgencyMultiplier: core.urgencyMultiplier,

    effectiveMaterialCostPerKgInr: core.effectiveMaterialCostPerKgInr,
    effectiveScrapRatePct: core.effectiveScrapRatePct,
    effectiveMachineHoursPerUnit: core.effectiveMachineHoursPerUnit,
    totalMachineHours: core.totalMachineHours,

    materialCostInr: core.materialCostInr,
    scrapLossCostInr: core.scrapLossCostInr,
    setupCostTotalInr: core.setupCostTotalInr,
    setupCostPerUnitInr: core.setupCostPerUnitInr,
    machineRunCostInr: core.machineRunCostInr,
    laborRunCostInr: core.laborRunCostInr,
    laborAndMachineRunCostInr: core.laborAndMachineRunCostInr,
    rushSurchargeInr: core.rushSurchargeInr,

    baseProductionCostInr: core.baseProductionCostInr,
    totalProductionCostInr: core.totalProductionCostInr,
    unitCostInr: core.unitCostInr,
    recommendedQuotePriceInr: core.recommendedQuotePriceInr,
    recommendedUnitQuotePriceInr: core.recommendedUnitQuotePriceInr,
    minimumWalkAwayFloorPriceInr,
    minimumWalkAwayUnitFloorPriceInr,

    targetMarginPct: job.targetMarginPct,
    activeQuotePriceInr,
    isUsingCustomQuotePrice,
    netProfitInr,
    netProfitMarginPct,
    baselineQuotePriceInr,
    marginAtBaselineQuotePct,
  };
}

/**
 * Computes unit cost at a specific batch size while holding all other job specs constant.
 */
export function calculateBatchUnitCost(
  job: JobSpecInput,
  material: MaterialSpec,
  batchQuantity: number,
  overrides?: SensitivityOverrides
): number {
  const simulatedJob: JobSpecInput = { ...job, quantity: batchQuantity };
  return calculatePricingBreakdown(simulatedJob, material, overrides).unitCostInr;
}

/**
 * Evaluates cost & quote curves across multiple batch quantities for amortization analysis.
 */
export function simulateBatchSizes(
  job: JobSpecInput,
  material: MaterialSpec,
  quantities: readonly number[],
  overrides?: SensitivityOverrides
): BatchSimulationPoint[] {
  return quantities.map((qty) => {
    const breakdown = calculatePricingBreakdown({ ...job, quantity: qty }, material, overrides);
    return {
      quantity: qty,
      totalProductionCostInr: breakdown.totalProductionCostInr,
      unitCostInr: breakdown.unitCostInr,
      setupCostPerUnitInr: breakdown.setupCostPerUnitInr,
      recommendedQuotePriceInr: breakdown.recommendedQuotePriceInr,
      recommendedUnitQuotePriceInr: breakdown.recommendedUnitQuotePriceInr,
    };
  });
}
