"use client";

import React from "react";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Fuel,
  HeartPulse,
  IndianRupee,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  Wrench,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { ScreenTab, WalletDashboardPayload } from "@/lib/client-types";
import { formatINR, POCKET_KEYS, POCKET_META } from "@/lib/money";

interface DashboardScreenProps {
  data: WalletDashboardPayload;
  busyAction: string | null;
  onNavigate: (tab: ScreenTab) => void;
  onDecideRecommendation: (
    recommendationId: string,
    decision: "APPROVE" | "REJECT"
  ) => Promise<void>;
}

const POCKET_ICONS = {
  fuel: Fuel,
  maintenance: Wrench,
  bills: Receipt,
  emergency: HeartPulse,
  free: IndianRupee,
};

export function DashboardScreen({
  data,
  busyAction,
  onNavigate,
  onDecideRecommendation,
}: DashboardScreenProps) {
  const { wallet, forecast, activeRecommendation, worker } = data;
  const lang = worker.preferredLanguage;
  const totalPaise = wallet.totalBalancePaise;

  return (
    <div>
      {/* BAND 1: Crisp Paytm.com-style White Hero Section */}
      <section className="paytm-band-white border-b border-border/60">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-8 lg:grid-cols-12 lg:py-10">
          {/* Left Hero Column */}
          <div className="space-y-4 lg:col-span-6">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-paytm-cyan">
              <span className="h-2 w-2 rounded-full bg-paytm-cyan" />
              Paytm Flow · Simulated Gig Worker Wallet
            </div>

            <div className="space-y-1">
              <div className="text-sm font-medium text-muted-foreground">
                Total Stored Balance ({worker.name} · {worker.city})
              </div>
              <div className="text-4xl font-extrabold tracking-tight text-foreground tabular-nums sm:text-5xl">
                {formatINR(totalPaise)}
              </div>
            </div>

            <p className="max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
              Keep your Zomato, Blinkit &amp; Rapido payouts safe in Paytm Wallet.
              Forecast upcoming rent, fuel &amp; repair needs before cash runs
              short.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate("pay")}
                className="paytm-pill-navy"
              >
                <span>Pay Merchant / UPI</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("wallet")}
                className="paytm-pill-cyan"
              >
                <span>Open Paytm Wallet</span>
              </button>
            </div>

            {activeRecommendation?.aiMode &&
              activeRecommendation.aiMode !== "GEMINI_LIVE" && (
                <p className="text-xs text-status-warning">
                  {activeRecommendation.aiMode === "OLLAMA_FALLBACK"
                    ? `Fallback AI active: ${activeRecommendation.degradedReason}`
                    : `Template explanation (${activeRecommendation.degradedReason}).`}
                </p>
              )}
          </div>

          {/* Right Hero Column: Clean White-on-Ice Wallet Card */}
          <div className="lg:col-span-6">
            <div className="paytm-card p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="paytm-card-heading">
                    Your 5 Virtual Wallet Pockets
                  </h2>
                  <p className="paytm-caption">
                    Ledger partitions inside one wallet — not bank or investment
                    accounts
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate("pockets")}
                  className="text-xs font-semibold text-paytm-cyan hover:underline cursor-pointer"
                >
                  Customize
                </button>
              </div>

              <div className="space-y-3">
                {POCKET_KEYS.map((key) => {
                  const Icon = POCKET_ICONS[key];
                  const amt = wallet.pockets[key];
                  const pct =
                    totalPaise > 0 ? Math.round((amt / totalPaise) * 100) : 0;
                  const meta = POCKET_META[key];
                  return (
                    <div key={key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-paytm-cyan-soft text-paytm-navy">
                            <Icon className="h-4 w-4 text-paytm-cyan" />
                          </span>
                          <div>
                            <div className="font-semibold text-foreground leading-tight">
                              {lang === "hi" ? meta.labelHi : meta.label}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {meta.shortDesc}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="paytm-amount text-sm text-foreground">
                            {formatINR(amt)}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {pct}%
                          </div>
                        </div>
                      </div>
                      <Progress value={pct} className="h-1.5" />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BAND 2: Iconic Paytm Cyan (#00BAF2) Quick Actions Strip */}
      <section className="paytm-band-cyan">
        <div className="mx-auto max-w-6xl px-4 py-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">
              Quick Actions &amp; Smart Services on Paytm Flow
            </h2>
            <span className="text-xs font-medium text-white/90">
              {data.demoState.scenarioLabel}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <button
              type="button"
              onClick={() => onNavigate("pay")}
              className="paytm-cyan-tile"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-paytm-navy">
                <Fuel className="h-5 w-5" />
              </span>
              <div className="text-sm font-semibold">Fuel &amp; Garage Pay</div>
              <div className="text-xs text-white/85">Auto-categorized UPI</div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("income")}
              className="paytm-cyan-tile"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-paytm-navy">
                <IndianRupee className="h-5 w-5" />
              </span>
              <div className="text-sm font-semibold">Platform Payouts</div>
              <div className="text-xs text-white/85">95-day income history</div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("forecast")}
              className="paytm-cyan-tile"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-paytm-navy">
                <TrendingUp className="h-5 w-5" />
              </span>
              <div className="text-sm font-semibold">14-Day Forecast</div>
              <div className="text-xs text-white/85">
                {forecast?.shortageRisk === "NONE"
                  ? "Cash flow healthy"
                  : `${forecast?.shortageRisk} shortage alert`}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("bfsi")}
              className="paytm-cyan-tile"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-paytm-navy">
                <HeartPulse className="h-5 w-5" />
              </span>
              <div className="text-sm font-semibold">Partner Services</div>
              <div className="text-xs text-white/85">Credit &amp; Insurance info</div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("platform")}
              className="paytm-cyan-tile col-span-2 sm:col-span-1"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-paytm-navy">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div className="text-sm font-semibold">Enterprise Console</div>
              <div className="text-xs text-white/85">Batch payouts &amp; DPDP</div>
            </button>
          </div>
        </div>
      </section>

      {/* BAND 3: Soft Grey (#F5F7FA) Two-Card Feature Row */}
      <section className="paytm-band-grey">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-12">
          {/* Card 1: Bilingual Recommendation */}
          <div className="paytm-card p-6 lg:col-span-7 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="paytm-card-heading">
                  {lang === "hi"
                    ? "स्मार्ट पॉकेट सुझाव (Smart Split Plan)"
                    : "Recommended Pocket Allocation"}
                </h2>
                {activeRecommendation && (
                  <span
                    className={
                      activeRecommendation.status === "PENDING"
                        ? "status-pill-info"
                        : activeRecommendation.status === "REJECTED"
                          ? "status-pill-warning"
                          : "status-pill-success"
                    }
                  >
                    {activeRecommendation.status}
                  </span>
                )}
              </div>

              {activeRecommendation && (
                <>
                  <p className="text-xs text-muted-foreground">
                    {activeRecommendation.triggerReason}
                  </p>
                  <div className="rounded-xl bg-paytm-ice p-4 text-sm leading-relaxed text-foreground">
                    {lang === "hi"
                      ? activeRecommendation.explanationHi
                      : activeRecommendation.explanationEn}
                  </div>
                  <details className="text-xs text-muted-foreground">
                    <summary className="cursor-pointer font-semibold text-paytm-navy">
                      {lang === "hi"
                        ? "Read in English"
                        : "हिन्दी में पढ़ें (Read in Hindi)"}
                    </summary>
                    <p className="mt-2 rounded-lg bg-paytm-ice p-3 text-foreground">
                      {lang === "hi"
                        ? activeRecommendation.explanationEn
                        : activeRecommendation.explanationHi}
                    </p>
                  </details>
                </>
              )}
            </div>

            {activeRecommendation?.status === "PENDING" ? (
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <Button
                  size="sm"
                  disabled={busyAction !== null}
                  onClick={() =>
                    void onDecideRecommendation(
                      activeRecommendation.recommendationId,
                      "APPROVE"
                    )
                  }
                  className="rounded-full bg-paytm-navy px-5 text-white hover:bg-paytm-navy/90 gap-1.5"
                >
                  <Check className="h-3.5 w-3.5" /> Approve Split
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busyAction !== null}
                  onClick={() => onNavigate("pockets")}
                  className="rounded-full px-4 gap-1.5"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" /> Modify Sliders
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busyAction !== null}
                  onClick={() =>
                    void onDecideRecommendation(
                      activeRecommendation.recommendationId,
                      "REJECT"
                    )
                  }
                  className="rounded-full text-status-danger hover:bg-status-danger-bg gap-1"
                >
                  <X className="h-3.5 w-3.5" /> Reject
                </Button>
              </div>
            ) : (
              <div className="mt-4 text-xs text-muted-foreground">
                Worker decision recorded. Balances only change upon your
                explicit approval.
              </div>
            )}
          </div>

          {/* Card 2: 14-Day Cash Flow Summary */}
          <div className="paytm-card p-6 lg:col-span-5 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="paytm-card-heading">14-Day Cash-Flow Check</h2>
                <span className="text-xs font-medium text-paytm-cyan">
                  {forecast?.aiEnabled ? "Seasonal EWMA" : "Static Baseline"}
                </span>
              </div>

              {forecast && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-paytm-ice p-3.5">
                      <div className="paytm-caption">Projected Income</div>
                      <div className="paytm-amount mt-1 text-lg text-foreground">
                        {formatINR(forecast.projected14dIncomePaise)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-paytm-ice p-3.5">
                      <div className="paytm-caption">Upcoming Outflows</div>
                      <div className="paytm-amount mt-1 text-lg text-foreground">
                        {formatINR(forecast.projected14dObligationsPaise)}
                      </div>
                    </div>
                  </div>

                  {forecast.shortageRisk !== "NONE" ? (
                    <div className="rounded-xl bg-status-danger-bg p-3.5 text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-status-danger">
                        <ShieldAlert className="h-4 w-4" />
                        <span>
                          {forecast.shortageRisk} Shortage Alert:{" "}
                          {formatINR(forecast.shortageAmountPaise)}
                        </span>
                      </div>
                      <p className="mt-1 text-foreground/85">
                        Projected cash shortfall by {forecast.shortageDate}{" "}
                        (7-day earnings changed {forecast.incomeDeltaPct}%).
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-status-success-bg p-3.5 text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-status-success">
                        <ShieldCheck className="h-4 w-4" />
                        <span>Bills &amp; Fuel Covered</span>
                      </div>
                      <p className="mt-1 text-foreground/85">
                        Avg daily income{" "}
                        {formatINR(forecast.recent7dAvgIncomePaise)} comfortably
                        covers upcoming rent and electricity.
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigate("forecast")}
              className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-paytm-navy hover:text-paytm-cyan cursor-pointer"
            >
              <span>View Forecast Chart &amp; Model Accuracy</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* BAND 4: Clean White Passbook / Recent Activity */}
      <section className="paytm-band-white border-t border-border/60">
        <div className="mx-auto max-w-6xl px-4 py-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="paytm-card-heading">Paytm Passbook &amp; Ledger</h2>
              <p className="paytm-caption">
                Recent settlements and categorized merchant payments
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("income")}
              className="text-sm font-semibold text-paytm-cyan hover:underline cursor-pointer"
            >
              Full History →
            </button>
          </div>

          <div className="divide-y divide-border rounded-2xl border border-border/80 bg-card px-4">
            {data.recentTransactions.slice(0, 7).map((tx) => (
              <div
                key={tx.entryId}
                className="flex items-center justify-between gap-3 py-3.5 text-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      tx.direction === "CREDIT"
                        ? "bg-status-success-bg text-status-success"
                        : tx.direction === "DEBIT"
                          ? "bg-paytm-ice text-paytm-navy"
                          : "bg-paytm-cyan-soft text-paytm-cyan"
                    }`}
                  >
                    {tx.direction === "CREDIT" ? (
                      <ArrowDownLeft className="h-4 w-4" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-foreground">
                      {tx.description}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(tx.occurredAt).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                      })}{" "}
                      · {tx.category.replace(/_/g, " ")}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className={`paytm-amount ${
                      tx.direction === "CREDIT"
                        ? "text-status-success"
                        : "text-foreground"
                    }`}
                  >
                    {tx.direction === "CREDIT"
                      ? `+${formatINR(tx.amountPaise)}`
                      : tx.direction === "DEBIT"
                        ? `-${formatINR(tx.amountPaise)}`
                        : "Reallocated"}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Bal {formatINR(tx.balanceAfterPaise)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
