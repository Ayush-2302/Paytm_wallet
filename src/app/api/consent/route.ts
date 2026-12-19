import { demoRoute } from "@/lib/demo-api";
import { NextRequest, NextResponse } from "next/server";
import { ConsentSchema } from "@/lib/types";
import { ensureSeeded, PRIMARY_WORKER_ID } from "@/lib/seed/synthetic-data";
import {
  recomputeForecastAndRecommendation,
  recordAuditLog,
} from "@/lib/ledger/ledger-service";
import { WorkerProfile } from "@/models/WorkerProfile";

export const POST = demoRoute(async (req: NextRequest) => {
  await ensureSeeded(false);
  const body = await req.json();
  const parsed = ConsentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid consent payload", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const worker = await WorkerProfile.findOneAndUpdate(
    { workerId: PRIMARY_WORKER_ID },
    {
      $set: {
        consent: {
          ...parsed.data,
          updatedAt: new Date(),
        },
      },
    },
    { returnDocument: "after" }
  ).lean();

  await recordAuditLog({
    workerId: PRIMARY_WORKER_ID,
    actor: "WORKER",
    action: "CONSENT_UPDATED",
    summary: "Worker updated DPDP granular consent preferences.",
    details: parsed.data,
  });

  const { forecast, recommendation } =
    await recomputeForecastAndRecommendation({
      workerId: PRIMARY_WORKER_ID,
      scenarioHint: parsed.data.forecasting
        ? "DPDP Forecasting consent active."
        : "DPDP Forecasting consent paused by worker; using baseline.",
    });

  return NextResponse.json({ worker, forecast, recommendation });
});
