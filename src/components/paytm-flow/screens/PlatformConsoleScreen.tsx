"use client";

import React, { useState } from "react";
import {
  Building2,
  CheckCircle2,
  FileCheck2,
  RefreshCw,
  Send,
  ShieldCheck,
} from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { WalletDashboardPayload } from "@/lib/client-types";
import { formatINR, toPaise } from "@/lib/money";
import type { ConsentState } from "@/lib/types";
import { EcosystemFlowIllustration } from "../Illustrations";

interface PlatformConsoleScreenProps {
  data: WalletDashboardPayload;
  busyAction: string | null;
  onDispatchBatch: (payload: {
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
  onRunReconcile: () => Promise<void>;
  onUpdateConsent: (consent: ConsentState) => Promise<void>;
}

export function PlatformConsoleScreen({
  data,
  busyAction,
  onDispatchBatch,
  onRunReconcile,
  onUpdateConsent,
}: PlatformConsoleScreenProps) {
  const [platformName, setPlatformName] = useState<
    "Zomato" | "Swiggy" | "Blinkit" | "Rapido"
  >("Zomato");
  const [batchAmountRupees, setBatchAmountRupees] = useState("2400");
  const [batchMessage, setBatchMessage] = useState<string | null>(null);

  const { platformConsole, reconciliation, worker, auditLogs } = data;
  const consent = worker.consent;

  async function handleBatchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const baseRupees = Number(batchAmountRupees);
    if (!Number.isFinite(baseRupees) || baseRupees <= 0) return;

    const tag = Date.now().toString();
    const batchId = `${platformName.toUpperCase().slice(0, 3)}_BATCH_${tag}`;
    const payouts = platformConsole.fleetWorkers.map((fw, idx) => ({
      workerId: fw.workerId,
      workerLabel: fw.name,
      amountPaise: toPaise(baseRupees + idx * 180),
      description: `${platformName} Fleet Batch ${batchId}`,
    }));

    setBatchMessage(null);
    const res = await onDispatchBatch({
      platformName,
      batchId,
      idempotencyKey: `key_${batchId}`,
      payouts,
    }).catch(() => null);
    if (!res) return;
    setBatchMessage(
      res.status === "IDEMPOTENT_REPLAY"
        ? `Batch ${batchId} already settled (idempotent replay).`
        : `Dispatched ${batchId} across ${payouts.length} workers and reconciled ledger.`
    );
  }

  return (
    <div className="space-y-5">
      {/* Ecosystem Adoption KPIs */}
      <Card className="paytm-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-paytm-cyan" />
                <CardTitle className="paytm-section-heading">
                  Enterprise Platform Console & Reconciliation
                </CardTitle>
              </div>
              <CardDescription>
                Simulated gig-platform payout orchestration, wallet adoption,
                and integer-paise ledger integrity.
              </CardDescription>
            </div>
            <EcosystemFlowIllustration className="hidden h-14 w-20 sm:block" />
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-4">
          <div className="rounded-lg bg-paytm-ice p-3">
            <div className="paytm-caption">Active Fleet Wallets</div>
            <div className="paytm-amount mt-1 text-xl text-paytm-navy">
              {platformConsole.fleetCount} Riders
            </div>
          </div>
          <div className="rounded-lg bg-paytm-ice p-3">
            <div className="paytm-caption">Aggregate Retained Balance</div>
            <div className="paytm-amount mt-1 text-xl text-paytm-navy">
              {formatINR(platformConsole.totalFleetBalancePaise)}
            </div>
          </div>
          <div className="rounded-lg bg-paytm-ice p-3">
            <div className="paytm-caption">Settled Platform Batches</div>
            <div className="paytm-amount mt-1 text-xl text-paytm-navy">
              {platformConsole.batches.length}
            </div>
          </div>
          <div className="rounded-lg bg-paytm-ice p-3">
            <div className="paytm-caption">Ledger Reconciliation</div>
            <div className="mt-1 flex items-center gap-2">
              <span
                className={
                  reconciliation.balanced
                    ? "status-pill-success"
                    : "status-pill-danger"
                }
              >
                <ShieldCheck className="h-3 w-3" />
                {reconciliation.balanced ? "Balanced (0 diff)" : "Mismatch"}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Batch Payout Dispatcher + Ledger Verifier */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="paytm-card lg:col-span-7">
          <CardHeader>
            <CardTitle className="paytm-section-heading">
              Dispatch Simulated Batch Payout
            </CardTitle>
            <CardDescription>
              Credits all {platformConsole.fleetCount} fleet worker wallets in
              MongoDB with per-rider idempotency keys.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={handleBatchSubmit}
              className="grid gap-3 sm:grid-cols-3"
            >
              <div className="space-y-1.5">
                <Label htmlFor="batch-plat">Platform Partner</Label>
                <Select
                  value={platformName}
                  onValueChange={(v) => {
                    if (v)
                      setPlatformName(
                        v as "Zomato" | "Swiggy" | "Blinkit" | "Rapido"
                      );
                  }}
                >
                  <SelectTrigger id="batch-plat">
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
                <Label htmlFor="batch-amt">Base Rider Payout (₹)</Label>
                <Input
                  id="batch-amt"
                  type="number"
                  min={100}
                  max={25000}
                  value={batchAmountRupees}
                  onChange={(e) => setBatchAmountRupees(e.target.value)}
                />
              </div>
              <div className="flex items-end">
                <Button
                  type="submit"
                  disabled={busyAction !== null || !consent.platformDataShare}
                  className="w-full rounded-full bg-paytm-navy text-white hover:bg-paytm-navy/90 gap-1.5"
                >
                  <Send className="h-3.5 w-3.5" /> {consent.platformDataShare ? "Run Batch" : "Settlement sync paused"}
                </Button>
              </div>
            </form>

            {batchMessage && (
              <div className="status-pill-success">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{batchMessage}</span>
              </div>
            )}

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fleet Worker</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>Wallet Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {platformConsole.fleetWorkers.map((fw) => (
                  <TableRow key={fw.workerId}>
                    <TableCell className="font-medium text-paytm-navy">
                      {fw.name}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {fw.city}
                    </TableCell>
                    <TableCell className="paytm-amount">
                      {formatINR(fw.balancePaise)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* DPDP Granular Consent Controls */}
        <Card className="paytm-card lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="paytm-section-heading">
                  DPDP Consent & Reconciliation
                </CardTitle>
                <CardDescription>
                  Explicit worker data-processing toggles logged in AuditLog.
                </CardDescription>
              </div>
              <Button
                size="xs"
                variant="outline"
                disabled={busyAction !== null}
                onClick={() => void onRunReconcile()}
                className="gap-1"
              >
                <RefreshCw className="h-3 w-3" /> Verify Ledger
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {(
              [
                {
                  key: "forecasting",
                  label: "AI Cash-Flow Forecasting",
                  desc: "Allow 90-day ledger history to forecast shortages",
                },
                {
                  key: "aiClassification",
                  label: "Gemini Expense Classification",
                  desc: "Send unstructured merchant text to Gemini (else local rules)",
                },
                {
                  key: "bfsiDiscovery",
                  label: "Contextual BFSI Discovery",
                  desc: "Surface regulated partner credit/insurance options",
                },
                {
                  key: "platformDataShare",
                  label: "Platform Settlement Sync",
                  desc: "Receive automated webhook payouts from gig partners",
                },
              ] as const
            ).map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-paytm-ice p-2.5"
              >
                <div>
                  <div className="font-medium text-paytm-navy">
                    {item.label}
                  </div>
                  <div className="paytm-caption">{item.desc}</div>
                </div>
                <Switch
                  checked={consent[item.key]}
                  disabled={busyAction !== null}
                  onCheckedChange={(checked) =>
                    void onUpdateConsent({
                      forecasting: consent.forecasting,
                      aiClassification: consent.aiClassification,
                      bfsiDiscovery: consent.bfsiDiscovery,
                      platformDataShare: consent.platformDataShare,
                      [item.key]: checked,
                    })
                  }
                />
              </div>
            ))}

            <div className="rounded-lg border border-border p-2.5 text-[11px] text-muted-foreground space-y-1">
              <div className="font-semibold text-paytm-navy">
                Live Reconciliation Proof
              </div>
              <div>
                Wallet Total: {formatINR(reconciliation.walletTotalPaise)} ·
                Pockets Sum: {formatINR(reconciliation.pocketsSumPaise)} ·
                Ledger Net: {formatINR(reconciliation.ledgerNetPaise)}
              </div>
                <div className={reconciliation.balanced ? "text-status-success" : "text-status-danger"}>
                  Reconciliation discrepancy: {formatINR(reconciliation.discrepancyPaise)}
                </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Audit Log Viewer */}
      <Card className="paytm-card">
        <CardHeader>
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-4 w-4 text-paytm-cyan" />
            <CardTitle className="paytm-section-heading">
              Immutable Consent & Financial Audit Log
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Summary</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {auditLogs.slice(0, 12).map((log) => (
                <TableRow key={log.logId}>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleTimeString("en-IN")}
                  </TableCell>
                  <TableCell className="text-xs font-medium text-paytm-navy">
                    {log.actor}
                  </TableCell>
                  <TableCell className="text-xs">
                    <span className="status-pill-info">{log.action}</span>
                  </TableCell>
                  <TableCell className="text-xs">
                    {log.summary}
                    {log.aiDegraded && (
                      <span className="ml-2 status-pill-warning">
                        AI Degraded
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
