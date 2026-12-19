import { WorkerProfile } from "@/models/WorkerProfile";
import { WalletAccount } from "@/models/WalletAccount";
import { demoRoute } from "@/lib/demo-api";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/connect";
import { BatchPayoutSchema } from "@/lib/types";
import {
  creditWalletPayout,
  recomputeForecastAndRecommendation,
  verifyWalletReconciliation,
} from "@/lib/ledger/ledger-service";
import { ensureSeeded, PRIMARY_WORKER_ID } from "@/lib/seed/synthetic-data";
import { PlatformBatch } from "@/models/PlatformBatch";

export const POST = demoRoute(async (req: NextRequest) => {
  await connectDB();
  await ensureSeeded(false);
  const body = await req.json();
  const parsed = BatchPayoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid batch payout payload", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { platformName, batchId, idempotencyKey, payouts } = parsed.data;

  const existingBatch = await PlatformBatch.findOne({
    $or: [{ idempotencyKey }, { batchId }],
  }).lean();
  if (existingBatch) {
    if (existingBatch.batchId !== batchId || existingBatch.idempotencyKey !== idempotencyKey ||
        existingBatch.platformName !== platformName || existingBatch.items.length !== payouts.length ||
        payouts.some((p, i) => p.workerId !== existingBatch.items[i].workerId ||
          p.amountPaise !== existingBatch.items[i].amountPaise)) {
      return NextResponse.json({ error: "Conflicting batch ID or key" }, { status: 409 });
    }
    return NextResponse.json({
      status: "IDEMPOTENT_REPLAY",
      message: "Batch idempotencyKey already settled.",
      batch: existingBatch,
    });
  }

  const workerIds = payouts.map(p => p.workerId);
  if (await WalletAccount.countDocuments({ workerId: { $in: workerIds } }) !== payouts.length) {
    return NextResponse.json({ error: "Unknown batch recipient" }, { status: 404 });
  }

  const allowed = await WorkerProfile.countDocuments({
    workerId: { $in: workerIds }, "consent.platformDataShare": true,
  });
  if (allowed !== workerIds.length) {
    return NextResponse.json({ error: "Platform settlement sync is disabled" }, { status: 403 });
  }

  const settledItems = [];
  let primaryWorkerCredited = false;
  let primaryAmountPaise = 0;

  for (const p of payouts) {
    const res = await creditWalletPayout({
      workerId: p.workerId,
      platformName,
      amountPaise: p.amountPaise,
      idempotencyKey: `${idempotencyKey}_${p.workerId}`,
      description: p.description,
      type: "BATCH_PAYOUT_CREDIT",
    });
    if (p.workerId === PRIMARY_WORKER_ID) {
      primaryWorkerCredited = true;
      primaryAmountPaise = p.amountPaise;
    }
    settledItems.push({
      workerId: p.workerId,
      workerLabel: p.workerLabel,
      amountPaise: p.amountPaise,
      status: res.idempotentHit ? "REPLAYED" : "SETTLED",
      ledgerEntryId: res.ledgerEntry.entryId,
    });
  }

  const totalAmountPaise = payouts.reduce((s, p) => s + p.amountPaise, 0);
  const checks = await Promise.all(workerIds.map(id => verifyWalletReconciliation(id)));
  const batch = await PlatformBatch.create({
    batchId,
    platformName,
    idempotencyKey,
    totalAmountPaise,
    workerCount: payouts.length,
    items: settledItems,
    reconciled: checks.every(check => check.balanced),
  });

  const reconciliation = await verifyWalletReconciliation(
    PRIMARY_WORKER_ID,
    true
  );

  if (primaryWorkerCredited) {
    await recomputeForecastAndRecommendation({
      workerId: PRIMARY_WORKER_ID,
      scenarioHint: `${platformName} batch ${batchId} credited ₹${(primaryAmountPaise / 100).toFixed(0)} alongside ${payouts.length - 1} fleet riders.`,
    });
  }

  return NextResponse.json({
    status: "SETTLED",
    batch: batch.toObject(),
    reconciliation,
  });
});
