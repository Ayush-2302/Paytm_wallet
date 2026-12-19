import { demoRoute } from "@/lib/demo-api";
import { NextRequest, NextResponse } from "next/server";
import { ScenarioTriggerSchema } from "@/lib/types";
import { runDemoScenario } from "@/lib/scenarios";

export const POST = demoRoute(async (req: NextRequest) => {
  const body = await req.json();
  const parsed = ScenarioTriggerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid scenario code", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const result = await runDemoScenario(parsed.data.scenario);
  return NextResponse.json(result);
});
