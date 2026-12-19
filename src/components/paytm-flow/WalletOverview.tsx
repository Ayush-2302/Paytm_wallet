"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRight,
  ChartPie,
  ChevronRight,
  Eye,
  EyeOff,
  Fuel,
  HeartPulse,
  History,
  Plus,
  ReceiptText,
  ScanLine,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Wallet,
  Wrench,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { POCKET_KEYS, POCKET_META, formatINR } from "@/lib/money";
import type { WalletDashboardPayload } from "@/lib/client-types";

type Tx = WalletDashboardPayload["recentTransactions"][number];
const icons = {
  fuel: Fuel,
  maintenance: Wrench,
  bills: ReceiptText,
  emergency: HeartPulse,
  free: ShoppingBag,
};
const colors = {
  fuel: "#00a9df",
  maintenance: "#8064de",
  bills: "#2855b8",
  emergency: "#ef9150",
  free: "#12ac8b",
};

function transactionName(tx: Tx) {
  if (tx.direction === "INTERNAL") return "Pocket allocation";
  return (
    tx.merchantName ||
    (tx.platformName ? tx.platformName + " payout" : tx.description)
  );
}

function Activity({ data }: { data: WalletDashboardPayload }) {
  const [expanded, setExpanded] = useState(false);
  const [receipt, setReceipt] = useState<Tx | null>(null);
  return (
    <section className="flow-panel min-w-0">
      <div className="flex items-center justify-between">
        <h2>Recent activity</h2>
        <button
          className="min-h-10 text-sm font-semibold text-[#0074a5]"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Show less" : "View all"}
        </button>
      </div>
      <div className="divide-y divide-slate-100">
        {data.recentTransactions.slice(0, expanded ? 35 : 3).map((tx) => {
          const credit = tx.direction === "CREDIT";
          const internal = tx.direction === "INTERNAL";
          const Icon = internal
            ? ChartPie
            : credit
              ? ArrowDownLeft
              : ArrowUpRight;
          return (
            <button
              key={tx.entryId}
              onClick={() => setReceipt(tx)}
              className="flex w-full items-center gap-3 py-3 text-left"
            >
              <span
                className={
                  credit
                    ? "flow-icon bg-emerald-50 text-emerald-700"
                    : "flow-icon bg-sky-50 text-paytm-navy"
                }
              >
                <Icon size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-sm font-semibold">
                  {transactionName(tx)}
                </b>
                <span className="text-xs text-slate-500">
                  {new Date(tx.occurredAt).toLocaleString("en-IN", {
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                    timeZone: "Asia/Kolkata",
                  })}
                </span>
              </span>
              <b className={credit ? "text-sm text-emerald-700" : "text-sm"}>
                {internal
                  ? "Updated"
                  : (credit ? "+" : "−") + formatINR(tx.amountPaise)}
              </b>
            </button>
          );
        })}
      </div>
      <Dialog
        open={!!receipt}
        onOpenChange={(open) => {
          if (!open) setReceipt(null);
        }}
      >
        <DialogContent className="flow-sheet">
          {receipt && (
            <>
              <DialogTitle className="pr-8 break-words">
                {transactionName(receipt)}
              </DialogTitle>
              <p className="text-3xl font-bold">
                {receipt.direction === "INTERNAL"
                  ? "Split updated"
                  : formatINR(receipt.amountPaise)}
              </p>
              <p className="text-slate-600">
                Simulated ·{" "}
                {new Date(receipt.occurredAt).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                })}{" "}
                IST
              </p>
              {POCKET_KEYS.map((key) => {
                const change = receipt.pocketDeltas?.[key];
                return change ? (
                  <div key={key} className="flex justify-between">
                    {POCKET_META[key].label}
                    <b>
                      {change > 0 ? "+" : ""}
                      {formatINR(change)}
                    </b>
                  </div>
                ) : null;
              })}
              <div className="flex justify-between border-t pt-3">
                Balance after<b>{formatINR(receipt.balanceAfterPaise)}</b>
              </div>
              <p className="text-xs text-slate-500">
                Reference · {receipt.entryId}
              </p>
              <button className="flow-primary" onClick={() => setReceipt(null)}>
                Done
              </button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

export function WalletOverview({
  data,
  home = false,
}: {
  data: WalletDashboardPayload;
  home?: boolean;
}) {
  const { worker, wallet, forecast, activeRecommendation: plan } = data;
  const [hidden, setHidden] = useState(false);
  const pending = plan?.status === "PENDING";
  const risk = forecast && forecast.shortageRisk !== "NONE";
  const amount = (value: number) => (hidden ? "₹ ••••" : formatINR(value));
  const values =
    forecast?.dailyForecast.map((d) => d.projectedCumulativeBalancePaise) ?? [];
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const points = values
    .map((v, i) =>
      [
        (i * 96) / Math.max(1, values.length - 1),
        36 - ((v - min) * 31) / range,
      ].join(","),
    )
    .join(" ");
  return (
    <div className="flow-surface">
      <div className="mx-auto grid max-w-xl grid-cols-1 gap-4 px-4 pt-5 lg:pb-10">
        {home && (
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold tracking-tight">
              Hi, {worker.name.split(" ")[0]}
            </h2>
            <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-paytm-navy">
              Demo account
            </span>
          </div>
        )}
        <section className="flow-balance">
          <div className="relative z-10">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Wallet size={18} /> Paytm Wallet
              <button
                className="grid size-9 place-items-center"
                aria-label={hidden ? "Show balance" : "Hide balance"}
                onClick={() => setHidden(!hidden)}
              >
                {hidden ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <p className="break-words text-[clamp(1.65rem,8vw,2.25rem)] leading-tight font-bold tracking-tight tabular-nums">
              {amount(wallet.totalBalancePaise)}
            </p>
            <p className="mt-1 text-sm text-sky-100">
              {amount(wallet.pockets.free)} free to spend
            </p>
          </div>
          <div
            aria-hidden
            className={
              wallet.totalBalancePaise >= 10000000
                ? "flow-art hidden sm:block"
                : "flow-art"
            }
          >
            <i />
            <i />
            <span>₹</span>
          </div>
          <div className="relative mt-5 flex items-center justify-between gap-2 border-t border-white/20 pt-3 text-sm font-semibold">
            <Link
              href={home ? "/wallet" : "/income"}
              className="flex min-h-10 items-center gap-1"
            >
              {home ? "Open wallet" : "Receive payout"}{" "}
              <ChevronRight size={17} />
            </Link>
            <Link
              href={home ? "/income" : "/pay"}
              className="flex min-h-10 items-center gap-1 rounded-full bg-white px-4 text-paytm-navy"
            >
              {home ? (
                <>
                  <Plus size={16} /> Add payout
                </>
              ) : (
                <>
                  <ScanLine size={17} /> Pay now
                </>
              )}
            </Link>
          </div>
        </section>
        {home && (
          <section className="flow-panel">
            <h2>Money &amp; payments</h2>
            <div className="mt-4 grid grid-cols-4 gap-1">
              {(
                [
                  ["/pay", ScanLine, "Pay"],
                  ["/income", ArrowDownLeft, "Receive"],
                  ["/pockets", ChartPie, "Pockets"],
                  ["/wallet#activity", History, "History"],
                ] as const
              ).map(([href, Icon, label]) => (
                <Link
                  key={href}
                  href={href}
                  className="flex flex-col items-center gap-2 text-xs font-semibold"
                >
                  <span className="grid size-12 place-items-center rounded-2xl bg-paytm-cyan-soft text-paytm-navy">
                    <Icon size={24} />
                  </span>
                  {label}
                </Link>
              ))}
            </div>
          </section>
        )}
        {!home && (
          <section className="flow-panel">
            <div className="flex items-center justify-between">
              <h2>My pockets</h2>
              <Link
                className="text-sm font-semibold text-[#0074a5]"
                href="/pockets"
              >
                {pending ? "Review split" : "View split"}
              </Link>
            </div>
            <div className="my-4 flex h-2 gap-0.5 overflow-hidden rounded-full">
              {POCKET_KEYS.map((key) => (
                <span
                  key={key}
                  style={{ flex: wallet.pockets[key], background: colors[key] }}
                />
              ))}
            </div>
            {POCKET_KEYS.map((key) => {
              const Icon = icons[key];
              return (
                <div
                  key={key}
                  className="flex min-h-11 items-center gap-3 text-sm"
                >
                  <Icon size={18} color={colors[key]} />
                  {worker.preferredLanguage === "hi"
                    ? POCKET_META[key].labelHi
                    : POCKET_META[key].label}
                  <b className="ml-auto">{amount(wallet.pockets[key])}</b>
                </div>
              );
            })}
            <p className="mt-3 flex items-center gap-1 border-t pt-3 text-xs text-slate-500">
              <ShieldCheck size={16} />
              {data.reconciliation.balanced
                ? "One wallet · All five pockets reconciled"
                : "Balance mismatch · Check the platform console"}
            </p>
          </section>
        )}
        {forecast && (
          <section className="flow-panel">
            <Link href="/forecast" className="block">
              <div className="flex flex-wrap items-center gap-2 text-paytm-navy">
                <Sparkles size={19} className="text-[#008fc2]" />
                <h2>Paytm Flow</h2>
                <span className="rounded-md bg-sky-50 px-2 py-1 text-[11px] font-semibold">
                  {forecast.aiEnabled ? "AI forecast" : "Baseline"}
                </span>
                <ChevronRight className="ml-auto" size={18} />
              </div>
              <div className="my-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">Next 14 days</p>
                  <p
                    className={
                      risk
                        ? "mt-1 font-bold text-amber-800"
                        : "mt-1 font-bold text-emerald-700"
                    }
                  >
                    {risk
                      ? amount(forecast.shortageAmountPaise) +
                        (forecast.shortageRisk === "HIGH"
                          ? " shortfall"
                          : " below buffer")
                      : "No shortfall expected"}
                  </p>
                </div>
                <svg
                  viewBox="-2 0 100 42"
                  className="w-1/3 max-w-28"
                  aria-label="Projected wallet balance"
                  role="img"
                >
                  <polygon
                    points={"0,42 " + points + " 96,42"}
                    fill={risk ? "#fff5de" : "#e0faf1"}
                  />
                  <polyline
                    points={points}
                    fill="none"
                    stroke={risk ? "#cb7400" : "#07966e"}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </Link>
            {pending && (
              <Link
                href="/pockets"
                className="flex items-center justify-between border-t pt-3 text-sm font-semibold text-[#0074a5]"
              >
                Review suggested pocket split <ArrowRight size={17} />
              </Link>
            )}
            {!home && plan && (
              <p className="mt-3 text-xs text-slate-500">
                Explanation ·{" "}
                {plan.aiMode === "GEMINI_LIVE"
                  ? "Gemini"
                  : plan.aiMode === "OLLAMA_FALLBACK"
                    ? "Local Ollama"
                    : "Offline template"}
              </p>
            )}
          </section>
        )}
        <div id="activity" className="min-w-0 scroll-mt-20">
          <Activity data={data} />
        </div>
      </div>
    </div>
  );
}
