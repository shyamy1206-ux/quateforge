import { describe, expect, it } from 'vitest';
import materialsData from '../data/materials.json';
import sampleJobsData from '../data/sampleJobs.json';
import {
  calculateBatchUnitCost,
  calculatePricingBreakdown,
  findMaterialById,
  roundCurrency,
  simulateBatchSizes,
  type JobSpecInput,
  type MaterialSpec,
} from '../lib/pricingEngine';
import { detectMarginLeakage } from '../lib/leakageDetector';
import { validateJobInput } from '../lib/validators';

const materials = materialsData as MaterialSpec[];
const sampleJobs = sampleJobsData as JobSpecInput[];

describe('QuoteForge Core Pricing, Validation & Margin Leakage Engine', () => {
  it('1. calculates standard job cost breakdown accurately', () => {
    const bulkEnclosureJob = sampleJobs[1];
    const ss304 = findMaterialById(bulkEnclosureJob.materialId, materials);

    const breakdown = calculatePricingBreakdown(bulkEnclosureJob, ss304);

    // 100 units * 2.4 kg * INR 260/kg = 62,400
    expect(breakdown.materialCostInr).toBe(62400);
    // 10% base scrap on 62,400 = 6,240
    expect(breakdown.effectiveScrapRatePct).toBe(10);
    expect(breakdown.scrapLossCostInr).toBe(6240);
    // Setup: 2.0 hrs * (950 + 350) = 2,600 total -> 26/unit
    expect(breakdown.setupCostTotalInr).toBe(2600);
    expect(breakdown.setupCostPerUnitInr).toBe(26);
    // Run hours: 100 * 0.25 * 1.4 machinability = 35 hrs -> machine 33,250 + labor 12,250 = 45,500
    expect(breakdown.totalMachineHours).toBe(35);
    expect(breakdown.machineRunCostInr).toBe(33250);
    expect(breakdown.laborRunCostInr).toBe(12250);
    expect(breakdown.laborAndMachineRunCostInr).toBe(45500);
    // Standard urgency: 0 surcharge
    expect(breakdown.urgencyMultiplier).toBe(1);
    expect(breakdown.rushSurchargeInr).toBe(0);
    // Totals: 62,400 + 6,240 + 2,600 + 45,500 = 116,740
    expect(breakdown.baseProductionCostInr).toBe(116740);
    expect(breakdown.totalProductionCostInr).toBe(116740);
    expect(breakdown.unitCostInr).toBe(1167.4);
    // Recommended quote at 9% net margin: 116,740 / 0.91 = 128,285.71
    expect(breakdown.recommendedQuotePriceInr).toBe(128285.71);
    expect(breakdown.netProfitMarginPct).toBe(9);
  });

  it('2. applies rush-order multiplier surcharge accurately across urgency tiers', () => {
    const rushBracketJob = sampleJobs[0];
    const aluminum = findMaterialById(rushBracketJob.materialId, materials);

    const standardBreakdown = calculatePricingBreakdown(
      { ...rushBracketJob, urgency: 'standard' },
      aluminum
    );
    const expressBreakdown = calculatePricingBreakdown(
      { ...rushBracketJob, urgency: 'express' },
      aluminum
    );
    const rushBreakdown = calculatePricingBreakdown(rushBracketJob, aluminum);

    // Base cost = 2,040 + 244.80 + 3,750 + 4,500 = 10,534.80
    expect(standardBreakdown.baseProductionCostInr).toBe(10534.8);
    expect(standardBreakdown.rushSurchargeInr).toBe(0);

    expect(expressBreakdown.urgencyMultiplier).toBe(1.15);
    expect(expressBreakdown.rushSurchargeInr).toBe(roundCurrency(10534.8 * 0.15));
    expect(expressBreakdown.totalProductionCostInr).toBe(roundCurrency(10534.8 * 1.15));

    expect(rushBreakdown.urgencyMultiplier).toBe(1.35);
    expect(rushBreakdown.rushSurchargeInr).toBe(3687.18);
    expect(rushBreakdown.totalProductionCostInr).toBe(14221.98);
    expect(rushBreakdown.unitCostInr).toBe(2844.4);
  });

  it('3. amortizes machine setup across batch sizes so unit cost drops as quantity rises', () => {
    const rushBracketJob = sampleJobs[0];
    const aluminum = findMaterialById(rushBracketJob.materialId, materials);

    const points = simulateBatchSizes(rushBracketJob, aluminum, [1, 5, 10, 25, 100]);

    for (let i = 1; i < points.length; i += 1) {
      expect(points[i].setupCostPerUnitInr).toBeLessThan(points[i - 1].setupCostPerUnitInr);
      expect(points[i].unitCostInr).toBeLessThan(points[i - 1].unitCostInr);
    }

    // Confirm amortized setup at qty 5 vs qty 25 drops by 5x
    expect(points[1].setupCostPerUnitInr).toBe(750);
    expect(points[3].setupCostPerUnitInr).toBe(150);
    // Confirm unit cost savings between qty 5 (2,844.40) and qty 10 (2,338.15)
    expect(points[1].unitCostInr - points[2].unitCostInr).toBe(506.25);
  });

  it('4. applies sensitivity overrides for material price spikes and scrap rate drift', () => {
    const rushBracketJob = sampleJobs[0];
    const aluminum = findMaterialById(rushBracketJob.materialId, materials);

    const baseline = calculatePricingBreakdown(rushBracketJob, aluminum);
    const stressed = calculatePricingBreakdown(rushBracketJob, aluminum, {
      materialPriceDeltaPct: 25,
      scrapRateDriftPct: 8,
    });

    // Material price: 340 * 1.25 = 425/kg -> 5 * 1.2 * 425 = 2,550
    expect(stressed.effectiveMaterialCostPerKgInr).toBe(425);
    expect(stressed.materialCostInr).toBe(2550);
    // Scrap rate: 12% + 8% = 20% -> 2,550 * 0.20 = 510
    expect(stressed.effectiveScrapRatePct).toBe(20);
    expect(stressed.scrapLossCostInr).toBe(510);

    expect(stressed.totalProductionCostInr).toBeGreaterThan(baseline.totalProductionCostInr);
    expect(stressed.recommendedQuotePriceInr).toBeGreaterThan(baseline.recommendedQuotePriceInr);
    // Holding the original baseline quote under cost drift compresses realized margin
    expect(stressed.baselineQuotePriceInr).toBe(baseline.recommendedQuotePriceInr);
    expect(stressed.marginAtBaselineQuotePct).toBeLessThan(baseline.netProfitMarginPct);
  });

  it('5. computes Minimum Walk-Away Floor Price as total production cost plus 5% buffer', () => {
    const customFrameJob = sampleJobs[2];
    const mildSteel = findMaterialById(customFrameJob.materialId, materials);

    const breakdown = calculatePricingBreakdown(customFrameJob, mildSteel);

    expect(breakdown.minimumWalkAwayFloorPriceInr).toBe(
      roundCurrency(breakdown.totalProductionCostInr * 1.05)
    );
    expect(breakdown.minimumWalkAwayUnitFloorPriceInr).toBe(
      roundCurrency(breakdown.unitCostInr * 1.05)
    );
    expect(breakdown.minimumWalkAwayFloorPriceInr).toBe(46179.63);
  });

  it('6. triggers prioritized high-severity leakage alerts for low batch size, thin/below-floor, and negative margins', () => {
    // Low batch size (Qty 5) -> High setup-to-unit ratio with exact unit savings
    const rushBracketJob = sampleJobs[0];
    const aluminum = findMaterialById(rushBracketJob.materialId, materials);
    const rushBreakdown = calculatePricingBreakdown(rushBracketJob, aluminum);
    const rushAlerts = detectMarginLeakage(rushBreakdown, {
      job: rushBracketJob,
      material: aluminum,
    });

    const setupAlert = rushAlerts.find((a) => a.category === 'setup_amortization');
    expect(setupAlert).toBeDefined();
    expect(setupAlert?.severity).toBe('high');
    expect(setupAlert?.batchSavings?.suggestedBatchQty).toBe(10);
    const qty10UnitCost = calculateBatchUnitCost(rushBracketJob, aluminum, 10);
    expect(setupAlert?.batchSavings?.projectedUnitCostInr).toBe(qty10UnitCost);
    expect(setupAlert?.batchSavings?.unitCostSavingsInr).toBe(
      roundCurrency(rushBreakdown.unitCostInr - qty10UnitCost)
    );

    // Below walk-away floor (positive margin < 4.76%) -> High severity alert
    const bulkEnclosureJob = sampleJobs[1];
    const ss304 = findMaterialById(bulkEnclosureJob.materialId, materials);
    const thinQuotedJob: JobSpecInput = {
      ...bulkEnclosureJob,
      quotedPriceInr: 120000, // Above cost 116,740, below floor 122,577
    };
    const thinBreakdown = calculatePricingBreakdown(thinQuotedJob, ss304);
    const thinAlerts = detectMarginLeakage(thinBreakdown, {
      job: thinQuotedJob,
      material: ss304,
    });
    expect(thinAlerts[0]?.severity).toBe('high');
    expect(thinAlerts.some((a) => a.id === 'below-walk-away-floor')).toBe(true);

    // Negative margin on Custom Mild Steel Frame (capped at 42,000 vs cost 43,980.60)
    const frameJob = sampleJobs[2];
    const mildSteel = findMaterialById(frameJob.materialId, materials);
    const frameBreakdown = calculatePricingBreakdown(frameJob, mildSteel);
    const frameAlerts = detectMarginLeakage(frameBreakdown, {
      job: frameJob,
      material: mildSteel,
    });
    expect(frameBreakdown.netProfitMarginPct).toBeLessThan(0);
    expect(frameAlerts[0]?.severity).toBe('high');
    expect(frameAlerts[0]?.id).toBe('negative-profit-margin');
  });

  it('7. validator rejects zero or negative weight, quantity, and machine hours with structured field errors', () => {
    const validBase = sampleJobs[0];

    const zeroWeight = validateJobInput({ ...validBase, unitWeightKg: 0 });
    expect(zeroWeight.valid).toBe(false);
    expect(zeroWeight.fieldErrors.unitWeightKg).toBeDefined();
    expect(zeroWeight.errors.find((e) => e.field === 'unitWeightKg')?.code).toBe(
      'MUST_BE_POSITIVE'
    );

    const negativeWeight = validateJobInput({ ...validBase, unitWeightKg: -1.2 });
    expect(negativeWeight.valid).toBe(false);
    expect(negativeWeight.errors.find((e) => e.field === 'unitWeightKg')?.code).toBe(
      'MUST_BE_POSITIVE'
    );

    const zeroQty = validateJobInput({ ...validBase, quantity: 0 });
    expect(zeroQty.valid).toBe(false);
    expect(zeroQty.errors.find((e) => e.field === 'quantity')?.code).toBe('MUST_BE_POSITIVE');

    const negativeQty = validateJobInput({ ...validBase, quantity: -5 });
    expect(negativeQty.valid).toBe(false);
    expect(negativeQty.errors.find((e) => e.field === 'quantity')?.code).toBe('MUST_BE_POSITIVE');

    const fractionalQty = validateJobInput({ ...validBase, quantity: 3.5 });
    expect(fractionalQty.valid).toBe(false);
    expect(fractionalQty.errors.find((e) => e.field === 'quantity')?.code).toBe(
      'MUST_BE_INTEGER'
    );

    const zeroHours = validateJobInput({ ...validBase, machineHoursPerUnit: 0 });
    expect(zeroHours.valid).toBe(false);
    expect(zeroHours.errors.find((e) => e.field === 'machineHoursPerUnit')?.code).toBe(
      'MUST_BE_POSITIVE'
    );
  });

  it('8. validator rejects out-of-range profit margins and accepts valid boundary margins', () => {
    const validBase = sampleJobs[0];

    for (const invalidMargin of [-10, -0.01, 90.01, 100, 125, Number.NaN]) {
      const result = validateJobInput({ ...validBase, targetMarginPct: invalidMargin });
      expect(result.valid).toBe(false);
      expect(result.fieldErrors.targetMarginPct).toBeDefined();
      expect(result.errors.find((e) => e.field === 'targetMarginPct')?.code).toBe(
        'OUT_OF_RANGE'
      );
    }

    expect(validateJobInput({ ...validBase, targetMarginPct: 0 }).valid).toBe(true);
    expect(validateJobInput({ ...validBase, targetMarginPct: 90 }).valid).toBe(true);
  });
});
