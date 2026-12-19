"use client";

import Link from "next/link";
import React, { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CheckCircle2, Copy, Send, Webhook } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { WalletDashboardPayload } from "@/lib/client-types";
import { formatINR, toPaise } from "@/lib/money";

interface IncomeScreenProps {
  data: WalletDashboardPayload;
  busyAction: string | null;
  onTriggerPayoutWebhook: (payload: {
    platformName: "Zomato" | "Swiggy" | "Blinkit" | "Rapido";
    amountPaise: number;
    idempotencyKey: string;
    description: string;
  }) => Promise<{ status: string; message?: string }>;
}

export function IncomeScreen({
  data,
  busyAction,
  onTriggerPayoutWebhook,
}: IncomeScreenProps) {
  const [platformName, setPlatformName] = useState<
    "Zomato" | "Swiggy" | "Blinkit" | "Rapido"
  >("Zomato");
  const [amountRupees, setAmountRupees] = useState("1850");
  const [description, setDescription] = useState(
    "Evening Surge + Rain Incentive Payout",
  );
  const [idempotencyKey, setIdempotencyKey] = useState(
    () => `wh_zom_${Date.now()}`,
  );
  const [lastResult, setLastResult] = useState<{
    status: string;
    message: string;
  } | null>(null);

  const chartData = data.dailyHistory.slice(-45).map((d) => {
    const income = Math.round(d.incomePaise / 100);
    const expense = Math.round(d.expensePaise / 100);
    const note =
      d.billPaise > 100_000
        ? "Monthly Bill / Rent / EMI"
        : d.maintenancePaise > 40_000
          ? "Bike Servicing"
          : "";
    return {
      date: d.dateKey.slice(5),
      income,
      expense,
      note,
    };
  });

  const avgIncomeRupees =
    chartData.length > 0
      ? Math.round(
          chartData.reduce((s, d) => s + d.income, 0) / chartData.length,
        )
      : 0;

  const peakIncomePoint = chartData.reduce(
    (best, d) => (d.income > best.income ? d : best),
    chartData[0] ?? { date: "", income: 0, expense: 0, note: "" },
  );

  const majorSpendDays = chartData.filter((d) => d.note !== "").slice(-3);

  const syntheticCount = data.recentTransactions.filter(
    (t) => t.isSynthetic,
  ).length;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const rupeesNum = Number(amountRupees);
    if (!Number.isFinite(rupeesNum) || rupeesNum <= 0) return;

    const res = await onTriggerPayoutWebhook({
      platformName,
      amountPaise: toPaise(rupeesNum),
      idempotencyKey,
      description,
    }).catch(() => null);
    if (!res) return;
    setLastResult({
      status: res.status,
      message:
        res.status === "IDEMPOTENT_REPLAY"
          ? "Payout already received. Your balance is unchanged."
          : `Received ${formatINR(toPaise(rupeesNum))} from ${platformName}. Forecast updated.`,
    });
  }

  return (
    <div className="flow-ordered space-y-5">
      {/* 95-Day Synthetic History Chart */}
      <Card className="paytm-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="paytm-section-heading">
                Income & Expense History (Last 45 of 95 Days)
              </CardTitle>
              <CardDescription>
                Clearly labelled synthetic baseline dataset ({syntheticCount}+
                seeded entries) + live simulated platform webhooks.
              </CardDescription>
            </div>
            <span className="status-pill-info">Synthetic + Live Ledger</span>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {/* Plain-English Chart Legend & Key Highlights */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-paytm-ice px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <span className="h-2.5 w-2.5 rounded-full bg-paytm-cyan" />
                Money Earned (Payouts)
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <span className="h-2.5 w-2.5 rounded-full bg-paytm-navy" />
                Money Spent (Fuel, Food, Bills)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
              <span>
                Avg Earned:{" "}
                <strong className="text-paytm-navy">
                  ₹{avgIncomeRupees}/day
                </strong>
              </span>
              {peakIncomePoint.date && (
                <span>
                  Best Day:{" "}
                  <strong className="text-paytm-navy">
                    {peakIncomePoint.date} (₹{peakIncomePoint.income})
                  </strong>
                </span>
              )}
              {majorSpendDays.length > 0 && (
                <span>
                  Big Bill Days:{" "}
                  <strong className="text-status-danger">
                    {majorSpendDays.map((d) => d.date).join(", ")}
                  </strong>
                </span>
              )}
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 14, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  interval={5}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickFormatter={(v) => `₹${v}`}
                />
                <Tooltip
                  formatter={(value, name) => [`₹${value}`, String(name)]}
                  labelFormatter={(label, payload) => {
                    const note = payload?.[0]?.payload?.note;
                    return note ? `Date ${label} — ${note}` : `Date ${label}`;
                  }}
                  contentStyle={{
                    borderRadius: "10px",
                    borderColor: "var(--border)",
                    fontSize: "12px",
                  }}
                />
                {avgIncomeRupees > 0 && (
                  <ReferenceLine
                    y={avgIncomeRupees}
                    stroke="var(--paytm-navy)"
                    strokeDasharray="4 4"
                    strokeOpacity={0.6}
                  />
                )}
                {majorSpendDays.map((d) => (
                  <ReferenceLine
                    key={d.date}
                    x={d.date}
                    stroke="var(--status-danger)"
                    strokeDasharray="3 3"
                    strokeOpacity={0.45}
                  />
                ))}
                <Area
                  type="monotone"
                  dataKey="income"
                  name="Money Earned"
                  stroke="var(--chart-1)"
                  fill="var(--paytm-cyan-soft)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name="Money Spent"
                  stroke="var(--chart-2)"
                  fill="var(--muted)"
                  strokeWidth={1.75}
                />
                {peakIncomePoint.date && (
                  <ReferenceDot
                    x={peakIncomePoint.date}
                    y={peakIncomePoint.income}
                    r={4}
                    fill="var(--paytm-cyan)"
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Simulated Platform Payout Webhook + Idempotency Tester */}
      <Card className="paytm-card flow-first">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Webhook className="h-4 w-4 text-paytm-cyan" />
            <CardTitle className="paytm-section-heading">
              Receive a payout
            </CardTitle>
          </div>
          <CardDescription>
            Simulate gig earnings paid into your Paytm Wallet. Review the
            suggested pocket split after you receive the money.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="wh-platform">Gig Platform</Label>
              <Select
                disabled={!!lastResult || !!busyAction}
                value={platformName}
                onValueChange={(v) => {
                  if (v)
                    setPlatformName(
                      v as "Zomato" | "Swiggy" | "Blinkit" | "Rapido",
                    );
                }}
              >
                <SelectTrigger id="wh-platform">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Zomato">Zomato</SelectItem>
                  <SelectItem value="Swiggy">Swiggy</SelectItem>
                  <SelectItem value="Blinkit">Blinkit</SelectItem>
                  <SelectItem value="Rapido">Rapido</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wh-amount">Payout Amount (₹)</Label>
              <Input
                id="wh-amount"
                readOnly={!!lastResult || !!busyAction}
                type="number"
                min={0.01}
                step={0.01}
                max={50000}
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wh-desc">Settlement Description</Label>
              <Input
                id="wh-desc"
                readOnly={!!lastResult || !!busyAction}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <details>
                <summary className="cursor-pointer py-2 text-sm font-medium">
                  Advanced · Payout reference
                </summary>
                <Label htmlFor="wh-key">Idempotency Key</Label>
                <div className="flex gap-2">
                  <Input
                    id="wh-key"
                    readOnly={!!lastResult || !!busyAction}
                    value={idempotencyKey}
                    onChange={(e) => setIdempotencyKey(e.target.value)}
                    required
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setIdempotencyKey(
                        `wh_${platformName.toLowerCase().slice(0, 3)}_${Date.now()}`,
                      )
                    }
                    disabled={!!lastResult || !!busyAction}
                    title="Generate fresh idempotency key"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </details>
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                disabled={
                  busyAction !== null || !data.worker.consent.platformDataShare
                }
                className="w-full sm:w-auto rounded-full bg-paytm-navy px-6 text-white hover:bg-paytm-navy/90 gap-1.5"
              >
                <Send className="h-3.5 w-3.5" />
                {data.worker.consent.platformDataShare
                  ? lastResult
                    ? "Replay payout"
                    : "Receive payout"
                  : "Settlement sync paused"}
              </Button>

              {lastResult && (
                <div
                  className={
                    lastResult.status === "IDEMPOTENT_REPLAY"
                      ? "status-pill-warning"
                      : "status-pill-success"
                  }
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{lastResult.message}</span>
                </div>
              )}
            </div>
            {lastResult && (
              <div className="grid gap-3 sm:col-span-2">
                <Link className="flow-primary" href="/pockets">
                  Review pocket split
                </Link>
                <button
                  type="button"
                  disabled={!!busyAction}
                  className="min-h-11 text-sm font-semibold text-paytm-navy"
                  onClick={() => {
                    setIdempotencyKey("wh_" + Date.now());
                    setLastResult(null);
                  }}
                >
                  Start another payout
                </button>
              </div>
            )}
            {!data.worker.consent.platformDataShare && (
              <Link className="font-semibold text-paytm-navy" href="/platform">
                Manage settlement consent →
              </Link>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Payout Credits Log */}
      <Card className="paytm-card">
        <CardHeader>
          <CardTitle className="paytm-section-heading">
            Recent Platform Settlements
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {data.recentTransactions
            .filter((t) => t.direction === "CREDIT")
            .slice(0, 10)
            .map((tx) => (
              <div
                key={tx.entryId}
                className="flex items-center justify-between py-2 text-sm"
              >
                <div>
                  <div className="font-medium text-paytm-navy">
                    {tx.description}
                  </div>
                  <div className="paytm-caption">
                    {tx.platformName || "Platform"} · Key:{" "}
                    <code className="font-mono">{tx.idempotencyKey}</code> ·{" "}
                    {tx.isSynthetic ? "Synthetic" : "Simulated payout"}
                  </div>
                </div>
                <div className="paytm-amount text-status-success">
                  +{formatINR(tx.amountPaise)}
                </div>
              </div>
            ))}
        </CardContent>
      </Card>
    </div>
  );
}
