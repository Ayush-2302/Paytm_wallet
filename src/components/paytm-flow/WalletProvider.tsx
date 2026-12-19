"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import type { ScreenTab, WalletDashboardPayload } from "@/lib/client-types";
import { getScreenFromPathname, SCREEN_ROUTES } from "@/lib/routes";
import type { DemoScenarioCode } from "@/lib/scenarios";
import type { ConsentState, PocketKey, PocketsMap } from "@/lib/types";

interface WalletContextValue {
  data: WalletDashboardPayload | null;
  activeTab: ScreenTab;
  loading: boolean;
  busyAction: string | null;
  errorMsg: string | null;
  fetchWallet: () => Promise<void>;
  navigateTo: (tab: ScreenTab) => void;
  triggerScenario: (scenario: DemoScenarioCode) => Promise<void>;
  toggleAi: (aiEnabled: boolean) => Promise<void>;
  toggleLanguage: (lang: "en" | "hi") => Promise<void>;
  decideRecommendation: (
    recommendationId: string,
    decision: "APPROVE" | "MODIFY" | "REJECT",
    modifiedPockets?: PocketsMap
  ) => Promise<void>;
  triggerPayoutWebhook: (payload: {
    platformName: "Zomato" | "Swiggy" | "Blinkit" | "Rapido";
    amountPaise: number;
    idempotencyKey: string;
    description: string;
  }) => Promise<{ status: string; message?: string }>;
  payMerchant: (payload: {
    preferredPocket?: PocketKey;
    merchantName: string;
    rawDescription: string;
    amountPaise: number;
    idempotencyKey: string;
  }) => Promise<{
    status: string;
    ledgerEntry?: WalletDashboardPayload["recentTransactions"][number];
    classification?: {
      category: string;
      normalizedMerchant: string;
      confidence: number;
      reasoning: string;
      source: string;
      aiMode: string;
      degradedReason: string | null;
    };
    error?: string;
  }>;
  dispatchBatch: (payload: {
    platformName: "Zomato" | "Swiggy" | "Blinkit" | "Rapido";
    batchId: string;
    idempotencyKey: string;
    payouts: Array<{
      workerId: string;
      workerLabel: string;
      amountPaise: number;
      description: string;
    }>;
  }) => Promise<{ status: string; message?: string }>;
  runReconcile: () => Promise<void>;
  updateConsent: (consent: ConsentState) => Promise<void>;
}

const WalletContext = createContext<WalletContextValue | null>(null);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const activeTab = getScreenFromPathname(pathname);

  const [data, setData] = useState<WalletDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchWallet = useCallback(async () => {
    try {
      const res = await fetch("/api/wallet", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to load wallet data");
      }
      setData(json as WalletDashboardPayload);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to connect to server"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/wallet", { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || "Failed to load wallet data");
        }
        return json as WalletDashboardPayload;
      })
      .then((json) => {
        if (!active) return;
        setData(json);
        setErrorMsg(null);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error ? err.message : "Failed to connect to server"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const navigateTo = useCallback(
    (tab: ScreenTab) => {
      router.push(SCREEN_ROUTES[tab]);
    },
    [router]
  );

  async function runAction<T>(label: string, fn: () => Promise<T>): Promise<T> {
    setBusyAction(label);
    setErrorMsg(null);
    try {
      const result = await fn();
      await fetchWallet();
      return result;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Action failed");
      throw err;
    } finally {
      setBusyAction(null);
    }
  }

  async function triggerScenario(scenario: DemoScenarioCode) {
    await runAction(`Scenario ${scenario}`, async () => {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Scenario trigger failed");

      if (scenario === "B") router.push(SCREEN_ROUTES.forecast);
      else if (scenario === "C") router.push(SCREEN_ROUTES.dashboard);
      else if (scenario === "D") router.push(SCREEN_ROUTES.platform);
      else if (scenario === "E") router.push(SCREEN_ROUTES.pockets);
      else if (scenario === "A" || scenario === "RESET") {
        router.push(SCREEN_ROUTES.dashboard);
      }
      return json;
    }).catch(() => undefined);
  }

  async function toggleAi(aiEnabled: boolean) {
    await runAction("AI Toggle", async () => {
      const res = await fetch("/api/ai/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aiEnabled }),
      });
      if (!res.ok) throw new Error("Failed to toggle AI mode");
      return res.json();
    });
  }

  async function toggleLanguage(preferredLanguage: "en" | "hi") {
    await runAction("Language Toggle", async () => {
      const res = await fetch("/api/ai/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredLanguage }),
      });
      if (!res.ok) throw new Error("Failed to switch language");
      return res.json();
    });
  }

  async function decideRecommendation(
    recommendationId: string,
    decision: "APPROVE" | "MODIFY" | "REJECT",
    modifiedPockets?: PocketsMap
  ) {
    await runAction(`Decision ${decision}`, async () => {
      const res = await fetch("/api/recommendations/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recommendationId,
          decision,
          modifiedPockets,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Decision failed");
      return json;
    });
  }

  async function triggerPayoutWebhook(payload: {
    platformName: "Zomato" | "Swiggy" | "Blinkit" | "Rapido";
    amountPaise: number;
    idempotencyKey: string;
    description: string;
  }) {
    return runAction("Payout Webhook", async () => {
      const res = await fetch("/api/webhooks/payout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workerId: data?.worker.workerId ?? "worker-rakesh-01",
          ...payload,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Payout webhook failed");
      return json as { status: string; message?: string };
    });
  }

  async function payMerchant(payload: {
    preferredPocket?: PocketKey;
    merchantName: string;
    rawDescription: string;
    amountPaise: number;
    idempotencyKey: string;
  }) {
    return runAction("Merchant Pay", async () => {
      const res = await fetch("/api/payments/merchant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workerId: data?.worker.workerId ?? "worker-rakesh-01",
          ...payload,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        return { status: "ERROR", error: json.error || "Payment failed" };
      }
      return json;
    });
  }

  async function dispatchBatch(payload: {
    platformName: "Zomato" | "Swiggy" | "Blinkit" | "Rapido";
    batchId: string;
    idempotencyKey: string;
    payouts: Array<{
      workerId: string;
      workerLabel: string;
      amountPaise: number;
      description: string;
    }>;
  }) {
    return runAction("Batch Payout", async () => {
      const res = await fetch("/api/platform/batch-payout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Batch payout failed");
      return json as { status: string; message?: string };
    });
  }

  async function runReconcile() {
    await runAction("Reconcile", async () => {
      const res = await fetch("/api/reconcile", { method: "POST" });
      if (!res.ok) throw new Error("Reconciliation check failed");
      return res.json();
    });
  }

  async function updateConsent(consent: ConsentState) {
    await runAction("Consent Update", async () => {
      const res = await fetch("/api/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(consent),
      });
      if (!res.ok) throw new Error("Consent update failed");
      return res.json();
    });
  }

  return (
    <WalletContext.Provider
      value={{
        data,
        activeTab,
        loading,
        busyAction,
        errorMsg,
        fetchWallet,
        navigateTo,
        triggerScenario,
        toggleAi,
        toggleLanguage,
        decideRecommendation,
        triggerPayoutWebhook,
        payMerchant,
        dispatchBatch,
        runReconcile,
        updateConsent,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error("useWallet must be used inside WalletProvider");
  }
  return ctx;
}
