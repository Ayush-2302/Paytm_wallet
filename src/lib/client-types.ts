import type {
  AiMode,
  BacktestMetrics,
  ClassificationSource,
  ConsentState,
  DailyForecastPoint,
  PocketKey,
  PocketsMap,
  ReconciliationResult,
  ScenarioId,
  TransactionCategory,
} from "./types";

export interface WalletDashboardPayload {
  worker: {
    workerId: string;
    name: string;
    phoneMasked: string;
    city: string;
    vehicleType: string;
    platforms: string[];
    kycTier: string;
    aiEnabled: boolean;
    preferredLanguage: "en" | "hi";
    consent: ConsentState & { updatedAt: string };
    staticAllocationRatios: Record<PocketKey, number>;
  };
  wallet: {
    workerId: string;
    totalBalancePaise: number;
    pockets: PocketsMap;
    reconciliationVersion: number;
    lastReconciledAt: string;
  };
  reconciliation: ReconciliationResult;
  forecast: {
    forecastId: string;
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
    scenarioTag: string;
  } | null;
  baselineForecast: {
    projected14dIncomePaise: number;
    projected14dObligationsPaise: number;
    projected14dNetPaise: number;
    shortageRisk: "NONE" | "MODERATE" | "HIGH";
    shortageAmountPaise: number;
    dailyForecast: DailyForecastPoint[];
  } | null;
  activeRecommendation: {
    recommendationId: string;
    forecastId: string;
    status: "PENDING" | "APPROVED" | "MODIFIED" | "REJECTED";
    triggerReason: string;
    totalBalanceAtCreationPaise: number;
    recommendedPockets: PocketsMap;
    approvedPockets?: PocketsMap;
    baselineStaticPockets: PocketsMap;
    explanationEn: string;
    explanationHi: string;
    aiMode: AiMode;
    degradedReason: string | null;
    cached?: boolean;
    createdAt: string;
  } | null;
  recommendationHistory: Array<{
    recommendationId: string;
    status: "PENDING" | "APPROVED" | "MODIFIED" | "REJECTED";
    triggerReason: string;
    recommendedPockets: PocketsMap;
    approvedPockets?: PocketsMap;
    aiMode: AiMode;
    createdAt: string;
    decidedAt?: string | null;
  }>;
  recentTransactions: Array<{
    entryId: string;
    idempotencyKey: string;
    type: string;
    direction: "CREDIT" | "DEBIT" | "INTERNAL";
    amountPaise: number;
    pocket: string;
    pocketDeltas: PocketsMap;
    balanceAfterPaise: number;
    description: string;
    rawDescription: string;
    merchantName?: string;
    platformName?: string;
    category: TransactionCategory;
    classificationSource: ClassificationSource;
    classificationConfidence: number;
    isSynthetic: boolean;
    occurredAt: string;
  }>;
  dailyHistory: Array<{
    dateKey: string;
    incomePaise: number;
    expensePaise: number;
    fuelPaise: number;
    maintenancePaise: number;
    billPaise: number;
  }>;
  auditLogs: Array<{
    logId: string;
    actor: string;
    action: string;
    summary: string;
    aiDegraded: boolean;
    createdAt: string;
  }>;
  platformConsole: {
    batches: Array<{
      batchId: string;
      platformName: string;
      idempotencyKey: string;
      totalAmountPaise: number;
      workerCount: number;
      reconciled: boolean;
      createdAt: string;
      items: Array<{
        workerId: string;
        workerLabel: string;
        amountPaise: number;
        status: string;
      }>;
    }>;
    fleetCount: number;
    totalFleetBalancePaise: number;
    fleetWorkers: Array<{
      workerId: string;
      name: string;
      city: string;
      platforms: string[];
      balancePaise: number;
    }>;
  };
  demoState: {
    activeScenario: ScenarioId;
    scenarioLabel: string;
  };
  aiConfig: {
    geminiConfigured: boolean;
    model: string;
    ollamaEnabled: boolean;
    ollamaModel: string;
  };
}

export type ScreenTab =
  | "dashboard"
  | "wallet"
  | "income"
  | "forecast"
  | "pockets"
  | "pay"
  | "bfsi"
  | "platform";
