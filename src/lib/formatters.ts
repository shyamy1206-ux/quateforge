import type { PricingBreakdown } from './pricingEngine';
import type { JobSpecInput } from './validators';

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatInrCompact(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function buildClientQuoteSummary(
  job: JobSpecInput,
  breakdown: PricingBreakdown
): string {
  const urgencyLabel =
    breakdown.urgency.charAt(0).toUpperCase() + breakdown.urgency.slice(1);
  const processLine = job.processType ? `Process: ${job.processType}\n` : '';
  const unitQuote =
    breakdown.activeQuotePriceInr / breakdown.quantity;

  return [
    `QUOTEFORGE — WORKSHOP QUOTATION SUMMARY`,
    `========================================`,
    `Job: ${breakdown.jobName}`,
    `Material: ${breakdown.materialName}`,
    `${processLine}Quantity: ${breakdown.quantity} units (${job.unitWeightKg} kg/unit)`,
    `Turnaround Tier: ${urgencyLabel}`,
    ``,
    `QUOTED PRICING`,
    `--------------`,
    `Recommended Quote Price: ${formatInr(breakdown.recommendedQuotePriceInr)} (${formatInr(
      breakdown.recommendedUnitQuotePriceInr
    )} / unit)`,
    ...(breakdown.isUsingCustomQuotePrice
      ? [
          `Active Quoted Price:      ${formatInr(breakdown.activeQuotePriceInr)} (${formatInr(
            unitQuote
          )} / unit)`,
        ]
      : []),
    `Minimum Walk-Away Floor: ${formatInr(breakdown.minimumWalkAwayFloorPriceInr)}`,
    `Unit Production Cost:    ${formatInr(breakdown.unitCostInr)}`,
    `Projected Net Margin:    ${breakdown.netProfitMarginPct.toFixed(2)}%`,
    ``,
    `COST BREAKDOWN`,
    `--------------`,
    `Material Cost:           ${formatInr(breakdown.materialCostInr)}`,
    `Scrap Loss (${breakdown.effectiveScrapRatePct}%):      ${formatInr(breakdown.scrapLossCostInr)}`,
    `Machine Setup:           ${formatInr(breakdown.setupCostTotalInr)} (${formatInr(
      breakdown.setupCostPerUnitInr
    )} / unit)`,
    `Labor & Machine Run:     ${formatInr(breakdown.laborAndMachineRunCostInr)} (${breakdown.totalMachineHours} hrs)`,
    `Rush/Express Surcharge:  ${formatInr(breakdown.rushSurchargeInr)}`,
    `Total Production Cost:   ${formatInr(breakdown.totalProductionCostInr)}`,
  ].join('\n');
}
