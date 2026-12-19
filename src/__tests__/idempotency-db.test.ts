import { afterAll, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { toPaise } from "@/lib/money";

const TEST_URI = `mongodb://127.0.0.1:27017/paytm_flow_test_${crypto.randomUUID()}`;

describe("MongoDB Atomic Ledger & Idempotency Integration", () => {
  beforeAll(async () => {
    process.env.MONGODB_URI = TEST_URI;
    delete process.env.GEMINI_API_KEY;
    process.env.OLLAMA_ENABLED = "false";
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(TEST_URI);
    }
    const { ensureSeeded } = await import("@/lib/seed/synthetic-data");
    await ensureSeeded(true);
  });

  afterAll(async () => {
    if (mongoose.connection.name === TEST_URI.split("/").pop()) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it("prevents duplicate credits when the same idempotencyKey is replayed", async () => {
    const {
      creditWalletPayout,
      verifyWalletReconciliation,
    } = await import("@/lib/ledger/ledger-service");
    const { PRIMARY_WORKER_ID } = await import("@/lib/seed/synthetic-data");

    const before = await verifyWalletReconciliation(PRIMARY_WORKER_ID);
    expect(before.balanced).toBe(true);

    const key = "test_idem_payout_001";
    const first = await creditWalletPayout({
      workerId: PRIMARY_WORKER_ID,
      platformName: "Zomato",
      amountPaise: toPaise(1500),
      idempotencyKey: key,
      description: "Test Weekly Settlement",
    });
    expect(first.idempotentHit).toBe(false);

    const replay = await creditWalletPayout({
      workerId: PRIMARY_WORKER_ID,
      platformName: "Zomato",
      amountPaise: toPaise(1500),
      idempotencyKey: key,
      description: "Test Weekly Settlement",
    });
    expect(replay.idempotentHit).toBe(true);

    const after = await verifyWalletReconciliation(PRIMARY_WORKER_ID);
    expect(after.balanced).toBe(true);
    expect(after.walletTotalPaise).toBe(before.walletTotalPaise + toPaise(1500));
  });

  it("rejects overdraft debits and maintains zero-discrepancy reconciliation", async () => {
    const {
      debitMerchantPayment,
      verifyWalletReconciliation,
    } = await import("@/lib/ledger/ledger-service");
    const { PRIMARY_WORKER_ID } = await import("@/lib/seed/synthetic-data");

    await expect(
      debitMerchantPayment({
        workerId: PRIMARY_WORKER_ID,
        merchantName: "Test Merchant",
        rawDescription: "OVERDRAFT TEST",
        amountPaise: toPaise(500_000),
        idempotencyKey: "test_overdraft_001",
        category: "OTHER",
        classificationSource: "SYSTEM",
        classificationConfidence: 1,
      })
    ).rejects.toThrow(/Insufficient/);

    const check = await verifyWalletReconciliation(PRIMARY_WORKER_ID);
    expect(check.balanced).toBe(true);
    expect(check.discrepancyPaise).toBe(0);
  });

  it("settles concurrent retries exactly once and rejects conflicting keys", async () => {
    const { creditWalletPayout, verifyWalletReconciliation } = await import("@/lib/ledger/ledger-service");
    const payout = { workerId: "worker-rakesh-01", amountPaise: 101, platformName: "Zomato",
      description: "Test credit", idempotencyKey: "race_001" };
    const before = await verifyWalletReconciliation(payout.workerId);
    const results = await Promise.all(Array.from({ length: 6 }, () => creditWalletPayout(payout)));
    expect(results.filter(r => !r.idempotentHit)).toHaveLength(1);
    await expect(creditWalletPayout({ ...payout, amountPaise: 102 })).rejects.toThrow(/conflict/i);
    const after = await verifyWalletReconciliation(payout.workerId);
    expect(after.walletTotalPaise).toBe(before.walletTotalPaise + 101);
    expect(after.balanced).toBe(true);
  });

  it("rejects an unknown batch recipient before crediting the first worker", async () => {
    const { POST } = await import("@/app/api/platform/batch-payout/route");
    const { NextRequest } = await import("next/server");
    const { verifyWalletReconciliation } = await import("@/lib/ledger/ledger-service");
    const workerId = "worker-rakesh-01";
    const before = await verifyWalletReconciliation(workerId);
    const response = await POST(new NextRequest("http://localhost/api/platform/batch-payout", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platformName: "Zomato", batchId: "batch_1", idempotencyKey: "batch_key",
        payouts: [workerId, "unknown"].map(id => ({ workerId: id, workerLabel: id, amountPaise: 500, description: "Test batch" })) }),
    }));
    expect((await verifyWalletReconciliation(workerId)).walletTotalPaise).toBe(before.walletTotalPaise);
    expect(response.status).toBe(404);
  });

  it("handles concurrent exact-balance payments and a one-paise overdraft", async () => {
    const { POST } = await import("@/app/api/payments/merchant/route");
    const { NextRequest } = await import("next/server");
    const { verifyWalletReconciliation } = await import("@/lib/ledger/ledger-service");
    const workerId = "worker-amit-02";
    const before = await verifyWalletReconciliation(workerId);
    const pay = (amountPaise: number, idempotencyKey: string) => POST(new NextRequest("http://localhost/api/payments/merchant", {
      method: "POST", body: JSON.stringify({ workerId, amountPaise, idempotencyKey, merchantName: "HPCL", rawDescription: "Petrol pump" }),
    }));
    const results = await Promise.all([1, 2, 3].map(() => pay(before.walletTotalPaise, "exact")));
    const statuses = await Promise.all(results.map(async r => (await r.json()).status));
    expect(statuses.sort()).toEqual(["DEBITED", "IDEMPOTENT_REPLAY", "IDEMPOTENT_REPLAY"]);
    expect((await pay(1, "extra")).status).toBe(400);
    const after = await verifyWalletReconciliation(workerId);
    expect(after.balanced).toBe(true);
    expect(after.walletTotalPaise).toBe(0);
  });

  it("rejects malformed, cross-origin and unconsented payouts without changing funds", async () => {
    const { POST } = await import("@/app/api/webhooks/payout/route");
    const { POST: consent } = await import("@/app/api/consent/route");
    const { NextRequest } = await import("next/server");
    const { verifyWalletReconciliation } = await import("@/lib/ledger/ledger-service");
    const workerId = "worker-rakesh-01";
    const before = await verifyWalletReconciliation(workerId);
    const request = (body: string, origin = "http://localhost") => new NextRequest("http://localhost/api/webhooks/payout", {
      method: "POST", headers: { origin, "content-type": "application/json" }, body,
    });
    const payout = JSON.stringify({ amountPaise: 200, idempotencyKey: "sync", platformName: "Zomato" });
    expect((await POST(request("{"))).status).toBe(400);
    expect((await POST(request(payout, "https://other.example"))).status).toBe(403);
    const result = await consent(request(JSON.stringify({
      forecasting: false, platformDataShare: false, aiClassification: false, bfsiDiscovery: false,
    })));
    expect((await result.json()).forecast.aiEnabled).toBe(false);
    expect((await POST(request(payout))).status).toBe(403);
    expect((await verifyWalletReconciliation(workerId)).walletTotalPaise).toBe(before.walletTotalPaise);
  });
});
