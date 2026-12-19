import { demoRoute } from "@/lib/demo-api";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureSeeded, PRIMARY_WORKER_ID } from "@/lib/seed/synthetic-data";
import {
  recomputeForecastAndRecommendation,
  recordAuditLog,
} from "@/lib/ledger/ledger-service";
import { WorkerProfile } from "@/models/WorkerProfile";

const ToggleSchema = z.object({
  aiEnabled: z.boolean().optional(),
  preferredLanguage: z.enum(["en", "hi"]).optional(),
}).refine(value => Object.keys(value).length > 0);

export const POST = demoRoute(async (req: NextRequest) => {
  await ensureSeeded(false);
  const body = await req.json();
  const parsed = ToggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid toggle payload" },
      { status: 400 }
    );
  }

  const update: Record<string, unknown> = {};
  if (typeof parsed.data.aiEnabled === "boolean") {
    update.aiEnabled = parsed.data.aiEnabled;
  }
  if (parsed.data.preferredLanguage) {
    update.preferredLanguage = parsed.data.preferredLanguage;
  }

  const worker = await WorkerProfile.findOneAndUpdate(
    { workerId: PRIMARY_WORKER_ID },
    { $set: update },
    { returnDocument: "after" }
  ).lean();

  if (typeof parsed.data.aiEnabled === "boolean") {
    await recordAuditLog({
      workerId: PRIMARY_WORKER_ID,
      actor: "WORKER",
      action: "AI_MODE_TOGGLED",
      summary: parsed.data.aiEnabled
        ? "Switched to AI-Enabled Seasonal Forecasting & Dynamic Allocation."
        : "Switched to AI-Disabled Static Allocation Baseline for comparison.",
      details: { aiEnabled: parsed.data.aiEnabled },
      aiDegraded: !parsed.data.aiEnabled,
    });

    const { forecast, recommendation } =
      await recomputeForecastAndRecommendation({
        workerId: PRIMARY_WORKER_ID,
        scenarioHint: parsed.data.aiEnabled
          ? "AI Mode Enabled: Dynamic seasonal forecast and constrained pocket optimization active."
          : "AI Mode Disabled: Comparing against static fixed-percentage allocation baseline.",
      });

    return NextResponse.json({ worker, forecast, recommendation });
  }

  return NextResponse.json({ worker });
});
