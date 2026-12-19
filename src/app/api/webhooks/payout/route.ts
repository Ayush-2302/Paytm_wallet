import { WorkerProfile } from "@/models/WorkerProfile";
import { demoRoute } from "@/lib/demo-api";
import { NextRequest, NextResponse } from "next/server";
import { PayoutWebhookSchema } from "@/lib/types";
import {
  creditWalletPayout,
  recomputeForecastAndRecommendation,
  verifyWalletReconciliation,
} from "@/lib/ledger/ledger-service";
import { ensureSeeded } from "@/lib/seed/synthetic-data";

export const POST = demoRoute(async (req: NextRequest) => {
  await ensureSeeded(false);
  const body = await req.json();
  const parsed = PayoutWebhookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payout webhook payload", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { workerId, platformName, amountPaise, idempotencyKey, description } =
    parsed.data;

  const worker = await WorkerProfile.findOne({ workerId }).lean();
  if (!worker) return NextResponse.json({ error: "Wallet not found" }, { status: 404 });
  if (!worker.consent?.platformDataShare) {
    return NextResponse.json({ error: "Platform settlement sync is disabled" }, { status: 403 });
  }

  const result = await creditWalletPayout({
    workerId,
    platformName,
    amountPaise,
    idempotencyKey,
    description:
      description ?? `${platformName} Instant Settlement Webhook`,
  });

  if (result.idempotentHit) {
    return NextResponse.json({
      status: "IDEMPOTENT_REPLAY",
      message: "Duplicate idempotencyKey detected; original credit preserved.",
      ledgerEntry: result.ledgerEntry,
      wallet: result.wallet,
    });
  }

  const [{ forecast, recommendation }, reconciliation] = await Promise.all([
    recomputeForecastAndRecommendation({
      workerId,
      scenarioHint: `${platformName} payout of ₹${(amountPaise / 100).toFixed(0)} settled; updating pocket allocation.`,
    }),
    verifyWalletReconciliation(workerId, false),
  ]);

  return NextResponse.json({
    status: "CREDITED",
    ledgerEntry: result.ledgerEntry,
    wallet: result.wallet,
    forecast,
    recommendation,
    reconciliation,
  });
});
