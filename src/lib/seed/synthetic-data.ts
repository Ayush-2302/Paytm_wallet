import { connectDB } from "../db/connect";
import { computeConstrainedAllocation } from "../ai/allocation-engine";
import { runCashFlowForecast } from "../ai/forecasting";
import {
  buildDeterministicBilingualExplanation,
  generateBilingualAllocationExplanation,
} from "../ai/gemini";
import { allocateByLargestRemainder, POCKET_KEYS, toPaise } from "../money";
import type { PocketsMap, TransactionCategory } from "../types";
import { WorkerProfile } from "@/models/WorkerProfile";
import { WalletAccount } from "@/models/WalletAccount";
import { LedgerEntry } from "@/models/LedgerEntry";
import { ForecastSnapshot } from "@/models/ForecastSnapshot";
import { AllocationRecommendation } from "@/models/AllocationRecommendation";
import { AuditLog } from "@/models/AuditLog";
import { PlatformBatch } from "@/models/PlatformBatch";
import { DemoState } from "@/models/DemoState";

export const PRIMARY_WORKER_ID = "worker-rakesh-01";

export const FLEET_WORKERS = [
  {
    workerId: PRIMARY_WORKER_ID,
    name: "Rakesh Kumar",
    phoneMasked: "+91 98***-**412",
    city: "Gurugram, Haryana",
    vehicleType: "Hero Splendor Plus (2W)",
    platforms: ["Zomato", "Blinkit", "Rapido"],
  },
  {
    workerId: "worker-amit-02",
    name: "Amit Sharma",
    phoneMasked: "+91 97***-**809",
    city: "Gurugram, Haryana",
    vehicleType: "Honda Shine (2W)",
    platforms: ["Zomato", "Swiggy"],
  },
  {
    workerId: "worker-suresh-03",
    name: "Suresh Yadav",
    phoneMasked: "+91 99***-**231",
    city: "Noida, UP",
    vehicleType: "Bajaj Platina (2W)",
    platforms: ["Blinkit", "Zomato"],
  },
  {
    workerId: "worker-deepak-04",
    name: "Deepak Verma",
    phoneMasked: "+91 96***-**674",
    city: "Gurugram, Haryana",
    vehicleType: "TVS Jupiter (2W)",
    platforms: ["Swiggy", "Rapido"],
  },
];

/**
 * Deterministic PRNG (Mulberry32) so 95-day synthetic data is reproducible.
 */
function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface RawSeedTx {
  entryId: string;
  workerId: string;
  idempotencyKey: string;
  type: "PAYOUT_CREDIT" | "MERCHANT_DEBIT";
  direction: "CREDIT" | "DEBIT";
  amountPaise: number;
  pocket: keyof PocketsMap | "multi";
  pocketDeltas: PocketsMap;
  balanceAfterPaise: number;
  description: string;
  rawDescription: string;
  merchantName: string;
  platformName: string;
  category: TransactionCategory;
  classificationSource: "SYSTEM" | "DETERMINISTIC_FALLBACK";
  classificationConfidence: number;
  isSynthetic: boolean;
  occurredAt: Date;
}

/**
 * Generates 95 days of clearly labelled synthetic earnings & expense history
 * ending at `anchorDate` (default 2026-12-18) with exact integer-paise conservation.
 */
export function buildSynthetic95DayHistory(
  workerId = PRIMARY_WORKER_ID,
  anchorDate = new Date("2026-12-18T12:00:00.000Z"),
  lowDemand = false
): {
  entries: RawSeedTx[];
  endingBalancePaise: number;
  endingPockets: PocketsMap;
} {
  const rng = createRng(20261219);
  const totalDays = 95;
  const startDate = new Date(
    Date.UTC(
      anchorDate.getUTCFullYear(),
      anchorDate.getUTCMonth(),
      anchorDate.getUTCDate()
    )
  );
  startDate.setUTCDate(startDate.getUTCDate() - (totalDays - 1));

  const entries: RawSeedTx[] = [];
  let runningBalance = 0;
  let seq = 1;

  // Opening seed carry-forward credit on Day 0 so early bills never bounce
  const openingPaise = toPaise(4800);
  runningBalance += openingPaise;
  entries.push({
    entryId: `syn_led_${seq++}`,
    workerId,
    idempotencyKey: `syn_open_${workerId}_day0`,
    type: "PAYOUT_CREDIT",
    direction: "CREDIT",
    amountPaise: openingPaise,
    pocket: "free",
    pocketDeltas: { fuel: 0, maintenance: 0, bills: 0, emergency: 0, free: openingPaise },
    balanceAfterPaise: runningBalance,
    description: "Opening Wallet Balance (Synthetic Baseline)",
    rawDescription: "SYNTHETIC OPENING CARRYOVER BALANCE",
    merchantName: "",
    platformName: "Zomato",
    category: "PLATFORM_PAYOUT",
    classificationSource: "SYSTEM",
    classificationConfidence: 1,
    isSynthetic: true,
    occurredAt: new Date(startDate.getTime() + 8 * 3600 * 1000),
  });

  const dowMultipliers = [1.24, 0.92, 0.85, 0.88, 0.97, 1.15, 1.28]; // Sun..Sat

  for (let d = 0; d < totalDays; d++) {
    const day = new Date(startDate.getTime());
    day.setUTCDate(day.getUTCDate() + d);
    const dow = day.getUTCDay();
    const dom = day.getUTCDate();

    // Daily gig earnings credited via Zomato / Blinkit / Rapido
    const baseDailyRupees = 860 * dowMultipliers[dow] + (rng() - 0.45) * 190;
    const isRainDip = d === 41 || d === 68;
    const dailyRupees = Math.round(
      Math.max(420, isRainDip ? baseDailyRupees * 0.55 : baseDailyRupees)
    );
    const dailyIncomePaise = Math.round(toPaise(dailyRupees) * (lowDemand && d >= totalDays - 7 ? 0.35 : 1));

    const platform =
      dow === 0 || dow === 6
        ? "Zomato"
        : d % 3 === 0
          ? "Blinkit"
          : d % 5 === 0
            ? "Rapido"
            : "Zomato";

    runningBalance += dailyIncomePaise;
    entries.push({
      entryId: `syn_led_${seq++}`,
      workerId,
      idempotencyKey: `syn_inc_${workerId}_d${d}`,
      type: "PAYOUT_CREDIT",
      direction: "CREDIT",
      amountPaise: dailyIncomePaise,
      pocket: "free",
      pocketDeltas: {
        fuel: 0,
        maintenance: 0,
        bills: 0,
        emergency: 0,
        free: dailyIncomePaise,
      },
      balanceAfterPaise: runningBalance,
      description: `${platform} Daily Settlement (Synthetic)`,
      rawDescription: `${platform.toUpperCase()} PAYOUT SETTLEMENT SHIFT D${d}`,
      merchantName: "",
      platformName: platform,
      category: "PLATFORM_PAYOUT",
      classificationSource: "SYSTEM",
      classificationConfidence: 1,
      isSynthetic: true,
      occurredAt: new Date(day.getTime() + 19 * 3600 * 1000),
    });

    const pushDebit = (
      rupees: number,
      pocket: "fuel" | "maintenance" | "bills" | "emergency" | "free",
      category: TransactionCategory,
      merchantName: string,
      rawDescription: string,
      hourOffset: number
    ) => {
      const amt = toPaise(rupees);
      if (runningBalance - amt < toPaise(400)) return; // keep positive ledger in synthetic history
      runningBalance -= amt;
      const deltas: PocketsMap = {
        fuel: 0,
        maintenance: 0,
        bills: 0,
        emergency: 0,
        free: 0,
      };
      deltas[pocket] = -amt;
      entries.push({
        entryId: `syn_led_${seq++}`,
        workerId,
        idempotencyKey: `syn_deb_${workerId}_d${d}_${seq}`,
        type: "MERCHANT_DEBIT",
        direction: "DEBIT",
        amountPaise: amt,
        pocket,
        pocketDeltas: deltas,
        balanceAfterPaise: runningBalance,
        description: `${merchantName} (Synthetic)`,
        rawDescription,
        merchantName,
        platformName: "",
        category,
        classificationSource: "DETERMINISTIC_FALLBACK",
        classificationConfidence: 0.92,
        isSynthetic: true,
        occurredAt: new Date(day.getTime() + hourOffset * 3600 * 1000),
      });
    };

    // Fuel every 2nd day (~₹240–₹300)
    if (d % 2 === 0) {
      const fuelRupees = Math.round(230 + rng() * 70);
      pushDebit(
        fuelRupees,
        "fuel",
        "FUEL",
        d % 4 === 0 ? "HPCL Sec 29 Fuel Station" : "IndianOil Gurugram Pump",
        "UPI HPCL PETROL PUMP SEC 29 GGN",
        10
      );
    }

    // Daily tea/meals (~₹150–₹210)
    const mealRupees = Math.round(145 + rng() * 65);
    pushDebit(
      mealRupees,
      "free",
      "FOOD_SNACK",
      "Shyam Ji Tiffin & Chai",
      "UPI SHYAM TIFFIN CENTRE GURUGRAM",
      14
    );

    // Household kirana every 4 days (~₹340–₹480)
    if (d % 4 === 1) {
      const kiranaRupees = Math.round(330 + rng() * 140);
      pushDebit(
        kiranaRupees,
        "free",
        "GROCERY_HOUSEHOLD",
        "Aggarwal Kirana Store",
        "UPI AGGARWAL KIRANA RATION MILK",
        20
      );
    }

    // Bike servicing every 26 days (~₹850–₹1,250)
    if (d === 18 || d === 44 || d === 71) {
      const maintRupees = d === 44 ? 1240 : 880;
      pushDebit(
        maintRupees,
        "maintenance",
        "MAINTENANCE",
        "Ramu Hero Bike Garage",
        "UPI RAMU AUTO GARAGE ENGINE OIL BRAKE PAD",
        16
      );
    }

    // Recurring Family Support Transfer on 3rd of month (₹6,500)
    if (dom === 3) {
      pushDebit(
        6500,
        "bills",
        "UTILITY_BILL",
        "Home Family Support Transfer",
        "UPI HOME FAMILY TRANSFER",
        10
      );
    }

    // Recurring Room Rent on 23rd of month (₹4,500)
    if (dom === 23) {
      pushDebit(
        4500,
        "bills",
        "UTILITY_BILL",
        "Sukhbir Room Rent (Sector 14)",
        "UPI ROOM RENT KIRAYA SECTOR 14",
        9
      );
    }

    // Recurring Two-Wheeler EMI on 25th of month (₹2,200)
    if (dom === 25) {
      pushDebit(
        2200,
        "bills",
        "UTILITY_BILL",
        "Hero Bike Monthly EMI",
        "NACH BIKE EMI INSTALLMENT",
        10
      );
    }

    // Recurring Electricity Bill on 28th of month (₹1,150)
    if (dom === 28) {
      pushDebit(
        1150,
        "bills",
        "UTILITY_BILL",
        "DHBVN Electricity Bill",
        "BBPS DHBVN BIJLI ELECTRICITY BILL",
        11
      );
    }

    // Mobile Recharge on 12th of month (₹299)
    if (dom === 12) {
      pushDebit(
        299,
        "bills",
        "UTILITY_BILL",
        "Jio Prepaid 28-Day Pack",
        "RECHARGE JIO MOBILE DATA PACK 299",
        12
      );
    }
  }

  // Distribute ending balance realistically across the 5 pockets
  const endingPockets = allocateByLargestRemainder(runningBalance, {
    fuel: 0.14,
    maintenance: 0.12,
    bills: 0.34,
    emergency: 0.18,
    free: 0.22,
  });

  // Fund each synthetic expense from the earliest available credits, then
  // distribute the unspent remainder. Every chronological prefix must balance.
  entries.sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
  const credits = entries.filter(e => e.direction === "CREDIT");
  for (const credit of credits) credit.pocketDeltas.free = 0;
  let index = 0;
  let available = credits[0].amountPaise;
  function fund(key: keyof PocketsMap, amount: number) {
    while (amount > 0) {
      if (available === 0) available = credits[++index].amountPaise;
      const used = Math.min(available, amount);
      credits[index].pocketDeltas[key] += used;
      available -= used;
      amount -= used;
    }
  }
  let balance = 0;
  for (const entry of entries) {
    if (entry.direction === "DEBIT" && entry.pocket !== "multi") fund(entry.pocket, entry.amountPaise);
    balance += entry.direction === "CREDIT" ? entry.amountPaise : -entry.amountPaise;
    if (balance < 0) throw new Error("Synthetic history overdraft");
    entry.balanceAfterPaise = balance;
  }
  for (const key of POCKET_KEYS) fund(key, endingPockets[key]);
  for (const credit of credits) {
    const funded = POCKET_KEYS.filter(key => credit.pocketDeltas[key] > 0);
    credit.pocket = funded.length === 1 ? funded[0] : "multi";
  }
  return { entries, endingBalancePaise: runningBalance, endingPockets };
}

let activeSeedPromise: Promise<void> | null = null;

/**
 * Seeds MongoDB idempotently if empty, or performs a clean reset when `forceReset = true`.
 * Guarded by an in-process promise lock so concurrent requests never race.
 */
export async function ensureSeeded(
  forceReset = false,
  skipLlm = false,
  lowDemand = false
): Promise<void> {
  if (activeSeedPromise) {
    await activeSeedPromise;
    if (!forceReset) return;
  }

  activeSeedPromise = runEnsureSeeded(forceReset, skipLlm, lowDemand);
  try {
    await activeSeedPromise;
  } finally {
    activeSeedPromise = null;
  }
}

async function runEnsureSeeded(
  forceReset = false,
  skipLlm = false,
  lowDemand = false
): Promise<void> {
  await connectDB();

  const existing = await WorkerProfile.findOne({ workerId: PRIMARY_WORKER_ID }).lean();
  if (!forceReset && existing) return;
  const forecasting = existing?.consent?.forecasting ?? true;

  await Promise.all([
    WorkerProfile.deleteMany({}),
    WalletAccount.deleteMany({}),
    LedgerEntry.deleteMany({}),
    ForecastSnapshot.deleteMany({}),
    AllocationRecommendation.deleteMany({}),
    AuditLog.deleteMany({}),
    PlatformBatch.deleteMany({}),
    DemoState.deleteMany({}),
  ]);

  // Create primary & fleet worker profiles
  await WorkerProfile.insertMany(
    FLEET_WORKERS.map((w) => ({
      ...w,
      kycTier: "FULL_KYC_PPI_SIMULATED",
      aiEnabled: true,
      preferredLanguage: w.workerId === PRIMARY_WORKER_ID ? existing?.preferredLanguage ?? "en" : "en",
      consent: (w.workerId === PRIMARY_WORKER_ID && existing?.consent) || {
        forecasting: true,
        aiClassification: true,
        bfsiDiscovery: true,
        platformDataShare: true,
        updatedAt: new Date(),
      },
      staticAllocationRatios: {
        fuel: 0.15,
        maintenance: 0.1,
        bills: 0.25,
        emergency: 0.15,
        free: 0.35,
      },
    }))
  );

  // Seed 95-day synthetic history for primary worker Rakesh
  const { entries, endingBalancePaise, endingPockets } =
    buildSynthetic95DayHistory(PRIMARY_WORKER_ID, undefined, lowDemand);

  await LedgerEntry.insertMany(entries);

  await WalletAccount.create({
    workerId: PRIMARY_WORKER_ID,
    totalBalancePaise: endingBalancePaise,
    pockets: endingPockets,
    reconciliationVersion: 1,
    lastReconciledAt: new Date(),
  });

  // Seed peer fleet workers with balanced initial wallets & opening ledger entries
  for (const peer of FLEET_WORKERS.slice(1)) {
    const peerBal = toPaise(2400);
    const peerPockets = allocateByLargestRemainder(peerBal, {
      fuel: 0.15,
      maintenance: 0.1,
      bills: 0.25,
      emergency: 0.15,
      free: 0.35,
    });
    await WalletAccount.create({
      workerId: peer.workerId,
      totalBalancePaise: peerBal,
      pockets: peerPockets,
      reconciliationVersion: 1,
      lastReconciledAt: new Date(),
    });
    await LedgerEntry.create({
      entryId: `syn_open_${peer.workerId}`,
      workerId: peer.workerId,
      idempotencyKey: `syn_open_${peer.workerId}`,
      type: "PAYOUT_CREDIT",
      direction: "CREDIT",
      amountPaise: peerBal,
      pocket: "multi",
      pocketDeltas: peerPockets,
      balanceAfterPaise: peerBal,
      description: "Opening Fleet Balance (Synthetic)",
      rawDescription: "SYNTHETIC FLEET OPENING BALANCE",
      platformName: peer.platforms[0],
      category: "PLATFORM_PAYOUT",
      classificationSource: "SYSTEM",
      classificationConfidence: 1,
      isSynthetic: true,
      occurredAt: new Date("2026-12-10T10:00:00.000Z"),
    });
  }

  // Generate initial Forecast + Recommendation (live Gemini if key exists, else deterministic)
  const forecast = runCashFlowForecast({
    entries: entries.map((e) => ({
      direction: e.direction,
      amountPaise: e.amountPaise,
      category: e.category,
      description: e.description,
      occurredAt: e.occurredAt,
    })),
    currentBalancePaise: endingBalancePaise,
    aiEnabled: forecasting,
  });

  const forecastId = "fcst_seed_initial";
  await ForecastSnapshot.create({
    forecastId,
    workerId: PRIMARY_WORKER_ID,
    ...forecast,
    scenarioTag: "A",
  });

  const plan = computeConstrainedAllocation({
    currentTotalBalancePaise: endingBalancePaise,
    forecast,
    aiEnabled: forecasting,
    scenarioHint:
      "Scenario A Baseline: Healthy weekly settlements; reserving Room Rent (23 Dec) & Electricity (28 Dec) ahead of due dates.",
  });

  // During initial seed or internal scenario pre-reset, use deterministic fast explanation
  const explanation =
    forceReset && !skipLlm
      ? await generateBilingualAllocationExplanation({
        forecast,
        recommendedPockets: plan.recommendedPockets,
        triggerReason: plan.triggerReason,
        aiConsentGranted: forecasting,
        aiEnabled: true,
      })
    : {
        ...buildDeterministicBilingualExplanation({
          forecast,
          recommendedPockets: plan.recommendedPockets,
          triggerReason: plan.triggerReason,
        }),
        aiMode: "DEGRADED_FALLBACK" as const,
        degradedReason: "Initial preview uses a deterministic bilingual explanation.",
      };

  await AllocationRecommendation.create({
    recommendationId: "rec_seed_initial",
    workerId: PRIMARY_WORKER_ID,
    forecastId,
    status: "PENDING",
    triggerReason: plan.triggerReason,
    totalBalanceAtCreationPaise: endingBalancePaise,
    recommendedPockets: plan.recommendedPockets,
    baselineStaticPockets: plan.baselineStaticPockets,
    explanationEn: explanation.explanationEn,
    explanationHi: explanation.explanationHi,
    aiMode: explanation.aiMode,
    degradedReason: explanation.degradedReason,
  });

  await DemoState.create({
    workerId: PRIMARY_WORKER_ID,
    activeScenario: "A",
    scenarioLabel: "Scenario A: Normal Weekly Payout & Healthy Allocation",
  });

  await AuditLog.create({
    logId: `audit_seed_${Date.now()}`,
    workerId: PRIMARY_WORKER_ID,
    actor: "SYSTEM",
    action: "WALLET_RESET",
    summary:
      "Initialized 95-day synthetic gig worker history and reconciled wallet ledger.",
    details: {
      daysSeeded: 95,
      endingBalancePaise,
      isSynthetic: true,
    },
    aiDegraded: explanation.aiMode !== "GEMINI_LIVE",
  });
}
