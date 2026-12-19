import { describe, expect, it } from "vitest";
import {
  allocateByLargestRemainder,
  formatINR,
  sumPockets,
  toPaise,
} from "@/lib/money";
import { buildSynthetic95DayHistory } from "@/lib/seed/synthetic-data";
import { computePocketDeductionPlan } from "@/lib/ledger/ledger-service";
import { computeConstrainedAllocation } from "@/lib/ai/allocation-engine";
import { runCashFlowForecast } from "@/lib/ai/forecasting";

describe("Ledger Integrity & Integer Paise Conservation", () => {
  it("conserves exact paise in largest-remainder allocation even for prime totals", () => {
    const total = 100003; // ₹1,000.03
    const pockets = allocateByLargestRemainder(total, {
      fuel: 0.15,
      maintenance: 0.11,
      bills: 0.31,
      emergency: 0.18,
      free: 0.25,
    });
    expect(sumPockets(pockets)).toBe(total);
    for (const val of Object.values(pockets)) {
      expect(Number.isSafeInteger(val)).toBe(true);
      expect(val).toBeGreaterThanOrEqual(0);
    }
  });

  it("produces 95-day synthetic dataset where sum(credits)-sum(debits) === endingBalancePaise", () => {
    const { entries, endingBalancePaise, endingPockets } =
      buildSynthetic95DayHistory();

    expect(entries.length).toBeGreaterThan(200);
    expect(entries.every((e) => e.isSynthetic === true)).toBe(true);

    const credits = entries
      .filter((e) => e.direction === "CREDIT")
      .reduce((s, e) => s + e.amountPaise, 0);
    const debits = entries
      .filter((e) => e.direction === "DEBIT")
      .reduce((s, e) => s + e.amountPaise, 0);

    expect(credits - debits).toBe(endingBalancePaise);
    expect(sumPockets(endingPockets)).toBe(endingBalancePaise);
    expect(formatINR(toPaise(1250))).toBe("₹1,250");
  });

  it("computes spill-over pocket deductions without negative pocket balances", () => {
    const current = {
      fuel: toPaise(200),
      maintenance: toPaise(400),
      bills: toPaise(2000),
      emergency: toPaise(800),
      free: toPaise(1000),
    };
    const deltas = computePocketDeductionPlan(current, toPaise(500), "fuel");
    expect(deltas.fuel).toBe(-toPaise(200));
    expect(deltas.free).toBe(-toPaise(300));
    expect(
      Object.values(deltas).reduce((a, b) => a + b, 0)
    ).toBe(-toPaise(500));

    expect(() =>
      computePocketDeductionPlan(current, toPaise(9000), "free")
    ).toThrow(/Insufficient/);
  });

  it("deterministic allocation engine preserves total balance and differs from static baseline under risk", () => {
    const { entries, endingBalancePaise } = buildSynthetic95DayHistory();
    const forecast = runCashFlowForecast({
      entries,
      currentBalancePaise: Math.round(endingBalancePaise * 0.45),
      aiEnabled: true,
    });
    const plan = computeConstrainedAllocation({
      currentTotalBalancePaise: Math.round(endingBalancePaise * 0.45),
      forecast,
      aiEnabled: true,
    });
    expect(sumPockets(plan.recommendedPockets)).toBe(
      Math.round(endingBalancePaise * 0.45)
    );
    expect(sumPockets(plan.baselineStaticPockets)).toBe(
      Math.round(endingBalancePaise * 0.45)
    );
    // AI allocation prioritizes bills & emergency differently from static baseline
    expect(plan.recommendedPockets).not.toEqual(plan.baselineStaticPockets);
  });
});
