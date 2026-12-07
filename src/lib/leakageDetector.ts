import {
  calculateBatchUnitCost,
  roundCurrency,
  roundPct,
  URGENCY_MULTIPLIERS,
  type JobSpecInput,
  type MaterialSpec,
  type PricingBreakdown,
  type SensitivityOverrides,
} from './pricingEngine';

export type LeakageSeverity = 'high' | 'medium' | 'low';

export type LeakageCategory =
  | 'setup_amortization'
  | 'profit_margin'
  | 'scrap_loss'
  | 'rush_bottleneck'
  | 'sensitivity_erosion';

export interface BatchSavingsDetails {
  currentBatchQty: number;
  suggestedBatchQty: number;
  currentUnitCostInr: number;
  projectedUnitCostInr: number;
  unitCostSavingsInr: number;
  unitCostSavingsPct: number;
  setupShareOfUnitCostPct: number;
}

export interface LeakageAlert {
  id: string;
  category: LeakageCategory;
  severity: LeakageSeverity;
  title: string;
  message: string;
  recommendation: string;
  impactInr: number;
  metrics: Record<string, number | string>;
  batchSavings?: BatchSavingsDetails;
}

export interface LeakageContext {
  job?: JobSpecInput;
  material?: MaterialSpec;
  overrides?: SensitivityOverrides;
}

export interface LeakageSummary {
  totalAlerts: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  highestSeverity: LeakageSeverity | null;
  totalQuantifiedImpactInr: number;
}

const SEVERITY_RANK: Readonly<Record<LeakageSeverity, number>> = {
  high: 3,
  medium: 2,
  low: 1,
};

function formatInr(amount: number): string {
  return `INR ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function evaluateSetupRatioAlert(
  breakdown: PricingBreakdown,
  context?: LeakageContext
): LeakageAlert | null {
  const effectiveSetupPerUnitInr = roundCurrency(
    breakdown.setupCostPerUnitInr * breakdown.urgencyMultiplier
  );
  const setupShareOfUnitCostPct = roundPct(
    (effectiveSetupPerUnitInr / breakdown.unitCostInr) * 100
  );

  let severity: LeakageSeverity | null = null;
  if (setupShareOfUnitCostPct >= 20) {
    severity = 'high';
  } else if (setupShareOfUnitCostPct >= 10) {
    severity = 'medium';
  } else if (setupShareOfUnitCostPct >= 6 && breakdown.quantity < 15) {
    severity = 'low';
  }

  if (!severity) {
    return null;
  }

  const suggestedBatchQty = Math.max(breakdown.quantity * 2, 10);
  const projectedUnitCostInr =
    context?.job && context?.material
      ? calculateBatchUnitCost(
          context.job,
          context.material,
          suggestedBatchQty,
          context.overrides
        )
      : roundCurrency(
          breakdown.unitCostInr -
            effectiveSetupPerUnitInr +
            (breakdown.setupCostTotalInr * breakdown.urgencyMultiplier) / suggestedBatchQty
        );

  const unitCostSavingsInr = roundCurrency(breakdown.unitCostInr - projectedUnitCostInr);
  const unitCostSavingsPct = roundPct((unitCostSavingsInr / breakdown.unitCostInr) * 100);

  const batchSavings: BatchSavingsDetails = {
    currentBatchQty: breakdown.quantity,
    suggestedBatchQty,
    currentUnitCostInr: breakdown.unitCostInr,
    projectedUnitCostInr,
    unitCostSavingsInr,
    unitCostSavingsPct,
    setupShareOfUnitCostPct,
  };

  return {
    id: 'high-setup-to-unit-ratio',
    category: 'setup_amortization',
    severity,
    title: 'High Setup-to-Unit Cost Ratio',
    message: `Machine setup accounts for ${setupShareOfUnitCostPct}% (${formatInr(
      effectiveSetupPerUnitInr
    )}/unit) of the ${formatInr(breakdown.unitCostInr)} unit cost at batch size ${
      breakdown.quantity
    }.`,
    recommendation: `Increasing batch size from ${breakdown.quantity} to ${suggestedBatchQty} units cuts unit cost to ${formatInr(
      projectedUnitCostInr
    )}, saving ${formatInr(unitCostSavingsInr)} per unit (${unitCostSavingsPct}% reduction).`,
    impactInr: roundCurrency(effectiveSetupPerUnitInr * breakdown.quantity),
    metrics: {
      setupShareOfUnitCostPct,
      setupCostPerUnitInr: effectiveSetupPerUnitInr,
      suggestedBatchQty,
      projectedUnitCostInr,
      unitCostSavingsInr,
      unitCostSavingsPct,
    },
    batchSavings,
  };
}

function evaluateProfitMarginAlert(breakdown: PricingBreakdown): LeakageAlert | null {
  const {
    netProfitMarginPct,
    netProfitInr,
    activeQuotePriceInr,
    totalProductionCostInr,
    minimumWalkAwayFloorPriceInr,
    recommendedQuotePriceInr,
  } = breakdown;

  if (netProfitMarginPct < 0 || activeQuotePriceInr < totalProductionCostInr) {
    const lossInr = roundCurrency(totalProductionCostInr - activeQuotePriceInr);
    const shortfallToFloorInr = roundCurrency(minimumWalkAwayFloorPriceInr - activeQuotePriceInr);
    return {
      id: 'negative-profit-margin',
      category: 'profit_margin',
      severity: 'high',
      title: 'Negative Profit Margin (Below Cost)',
      message: `Active quote (${formatInr(
        activeQuotePriceInr
      )}) is ${formatInr(lossInr)} below total production cost (${formatInr(
        totalProductionCostInr
      )}), resulting in a ${netProfitMarginPct}% net margin.`,
      recommendation: `Raise quote by at least ${formatInr(
        shortfallToFloorInr
      )} to clear the 5% walk-away floor (${formatInr(
        minimumWalkAwayFloorPriceInr
      )}), or re-quote at ${formatInr(recommendedQuotePriceInr)}.`,
      impactInr: lossInr,
      metrics: {
        netProfitMarginPct,
        netProfitInr,
        activeQuotePriceInr,
        minimumWalkAwayFloorPriceInr,
        recommendedQuotePriceInr,
        shortfallToFloorInr,
      },
    };
  }

  if (activeQuotePriceInr < minimumWalkAwayFloorPriceInr) {
    const shortfallToFloorInr = roundCurrency(minimumWalkAwayFloorPriceInr - activeQuotePriceInr);
    return {
      id: 'below-walk-away-floor',
      category: 'profit_margin',
      severity: 'high',
      title: 'Quote Below Walk-Away Floor Price',
      message: `Net margin is only ${netProfitMarginPct}% (${formatInr(
        netProfitInr
      )}), placing the quote ${formatInr(shortfallToFloorInr)} below the 5% walk-away floor (${formatInr(
        minimumWalkAwayFloorPriceInr
      )}).`,
      recommendation: `Do not accept below ${formatInr(
        minimumWalkAwayFloorPriceInr
      )}; target ${formatInr(recommendedQuotePriceInr)} to protect shop overhead.`,
      impactInr: shortfallToFloorInr,
      metrics: {
        netProfitMarginPct,
        netProfitInr,
        activeQuotePriceInr,
        minimumWalkAwayFloorPriceInr,
        shortfallToFloorInr,
      },
    };
  }

  if (netProfitMarginPct < 12) {
    const gapToRecommendedInr = Math.max(
      0,
      roundCurrency(recommendedQuotePriceInr - activeQuotePriceInr)
    );
    return {
      id: 'thin-profit-margin',
      category: 'profit_margin',
      severity: 'medium',
      title: 'Thin Profit Margin Buffer',
      message: `Net profit margin is ${netProfitMarginPct}% (${formatInr(
        netProfitInr
      )}), leaving minimal cushion against raw material price swings or rework.`,
      recommendation:
        gapToRecommendedInr > 0
          ? `Increase quote toward ${formatInr(recommendedQuotePriceInr)} (+${formatInr(
              gapToRecommendedInr
            )}) or negotiate higher batch volume.`
          : `Raise target margin above 12% or reduce scrap/cycle time before locking this rate.`,
      impactInr:
        gapToRecommendedInr > 0
          ? gapToRecommendedInr
          : roundCurrency(totalProductionCostInr * 0.05),
      metrics: {
        netProfitMarginPct,
        netProfitInr,
        activeQuotePriceInr,
        minimumWalkAwayFloorPriceInr,
        recommendedQuotePriceInr,
      },
    };
  }

  if (netProfitMarginPct < 15) {
    return {
      id: 'tight-profit-margin',
      category: 'profit_margin',
      severity: 'low',
      title: 'Slightly Tight Workshop Margin',
      message: `Net profit margin of ${netProfitMarginPct}% (${formatInr(
        netProfitInr
      )}) is below the typical 15%+ benchmark for custom job work.`,
      recommendation: `Consider locking material pricing validity to 7 days so alloy cost increases do not erode margin.`,
      impactInr: roundCurrency(totalProductionCostInr * 0.03),
      metrics: {
        netProfitMarginPct,
        netProfitInr,
      },
    };
  }

  return null;
}

function evaluateSensitivityErosionAlert(breakdown: PricingBreakdown): LeakageAlert | null {
  if (breakdown.isUsingCustomQuotePrice) {
    return null;
  }

  const erosionPct = roundPct(breakdown.targetMarginPct - breakdown.marginAtBaselineQuotePct);
  if (erosionPct <= 2) {
    return null;
  }

  const severity: LeakageSeverity =
    breakdown.marginAtBaselineQuotePct < 5
      ? 'high'
      : breakdown.marginAtBaselineQuotePct < 12
        ? 'medium'
        : 'low';

  const erodedProfitInr = roundCurrency(
    breakdown.baselineQuotePriceInr - breakdown.totalProductionCostInr
  );
  const targetProfitAtBaselineInr = roundCurrency(
    breakdown.baselineQuotePriceInr * (breakdown.targetMarginPct / 100)
  );
  const profitLostInr = roundCurrency(targetProfitAtBaselineInr - erodedProfitInr);

  return {
    id: 'sensitivity-margin-erosion',
    category: 'sensitivity_erosion',
    severity,
    title: 'Cost Drift Erodes Unadjusted Quote',
    message: `If quoted at the baseline price (${formatInr(
      breakdown.baselineQuotePriceInr
    )}), material/scrap drift cuts realized net margin from ${
      breakdown.targetMarginPct
    }% down to ${breakdown.marginAtBaselineQuotePct}%.`,
    recommendation: `Re-quote at ${formatInr(
      breakdown.recommendedQuotePriceInr
    )} to preserve your ${breakdown.targetMarginPct}% target margin.`,
    impactInr: Math.max(0, profitLostInr),
    metrics: {
      baselineQuotePriceInr: breakdown.baselineQuotePriceInr,
      recommendedQuotePriceInr: breakdown.recommendedQuotePriceInr,
      marginAtBaselineQuotePct: breakdown.marginAtBaselineQuotePct,
      erosionPct,
    },
  };
}

function evaluateScrapLossAlert(breakdown: PricingBreakdown): LeakageAlert | null {
  const effectiveScrapCostInr = roundCurrency(
    breakdown.scrapLossCostInr * breakdown.urgencyMultiplier
  );
  const scrapShareOfBaseCostPct = roundPct(
    (breakdown.scrapLossCostInr / breakdown.baseProductionCostInr) * 100
  );
  const { effectiveScrapRatePct } = breakdown;

  const isTriggered =
    effectiveScrapRatePct >= 10 ||
    scrapShareOfBaseCostPct >= 6 ||
    (effectiveScrapRatePct >= 8 && effectiveScrapCostInr >= 1000);

  if (!isTriggered) {
    return null;
  }

  let severity: LeakageSeverity = 'low';
  if (effectiveScrapRatePct >= 15 || scrapShareOfBaseCostPct >= 10) {
    severity = 'high';
  } else if (
    effectiveScrapRatePct >= 11 ||
    scrapShareOfBaseCostPct >= 6 ||
    effectiveScrapCostInr >= 5000
  ) {
    severity = 'medium';
  }

  return {
    id: 'high-scrap-loss',
    category: 'scrap_loss',
    severity,
    title: 'High Material Scrap Loss',
    message: `Effective scrap rate of ${effectiveScrapRatePct}% on ${
      breakdown.materialName
    } adds ${formatInr(effectiveScrapCostInr)} (${scrapShareOfBaseCostPct}% of base production cost) in waste loss.`,
    recommendation: `Optimize sheet nesting / bar-end planning or factor recoverable swarf/offcut salvage credit to trim material waste.`,
    impactInr: effectiveScrapCostInr,
    metrics: {
      effectiveScrapRatePct,
      scrapLossCostInr: breakdown.scrapLossCostInr,
      effectiveScrapCostInr,
      scrapShareOfBaseCostPct,
    },
  };
}

function evaluateRushBottleneckAlert(breakdown: PricingBreakdown): LeakageAlert | null {
  if (breakdown.urgency === 'standard') {
    return null;
  }

  if (breakdown.urgency === 'rush') {
    const severity: LeakageSeverity =
      breakdown.rushSurchargeInr >= 2500 ||
      breakdown.totalMachineHours >= 4 ||
      breakdown.quantity <= 10
        ? 'high'
        : 'medium';

    const expressSurchargeInr = roundCurrency(
      breakdown.baseProductionCostInr * (URGENCY_MULTIPLIERS.express - 1)
    );
    const expressSavingsInr = roundCurrency(breakdown.rushSurchargeInr - expressSurchargeInr);

    return {
      id: 'rush-order-bottleneck',
      category: 'rush_bottleneck',
      severity,
      title: 'Rush-Order Schedule Bottleneck',
      message: `Rush priority (+35%) adds ${formatInr(
        breakdown.rushSurchargeInr
      )} and forces ${breakdown.totalMachineHours} machine hours ahead of scheduled shop jobs.`,
      recommendation: `Confirm non-negotiable deadline with the client; shifting to Express saves ${formatInr(
        expressSavingsInr
      )}, or Standard lead time removes the full ${formatInr(breakdown.rushSurchargeInr)} surcharge.`,
      impactInr: breakdown.rushSurchargeInr,
      metrics: {
        urgency: breakdown.urgency,
        rushSurchargeInr: breakdown.rushSurchargeInr,
        totalMachineHours: breakdown.totalMachineHours,
        expressSavingsInr,
      },
    };
  }

  const expressSeverity: LeakageSeverity =
    breakdown.totalMachineHours >= 12 || breakdown.rushSurchargeInr >= 4000 ? 'medium' : 'low';

  return {
    id: 'express-order-bottleneck',
    category: 'rush_bottleneck',
    severity: expressSeverity,
    title: 'Express Turnaround Capacity Load',
    message: `Express priority (+15%) reserves ${breakdown.totalMachineHours} machine hours on accelerated scheduling and adds ${formatInr(
      breakdown.rushSurchargeInr
    )} in expediting cost.`,
    recommendation: `Verify spindle/welding bay availability before committing; Standard lead time saves ${formatInr(
      breakdown.rushSurchargeInr
    )}.`,
    impactInr: breakdown.rushSurchargeInr,
    metrics: {
      urgency: breakdown.urgency,
      rushSurchargeInr: breakdown.rushSurchargeInr,
      totalMachineHours: breakdown.totalMachineHours,
    },
  };
}

/**
 * Inspects a calculated pricing breakdown and returns prioritized, context-aware
 * margin-leakage alerts sorted by severity (high -> medium -> low) and financial impact.
 */
export function detectMarginLeakage(
  breakdown: PricingBreakdown,
  context?: LeakageContext
): LeakageAlert[] {
  const candidates: Array<LeakageAlert | null> = [
    evaluateSetupRatioAlert(breakdown, context),
    evaluateProfitMarginAlert(breakdown),
    evaluateSensitivityErosionAlert(breakdown),
    evaluateScrapLossAlert(breakdown),
    evaluateRushBottleneckAlert(breakdown),
  ];

  return candidates
    .filter((alert): alert is LeakageAlert => alert !== null)
    .sort((a, b) => {
      const severityDiff = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
      if (severityDiff !== 0) {
        return severityDiff;
      }
      const impactDiff = b.impactInr - a.impactInr;
      if (impactDiff !== 0) {
        return impactDiff;
      }
      return a.id.localeCompare(b.id);
    });
}

/**
 * Summarizes alert counts and quantified leakage impact across detected alerts.
 */
export function summarizeLeakageAlerts(alerts: readonly LeakageAlert[]): LeakageSummary {
  let highCount = 0;
  let mediumCount = 0;
  let lowCount = 0;
  let totalQuantifiedImpactInr = 0;

  for (const alert of alerts) {
    if (alert.severity === 'high') highCount += 1;
    else if (alert.severity === 'medium') mediumCount += 1;
    else lowCount += 1;
    totalQuantifiedImpactInr += alert.impactInr;
  }

  const highestSeverity: LeakageSeverity | null =
    highCount > 0 ? 'high' : mediumCount > 0 ? 'medium' : lowCount > 0 ? 'low' : null;

  return {
    totalAlerts: alerts.length,
    highCount,
    mediumCount,
    lowCount,
    highestSeverity,
    totalQuantifiedImpactInr: roundCurrency(totalQuantifiedImpactInr),
  };
}
