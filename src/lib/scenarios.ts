import crypto from "crypto";
import { connectDB } from "./db/connect";
import { toPaise } from "./money";
import {
  creditWalletPayout,
  debitMerchantPayment,
  recomputeForecastAndRecommendation,
  recordAuditLog,
  verifyWalletReconciliation,
} from "./ledger/ledger-service";
import { classifyTransactionWithAI } from "./ai/gemini";
import { ensureSeeded, PRIMARY_WORKER_ID } from "./seed/synthetic-data";
import { WorkerProfile } from "@/models/WorkerProfile";
import { PlatformBatch } from "@/models/PlatformBatch";
import { DemoState } from "@/models/DemoState";

export type DemoScenarioCode = "A" | "B" | "C" | "D" | "E" | "RESET";

const SCENARIO_LABELS: Record<Exclude<DemoScenarioCode, "RESET">, string> = {
  A: "Scenario A: Normal Weekly Payout & Successful Allocation",
  B: "Scenario B: Unexpected Earnings Drop & Cash Shortage Forecast",
  C: "Scenario C: Unplanned Bike Maintenance & Fuel Expense",
  D: "Scenario D: Simulated Gig Platform Batch Payout",
  E: "Scenario E: Interactive AI Recommendation Review (Approve / Modify / Reject)",
};

export async function runDemoScenario(scenario: DemoScenarioCode) {
  await connectDB();

  if (scenario === "RESET") {
    await ensureSeeded(true);
    return {
      scenario: "A",
      label: SCENARIO_LABELS.A,
      message: "Demo workspace reset to clean 95-day synthetic baseline.",
    };
  }

  if (["A", "D", "E"].includes(scenario) && await WorkerProfile.exists({
    workerId: PRIMARY_WORKER_ID, "consent.platformDataShare": false,
  })) throw new Error("Platform settlement sync is disabled");

  // Always start each scenario from a clean deterministic baseline (skipping redundant seed LLM call)
  await ensureSeeded(true, true, scenario === "B");

  const worker = await WorkerProfile.findOne({
    workerId: PRIMARY_WORKER_ID,
  }).lean();
  const aiConsent = Boolean(worker?.consent?.aiClassification);
  const suffix = crypto.randomUUID().slice(0, 6);

  if (scenario === "A") {
    // Scenario A: Normal weekly bonus payout arrives via idempotent webhook
    await creditWalletPayout({
      workerId: PRIMARY_WORKER_ID,
      platformName: "Zomato",
      amountPaise: toPaise(3250),
      idempotencyKey: `scen_a_payout_${suffix}`,
      description: "Weekly Peak-Hour Incentive & Payout #51",
    });

    await recomputeForecastAndRecommendation({
      workerId: PRIMARY_WORKER_ID,
      scenarioTag: "A",
      scenarioHint:
        "Scenario A: Weekly Zomato payout ₹3,250 credited; upcoming Rent & Electricity safely funded.",
    });
  } else if (scenario === "B") {
    await recomputeForecastAndRecommendation({
      workerId: PRIMARY_WORKER_ID,
      scenarioTag: "B",
      scenarioHint: `Scenario B: Last seven daily payouts reduced by 65%. Review rent and electricity coverage.`,
    });
  } else if (scenario === "C") {
    // Scenario C: Unplanned bike maintenance + fuel expense classified via AI & debited atomically
    const rawMaint = "UPI RAMU HERO GARAGE REAR TYRE TUBE & BRAKE SHOE";
    const cls = await classifyTransactionWithAI({
      rawDescription: rawMaint,
      merchantName: "Ramu Hero Bike Garage",
      amountPaise: toPaise(1450),
      aiConsentGranted: aiConsent,
    });

    await debitMerchantPayment({
      workerId: PRIMARY_WORKER_ID,
      merchantName: cls.normalizedMerchant,
      rawDescription: rawMaint,
      amountPaise: toPaise(1450),
      idempotencyKey: `scen_c_maint_${suffix}`,
      category: cls.category,
      classificationSource: cls.source,
      classificationConfidence: cls.confidence,
      aiDegraded: cls.aiMode !== "GEMINI_LIVE",
    });

    const rawFuel = "HPCL PETROL PUMP SEC 29 GGN FULL TANK";
    const clsFuel = await classifyTransactionWithAI({
      rawDescription: rawFuel,
      merchantName: "HPCL Sec 29 Fuel Station",
      amountPaise: toPaise(320),
      aiConsentGranted: aiConsent,
    });

    await debitMerchantPayment({
      workerId: PRIMARY_WORKER_ID,
      merchantName: clsFuel.normalizedMerchant,
      rawDescription: rawFuel,
      amountPaise: toPaise(320),
      idempotencyKey: `scen_c_fuel_${suffix}`,
      category: clsFuel.category,
      classificationSource: clsFuel.source,
      classificationConfidence: clsFuel.confidence,
      aiDegraded: clsFuel.aiMode !== "GEMINI_LIVE",
    });

    await recomputeForecastAndRecommendation({
      workerId: PRIMARY_WORKER_ID,
      scenarioTag: "C",
      scenarioHint:
        "Scenario C: Unplanned ₹1,450 bike repair & ₹320 fuel paid; forecast updated and rebuilding Maintenance & Fuel buffers.",
    });
  } else if (scenario === "D") {
    // Scenario D: Multi-worker batch payout from Zomato NCR Fleet
    const batchId = `ZOM_NCR_BATCH_${suffix.toUpperCase()}`;
    const batchItems = [
      {
        workerId: PRIMARY_WORKER_ID,
        workerLabel: "Rakesh Kumar",
        amountPaise: toPaise(2850),
        description: "Zomato Batch #51 NCR Rider Payout",
      },
      {
        workerId: "worker-amit-02",
        workerLabel: "Amit Sharma",
        amountPaise: toPaise(3120),
        description: "Zomato Batch #51 NCR Rider Payout",
      },
      {
        workerId: "worker-suresh-03",
        workerLabel: "Suresh Yadav",
        amountPaise: toPaise(2640),
        description: "Zomato Batch #51 NCR Rider Payout",
      },
      {
        workerId: "worker-deepak-04",
        workerLabel: "Deepak Verma",
        amountPaise: toPaise(2980),
        description: "Zomato Batch #51 NCR Rider Payout",
      },
    ];

    const settledItems = [];
    for (const item of batchItems) {
      const res = await creditWalletPayout({
        workerId: item.workerId,
        platformName: "Zomato",
        amountPaise: item.amountPaise,
        idempotencyKey: `batch_${batchId}_${item.workerId}`,
        description: item.description,
        type: "BATCH_PAYOUT_CREDIT",
      });
      settledItems.push({
        workerId: item.workerId,
        workerLabel: item.workerLabel,
        amountPaise: item.amountPaise,
        status: "SETTLED",
        ledgerEntryId: res.ledgerEntry.entryId,
      });
    }

    const checks = await Promise.all(batchItems.map(item => verifyWalletReconciliation(item.workerId)));
    await PlatformBatch.create({
      batchId,
      platformName: "Zomato",
      idempotencyKey: `batch_key_${batchId}`,
      totalAmountPaise: batchItems.reduce((s, i) => s + i.amountPaise, 0),
      workerCount: batchItems.length,
      items: settledItems,
      reconciled: checks.every(check => check.balanced),
    });

    await verifyWalletReconciliation(PRIMARY_WORKER_ID, true);

    await recomputeForecastAndRecommendation({
      workerId: PRIMARY_WORKER_ID,
      scenarioTag: "D",
      scenarioHint: `Scenario D: Zomato batch payout (${batchId}) settled ₹2,850 to Rakesh and ₹11,590 across 4 NCR riders.`,
    });
  } else if (scenario === "E") {
    // Scenario E: Fresh payout + pending interactive recommendation ready for Approve / Modify / Reject
    await creditWalletPayout({
      workerId: PRIMARY_WORKER_ID,
      platformName: "Blinkit",
      amountPaise: toPaise(1950),
      idempotencyKey: `scen_e_blinkit_${suffix}`,
      description: "Blinkit Weekend Surge Payout",
    });

    await recomputeForecastAndRecommendation({
      workerId: PRIMARY_WORKER_ID,
      scenarioTag: "E",
      scenarioHint:
        "Scenario E: ₹1,950 Blinkit surge payout arrived. Review, adjust sliders, Approve, or Reject the proposed pocket split.",
    });
  }

  await DemoState.findOneAndUpdate(
    { workerId: PRIMARY_WORKER_ID },
    {
      activeScenario: scenario,
      scenarioLabel: SCENARIO_LABELS[scenario],
    },
    { upsert: true }
  );

  await recordAuditLog({
    workerId: PRIMARY_WORKER_ID,
    actor: "SYSTEM",
    action: "SCENARIO_APPLIED",
    summary: SCENARIO_LABELS[scenario],
    details: { scenario },
  });

  return {
    scenario,
    label: SCENARIO_LABELS[scenario],
    message: `${SCENARIO_LABELS[scenario]} applied.`,
  };
}
