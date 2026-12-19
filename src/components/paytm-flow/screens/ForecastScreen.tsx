"use client";

import Link from "next/link";
import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, ShieldCheck, TrendingDown, TrendingUp } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { WalletDashboardPayload } from "@/lib/client-types";
import { formatINR } from "@/lib/money";

interface ForecastScreenProps {
  data: WalletDashboardPayload;
  busyAction: string | null;
  onToggleAi: (enabled: boolean) => Promise<void>;
}

export function ForecastScreen({
  data,
  busyAction,
  onToggleAi,
}: ForecastScreenProps) {
  const { forecast, baselineForecast, worker } = data;
  if (!forecast) return null;

  const chartData = forecast.dailyForecast.map((pt, i) => ({
    date: pt.date,
    day: pt.date.slice(5),
    income: Math.round(pt.predictedIncomePaise / 100),
    expense: Math.round(pt.predictedExpensePaise / 100),
    cumulative: Math.round(pt.projectedCumulativeBalancePaise / 100),
    baselineCumulative: baselineForecast?.dailyForecast[i]
      ? Math.round(
          baselineForecast.dailyForecast[i].projectedCumulativeBalancePaise / 100
        )
      : undefined,
    bill: pt.scheduledObligationLabel ?? "",
    billShort: pt.scheduledObligationLabel
      ? pt.scheduledObligationLabel
          .replace(" Due", "")
          .replace("Two-Wheeler ", "")
          .replace(" Bill", "")
      : "",
  }));

  const obligationDays = chartData.filter((d) => d.billShort !== "");
  const shortagePoint = forecast.shortageDate
    ? chartData.find((d) => d.date === forecast.shortageDate)
    : undefined;
  const firstNegativeDay = chartData.find((d) => d.cumulative < 0);
  const avgPredictedIncome =
    chartData.length > 0
      ? Math.round(
          chartData.reduce((s, d) => s + d.income, 0) / chartData.length
        )
      : 0;

  const evalMetrics = forecast.evaluation;

  return (
    <div className="space-y-5">
      {/* Shortage / Health Banner */}
      {forecast.shortageRisk !== "NONE" ? (
        <Alert className="border-status-danger/30 bg-status-danger-bg text-foreground">
          <AlertTriangle className="h-4 w-4 text-status-danger" />
          <AlertTitle className="text-sm font-semibold text-status-danger">
            {formatINR(forecast.shortageAmountPaise)} {forecast.shortageRisk === "HIGH" ? "projected shortfall" : "below your safety buffer"}
          </AlertTitle>
          <AlertDescription className="text-xs text-foreground/85">
            {forecast.shortageDate && <>Lowest projected balance on {forecast.shortageDate}. </>}Your 7-day average earnings changed by {forecast.incomeDeltaPct}% compared with the previous 30 days.
          </AlertDescription>
        </Alert>
      ) : (
        <Alert className="border-status-success/30 bg-status-success-bg text-foreground">
          <ShieldCheck className="h-4 w-4 text-status-success" />
          <AlertTitle className="text-sm font-semibold text-status-success">
            14-Day Cash Flow Projected Positive
          </AlertTitle>
          <AlertDescription className="text-xs text-foreground/85">
            No shortage detected across the next 14 days. Cumulative wallet balance remains above the ₹1,200 safety buffer.
          </AlertDescription>
        </Alert>
      )}

      {data.activeRecommendation?.status === "PENDING" &&
        <Link href="/pockets" className="flow-primary lg:hidden">Review suggested pocket split →</Link>}

      {/* AI vs Baseline Comparison Header */}
      <Card className="paytm-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="paytm-section-heading">
                14-Day Cash-Flow Projection & AI vs Static Baseline
              </CardTitle>
              <CardDescription>
                Active Model:{" "}
                <span className="font-medium text-paytm-navy">
                  {forecast.modelType === "SEASONAL_HOLT_EWMA_REGRESSION"
                    ? "Seasonal Day-of-Week EWMA + Momentum Detector"
                    : "AI Disabled — Flat Historical Average Baseline"}
                </span>
              </CardDescription>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="rounded-full px-4"
              disabled={busyAction !== null || !worker.consent.forecasting}
              onClick={() => void onToggleAi(!worker.aiEnabled)}
            >
              {!worker.consent.forecasting ? "Forecast consent paused" : worker.aiEnabled
                ? "Switch to Static Baseline"
                : "Enable AI Seasonal Model"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg bg-paytm-ice p-3">
              <div className="paytm-caption">7d vs 30d Daily Income</div>
              <div className="mt-1 flex items-center gap-1 paytm-amount text-base text-paytm-navy">
                {forecast.incomeDeltaPct >= 0 ? (
                  <TrendingUp className="h-4 w-4 text-status-success" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-status-danger" />
                )}
                <span>{forecast.incomeDeltaPct}%</span>
              </div>
            </div>
            <div className="rounded-lg bg-paytm-ice p-3">
              <div className="paytm-caption">14d Predicted Income</div>
              <div className="paytm-amount mt-1 text-base text-paytm-navy">
                {formatINR(forecast.projected14dIncomePaise)}
              </div>
            </div>
            <div className="rounded-lg bg-paytm-ice p-3">
              <div className="paytm-caption">14d Predicted Outflows</div>
              <div className="paytm-amount mt-1 text-base text-paytm-navy">
                {formatINR(forecast.projected14dObligationsPaise)}
              </div>
            </div>
            <div className="rounded-lg bg-paytm-ice p-3">
              <div className="paytm-caption">Baseline 14d Net</div>
              <div className="paytm-amount mt-1 text-base text-muted-foreground">
                {baselineForecast
                  ? formatINR(baselineForecast.projected14dNetPaise)
                  : "—"}
              </div>
            </div>
          </div>

          {/* Cumulative Balance Trajectory Chart */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-paytm-navy">
                  1. Expected Wallet Balance (Next 14 Days)
                </h3>
                <p className="text-xs text-muted-foreground">
                  Shows when upcoming bills pull your wallet below the ₹1,200 safety cushion.
                </p>
              </div>
              {shortagePoint && (
                <span className="status-pill-danger">
                  {firstNegativeDay
                    ? `Goes negative on ${firstNegativeDay.day} · `
                    : ""}
                  Lowest: ₹{shortagePoint.cumulative.toLocaleString("en-IN")} on{" "}
                  {shortagePoint.day}
                </span>
              )}
            </div>

            {/* Clean Non-Overlapping Legend & Bill Callouts */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-paytm-ice px-3.5 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <span className="h-0.5 w-4 bg-paytm-navy inline-block" />
                  Your AI Forecast Balance
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <span className="h-0.5 w-4 border-t-2 border-dashed border-paytm-cyan inline-block" />
                  Flat Average (No AI)
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium text-status-warning">
                  <span className="h-0.5 w-4 border-t-2 border-dashed border-status-warning inline-block" />
                  ₹1,200 Safe Minimum
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium text-status-danger">
                  <span className="h-0.5 w-4 bg-status-danger inline-block" />
                  ₹0 Empty Wallet
                </span>
              </div>
              {obligationDays.length > 0 && (
                <div className="text-muted-foreground">
                  Bills due:{" "}
                  <strong className="text-paytm-navy">
                    {obligationDays
                      .map((d) => `${d.day} ${d.billShort}`)
                      .join(" · ")}
                  </strong>
                </div>
              )}
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={chartData}
                  margin={{ top: 24, right: 18, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickFormatter={(v) => `₹${v}`}
                  />
                  <Tooltip
                    formatter={(v, name) => [
                      `₹${Number(v).toLocaleString("en-IN")}`,
                      String(name),
                    ]}
                    labelFormatter={(label, payload) => {
                      const row = payload?.[0]?.payload;
                      return row?.bill
                        ? `Date ${label} — Bill Due: ${row.bill}`
                        : `Date ${label}`;
                    }}
                    contentStyle={{
                      borderRadius: "10px",
                      borderColor: "var(--border)",
                      fontSize: "12px",
                    }}
                  />
                  <ReferenceLine
                    y={1200}
                    stroke="var(--status-warning)"
                    strokeDasharray="4 4"
                  />
                  <ReferenceLine y={0} stroke="var(--status-danger)" />
                  {obligationDays.map((ob) => (
                    <ReferenceLine
                      key={ob.day}
                      x={ob.day}
                      stroke="var(--paytm-navy)"
                      strokeDasharray="3 3"
                      strokeOpacity={0.45}
                      label={{
                        value: ob.billShort,
                        position: "top",
                        fill: "var(--paytm-navy)",
                        fontSize: 10,
                        fontWeight: 600,
                      }}
                    />
                  ))}
                  <Line
                    type="monotone"
                    dataKey="cumulative"
                    name="AI Forecast Balance"
                    stroke="var(--chart-2)"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="baselineCumulative"
                    name="Flat Average Baseline"
                    stroke="var(--chart-1)"
                    strokeDasharray="5 5"
                    strokeWidth={2}
                    dot={false}
                  />
                  {shortagePoint && (
                    <ReferenceDot
                      x={shortagePoint.day}
                      y={shortagePoint.cumulative}
                      r={5}
                      fill="var(--status-danger)"
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Daily Income vs Expense Bars */}
          <div className="space-y-2.5 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-paytm-navy">
                  2. Expected Daily Earnings vs. Daily Outflows
                </h3>
                <p className="text-xs text-muted-foreground">
                  Tall red bars highlight days when rent, EMI, or electricity bills are scheduled.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 rounded-xl bg-paytm-ice px-3 py-1.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <span className="h-2.5 w-2.5 rounded-sm bg-paytm-cyan" />
                  Expected Earnings (Avg ₹{avgPredictedIncome}/day)
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <span className="h-2.5 w-2.5 rounded-sm bg-chart-5" />
                  Bills &amp; Daily Spend
                </span>
              </div>
            </div>

            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 10, right: 18, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickFormatter={(v) => `₹${v}`}
                  />
                  <Tooltip
                    formatter={(v, name) => [
                      `₹${Number(v).toLocaleString("en-IN")}`,
                      String(name),
                    ]}
                    labelFormatter={(label, payload) => {
                      const row = payload?.[0]?.payload;
                      return row?.bill
                        ? `Date ${label} — ${row.bill}`
                        : `Date ${label}`;
                    }}
                    contentStyle={{
                      borderRadius: "10px",
                      borderColor: "var(--border)",
                      fontSize: "12px",
                    }}
                  />
                  {avgPredictedIncome > 0 && (
                    <ReferenceLine
                      y={avgPredictedIncome}
                      stroke="var(--paytm-navy)"
                      strokeDasharray="4 4"
                      strokeOpacity={0.5}
                    />
                  )}
                  <Bar
                    dataKey="income"
                    name="Expected Earnings"
                    fill="var(--chart-1)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="expense"
                    name="Bills & Daily Spend"
                    fill="var(--chart-5)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Chronological Train / Test Model Evaluation */}
      <Card className="paytm-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="paytm-section-heading">
                Chronological Backtest Evaluation (Train: {evalMetrics.trainDays}d · Test: {evalMetrics.testDays}d)
              </CardTitle>
              <CardDescription>
                {evalMetrics.evaluationNote}
              </CardDescription>
            </div>
            <span className="status-pill-info">
              Synthetic-Data Backtest Only
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Model</TableHead>
                <TableHead>MAE (Daily Income)</TableHead>
                <TableHead>RMSE</TableHead>
                <TableHead>MAPE</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium text-paytm-navy">
                  Paytm Flow Seasonal EWMA
                </TableCell>
                <TableCell className="paytm-amount">
                  {formatINR(evalMetrics.modelMaePaise)}
                </TableCell>
                <TableCell className="paytm-amount">
                  {formatINR(evalMetrics.modelRmsePaise)}
                </TableCell>
                <TableCell className="paytm-amount">
                  {evalMetrics.modelMapePct}%
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="text-muted-foreground">
                  Simple Historical-Average Baseline
                </TableCell>
                <TableCell className="paytm-amount text-muted-foreground">
                  {formatINR(evalMetrics.baselineMaePaise)}
                </TableCell>
                <TableCell className="paytm-amount text-muted-foreground">
                  {formatINR(evalMetrics.baselineRmsePaise)}
                </TableCell>
                <TableCell className="paytm-amount text-muted-foreground">
                  {evalMetrics.baselineMapePct}%
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
          <p className="mt-3 text-xs text-muted-foreground">
            Out-of-sample MAE improvement vs simple historical average:{" "}
            <span className="font-semibold text-paytm-navy">
              {evalMetrics.maeImprovementPct}%
            </span>
            . Real-world predictive performance will be validated during the
            45-day live Gurugram pilot.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
