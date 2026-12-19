import { demoRoute } from "@/lib/demo-api";
import { connection, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/connect";
import {
  ensureSeeded,
  FLEET_WORKERS,
  PRIMARY_WORKER_ID,
} from "@/lib/seed/synthetic-data";
import { verifyWalletReconciliation } from "@/lib/ledger/ledger-service";
import { buildDailySeries, runCashFlowForecast } from "@/lib/ai/forecasting";
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OLLAMA_MODEL,
} from "@/lib/ai/gemini";
import type { TransactionCategory } from "@/lib/types";
import { WorkerProfile } from "@/models/WorkerProfile";
import { WalletAccount } from "@/models/WalletAccount";
import { LedgerEntry } from "@/models/LedgerEntry";
import { ForecastSnapshot } from "@/models/ForecastSnapshot";
import { AllocationRecommendation } from "@/models/AllocationRecommendation";
import { AuditLog } from "@/models/AuditLog";
import { PlatformBatch } from "@/models/PlatformBatch";
import { DemoState } from "@/models/DemoState";

export const GET = demoRoute(async () => {
  await connection();
  await connectDB();
  await ensureSeeded(false);

  const workerId = PRIMARY_WORKER_ID;
  const [
    worker,
    wallet,
    allEntries,
    latestForecast,
    recommendations,
    auditLogs,
    batches,
    demoState,
    reconciliation,
    fleetWallets,
  ] = await Promise.all([
    WorkerProfile.findOne({ workerId }).lean(),
    WalletAccount.findOne({ workerId }).lean(),
    LedgerEntry.find({ workerId }).sort({ occurredAt: 1 }).lean(),
    ForecastSnapshot.findOne({ workerId }).sort({ createdAt: -1 }).lean(),
    AllocationRecommendation.find({ workerId })
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
    AuditLog.find({ workerId }).sort({ createdAt: -1 }).limit(30).lean(),
    PlatformBatch.find({}).sort({ createdAt: -1 }).limit(10).lean(),
    DemoState.findOne({ workerId }).lean(),
    verifyWalletReconciliation(workerId, false),
    WalletAccount.find({
      workerId: { $in: FLEET_WORKERS.map((w) => w.workerId) },
    }).lean(),
  ]);

  const dailyHistory = buildDailySeries(
    allEntries.map((e) => ({
      direction: e.direction as "CREDIT" | "DEBIT" | "INTERNAL",
      amountPaise: e.amountPaise,
      category: e.category as TransactionCategory,
      description: e.description,
      occurredAt: e.occurredAt,
    }))
  );

  // Compute baseline comparison forecast alongside active forecast
  const baselineForecast = wallet
    ? runCashFlowForecast({
        entries: allEntries.map((e) => ({
          direction: e.direction as "CREDIT" | "DEBIT" | "INTERNAL",
          amountPaise: e.amountPaise,
          category: e.category as TransactionCategory,
          description: e.description,
          occurredAt: e.occurredAt,
        })),
        currentBalancePaise: wallet.totalBalancePaise,
        aiEnabled: false,
      })
    : null;

  const recentTransactions = [...allEntries]
    .sort(
      (a, b) =>
        new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime()
    )
    .slice(0, 35);

  const totalFleetBalancePaise = fleetWallets.reduce(
    (s, w) => s + w.totalBalancePaise,
    0
  );

  return NextResponse.json({
    worker,
    wallet,
    reconciliation,
    forecast: latestForecast,
    baselineForecast,
    activeRecommendation:
      recommendations.find((r) => r.status === "PENDING") ??
      recommendations[0] ??
      null,
    recommendationHistory: recommendations,
    recentTransactions,
    dailyHistory: dailyHistory.map((d) => ({
      dateKey: d.dateKey,
      incomePaise: d.incomePaise,
      expensePaise: d.expensePaise,
      fuelPaise: d.fuelPaise,
      maintenancePaise: d.maintenancePaise,
      billPaise: d.billPaise,
    })),
    auditLogs,
    platformConsole: {
      batches,
      fleetCount: FLEET_WORKERS.length,
      totalFleetBalancePaise,
      fleetWorkers: FLEET_WORKERS.map((fw) => {
        const w = fleetWallets.find((item) => item.workerId === fw.workerId);
        return {
          ...fw,
          balancePaise: w?.totalBalancePaise ?? 0,
        };
      }),
    },
    demoState: demoState ?? {
      activeScenario: "A",
      scenarioLabel: "Scenario A: Normal Weekly Payout & Healthy Allocation",
    },
    aiConfig: {
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      model: DEFAULT_GEMINI_MODEL,
      ollamaEnabled:
        process.env.OLLAMA_ENABLED?.trim().toLowerCase() !== "false",
      ollamaModel: process.env.OLLAMA_MODEL?.trim() || DEFAULT_OLLAMA_MODEL,
    },
  });
});
