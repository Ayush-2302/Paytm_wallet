import { z } from "zod";

export type PocketKey = "fuel" | "maintenance" | "bills" | "emergency" | "free";

export interface PocketsMap {
  fuel: number;
  maintenance: number;
  bills: number;
  emergency: number;
  free: number;
}

export const PocketsMapSchema = z.object({
  fuel: z.number().int().nonnegative(),
  maintenance: z.number().int().nonnegative(),
  bills: z.number().int().nonnegative(),
  emergency: z.number().int().nonnegative(),
  free: z.number().int().nonnegative(),
});

export const TRANSACTION_CATEGORIES = [
  "PLATFORM_PAYOUT",
  "FUEL",
  "MAINTENANCE",
  "UTILITY_BILL",
  "GROCERY_HOUSEHOLD",
  "FOOD_SNACK",
  "MEDICAL_EMERGENCY",
  "ALLOCATION_TRANSFER",
  "OTHER",
] as const;

export type TransactionCategory = (typeof TRANSACTION_CATEGORIES)[number];

export const CLASSIFICATION_SOURCES = [
  "GEMINI_LLM",
  "OLLAMA_LLM",
  "DETERMINISTIC_FALLBACK",
  "SYSTEM",
] as const;
export type ClassificationSource = (typeof CLASSIFICATION_SOURCES)[number];

export const AI_MODES = [
  "GEMINI_LIVE",
  "OLLAMA_FALLBACK",
  "DEGRADED_FALLBACK",
] as const;
export type AiMode = (typeof AI_MODES)[number];

export type ScenarioId = "DEFAULT" | "A" | "B" | "C" | "D" | "E";

export const ConsentSchema = z.object({
  forecasting: z.boolean(),
  aiClassification: z.boolean(),
  bfsiDiscovery: z.boolean(),
  platformDataShare: z.boolean(),
});

export type ConsentState = z.infer<typeof ConsentSchema>;

export const ClassificationOutputSchema = z.object({
  category: z.enum([
    "FUEL",
    "MAINTENANCE",
    "UTILITY_BILL",
    "GROCERY_HOUSEHOLD",
    "FOOD_SNACK",
    "MEDICAL_EMERGENCY",
    "OTHER",
  ]),
  normalizedMerchant: z.string().trim().min(1).max(80),
  confidence: z.number().min(0).max(1),
  reasoning: z.string().trim().min(3).max(220),
});

export type ClassificationOutput = z.infer<typeof ClassificationOutputSchema>;

export const BilingualExplanationSchema = z.object({
  explanationEn: z.string().trim().min(10).max(600),
  explanationHi: z.string().trim().min(10).max(700),
});

export type BilingualExplanation = z.infer<typeof BilingualExplanationSchema>;

export const PayoutWebhookSchema = z.object({
  workerId: z.string().trim().min(1).default("worker-rakesh-01"),
  platformName: z.enum(["Zomato", "Swiggy", "Blinkit", "Rapido"]),
  amountPaise: z.number().int().positive().max(10_000_000),
  idempotencyKey: z.string().trim().min(4).max(120),
  description: z.string().trim().min(2).max(200).optional(),
});

export const MerchantPaymentSchema = z.object({
  workerId: z.string().trim().min(1).default("worker-rakesh-01"),
  merchantName: z.string().trim().min(1).max(100),
  rawDescription: z.string().trim().min(2).max(240),
  amountPaise: z.number().int().positive().max(10_000_000),
  idempotencyKey: z.string().trim().min(4).max(120),
  preferredPocket: z
    .enum(["fuel", "maintenance", "bills", "emergency", "free"])
    .optional(),
});

export const BatchPayoutSchema = z.object({
  platformName: z.enum(["Zomato", "Swiggy", "Blinkit", "Rapido"]),
  batchId: z.string().trim().min(3).max(80),
  idempotencyKey: z.string().trim().min(4).max(120),
  payouts: z
    .array(
      z.object({
        workerId: z.string().trim().min(1),
        workerLabel: z.string().trim().min(1),
        amountPaise: z.number().int().positive().max(10_000_000),
        description: z.string().trim().min(2).max(200),
      })
    )
    .min(1)
    .max(50)
    .refine(items => new Set(items.map(p => p.workerId)).size === items.length, "Duplicate worker"),
});

export const RecommendationDecisionSchema = z.object({
  recommendationId: z.string().trim().min(1),
  decision: z.enum(["APPROVE", "MODIFY", "REJECT"]),
  modifiedPockets: PocketsMapSchema.optional(),
  idempotencyKey: z.string().trim().min(4).max(120).optional(),
}).refine(value => value.decision !== "MODIFY" || value.modifiedPockets !== undefined, "Missing modified pockets");

export const ScenarioTriggerSchema = z.object({
  scenario: z.enum(["A", "B", "C", "D", "E", "RESET"]),
});

export interface DailyForecastPoint {
  date: string;
  dayLabel: string;
  predictedIncomePaise: number;
  predictedExpensePaise: number;
  lowerBoundIncomePaise: number;
  upperBoundIncomePaise: number;
  projectedNetPaise: number;
  projectedCumulativeBalancePaise: number;
  scheduledObligationLabel?: string;
}

export interface BacktestMetrics {
  trainDays: number;
  testDays: number;
  modelMaePaise: number;
  modelRmsePaise: number;
  modelMapePct: number;
  baselineMaePaise: number;
  baselineRmsePaise: number;
  baselineMapePct: number;
  maeImprovementPct: number;
  evaluationNote: string;
}

export interface ForecastOutput {
  horizonDays: number;
  aiEnabled: boolean;
  modelType: "SEASONAL_HOLT_EWMA_REGRESSION" | "HISTORICAL_AVERAGE_BASELINE";
  dailyForecast: DailyForecastPoint[];
  projected14dIncomePaise: number;
  projected14dObligationsPaise: number;
  projected14dNetPaise: number;
  shortageRisk: "NONE" | "MODERATE" | "HIGH";
  shortageAmountPaise: number;
  shortageDate: string | null;
  recent7dAvgIncomePaise: number;
  prior30dAvgIncomePaise: number;
  incomeDeltaPct: number;
  evaluation: BacktestMetrics;
}

export interface ReconciliationResult {
  balanced: boolean;
  walletTotalPaise: number;
  pocketsSumPaise: number;
  ledgerNetPaise: number;
  totalCreditsPaise: number;
  totalDebitsPaise: number;
  negativePockets: PocketKey[];
  checkedAt: string;
  discrepancyPaise: number;
}
