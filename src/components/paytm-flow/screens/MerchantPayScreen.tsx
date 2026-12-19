"use client";

import React, { useState } from "react";
import { CheckCircle2, QrCode, Sparkles, Wrench } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import type { WalletDashboardPayload } from "@/lib/client-types";
import { formatINR, toPaise } from "@/lib/money";

interface MerchantPayScreenProps {
  data: WalletDashboardPayload;
  busyAction: string | null;
  onMerchantPay: (payload: {
    merchantName: string;
    rawDescription: string;
    amountPaise: number;
    idempotencyKey: string;
  }) => Promise<{
    status: string;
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
}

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

export function MerchantPayScreen({
  data,
  busyAction,
  onMerchantPay,
}: MerchantPayScreenProps) {
  const [merchantName, setMerchantName] = useState("Ramu Hero Garage");
  const [rawDescription, setRawDescription] = useState(
    "UPI RAMU AUTO GARAGE BRAKE SHOE ENGINE OIL & TUBE"
  );
  const [amountRupees, setAmountRupees] = useState("1450");
  const [result, setResult] = useState<{
    status: string;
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
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(amountRupees);
    if (!Number.isFinite(num) || num <= 0) return;

    setResult(null);
    const res = await onMerchantPay({
      merchantName,
      rawDescription,
      amountPaise: toPaise(num),
      idempotencyKey: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    }).catch(() => null);
    setResult(res);
  }

  return (
    <div className="space-y-5">
      <Card className="paytm-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-paytm-cyan" />
              <CardTitle className="paytm-section-heading">
                Simulate Merchant UPI / QR Payment
              </CardTitle>
            </div>
            <span className="paytm-caption">
              Available Balance:{" "}
              <strong className="text-paytm-navy">
                {formatINR(data.wallet.totalBalancePaise)}
              </strong>
            </span>
          </div>
          <CardDescription>
            Enter any unstructured UPI/SMS description. Gemini (or honest
            deterministic fallback) classifies the spend, routes the debit to
            the matching virtual pocket, and recomputes your 14-day forecast.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <Button
                key={p.label}
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  setMerchantName(p.merchantName);
                  setRawDescription(p.rawDescription);
                  setAmountRupees(p.amountRupees);
                }}
              >
                <Wrench className="h-3 w-3 mr-1 text-paytm-cyan" />
                {p.label}
              </Button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pay-merchant">Merchant Display Name</Label>
              <Input
                id="pay-merchant"
                value={merchantName}
                onChange={(e) => setMerchantName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pay-amount">Amount (₹)</Label>
              <Input
                id="pay-amount"
                type="number"
                min={0.01}
                step={0.01}
                max={50000}
                value={amountRupees}
                onChange={(e) => setAmountRupees(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pay-raw">
                Unstructured UPI / Merchant Narrative (Classified by AI)
              </Label>
              <Input
                id="pay-raw"
                value={rawDescription}
                onChange={(e) => setRawDescription(e.target.value)}
                required
              />
            </div>

            <div className="sm:col-span-2">
              <Button
                type="submit"
                disabled={busyAction !== null}
                className="rounded-full bg-paytm-navy px-6 text-white hover:bg-paytm-navy/90 gap-1.5"
              >
                <Sparkles className="h-3.5 w-3.5 text-paytm-cyan" />
                Pay Merchant & Update Forecast
              </Button>
            </div>
          </form>

          {result?.error && (
            <Alert variant="destructive">
              <AlertTitle>Payment Declined</AlertTitle>
              <AlertDescription>{result.error}</AlertDescription>
            </Alert>
          )}

          {result?.classification && !result.error && (
            <div className="rounded-xl border border-paytm-cyan/30 bg-paytm-cyan-soft/50 p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-paytm-navy">
                  <CheckCircle2 className="h-4 w-4 text-status-success" />
                  <span>
                    Payment Settled & Classified:{" "}
                    {result.classification.category.replace(/_/g, " ")}
                  </span>
                </div>
                <span
                  className={
                    result.classification.source === "GEMINI_LLM"
                      ? "status-pill-info"
                      : result.classification.source === "OLLAMA_LLM"
                        ? "status-pill-success"
                        : "status-pill-warning"
                  }
                >
                  {result.classification.source} (
                  {Math.round(result.classification.confidence * 100)}% conf)
                </span>
              </div>
              <p className="text-foreground/85">
                {result.classification.reasoning}
              </p>
              {result.classification.degradedReason && (
                <p className="text-status-warning">
                  Honest AI Status: {result.classification.degradedReason}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
