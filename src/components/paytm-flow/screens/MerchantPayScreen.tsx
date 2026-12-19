"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CheckCircle2,
  Fuel,
  LoaderCircle,
  ReceiptText,
  ShoppingBag,
  Wrench,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { WalletDashboardPayload } from "@/lib/client-types";
import type { PocketKey } from "@/lib/types";
import {
  computePocketDeductionPlan,
  formatINR,
  POCKET_KEYS,
  POCKET_META,
  toPaise,
} from "@/lib/money";
import type { useWallet } from "../WalletProvider";

type Pay = ReturnType<typeof useWallet>["payMerchant"];
type Payment = Awaited<ReturnType<Pay>>;

const PRESETS = [
  {
    label: "HPCL Fuel (₹320)",
    merchantName: "HPCL Petrol Pump Sec 29",
    rawDescription: "UPI HPCL PETROL PUMP SEC 29 GURUGRAM FULL TANK",
    amountRupees: "320",
  },
  {
    label: "Bike Garage Repair (₹1,450)",
    merchantName: "Ramu Hero Garage",
    rawDescription: "UPI RAMU AUTO GARAGE BRAKE SHOE ENGINE OIL & TUBE",
    amountRupees: "1450",
  },
  {
    label: "DHBVN Electricity (₹1,150)",
    merchantName: "DHBVN Bijli Bill",
    rawDescription: "BBPS DHBVN ELECTRICITY UTILITY BILL PAYMENT",
    amountRupees: "1150",
  },
  {
    label: "Kirana Ration (₹420)",
    merchantName: "Aggarwal Kirana",
    rawDescription: "UPI AGGARWAL KIRANA STORE ATTA DAL MILK",
    amountRupees: "420",
  },
];

const presetIcons = [Fuel, Wrench, ReceiptText, ShoppingBag];

export function MerchantPayScreen({
  data,
  busyAction,
  onMerchantPay,
}: {
  data: WalletDashboardPayload;
  busyAction: string | null;
  onMerchantPay: Pay;
}) {
  const [merchantName, setMerchantName] = useState(PRESETS[0].merchantName);
  const [rawDescription, setRawDescription] = useState(
    PRESETS[0].rawDescription,
  );
  const [amountRupees, setAmountRupees] = useState(PRESETS[0].amountRupees);
  const [pocket, setPocket] = useState<PocketKey | "">("");
  const [reference, setReference] = useState("");
  const [result, setResult] = useState<Payment | null>(null);
  const amount = toPaise(Number(amountRupees));
  const balance = data.wallet.totalBalancePaise;
  const entry = result?.ledgerEntry;
  const over = amount > balance;
  const changes =
    entry?.pocketDeltas ??
    (pocket && reference && !over
      ? computePocketDeductionPlan(data.wallet.pockets, amount, pocket)
      : null);

  function close() {
    setReference("");
    setResult(null);
  }

  async function pay() {
    if (busyAction || !reference || entry || over) return;
    const response = await onMerchantPay({
      merchantName,
      rawDescription,
      amountPaise: amount,
      idempotencyKey: reference,
      preferredPocket: pocket || undefined,
    }).catch(() => ({
      status: "ERROR",
      error:
        "Could not confirm payment. Check your wallet activity before retrying.",
    }));
    setResult(response);
  }

  return (
    <section className="flow-panel mx-auto max-w-xl lg:max-w-5xl lg:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b pb-4 text-sm">
        <h2 className="lg:!text-xl">Pay from wallet</h2>
        <div className="text-right">
          <span className="block text-xs text-slate-500">
            Available balance
          </span>
          <b className="text-base text-paytm-navy">{formatINR(balance)}</b>
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-8">
        <div className="min-w-0">
          <p className="mb-3 text-sm text-slate-600">
            Choose a demo merchant or enter your own.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {PRESETS.map((preset, i) => {
              const Icon = presetIcons[i];
              return (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={merchantName === preset.merchantName}
                  className="flex flex-col items-start gap-2 rounded-2xl border p-3 text-left text-xs font-semibold text-paytm-navy aria-pressed:border-paytm-cyan aria-pressed:bg-paytm-cyan-soft"
                  onClick={() => {
                    setMerchantName(preset.merchantName);
                    setRawDescription(preset.rawDescription);
                    setAmountRupees(preset.amountRupees);
                    setPocket("");
                  }}
                >
                  <Icon size={21} />
                  {preset.label}
                </button>
              );
            })}
          </div>
          <div className="mt-5 hidden rounded-2xl bg-paytm-ice p-4 lg:block">
            <h3 className="mb-3 text-sm font-semibold text-paytm-navy">
              Available in your pockets
            </h3>
            <dl className="space-y-2 text-sm">
              {POCKET_KEYS.map((key) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-2"
                >
                  <dt className="text-slate-600">{POCKET_META[key].label}</dt>
                  <dd className="font-semibold tabular-nums">
                    {formatINR(data.wallet.pockets[key])}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <form
          className="grid min-w-0 gap-2 lg:content-start"
          onSubmit={(e) => {
            e.preventDefault();
            if (!over && amount > 0)
              setReference(
                "pay_" + Date.now() + "_" + Math.random().toString(36).slice(2),
              );
          }}
        >
          <Label htmlFor="pay-merchant">Merchant</Label>
          <Input
            className="mb-2"
            id="pay-merchant"
            value={merchantName}
            maxLength={100}
            required
            onChange={(e) => setMerchantName(e.target.value)}
          />
          <Label htmlFor="pay-amount">Amount (₹)</Label>
          <Input
            id="pay-amount"
            type="number"
            inputMode="decimal"
            min={0.01}
            step={0.01}
            max={50000}
            required
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
          />
          {over && (
            <p className="text-sm text-status-danger" role="alert">
              Insufficient balance.{" "}
              <Link href="/income" className="underline">
                Receive a payout
              </Link>
            </p>
          )}
          <Label className="mt-2" htmlFor="pay-raw">
            Payment description
          </Label>
          <Input
            id="pay-raw"
            required
            minLength={2}
            maxLength={240}
            value={rawDescription}
            onChange={(e) => setRawDescription(e.target.value)}
          />
          <Label className="mt-2" htmlFor="pay-pocket">
            Pay from
          </Label>
          <select
            id="pay-pocket"
            className="h-12 w-full rounded-xl border bg-white px-3"
            value={pocket}
            onChange={(e) => setPocket(e.target.value as PocketKey | "")}
          >
            <option value="">Auto-select by category</option>
            {POCKET_KEYS.map((key) => (
              <option key={key} value={key}>
                {POCKET_META[key].label} · {formatINR(data.wallet.pockets[key])}
              </option>
            ))}
          </select>
          <button
            className="flow-primary mt-3"
            disabled={
              !!busyAction ||
              over ||
              !merchantName.trim() ||
              rawDescription.trim().length < 2
            }
          >
            {busyAction ? (
              <>
                <LoaderCircle size={18} className="animate-spin" /> Updating
                wallet…
              </>
            ) : (
              "Review payment"
            )}
          </button>
        </form>
      </div>
      <Dialog
        open={!!reference}
        onOpenChange={(open) => {
          if (!open && !busyAction) close();
        }}
      >
        <DialogContent className="flow-sheet" showCloseButton={false}>
          {entry && (
            <CheckCircle2 size={44} className="mx-auto text-emerald-600" />
          )}
          <DialogTitle className="text-center">
            {entry ? "Payment successful" : "Confirm payment"}
          </DialogTitle>
          <div className="text-center">
            <b className="text-3xl">
              {formatINR(entry?.amountPaise ?? amount)}
            </b>
            <p className="mt-2 break-words">To {merchantName}</p>
            <p className="mt-1 text-xs text-slate-500">
              Paytm Wallet · Simulated payment
            </p>
          </div>
          {changes ? (
            POCKET_KEYS.map(
              (key) =>
                changes[key] < 0 && (
                  <div key={key} className="flex justify-between">
                    {POCKET_META[key].label}
                    <b>{formatINR(-changes[key])}</b>
                  </div>
                ),
            )
          ) : (
            <p className="rounded-xl bg-sky-50 p-3">
              Flow selects a pocket from the payment description. If it runs
              short, the rest comes from free spending and then other pockets,
              including reserves.
            </p>
          )}
          <div className="flex justify-between border-t pt-3">
            Balance after payment
            <b>{formatINR(entry?.balanceAfterPaise ?? balance - amount)}</b>
          </div>
          {result?.error && (
            <p role="alert" className="text-status-danger">
              {result.error}
            </p>
          )}
          {entry ? (
            <>
              <p className="text-xs text-slate-600">
                {entry.category.replaceAll("_", " ")} ·{" "}
                {entry.classificationSource.replaceAll("_", " ")}
                <br />
                Reference · {entry.entryId}
              </p>
              <details>
                <summary>How was this classified?</summary>
                <p className="mt-2">
                  {result?.classification?.reasoning}{" "}
                  {result?.classification?.degradedReason}
                </p>
              </details>
              <Link className="flow-primary" href="/wallet" onClick={close}>
                Back to wallet
              </Link>
              <button
                className="min-h-11 font-semibold text-paytm-navy"
                onClick={close}
              >
                Make another payment
              </button>
            </>
          ) : (
            <>
              <button
                disabled={!!busyAction || over}
                className="flow-primary"
                onClick={pay}
              >
                {busyAction
                  ? "Processing payment…"
                  : "Pay " + formatINR(amount)}
              </button>
              <button
                disabled={!!busyAction}
                className="min-h-11 font-semibold text-paytm-navy"
                onClick={close}
              >
                Edit payment
              </button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
