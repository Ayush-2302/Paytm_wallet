import { demoRoute } from "@/lib/demo-api";
import { NextResponse } from "next/server";
import { verifyWalletReconciliation } from "@/lib/ledger/ledger-service";
import { PRIMARY_WORKER_ID } from "@/lib/seed/synthetic-data";
import { ensureSeeded } from "@/lib/seed/synthetic-data";

export const POST = demoRoute(async () => {
  await ensureSeeded(false);
  const reconciliation = await verifyWalletReconciliation(
    PRIMARY_WORKER_ID,
    true
  );
  return NextResponse.json({ reconciliation });
});
