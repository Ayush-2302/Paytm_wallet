import { allocateByLargestRemainder, sumPockets } from "../money";
import type { ForecastOutput, PocketsMap } from "../types";

export interface AllocationRecommendationPlan {
  recommendedPockets: PocketsMap;
  baselineStaticPockets: PocketsMap;
  triggerReason: string;
}

const DEFAULT_STATIC_RATIOS: Record<keyof PocketsMap, number> = {
  fuel: 0.15,
  maintenance: 0.1,
  bills: 0.25,
  emergency: 0.15,
  free: 0.35,
};

/**
 * Deterministic Constrained Allocation Engine.
 * NEVER delegates arithmetic or balance modification to an LLM.
 * Guarantees:
 *   1. All pocket amounts are non-negative integers in paise.
 *   2. sum(recommendedPockets) === currentTotalBalancePaise exactly.
 */
export function computeConstrainedAllocation(params: {
  currentTotalBalancePaise: number;
  forecast: ForecastOutput;
  aiEnabled: boolean;
  staticRatios?: Partial<Record<keyof PocketsMap, number>>;
  recentMaintenancePaise?: number;
  scenarioHint?: string;
}): AllocationRecommendationPlan {
  const {
    currentTotalBalancePaise,
    forecast,
    aiEnabled,
    staticRatios,
    recentMaintenancePaise = 0,
    scenarioHint,
  } = params;

  const ratios = { ...DEFAULT_STATIC_RATIOS, ...staticRatios };
  const baselineStaticPockets = allocateByLargestRemainder(
    currentTotalBalancePaise,
    ratios
  );

  if (!aiEnabled) {
    return {
      recommendedPockets: baselineStaticPockets,
      baselineStaticPockets,
      triggerReason:
        "AI Disabled Baseline: Static fixed-percentage pocket allocation applied for comparison.",
    };
  }

  if (currentTotalBalancePaise === 0) {
    const empty: PocketsMap = {
      fuel: 0,
      maintenance: 0,
      bills: 0,
      emergency: 0,
      free: 0,
    };
    return {
      recommendedPockets: empty,
      baselineStaticPockets: empty,
      triggerReason: "Zero wallet balance — no funds available to allocate.",
    };
  }

  // Extract scheduled bills inside the next 14 days from the forecast
  const scheduledBillsNext14d = forecast.dailyForecast.reduce(
    (sum, d) => sum + (d.scheduledObligationLabel ? d.predictedExpensePaise : 0),
    0
  );

  // Estimate 7-day operational fuel need (~₹240/day * 5 active shift days = ₹1,200)
  const dailyRoutineAvg = Math.round(
    forecast.dailyForecast.reduce(
      (sum, d) => sum + (d.scheduledObligationLabel ? 0 : d.predictedExpensePaise),
      0
    ) / Math.max(1, forecast.dailyForecast.length)
  );
  const fuelNeed7d = Math.min(
    Math.round(currentTotalBalancePaise * 0.22),
    Math.max(50_000, Math.round(dailyRoutineAvg * 3.5))
  );

  // Dynamic weights shaped by shortage risk & recent expense shock
  const isShortage = forecast.shortageRisk !== "NONE";
  const isHighShortage = forecast.shortageRisk === "HIGH";

  // Target bill coverage: prioritize scheduled obligations (Rent/Electricity)
  const billTarget = Math.min(
    Math.round(currentTotalBalancePaise * (isHighShortage ? 0.56 : isShortage ? 0.48 : 0.36)),
    Math.max(Math.round(currentTotalBalancePaise * 0.24), Math.round(scheduledBillsNext14d * 0.85))
  );

  // Maintenance reserve: boosted if recent repair spike depleted it or mileage is high
  const maintWeight = recentMaintenancePaise > 40_000 ? 0.13 : 0.09;
  const maintenanceTarget = Math.round(currentTotalBalancePaise * maintWeight);

  // Emergency reserve: boosted under income drop or shortage risk
  const emergencyWeight = isHighShortage
    ? 0.19
    : isShortage || forecast.incomeDeltaPct < -12
      ? 0.18
      : 0.16;
  const emergencyTarget = Math.round(currentTotalBalancePaise * emergencyWeight);

  // Liquidity floor for Free-to-Spend so worker retains daily cash for meals/groceries
  const minFreeFloor = Math.min(
    Math.round(currentTotalBalancePaise * 0.14),
    currentTotalBalancePaise >= 150_000 ? 50_000 : Math.round(currentTotalBalancePaise * 0.2)
  );

  // Remaining balance goes to Free-to-Spend, or if targets exceed total, scale constrained non-free pockets
  const essentialSum =
    billTarget + fuelNeed7d + maintenanceTarget + emergencyTarget;
  const maxEssentialBudget = Math.max(0, currentTotalBalancePaise - minFreeFloor);

  let recommendedPockets: PocketsMap;
  if (essentialSum <= maxEssentialBudget) {
    recommendedPockets = {
      fuel: fuelNeed7d,
      maintenance: maintenanceTarget,
      bills: billTarget,
      emergency: emergencyTarget,
      free: currentTotalBalancePaise - essentialSum,
    };
  } else {
    const scaled = allocateByLargestRemainder(maxEssentialBudget, {
      fuel: fuelNeed7d,
      maintenance: maintenanceTarget,
      bills: billTarget,
      emergency: emergencyTarget,
      free: 0,
    });
    recommendedPockets = {
      ...scaled,
      free: currentTotalBalancePaise - sumPockets(scaled),
    };
  }

  // Final safety invariant check
  if (sumPockets(recommendedPockets) !== currentTotalBalancePaise) {
    throw new Error("Allocation invariant violated: sum does not equal total balance");
  }

  let triggerReason =
    "Routine cash-flow optimization aligned with 14-day earnings and bill schedule.";
  if (scenarioHint) {
    triggerReason = scenarioHint;
  } else if (isHighShortage) {
    triggerReason = `Cash shortage of ₹${(forecast.shortageAmountPaise / 100).toFixed(0)} projected by ${forecast.shortageDate}; prioritizing Upcoming Bills & Emergency Buffer.`;
  } else if (isShortage) {
    triggerReason = `Moderate buffer dip projected by ${forecast.shortageDate}; tightening Free-to-Spend to protect obligations.`;
  } else if (recentMaintenancePaise > 40_000) {
    triggerReason =
      "Recent bike maintenance expense detected; rebuilding Maintenance & Fuel operational reserves.";
  }

  return {
    recommendedPockets,
    baselineStaticPockets,
    triggerReason,
  };
}
