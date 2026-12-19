import { WalletAccount } from "@/models/WalletAccount";
import { demoRoute } from "@/lib/demo-api";
import { NextRequest, NextResponse } from "next/server";
import { MerchantPaymentSchema } from "@/lib/types";
import { classifyTransactionWithAI } from "@/lib/ai/gemini";
import {
  debitMerchantPayment,
  findMerchantReplay,
  recomputeForecastAndRecommendation,
  verifyWalletReconciliation,
} from "@/lib/ledger/ledger-service";
import { ensureSeeded } from "@/lib/seed/synthetic-data";
import { WorkerProfile } from "@/models/WorkerProfile";

export const POST = demoRoute(async (req: NextRequest) => {
  await ensureSeeded(false);
  const body = await req.json();
  const parsed = MerchantPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid merchant payment payload", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const {
    workerId,
    merchantName,
    rawDescription,
    amountPaise,
    idempotencyKey,
    preferredPocket,
  } = parsed.data;

  const worker = await WorkerProfile.findOne({ workerId }).lean();
  if (!worker) return NextResponse.json({ error: "Wallet not found" }, { status: 404 });
  // Retries and overdrafts should never trigger another provider call.
  const replay = await findMerchantReplay(parsed.data);
  if (replay) {
    const entry = replay.ledgerEntry;
    return NextResponse.json({
      status: "IDEMPOTENT_REPLAY",
      classification: {
        category: entry.category, normalizedMerchant: entry.merchantName,
        source: entry.classificationSource, confidence: entry.classificationConfidence,
        reasoning: "Original transaction classification.",
        aiMode: entry.classificationSource === "GEMINI_LLM" ? "GEMINI_LIVE" :
          entry.classificationSource === "OLLAMA_LLM" ? "OLLAMA_FALLBACK" : "DEGRADED_FALLBACK",
        degradedReason: null,
      },
      ledgerEntry: entry, wallet: replay.wallet,
    });
  }
  const wallet = await WalletAccount.findOne({ workerId }).lean();
  if (!wallet) return NextResponse.json({ error: "Wallet not found" }, { status: 404 });
  if (wallet.totalBalancePaise < amountPaise) {
    return NextResponse.json({ error: "Insufficient total wallet balance" }, { status: 400 });
  }
  const aiConsent = Boolean(worker.aiEnabled && worker.consent?.aiClassification);

  const classification = await classifyTransactionWithAI({
    rawDescription,
    merchantName,
    amountPaise,
    aiConsentGranted: aiConsent,
  });

  const debit = await debitMerchantPayment({
    workerId,
    merchantName,
    rawDescription,
    amountPaise,
    idempotencyKey,
    category: classification.category,
    classificationSource: classification.source,
    classificationConfidence: classification.confidence,
    preferredPocket,
    aiDegraded: classification.aiMode !== "GEMINI_LIVE",
  });

  if (debit.idempotentHit) {
    return NextResponse.json({
      status: "IDEMPOTENT_REPLAY",
      classification,
      ledgerEntry: debit.ledgerEntry,
      wallet: debit.wallet,
    });
  }

  const [{ forecast, recommendation }, reconciliation] = await Promise.all([
    recomputeForecastAndRecommendation({
      workerId,
      scenarioHint: `Merchant payment of ₹${(amountPaise / 100).toFixed(0)} (${classification.category.replace(/_/g, " ")}) updated cash-flow outlook.`,
    }),
    verifyWalletReconciliation(workerId, false),
  ]);

  return NextResponse.json({
    status: "DEBITED",
    classification,
    ledgerEntry: debit.ledgerEntry,
    wallet: debit.wallet,
    forecast,
    recommendation,
    reconciliation,
  });
});
