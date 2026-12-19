"use client";

import React from "react";
import {
  AlertCircle,
  ExternalLink,
  HeartPulse,
  Landmark,
  Shield,
  TrendingUp,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ScreenTab, WalletDashboardPayload } from "@/lib/client-types";
import { formatINR } from "@/lib/money";

interface BfsiDiscoveryScreenProps {
  data: WalletDashboardPayload;
  onNavigate: (tab: ScreenTab) => void;
}

export function BfsiDiscoveryScreen({
  data,
  onNavigate,
}: BfsiDiscoveryScreenProps) {
  const { worker, wallet, forecast } = data;
  const bfsiAllowed = worker.consent.bfsiDiscovery;

  const avgDailyIncome = forecast?.recent7dAvgIncomePaise ?? 85000;
  const retainedEmergency = wallet.pockets.emergency;

  const partnerProducts = [
    {
      id: "irdai-shield",
      icon: HeartPulse,
      category: "Insurance Discovery · IRDAI-Licensed Partner",
      title: "Gig Rider Accident & Hospital Cash Cover (Simulated Partner)",
      partner: "Partner: Regulated General Insurer (IRDAI Reg. Placeholder)",
      signal:
        retainedEmergency < 100_000
          ? "Triggered because Emergency Buffer is below ₹1,000 while you complete daily two-wheeler shifts."
          : "Relevant for active two-wheeler riders across Zomato & Blinkit.",
      summary:
        "Illustrative sachet cover overview (₹19/week indicative premium). Paytm Flow surfaces discovery links only; policy underwriting & issuance occur exclusively on the IRDAI-licensed insurer's portal.",
      guardrail: "Not activated. Requires explicit rider KYC & insurer consent.",
    },
    {
      id: "rbi-nbfc-credit",
      icon: Landmark,
      category: "Credit Discovery · RBI-Regulated NBFC Partner",
      title: "Short-Term Fuel & Repair Overdraft Line (Simulated Partner)",
      partner: "Partner: RBI-Registered NBFC Lending Partner",
      signal:
        forecast?.shortageRisk !== "NONE"
          ? `Triggered by projected ${formatINR(forecast?.shortageAmountPaise ?? 0)} cash-flow gap ahead of rent.`
          : `Informed by 90-day verified payout consistency (~${formatINR(avgDailyIncome)}/day).`,
      summary:
        "Contextual credit-line discovery based on historical platform payout stability. Paytm Flow does not issue loans or set credit terms; all underwriting, KFS disclosure, and disbursal belong to the RBI-regulated lender.",
      guardrail: "No loan issued or pre-approved in this hackathon MVP.",
    },
    {
      id: "sebi-savings",
      icon: TrendingUp,
      category: "Wealth Literacy · SEBI-Registered / Regulated Partner",
      title: "Goal-Based Liquid / Digital Gold Education (Simulated Partner)",
      partner: "Partner: SEBI-Registered Distribution / Gold Partner",
      signal:
        wallet.totalBalancePaise > 500_000
          ? "Available when retained wallet balance stays above ₹5,000 with zero shortage risk."
          : "Unlocks as informational literacy once emergency & bill pockets stabilize.",
      summary:
        "General product discovery only — zero personalized investment advice, zero guaranteed returns, and virtual pockets are never presented as investment accounts.",
      guardrail: "Informational discovery only; not investment advice.",
    },
  ];

  return (
    <div className="space-y-5">
      <Alert className="border-paytm-cyan/30 bg-paytm-cyan-soft/60 text-foreground">
        <Shield className="h-4 w-4 text-paytm-navy" />
        <AlertTitle className="text-sm font-semibold text-paytm-navy">
          Strict BFSI Regulatory Boundary (Discovery Only)
        </AlertTitle>
        <AlertDescription className="text-xs text-foreground/85">
          Paytm Flow uses consented wallet signals solely for contextual
          partner discovery. This MVP does <strong>not</strong> issue loans,
          provide personalized investment advice, or activate insurance
          policies. Virtual wallet pockets are not bank or investment accounts.
        </AlertDescription>
      </Alert>

      {!bfsiAllowed ? (
        <Card className="paytm-card">
          <CardHeader>
            <div className="flex items-center gap-2 text-status-warning">
              <AlertCircle className="h-4 w-4" />
              <CardTitle className="paytm-section-heading">
                BFSI Discovery Paused by DPDP Consent
              </CardTitle>
            </div>
            <CardDescription>
              You turned off &ldquo;Contextual BFSI Discovery&rdquo; consent. No
              partner product cards are generated until you re-enable consent.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button size="sm" onClick={() => onNavigate("platform")}>
              Manage DPDP Consent Controls
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {partnerProducts.map((p) => {
            const Icon = p.icon;
            return (
              <Card key={p.id} className="paytm-card flex flex-col justify-between">
                <CardHeader className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="status-pill-info">{p.category}</span>
                    <Icon className="h-4 w-4 text-paytm-cyan shrink-0" />
                  </div>
                  <CardTitle className="text-sm font-semibold text-paytm-navy leading-snug">
                    {p.title}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {p.partner}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="rounded-lg bg-paytm-ice p-2.5">
                    <span className="font-semibold text-paytm-navy">
                      Why shown:{" "}
                    </span>
                    {p.signal}
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    {p.summary}
                  </p>
                  <div className="rounded border border-border px-2.5 py-1.5 text-[11px] font-medium text-paytm-navy">
                    {p.guardrail}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-1.5"
                    disabled
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Simulated Partner Hand-off Only
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
