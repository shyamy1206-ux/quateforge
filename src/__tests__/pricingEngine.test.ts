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
    // Electrical Control Panel Enclosure (Mild Steel, Qty 50, 28 base hrs, Standard, 18% margin)
    expect(sampleJobs).toHaveLength(6);
    const panelJob = sampleJobs[1];
    const mildSteel = findMaterialById(panelJob.materialId, materials);

    const breakdown = calculatePricingBreakdown(panelJob, mildSteel);

    // 50 units * 12.5 kg * INR 75/kg = 46,875
    expect(breakdown.materialCostInr).toBe(46875);
    // 8% base scrap on 46,875 = 3,750
    expect(breakdown.effectiveScrapRatePct).toBe(8);
    expect(breakdown.scrapLossCostInr).toBe(3750);
    // Setup: 2.5 hrs * (900 + 350) = 3,125 total -> 62.50/unit
    expect(breakdown.setupCostTotalInr).toBe(3125);
    expect(breakdown.setupCostPerUnitInr).toBe(62.5);
    // Run hours: 50 * 0.56 * 1.0 = 28 hrs -> machine 25,200 + labor 9,800 = 35,000
    expect(breakdown.totalMachineHours).toBe(28);
    expect(breakdown.machineRunCostInr).toBe(25200);
    expect(breakdown.laborRunCostInr).toBe(9800);
    expect(breakdown.laborAndMachineRunCostInr).toBe(35000);
    // Standard urgency: 0 surcharge
    expect(breakdown.urgencyMultiplier).toBe(1);
    expect(breakdown.rushSurchargeInr).toBe(0);
    // Totals: 46,875 + 3,750 + 3,125 + 35,000 = 88,750
    expect(breakdown.baseProductionCostInr).toBe(88750);
    expect(breakdown.totalProductionCostInr).toBe(88750);
    expect(breakdown.unitCostInr).toBe(1775);
    // Recommended quote at 18% net margin: 88,750 / 0.82 = 108,231.71
    expect(breakdown.recommendedQuotePriceInr).toBe(108231.71);
    expect(breakdown.netProfitMarginPct).toBe(18);
  });

  it('2. applies rush-order multiplier surcharge accurately across urgency tiers', () => {
    // Automotive Sensor Mounting Bracket (Aluminum 6061, Qty 8, Rush)
    const bracketJob = sampleJobs[0];
    const aluminum = findMaterialById(bracketJob.materialId, materials);

    const standardBreakdown = calculatePricingBreakdown(
      { ...bracketJob, urgency: 'standard' },
      aluminum
    );
    const expressBreakdown = calculatePricingBreakdown(
      { ...bracketJob, urgency: 'express' },
      aluminum
    );
    const rushBreakdown = calculatePricingBreakdown(bracketJob, aluminum);

    // Base cost = 1,224 + 146.88 + 3,000 + 5,400 = 9,770.88
    expect(standardBreakdown.baseProductionCostInr).toBe(9770.88);
    expect(standardBreakdown.rushSurchargeInr).toBe(0);

    expect(expressBreakdown.urgencyMultiplier).toBe(1.15);
    expect(expressBreakdown.rushSurchargeInr).toBe(roundCurrency(9770.88 * 0.15));
    expect(expressBreakdown.totalProductionCostInr).toBe(
      roundCurrency(9770.88 + expressBreakdown.rushSurchargeInr)
    );

    expect(rushBreakdown.urgencyMultiplier).toBe(1.35);
    expect(rushBreakdown.rushSurchargeInr).toBe(roundCurrency(9770.88 * 0.35));
    expect(rushBreakdown.totalProductionCostInr).toBe(13190.69);
    expect(rushBreakdown.unitCostInr).toBe(1648.84);
  });

  it('3. amortizes machine setup across batch sizes so unit cost drops as quantity rises', () => {
    const bracketJob = sampleJobs[0];
    const aluminum = findMaterialById(bracketJob.materialId, materials);

    const points = simulateBatchSizes(bracketJob, aluminum, [1, 8, 16, 40, 100]);

    for (let i = 1; i < points.length; i += 1) {
      expect(points[i].setupCostPerUnitInr).toBeLessThan(points[i - 1].setupCostPerUnitInr);
      expect(points[i].unitCostInr).toBeLessThan(points[i - 1].unitCostInr);
    }

    // Setup total is 3,000 -> at qty 8 it is 375/unit; at qty 40 it drops 5x to 75/unit
    expect(points[1].setupCostPerUnitInr).toBe(375);
    expect(points[3].setupCostPerUnitInr).toBe(75);
  });

  it('4. applies sensitivity overrides for material price spikes and scrap rate drift', () => {
    const bracketJob = sampleJobs[0];
    const aluminum = findMaterialById(bracketJob.materialId, materials);

    const baseline = calculatePricingBreakdown(bracketJob, aluminum);
    const stressed = calculatePricingBreakdown(bracketJob, aluminum, {
      materialPriceDeltaPct: 25,
      scrapRateDriftPct: 8,
    });

    // Material price: 340 * 1.25 = 425/kg -> 8 * 0.45 * 425 = 1,530
    expect(stressed.effectiveMaterialCostPerKgInr).toBe(425);
    expect(stressed.materialCostInr).toBe(1530);
    // Scrap rate: 12% + 8% = 20% -> 1,530 * 0.20 = 306
    expect(stressed.effectiveScrapRatePct).toBe(20);
    expect(stressed.scrapLossCostInr).toBe(306);

    expect(stressed.totalProductionCostInr).toBeGreaterThan(baseline.totalProductionCostInr);
    expect(stressed.recommendedQuotePriceInr).toBeGreaterThan(baseline.recommendedQuotePriceInr);
    expect(stressed.baselineQuotePriceInr).toBe(baseline.recommendedQuotePriceInr);
    expect(stressed.marginAtBaselineQuotePct).toBeLessThan(baseline.netProfitMarginPct);
  });

  it('5. computes Minimum Walk-Away Floor Price as total production cost plus 5% buffer', () => {
    const hopperJob = sampleJobs[2];
    const ss304 = findMaterialById(hopperJob.materialId, materials);

    const breakdown = calculatePricingBreakdown(hopperJob, ss304);

    expect(breakdown.minimumWalkAwayFloorPriceInr).toBe(
      roundCurrency(breakdown.totalProductionCostInr * 1.05)
    );
    expect(breakdown.minimumWalkAwayUnitFloorPriceInr).toBe(
      roundCurrency(breakdown.unitCostInr * 1.05)
    );
  });

  it('6. triggers prioritized high-severity leakage alerts for low batch size, thin/below-floor, and negative margins', () => {
    // Low batch size (Qty 8) -> High setup-to-unit ratio with exact unit savings
    const bracketJob = sampleJobs[0];
    const aluminum = findMaterialById(bracketJob.materialId, materials);
    const bracketBreakdown = calculatePricingBreakdown(bracketJob, aluminum);
    const bracketAlerts = detectMarginLeakage(bracketBreakdown, {
      job: bracketJob,
      material: aluminum,
    });

    const setupAlert = bracketAlerts.find((a) => a.category === 'setup_amortization');
    expect(setupAlert).toBeDefined();
    expect(setupAlert?.severity).toBe('high');
    expect(setupAlert?.batchSavings?.suggestedBatchQty).toBe(16);
    const qty16UnitCost = calculateBatchUnitCost(bracketJob, aluminum, 16);
    expect(setupAlert?.batchSavings?.projectedUnitCostInr).toBe(qty16UnitCost);
    expect(setupAlert?.batchSavings?.unitCostSavingsInr).toBe(
      roundCurrency(bracketBreakdown.unitCostInr - qty16UnitCost)
    );

    // Thin margin (10%) + high scrap + low batch + rush on CNC Machine Safety Guard Shield
    const guardJob = sampleJobs[5];
    const acrylic = findMaterialById(guardJob.materialId, materials);
    const guardBreakdown = calculatePricingBreakdown(guardJob, acrylic);
    const guardAlerts = detectMarginLeakage(guardBreakdown, {
      job: guardJob,
      material: acrylic,
    });
    expect(guardAlerts.some((a) => a.id === 'thin-profit-margin')).toBe(true);
    expect(guardAlerts.some((a) => a.id === 'high-scrap-loss' && a.severity === 'high')).toBe(
      true
    );

    // Capped quote below production cost -> High severity negative margin alert
    const lossMakingJob: JobSpecInput = {
      ...guardJob,
      quotedPriceInr: roundCurrency(guardBreakdown.totalProductionCostInr * 0.9),
    };
    const lossBreakdown = calculatePricingBreakdown(lossMakingJob, acrylic);
    const lossAlerts = detectMarginLeakage(lossBreakdown, {
      job: lossMakingJob,
      material: acrylic,
    });
    expect(lossBreakdown.netProfitMarginPct).toBeLessThan(0);
    expect(lossAlerts[0]?.severity).toBe('high');
    expect(
      lossAlerts.some((a) => a.id === 'negative-profit-margin' && a.severity === 'high')
    ).toBe(true);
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
