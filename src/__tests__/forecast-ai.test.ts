import { describe, expect, it, vi } from "vitest";
import { buildSynthetic95DayHistory } from "@/lib/seed/synthetic-data";
import { runCashFlowForecast } from "@/lib/ai/forecasting";
import {
  classifyDescriptionDeterministic,
  classifyTransactionWithAI,
  generateBilingualAllocationExplanation,
} from "@/lib/ai/gemini";
import {
  BilingualExplanationSchema,
  ClassificationOutputSchema,
} from "@/lib/types";
import { toPaise } from "@/lib/money";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

describe("Forecasting Model & Chronological Backtest", () => {
  it("evaluates Seasonal EWMA against Historical-Average baseline via chronological split", () => {
    const { entries, endingBalancePaise } = buildSynthetic95DayHistory();
    const forecast = runCashFlowForecast({
      entries,
      currentBalancePaise: endingBalancePaise,
      aiEnabled: true,
    });

    expect(forecast.dailyForecast).toHaveLength(14);
    expect(forecast.evaluation.trainDays).toBeGreaterThanOrEqual(70);
    expect(forecast.evaluation.testDays).toBeGreaterThanOrEqual(14);
    expect(forecast.evaluation.modelMaePaise).toBeGreaterThan(0);
    expect(forecast.evaluation.baselineMaePaise).toBeGreaterThan(0);
    expect(forecast.evaluation.modelMaePaise).toBeLessThanOrEqual(
      forecast.evaluation.baselineMaePaise
    );
  });

  it("adapts predictions downward and flags shortage when recent 7-day earnings drop", () => {
    const { entries, endingBalancePaise } = buildSynthetic95DayHistory();
    const normalForecast = runCashFlowForecast({
      entries,
      currentBalancePaise: endingBalancePaise,
      aiEnabled: true,
    });

    const cutoff = new Date("2026-12-11T00:00:00.000Z");
    const shockedEntries = entries.map((e) =>
      e.direction === "CREDIT" && e.occurredAt >= cutoff
        ? { ...e, amountPaise: Math.round(e.amountPaise * 0.45) }
        : e
    );

    const shockedForecast = runCashFlowForecast({
      entries: shockedEntries,
      currentBalancePaise: toPaise(2500),
      aiEnabled: true,
    });

    expect(shockedForecast.projected14dIncomePaise).toBeLessThan(
      normalForecast.projected14dIncomePaise
    );
    expect(shockedForecast.shortageRisk).not.toBe("NONE");
    expect(shockedForecast.shortageAmountPaise).toBeGreaterThan(0);
  });
});

describe("Classification, Zod Validation & Gemini -> Ollama -> Deterministic Fallback", () => {
  it("classifies unstructured merchant descriptions accurately via deterministic fallback", () => {
    const fuel = classifyDescriptionDeterministic(
      "UPI HPCL PETROL PUMP SEC 29 GGN",
      "HPCL"
    );
    expect(ClassificationOutputSchema.safeParse(fuel).success).toBe(true);
    expect(fuel.category).toBe("FUEL");

    const maint = classifyDescriptionDeterministic(
      "RAMU GARAGE BRAKE PAD AND ENGINE OIL",
      "Ramu Garage"
    );
    expect(maint.category).toBe("MAINTENANCE");

    const bill = classifyDescriptionDeterministic(
      "BBPS DHBVN ELECTRICITY BILL",
      "DHBVN"
    );
    expect(bill.category).toBe("UTILITY_BILL");
  });

  it("falls back to local Ollama when Gemini fails or is unconfigured", async () => {
    const origKey = process.env.GEMINI_API_KEY;
    const origOllamaEnabled = process.env.OLLAMA_ENABLED;
    delete process.env.GEMINI_API_KEY;
    process.env.OLLAMA_ENABLED = "true";

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          message: {
            content: JSON.stringify({
              category: "MAINTENANCE",
              normalizedMerchant: "Sharma Tyre Puncture",
              confidence: 0.94,
              reasoning: "Classified tyre puncture repair via Ollama.",
            }),
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const cls = await classifyTransactionWithAI({
      rawDescription: "UPI SHARMA TYRE PUNCTURE REPAIR",
      merchantName: "Sharma Tyre",
      amountPaise: toPaise(450),
      aiConsentGranted: true,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(cls.aiMode).toBe("OLLAMA_FALLBACK");
    expect(cls.source).toBe("OLLAMA_LLM");
    expect(cls.category).toBe("MAINTENANCE");

    fetchSpy.mockRestore();
    if (origKey !== undefined) process.env.GEMINI_API_KEY = origKey;
    if (origOllamaEnabled !== undefined) {
      process.env.OLLAMA_ENABLED = origOllamaEnabled;
    } else {
      delete process.env.OLLAMA_ENABLED;
    }
  });

  it("reports honest DEGRADED_FALLBACK when both Gemini and Ollama are unavailable or consent is false", async () => {
    const origKey = process.env.GEMINI_API_KEY;
    const origOllamaEnabled = process.env.OLLAMA_ENABLED;
    delete process.env.GEMINI_API_KEY;
    process.env.OLLAMA_ENABLED = "false";

    const cls = await classifyTransactionWithAI({
      rawDescription: "HPCL PETROL PUMP",
      merchantName: "HPCL",
      amountPaise: toPaise(300),
      aiConsentGranted: true,
    });
    expect(cls.aiMode).toBe("DEGRADED_FALLBACK");
    expect(cls.source).toBe("DETERMINISTIC_FALLBACK");
    expect(cls.degradedReason).toContain("GEMINI_API_KEY");

    const { entries, endingBalancePaise } = buildSynthetic95DayHistory();
    const forecast = runCashFlowForecast({
      entries,
      currentBalancePaise: endingBalancePaise,
      aiEnabled: true,
    });
    const exp = await generateBilingualAllocationExplanation({
      forecast,
      recommendedPockets: {
        fuel: toPaise(900),
        maintenance: toPaise(600),
        bills: toPaise(2500),
        emergency: toPaise(1000),
        free: endingBalancePaise - toPaise(5000),
      },
      triggerReason: "Unit test check",
      aiConsentGranted: false,
      aiEnabled: true,
    });
    expect(exp.aiMode).toBe("DEGRADED_FALLBACK");
    expect(
      BilingualExplanationSchema.safeParse({
        explanationEn: exp.explanationEn,
        explanationHi: exp.explanationHi,
      }).success
    ).toBe(true);

    if (origKey !== undefined) process.env.GEMINI_API_KEY = origKey;
    if (origOllamaEnabled !== undefined) {
      process.env.OLLAMA_ENABLED = origOllamaEnabled;
    } else {
      delete process.env.OLLAMA_ENABLED;
    }
  });
});

it("discards invalid provider output and never exposes provider errors", async () => {
  vi.stubEnv("AI_PROVIDER", "ollama");
  vi.stubEnv("OLLAMA_ENABLED", "true");
  const provider = vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json({ message: { content: '{"category":"PLATFORM_PAYOUT"}' } }))
    .mockRejectedValueOnce(new Error("private-provider-detail"));
  try {
    for (const aiConsentGranted of [true, true, false]) {
      const result = await classifyTransactionWithAI({
        merchantName: "HPCL", rawDescription: "HPCL PETROL PUMP", amountPaise: 100, aiConsentGranted,
      });
      expect(result.category).toBe("FUEL");
      expect(result.aiMode).toBe("DEGRADED_FALLBACK");
      expect(result.degradedReason).not.toContain("private-provider-detail");
    }
    expect(provider).toHaveBeenCalledTimes(2);
  } finally {
    provider.mockRestore();
    vi.unstubAllEnvs();
  }
});

it("reuses validated file-backed AI responses only for matching inputs and consent", async () => {
  const directory = await mkdtemp(join(tmpdir(), "paytm-ai-cache-"));
  vi.stubEnv("AI_CACHE_DIR", directory);
  vi.stubEnv("AI_PROVIDER", "ollama");
  vi.stubEnv("OLLAMA_ENABLED", "true");
  const provider = vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    Response.json({ message: { content: JSON.stringify({
      category: "FUEL", normalizedMerchant: "HPCL", confidence: 0.98,
      reasoning: "The transaction is for petrol.",
    }) } }),
  );
  const request = { merchantName: "HPCL", rawDescription: "HPCL PETROL PUMP", amountPaise: 32000, aiConsentGranted: true };
  try {
    expect((await classifyTransactionWithAI(request)).cached).toBe(false);
    expect((await classifyTransactionWithAI(request)).cached).toBe(true);
    expect(provider).toHaveBeenCalledTimes(1);
    expect(await readdir(directory)).toHaveLength(1);
    expect((await classifyTransactionWithAI({ ...request, amountPaise: 45000 })).cached).toBe(false);
    expect((await classifyTransactionWithAI({ ...request, aiConsentGranted: false })).aiMode).toBe("DEGRADED_FALLBACK");
    expect(provider).toHaveBeenCalledTimes(2);
  } finally {
    provider.mockRestore();
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

it.each([false, true])("replays every synthetic balance and pocket, low demand %s", lowDemand => {
  const { entries, endingPockets, endingBalancePaise } = buildSynthetic95DayHistory(undefined, undefined, lowDemand);
  const pockets = { fuel: 0, maintenance: 0, bills: 0, emergency: 0, free: 0 };
  let total = 0;
  for (const entry of entries) {
    total += entry.direction === "CREDIT" ? entry.amountPaise : -entry.amountPaise;
    for (const key of Object.keys(pockets) as (keyof typeof pockets)[]) {
      pockets[key] += entry.pocketDeltas[key];
      expect(pockets[key]).toBeGreaterThanOrEqual(0);
    }
    expect(entry.balanceAfterPaise).toBe(total);
    expect(Object.values(pockets).reduce((a, b) => a + b)).toBe(total);
  }
  expect(pockets).toEqual(endingPockets);
  const forecast = runCashFlowForecast({ entries, currentBalancePaise: endingBalancePaise, aiEnabled: true });
  expect(forecast.shortageRisk).toBe(lowDemand ? "HIGH" : "NONE");
  expect(forecast.dailyForecast).toHaveLength(14);
  expect(forecast.dailyForecast.at(-1)?.projectedCumulativeBalancePaise)
    .toBe(endingBalancePaise + forecast.projected14dNetPaise);
});
