"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Languages,
  LoaderCircle,
  ShieldCheck,
  User,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import type { ScreenTab, WalletDashboardPayload } from "@/lib/client-types";
import { SCREEN_ROUTES } from "@/lib/routes";
import { formatINR } from "@/lib/money";
import type { DemoScenarioCode } from "@/lib/scenarios";

interface TopControlBarProps {
  data: WalletDashboardPayload;
  activeTab: ScreenTab;
  busyAction: string | null;
  onTriggerScenario: (scenario: DemoScenarioCode) => Promise<void>;
  onToggleAi: (enabled: boolean) => Promise<void>;
  onToggleLanguage: (lang: "en" | "hi") => Promise<void>;
}

const NAV_LINKS: Array<{ id: ScreenTab; label: string; href: string }> = [
  { id: "dashboard", label: "Home", href: SCREEN_ROUTES.dashboard },
  { id: "wallet", label: "Wallet", href: SCREEN_ROUTES.wallet },
  { id: "income", label: "Payouts", href: SCREEN_ROUTES.income },
  { id: "forecast", label: "AI Forecast", href: SCREEN_ROUTES.forecast },
  { id: "pockets", label: "Pockets", href: SCREEN_ROUTES.pockets },
  { id: "pay", label: "Pay", href: SCREEN_ROUTES.pay },
  { id: "bfsi", label: "Services", href: SCREEN_ROUTES.bfsi },
  { id: "platform", label: "Console", href: SCREEN_ROUTES.platform },
];

export const SCENARIOS: Array<{
  code: Exclude<DemoScenarioCode, "RESET">;
  label: string;
}> = [
  { code: "A", label: "A · Normal Payout" },
  { code: "B", label: "B · Income Drop" },
  { code: "C", label: "C · Repair + Fuel" },
  { code: "D", label: "D · Batch Payout" },
  { code: "E", label: "E · Approve / Reject" },
];

export function TopControlBar({
  data,
  activeTab,
  busyAction,
  onTriggerScenario,
  onToggleAi,
  onToggleLanguage,
}: TopControlBarProps) {
  const aiMode = data.activeRecommendation?.aiMode;
  const isGeminiLive =
    data.aiConfig.geminiConfigured && aiMode === "GEMINI_LIVE";
  const isOllamaFallback = aiMode === "OLLAMA_FALLBACK";
  const lang = data.worker.preferredLanguage;

  return (
    <header className="paytm-header hidden lg:block">
      {/* Main Paytm.com-style White Header Row */}
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        {/* Paytm Wordmark */}
        <Link href="/" className="flex items-center gap-2 text-left">
          <span className="text-2xl font-extrabold tracking-tight leading-none">
            <span className="text-paytm-navy">pay</span>
            <span className="text-paytm-cyan">tm</span>
          </span>
          <span className="border-l border-border pl-2 text-xs font-bold uppercase tracking-wider text-paytm-navy">
            Flow
          </span>
        </Link>

        {/* Clean Paytm Text Navigation (Desktop) */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className={
                activeTab === item.id
                  ? "paytm-nav-link-active"
                  : "paytm-nav-link"
              }
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Right Controls: Language + Paytm Navy Account Pill */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void onToggleLanguage(lang === "en" ? "hi" : "en")}
            className="inline-flex items-center gap-1 text-xs font-semibold text-paytm-navy hover:text-paytm-cyan cursor-pointer px-2 py-1"
          >
            <Languages className="h-3.5 w-3.5 text-paytm-cyan" />
            <span>{lang === "en" ? "EN / हिं" : "हिन्दी / EN"}</span>
          </button>

          <Link
            href={SCREEN_ROUTES.platform}
            className="inline-flex items-center gap-2 rounded-full bg-paytm-navy py-1.5 pl-3.5 pr-1.5 text-xs font-semibold text-white transition-colors hover:bg-paytm-navy/90"
          >
            <span>{data.worker.name.split(" ")[0]}</span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-paytm-cyan text-white">
              <User className="h-3.5 w-3.5" />
            </span>
          </Link>
        </div>
      </div>

      {/* Slim Paytm Ice-Blue Scenario & Status Utility Strip */}
      <div className="border-t border-border/70 bg-paytm-cyan-soft/65">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 overflow-x-auto whitespace-nowrap px-4 py-1.5 text-xs">
          {/* Scenario Tabs */}
          <div className="flex shrink-0 items-center gap-0.5">
            <span className="mr-1 font-semibold text-paytm-navy">Demo:</span>
            {SCENARIOS.map((s) => {
              const active = data.demoState.activeScenario === s.code;
              return (
                <button
                  key={s.code}
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void onTriggerScenario(s.code)}
                  className={`rounded-full px-2 py-0.5 font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-paytm-navy text-white"
                      : "text-paytm-navy/80 hover:bg-white hover:text-paytm-navy"
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>

          {/* Honest AI & Ledger Status + Baseline Switch */}
          <div className="flex shrink-0 items-center gap-2 border-l border-paytm-navy/15 pl-3">
            <label className="inline-flex items-center gap-1.5 font-medium text-paytm-navy cursor-pointer">
              <span>AI Forecast</span>
              <Switch
                checked={data.forecast?.aiEnabled ?? false}
                disabled={
                  busyAction !== null || !data.worker.consent.forecasting
                }
                onCheckedChange={(checked) => void onToggleAi(checked)}
                aria-label="Toggle AI forecasting vs static baseline"
              />
              <span className="text-[11px] text-muted-foreground">
                {data.forecast?.aiEnabled ? "On" : "Baseline"}
              </span>
            </label>

            {data.reconciliation.balanced ? (
              <span className="inline-flex items-center gap-1 font-medium text-status-success">
                <ShieldCheck className="h-3.5 w-3.5" /> Reconciled
              </span>
            ) : (
              <Link
                href={SCREEN_ROUTES.platform}
                className="inline-flex items-center gap-1 font-medium text-status-danger hover:underline"
                title={`Ledger discrepancy: ${formatINR(data.reconciliation.discrepancyPaise)}. Open reconciliation details.`}
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Ledger mismatch · Check
                details
              </Link>
            )}

            {busyAction && (
              <span
                role="status"
                className="inline-flex items-center gap-1 font-medium text-paytm-navy"
              >
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> Updating
                wallet…
              </span>
            )}

            {isGeminiLive ? (
              <span className="inline-flex items-center gap-1 font-medium text-status-success">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {data.activeRecommendation?.cached ? "Gemini · Cached" : "Gemini Live"}
              </span>
            ) : isOllamaFallback ? (
              <span
                className="inline-flex items-center gap-1 font-medium text-status-info"
                title={
                  data.activeRecommendation?.degradedReason ??
                  `Gemini unavailable; running local Ollama (${data.aiConfig.ollamaModel}).`
                }
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Ollama Fallback ({data.aiConfig.ollamaModel}){data.activeRecommendation?.cached ? " · Cached" : ""}
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1 font-medium text-status-warning"
                title={
                  data.activeRecommendation?.degradedReason ??
                  "Gemini & Ollama unavailable; running deterministic fallback."
                }
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Degraded AI Mode
              </span>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
