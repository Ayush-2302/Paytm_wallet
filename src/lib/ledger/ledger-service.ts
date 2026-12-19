import crypto from "crypto";
import { connectDB } from "../db/connect";
import {
  assertNonNegativePaise,
  POCKET_KEYS,
  sumPockets,
} from "../money";
import type {
  ClassificationSource,
  PocketKey,
  PocketsMap,
  ReconciliationResult,
  TransactionCategory,
} from "../types";
import { runCashFlowForecast } from "../ai/forecasting";
import { computeConstrainedAllocation } from "../ai/allocation-engine";
import { generateBilingualAllocationExplanation } from "../ai/gemini";
import { WalletAccount } from "@/models/WalletAccount";
import { LedgerEntry } from "@/models/LedgerEntry";
import { WorkerProfile } from "@/models/WorkerProfile";
import { ForecastSnapshot } from "@/models/ForecastSnapshot";
import { AllocationRecommendation } from "@/models/AllocationRecommendation";
import { AuditLog } from "@/models/AuditLog";

// Standalone MongoDB demo: serialize service calls even outside HTTP handlers.
let ledgerTail = Promise.resolve();
function serializeWrite<P, R>(write: (params: P) => Promise<R>) {
  return (params: P) => {
    const result = ledgerTail.then(() => write(params));
    ledgerTail = result.then(() => {}, () => {});
    return result;
  };
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
}

export function categoryToPrimaryPocket(category: TransactionCategory): PocketKey {
  switch (category) {
    case "FUEL":
      return "fuel";
    case "MAINTENANCE":
      return "maintenance";
    case "UTILITY_BILL":
      return "bills";
    case "MEDICAL_EMERGENCY":
      return "emergency";
    default:
      return "free";
  }
}

export async function recordAuditLog(params: {
  workerId: string;
  actor: "WORKER" | "PLATFORM" | "SYSTEM" | "AI_ADVISORY";
  action:
    | "CONSENT_UPDATED"
    | "PAYOUT_WEBHOOK"
    | "BATCH_PAYOUT"
    | "MERCHANT_PAYMENT"
    | "ALLOCATION_RECOMMENDED"
    | "ALLOCATION_APPROVED"
    | "ALLOCATION_MODIFIED"
    | "ALLOCATION_REJECTED"
    | "SCENARIO_APPLIED"
    | "WALLET_RESET"
    | "RECONCILIATION_CHECK"
    | "AI_MODE_TOGGLED";
  summary: string;
  details?: Record<string, unknown>;
  aiDegraded?: boolean;
}) {
  await AuditLog.create({
    logId: newId("audit"),
    workerId: params.workerId,
    actor: params.actor,
    action: params.action,
    summary: params.summary,
    details: params.details ?? {},
    aiDegraded: params.aiDegraded ?? false,
  });
}

/**
 * Credits a platform payout into the worker's wallet atomically with idempotency.
 */
export const creditWalletPayout = serializeWrite(async (params: {
  workerId: string;
  platformName: string;
  amountPaise: number;
  idempotencyKey: string;
  description: string;
  type?: "PAYOUT_CREDIT" | "BATCH_PAYOUT_CREDIT";
  occurredAt?: Date;
}) => {
  await connectDB();
  const amount = assertNonNegativePaise(params.amountPaise, "payout amountPaise");
  if (amount === 0) {
    throw new Error("Payout amount must be greater than zero paise.");
  }

  // Idempotency check
  const existing = await LedgerEntry.findOne({
    idempotencyKey: params.idempotencyKey,
  }).lean();
  if (existing) {
    if (existing.isSynthetic || existing.workerId !== params.workerId ||
        existing.type !== (params.type ?? "PAYOUT_CREDIT") || existing.platformName !== params.platformName || existing.amountPaise !== amount || existing.description !== params.description) {
      throw new Error("Idempotency conflict. Use a new key for a different transaction.");
    }
    const wallet = await WalletAccount.findOne({
      workerId: params.workerId,
    }).lean();
    return { idempotentHit: true, ledgerEntry: existing, wallet };
  }

  // Credit incoming payout into Free-to-Spend initially until allocation runs
  const updatedWallet = await WalletAccount.findOneAndUpdate(
    { workerId: params.workerId },
    {
      $inc: {
        totalBalancePaise: amount,
        "pockets.free": amount,
        reconciliationVersion: 1,
      },
      $set: { lastReconciledAt: new Date() },
    },
    { returnDocument: "after" }
  );

  if (!updatedWallet) {
    throw new Error(`Wallet not found for workerId=${params.workerId}`);
  }

  const entry = await LedgerEntry.create({
    entryId: newId("led"),
    workerId: params.workerId,
    idempotencyKey: params.idempotencyKey,
    type: params.type ?? "PAYOUT_CREDIT",
    direction: "CREDIT",
    amountPaise: amount,
    pocket: "free",
    pocketDeltas: {
      fuel: 0,
      maintenance: 0,
      bills: 0,
      emergency: 0,
      free: amount,
    },
    balanceAfterPaise: updatedWallet.totalBalancePaise,
    description: params.description,
    rawDescription: `${params.platformName.toUpperCase()} PAYOUT: ${params.description}`,
    platformName: params.platformName,
    category: "PLATFORM_PAYOUT",
    classificationSource: "SYSTEM",
    classificationConfidence: 1,
    isSynthetic: false,
    occurredAt: params.occurredAt ?? new Date(),
  });

  await recordAuditLog({
    workerId: params.workerId,
    actor: "PLATFORM",
    action:
      params.type === "BATCH_PAYOUT_CREDIT" ? "BATCH_PAYOUT" : "PAYOUT_WEBHOOK",
    summary: `Credited ${params.platformName} payout (${amount} paise) via idempotency key ${params.idempotencyKey}`,
    details: {
      entryId: entry.entryId,
      platformName: params.platformName,
      amountPaise: amount,
      idempotencyKey: params.idempotencyKey,
    },
  });

  return { idempotentHit: false, ledgerEntry: entry.toObject(), wallet: updatedWallet.toObject() };
});

/**
 * Computes exact non-negative pocket deduction plan starting from primaryPocket,
 * spilling over to `free`, then remaining pockets if needed, conserving total amount.
 */
export function computePocketDeductionPlan(
  currentPockets: PocketsMap,
  amountPaise: number,
  primaryPocket: PocketKey
): PocketsMap {
  assertNonNegativePaise(amountPaise, "debit amountPaise");
  const total = sumPockets(currentPockets);
  if (total < amountPaise) {
    throw new Error(
      `Insufficient total wallet balance: available ${total} paise, required ${amountPaise} paise`
    );
  }

  const order: PocketKey[] = [
    primaryPocket,
    ...(primaryPocket !== "free" ? (["free"] as PocketKey[]) : []),
    ...POCKET_KEYS.filter((k) => k !== primaryPocket && k !== "free"),
  ];

  const deltas: PocketsMap = {
    fuel: 0,
    maintenance: 0,
    bills: 0,
    emergency: 0,
    free: 0,
  };

  let remaining = amountPaise;
  for (const key of order) {
    if (remaining === 0) break;
    const avail = currentPockets[key];
    if (avail > 0) {
      const take = Math.min(avail, remaining);
      deltas[key] = -take;
      remaining -= take;
    }
  }

  if (remaining !== 0) {
    throw new Error("Failed to compute balanced pocket deduction plan");
  }

  return deltas;
}

export async function findMerchantReplay(params: {
  workerId: string;
  merchantName: string;
  rawDescription: string;
  amountPaise: number;
  idempotencyKey: string;
  preferredPocket?: PocketKey;
}) {
  const existing = await LedgerEntry.findOne({
    idempotencyKey: params.idempotencyKey,
  }).lean();
  if (existing) {
    if (existing.isSynthetic || existing.workerId !== params.workerId ||
        existing.type !== "MERCHANT_DEBIT" || existing.amountPaise !== params.amountPaise ||
        existing.merchantName !== params.merchantName || existing.rawDescription !== params.rawDescription ||
        existing.preferredPocket !== params.preferredPocket) {
      throw new Error("Idempotency conflict. Use a new key for a different transaction.");
    }
    const wallet = await WalletAccount.findOne({
      workerId: params.workerId,
    }).lean();
    return { idempotentHit: true, ledgerEntry: existing, wallet };
  }

  return null;
}

/**
 * Debits a simulated merchant payment atomically with idempotency protection.
 */
export const debitMerchantPayment = serializeWrite(async (params: {
  workerId: string;
  merchantName: string;
  rawDescription: string;
  amountPaise: number;
  idempotencyKey: string;
  category: TransactionCategory;
  classificationSource: ClassificationSource;
  classificationConfidence: number;
  preferredPocket?: PocketKey;
  aiDegraded?: boolean;
}) => {
  await connectDB();
  const amount = assertNonNegativePaise(params.amountPaise, "debit amountPaise");
  if (amount === 0) {
    throw new Error("Merchant payment must be greater than zero paise.");
  }

  const replay = await findMerchantReplay(params);
  if (replay) return replay;

  const walletDoc = await WalletAccount.findOne({
    workerId: params.workerId,
  }).lean();
  if (!walletDoc) {
    throw new Error(`Wallet not found for workerId=${params.workerId}`);
  }

  const primaryPocket =
    params.preferredPocket ?? categoryToPrimaryPocket(params.category);
  const currentPockets = walletDoc.pockets as PocketsMap;
  const deltas = computePocketDeductionPlan(currentPockets, amount, primaryPocket);

  // Atomic conditional update ensuring total and every pocket remain >= 0
  const updatedWallet = await WalletAccount.findOneAndUpdate(
    {
      workerId: params.workerId,
      totalBalancePaise: { $gte: amount },
      "pockets.fuel": { $gte: Math.abs(Math.min(0, deltas.fuel)) },
      "pockets.maintenance": { $gte: Math.abs(Math.min(0, deltas.maintenance)) },
      "pockets.bills": { $gte: Math.abs(Math.min(0, deltas.bills)) },
      "pockets.emergency": { $gte: Math.abs(Math.min(0, deltas.emergency)) },
      "pockets.free": { $gte: Math.abs(Math.min(0, deltas.free)) },
    },
    {
      $inc: {
        totalBalancePaise: -amount,
        "pockets.fuel": deltas.fuel,
        "pockets.maintenance": deltas.maintenance,
        "pockets.bills": deltas.bills,
        "pockets.emergency": deltas.emergency,
        "pockets.free": deltas.free,
        reconciliationVersion: 1,
      },
      $set: { lastReconciledAt: new Date() },
    },
    { returnDocument: "after" }
  );

  if (!updatedWallet) {
    throw new Error("Concurrent balance conflict or insufficient pocket balance.");
  }

  const usedMultiple =
    POCKET_KEYS.filter((k) => deltas[k] < 0).length > 1;

  const entry = await LedgerEntry.create({
    entryId: newId("led"),
    workerId: params.workerId,
    idempotencyKey: params.idempotencyKey,
    type: "MERCHANT_DEBIT",
    direction: "DEBIT",
    amountPaise: amount,
    pocket: usedMultiple ? "multi" : POCKET_KEYS.find(k => deltas[k] < 0),
    preferredPocket: params.preferredPocket,
    pocketDeltas: deltas,
    balanceAfterPaise: updatedWallet.totalBalancePaise,
    description: `${params.merchantName} (${params.category.replace(/_/g, " ")})`,
    rawDescription: params.rawDescription,
    merchantName: params.merchantName,
    category: params.category,
    classificationSource: params.classificationSource,
    classificationConfidence: params.classificationConfidence,
    isSynthetic: false,
    occurredAt: new Date(),
  });

  await recordAuditLog({
    workerId: params.workerId,
    actor: "WORKER",
    action: "MERCHANT_PAYMENT",
    summary: `Paid ${params.merchantName} (${amount} paise) classified as ${params.category}`,
    details: {
      entryId: entry.entryId,
      amountPaise: amount,
      category: params.category,
      classificationSource: params.classificationSource,
      pocketDeltas: deltas,
    },
    aiDegraded: params.aiDegraded ?? false,
  });

  return {
    idempotentHit: false,
    ledgerEntry: entry.toObject(),
    wallet: updatedWallet.toObject(),
  };
});

/**
 * Applies a worker-approved or worker-modified pocket allocation strictly
 * preserving totalBalancePaise across all 5 virtual pockets.
 */
export const applyPocketAllocation = serializeWrite(async (params: {
  workerId: string;
  targetPockets: PocketsMap;
  idempotencyKey: string;
  reason: string;
}) => {
  await connectDB();
  const targetSum = sumPockets(params.targetPockets);

  const existing = await LedgerEntry.findOne({
    idempotencyKey: params.idempotencyKey,
  }).lean();
  if (existing) {
    if (existing.isSynthetic || existing.workerId !== params.workerId ||
        existing.type !== "POCKET_REALLOCATION" || existing.description !== params.reason) {
      throw new Error("Idempotency conflict. Use a new key for a different transaction.");
    }
    const wallet = await WalletAccount.findOne({
      workerId: params.workerId,
    }).lean();
    return { idempotentHit: true, wallet };
  }

  const walletDoc = await WalletAccount.findOne({
    workerId: params.workerId,
  }).lean();
  if (!walletDoc) {
    throw new Error(`Wallet not found for workerId=${params.workerId}`);
  }

  if (targetSum !== walletDoc.totalBalancePaise) {
    throw new Error(
      `Allocation sum (${targetSum} paise) must equal current total balance (${walletDoc.totalBalancePaise} paise).`
    );
  }

  const oldPockets = walletDoc.pockets as PocketsMap;
  const deltas: PocketsMap = {
    fuel: params.targetPockets.fuel - oldPockets.fuel,
    maintenance: params.targetPockets.maintenance - oldPockets.maintenance,
    bills: params.targetPockets.bills - oldPockets.bills,
    emergency: params.targetPockets.emergency - oldPockets.emergency,
    free: params.targetPockets.free - oldPockets.free,
  };

  const updatedWallet = await WalletAccount.findOneAndUpdate(
    {
      workerId: params.workerId,
      totalBalancePaise: targetSum,
    },
    {
      $set: {
        pockets: params.targetPockets,
        lastReconciledAt: new Date(),
      },
      $inc: { reconciliationVersion: 1 },
    },
    { returnDocument: "after" }
  );

  if (!updatedWallet) {
    throw new Error(
      "Wallet balance changed during allocation approval; please refresh recommendation."
    );
  }

  await LedgerEntry.create({
    entryId: newId("led"),
    workerId: params.workerId,
    idempotencyKey: params.idempotencyKey,
    type: "POCKET_REALLOCATION",
    direction: "INTERNAL",
    amountPaise: 0,
    pocket: "multi",
    pocketDeltas: deltas,
    balanceAfterPaise: updatedWallet.totalBalancePaise,
    description: params.reason,
    rawDescription: params.reason,
    category: "ALLOCATION_TRANSFER",
    classificationSource: "SYSTEM",
    classificationConfidence: 1,
    isSynthetic: false,
    occurredAt: new Date(),
  });

  return { idempotentHit: false, wallet: updatedWallet.toObject() };
});

/**
 * Runs a full double-check reconciliation between WalletAccount pockets,
 * WalletAccount totalBalancePaise, and the complete LedgerEntry history.
 */
export async function verifyWalletReconciliation(
  workerId: string,
  logAudit = false
): Promise<ReconciliationResult> {
  await connectDB();
  const wallet = await WalletAccount.findOne({ workerId }).lean();
  if (!wallet) {
    throw new Error(`Wallet not found for workerId=${workerId}`);
  }

  const pockets = wallet.pockets as PocketsMap;
  const negativePockets = POCKET_KEYS.filter((k) => pockets[k] < 0);
  const pocketsSumPaise =
    pockets.fuel +
    pockets.maintenance +
    pockets.bills +
    pockets.emergency +
    pockets.free;

  const entries = await LedgerEntry.find({ workerId })
    .select("direction amountPaise pocketDeltas")
    .lean();

  let totalCreditsPaise = 0;
  let totalDebitsPaise = 0;
  const replay = { fuel: 0, maintenance: 0, bills: 0, emergency: 0, free: 0 };
  for (const e of entries) {
    for (const key of POCKET_KEYS) replay[key] += e.pocketDeltas[key];
    if (e.direction === "CREDIT") totalCreditsPaise += e.amountPaise;
    else if (e.direction === "DEBIT") totalDebitsPaise += e.amountPaise;
  }

  const ledgerNetPaise = totalCreditsPaise - totalDebitsPaise;
  const discrepancyPaise = Math.max(
    ...POCKET_KEYS.map(key => Math.abs(replay[key] - pockets[key])),
    Math.abs(wallet.totalBalancePaise - pocketsSumPaise),
    Math.abs(wallet.totalBalancePaise - ledgerNetPaise)
  );
  const balanced =
    negativePockets.length === 0 && discrepancyPaise === 0 &&
    wallet.totalBalancePaise === pocketsSumPaise &&
    wallet.totalBalancePaise === ledgerNetPaise;

  if (logAudit) {
    await recordAuditLog({
      workerId,
      actor: "SYSTEM",
      action: "RECONCILIATION_CHECK",
      summary: balanced
        ? `Ledger reconciled cleanly (${wallet.totalBalancePaise} paise)`
        : `Reconciliation discrepancy detected (${discrepancyPaise} paise)`,
      details: {
        walletTotalPaise: wallet.totalBalancePaise,
        pocketsSumPaise,
        ledgerNetPaise,
        discrepancyPaise,
      },
    });
  }

  return {
    balanced,
    walletTotalPaise: wallet.totalBalancePaise,
    pocketsSumPaise,
    ledgerNetPaise,
    totalCreditsPaise,
    totalDebitsPaise,
    negativePockets,
    checkedAt: new Date().toISOString(),
    discrepancyPaise,
  };
}

/**
 * Recomputes forecast from live MongoDB ledger entries, generates a deterministic
 * constrained pocket recommendation, attaches Gemini (or honest degraded) bilingual
 * explanation, and stores both snapshots.
 */
export async function recomputeForecastAndRecommendation(params: {
  workerId: string;
  scenarioTag?: string;
  scenarioHint?: string;
  createPendingRecommendation?: boolean;
}) {
  await connectDB();
  const {
    workerId,
    scenarioTag = "DEFAULT",
    scenarioHint,
    createPendingRecommendation = true,
  } = params;

  const [worker, wallet, entries] = await Promise.all([
    WorkerProfile.findOne({ workerId }).lean(),
    WalletAccount.findOne({ workerId }).lean(),
    LedgerEntry.find({ workerId })
      .sort({ occurredAt: 1 })
      .select("direction amountPaise category description occurredAt")
      .lean(),
  ]);

  if (!worker || !wallet) {
    throw new Error(`Worker or wallet missing for ${workerId}`);
  }

  const aiEnabled = Boolean(worker.aiEnabled);
  const consentForecast = Boolean(worker.consent?.forecasting);

  const forecast = runCashFlowForecast({
    entries: entries.map((e) => ({
      direction: e.direction as "CREDIT" | "DEBIT" | "INTERNAL",
      amountPaise: e.amountPaise,
      category: e.category as TransactionCategory,
      description: e.description,
      occurredAt: e.occurredAt,
    })),
    currentBalancePaise: wallet.totalBalancePaise,
    aiEnabled: aiEnabled && consentForecast,
  });

  const forecastId = newId("fcst");
  const savedForecast = await ForecastSnapshot.create({
    forecastId,
    workerId,
    ...forecast,
    scenarioTag,
  });

  let savedRecommendation = null;
  if (createPendingRecommendation) {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 7);
    const recentMaintPaise = entries
      .filter(
        (e) =>
          e.direction === "DEBIT" &&
          e.category === "MAINTENANCE" &&
          new Date(e.occurredAt) >= sevenDaysAgo
      )
      .reduce((s, e) => s + e.amountPaise, 0);

    const plan = computeConstrainedAllocation({
      currentTotalBalancePaise: wallet.totalBalancePaise,
      forecast,
      aiEnabled: aiEnabled && consentForecast,
      staticRatios: worker.staticAllocationRatios as Partial<PocketsMap>,
      recentMaintenancePaise: recentMaintPaise,
      scenarioHint,
    });

    const explanation = await generateBilingualAllocationExplanation({
      forecast,
      recommendedPockets: plan.recommendedPockets,
      triggerReason: plan.triggerReason,
      aiConsentGranted: consentForecast,
      aiEnabled,
    });

    // Supersede older PENDING recommendations so dashboard has one crisp active action
    await AllocationRecommendation.updateMany(
      { workerId, status: "PENDING" },
      { $set: { status: "REJECTED", decidedAt: new Date() } }
    );

    savedRecommendation = await AllocationRecommendation.create({
      recommendationId: newId("rec"),
      workerId,
      forecastId,
      status: "PENDING",
      triggerReason: plan.triggerReason,
      totalBalanceAtCreationPaise: wallet.totalBalancePaise,
      recommendedPockets: plan.recommendedPockets,
      baselineStaticPockets: plan.baselineStaticPockets,
      explanationEn: explanation.explanationEn,
      explanationHi: explanation.explanationHi,
      aiMode: explanation.aiMode,
      degradedReason: explanation.degradedReason,
    });

    await recordAuditLog({
      workerId,
      actor: "AI_ADVISORY",
      action: "ALLOCATION_RECOMMENDED",
      summary: `Generated allocation recommendation (${explanation.aiMode})`,
      details: {
        recommendationId: savedRecommendation.recommendationId,
        forecastId,
        shortageRisk: forecast.shortageRisk,
        recommendedPockets: plan.recommendedPockets,
      },
      aiDegraded: explanation.aiMode !== "GEMINI_LIVE",
    });
  }

  return {
    forecast: savedForecast.toObject(),
    recommendation: savedRecommendation ? savedRecommendation.toObject() : null,
  };
}
