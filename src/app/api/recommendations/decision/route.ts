import { demoRoute } from "@/lib/demo-api";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db/connect";
import { RecommendationDecisionSchema, type PocketsMap } from "@/lib/types";
import {
  applyPocketAllocation,
  recordAuditLog,
  verifyWalletReconciliation,
} from "@/lib/ledger/ledger-service";
import { sumPockets } from "@/lib/money";
import { AllocationRecommendation } from "@/models/AllocationRecommendation";
import { WalletAccount } from "@/models/WalletAccount";

export const POST = demoRoute(async (req: NextRequest) => {
  await connectDB();
  const body = await req.json();
  const parsed = RecommendationDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid decision payload", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { recommendationId, decision, modifiedPockets, idempotencyKey } =
    parsed.data;

  const rec = await AllocationRecommendation.findOne({ recommendationId });
  if (!rec) {
    return NextResponse.json(
      { error: "Recommendation not found" },
      { status: 404 }
    );
  }

  if (rec.status !== "PENDING") {
    return NextResponse.json({
      status: "ALREADY_DECIDED",
      recommendation: rec.toObject(),
    });
  }

  if (decision === "REJECT") {
    rec.status = "REJECTED";
    rec.decidedAt = new Date();
    await rec.save();

    await recordAuditLog({
      workerId: rec.workerId,
      actor: "WORKER",
      action: "ALLOCATION_REJECTED",
      summary: `Worker rejected recommendation ${recommendationId}; existing pocket balances preserved.`,
      details: { recommendationId },
    });

    const wallet = await WalletAccount.findOne({
      workerId: rec.workerId,
    }).lean();
    return NextResponse.json({
      status: "REJECTED",
      recommendation: rec.toObject(),
      wallet,
    });
  }

  const targetPockets: PocketsMap =
    decision === "MODIFY" && modifiedPockets
      ? modifiedPockets
      : (rec.recommendedPockets as PocketsMap);

  const wallet = await WalletAccount.findOne({
    workerId: rec.workerId,
  }).lean();
  if (!wallet) {
    return NextResponse.json({ error: "Wallet not found" }, { status: 404 });
  }

  if (sumPockets(targetPockets) !== wallet.totalBalancePaise) {
    return NextResponse.json(
      {
        error: `Modified pockets sum (${sumPockets(targetPockets)} paise) must match current wallet balance (${wallet.totalBalancePaise} paise).`,
      },
      { status: 400 }
    );
  }

  const applied = await applyPocketAllocation({
    workerId: rec.workerId,
    targetPockets,
    idempotencyKey:
      idempotencyKey ?? `rec_apply_${recommendationId}_${decision}`,
    reason:
      decision === "MODIFY"
        ? `Worker modified & applied recommendation ${recommendationId}`
        : `Worker approved AI recommendation ${recommendationId}`,
  });

  rec.status = decision === "MODIFY" ? "MODIFIED" : "APPROVED";
  rec.approvedPockets = targetPockets;
  rec.decidedAt = new Date();
  await rec.save();

  await recordAuditLog({
    workerId: rec.workerId,
    actor: "WORKER",
    action:
      decision === "MODIFY" ? "ALLOCATION_MODIFIED" : "ALLOCATION_APPROVED",
    summary: `Worker ${decision.toLowerCase()}ed virtual pocket allocation (${recommendationId}).`,
    details: { recommendationId, targetPockets },
  });

  const reconciliation = await verifyWalletReconciliation(rec.workerId, false);

  return NextResponse.json({
    status: rec.status,
    recommendation: rec.toObject(),
    wallet: applied.wallet,
    reconciliation,
  });
});
