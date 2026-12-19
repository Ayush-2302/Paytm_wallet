"use client";

import Link from "next/link";
import React, { useState } from "react";
import { Check, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { WalletDashboardPayload } from "@/lib/client-types";
import { formatINR, POCKET_KEYS, POCKET_META, sumPockets } from "@/lib/money";
import type { PocketKey, PocketsMap } from "@/lib/types";

interface PocketsScreenProps {
  data: WalletDashboardPayload;
  busyAction: string | null;
  onDecideRecommendation: (
    recommendationId: string,
    decision: "APPROVE" | "MODIFY" | "REJECT",
    modifiedPockets?: PocketsMap,
  ) => Promise<void>;
}

export function PocketsScreen({
  data,
  busyAction,
  onDecideRecommendation,
}: PocketsScreenProps) {
  const { wallet, activeRecommendation, worker, recommendationHistory } = data;
  const totalPaise = wallet.totalBalancePaise;
  const lang = worker.preferredLanguage;

  const baseDraft =
    activeRecommendation?.status === "PENDING"
      ? activeRecommendation.recommendedPockets
      : wallet.pockets;
  const currentDraftKey = `${activeRecommendation?.recommendationId ?? "none"}:${activeRecommendation?.status}:${totalPaise}`;

  const [draftOverride, setDraftOverride] = useState<{
    key: string;
    pockets: PocketsMap;
  } | null>(null);

  const draftPockets =
    draftOverride?.key === currentDraftKey ? draftOverride.pockets : baseDraft;

  /**
   * Adjusts one non-free pocket via slider while keeping totalBalancePaise
   * strictly conserved by absorbing the delta in `free` (clamped safely).
   */
  function handlePocketSlide(key: Exclude<PocketKey, "free">, nextVal: number) {
    const otherFixedSum = POCKET_KEYS.filter(
      (k) => k !== key && k !== "free",
    ).reduce((s, k) => s + draftPockets[k], 0);
    const maxAllowed = Math.max(0, totalPaise - otherFixedSum);
    const clamped = Math.min(maxAllowed, Math.max(0, Math.round(nextVal)));
    const nextFree = totalPaise - otherFixedSum - clamped;

    setDraftOverride({
      key: currentDraftKey,
      pockets: {
        ...draftPockets,
        [key]: clamped,
        free: nextFree,
      },
    });
  }

  const edited = POCKET_KEYS.some(
    (key) => draftPockets[key] !== baseDraft[key],
  );
  const draftSum = sumPockets(draftPockets);

  return (
    <div className="flow-ordered space-y-5">
      <Card className="paytm-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="paytm-section-heading">
                Virtual Pocket Allocation & AI vs Static Baseline
              </CardTitle>
              <CardDescription>
                Virtual pockets partition your single Paytm Flow stored balance
                ({formatINR(totalPaise)}). They are not separate bank accounts.
              </CardDescription>
            </div>
            <span className="status-pill-info">
              {data.forecast?.aiEnabled
                ? "AI Dynamic Engine"
                : "Static Baseline Mode"}
            </span>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Virtual Pocket</TableHead>
                <TableHead>Current Balance</TableHead>
                <TableHead>AI Recommended</TableHead>
                <TableHead>Static Baseline (AI Off)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {POCKET_KEYS.map((k) => {
                const meta = POCKET_META[k];
                const cur = wallet.pockets[k];
                const rec = activeRecommendation?.recommendedPockets[k] ?? cur;
                const base =
                  activeRecommendation?.baselineStaticPockets[k] ?? cur;
                return (
                  <TableRow key={k}>
                    <TableCell>
                      <div className="font-medium text-paytm-navy">
                        {lang === "hi" ? meta.labelHi : meta.label}
                      </div>
                      <div className="paytm-caption">{meta.shortDesc}</div>
                    </TableCell>
                    <TableCell className="paytm-amount">
                      {formatINR(cur)}
                    </TableCell>
                    <TableCell className="paytm-amount text-paytm-navy">
                      {formatINR(rec)}
                    </TableCell>
                    <TableCell className="paytm-amount text-muted-foreground">
                      {formatINR(base)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Interactive Slider Modification + Bilingual Explanation */}
      {activeRecommendation && (
        <Card className="paytm-card flow-first">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-paytm-cyan" />
                <CardTitle className="paytm-section-heading">
                  {activeRecommendation.status === "PENDING"
                    ? "Review your split"
                    : activeRecommendation.status === "REJECTED"
                      ? "Current split kept"
                      : "Pocket split saved"}
                </CardTitle>
              </div>
              <span className="paytm-caption">
                Allocated {formatINR(draftSum)} / {formatINR(totalPaise)}
              </span>
            </div>
            <CardDescription>
              {activeRecommendation.status === "PENDING"
                ? "Adjust a reserve to change how much is free to spend."
                : "These amounts reflect your current wallet balance."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeRecommendation.status !== "PENDING" && (
              <Link className="flow-primary" href="/wallet">
                Back to wallet
              </Link>
            )}
            <div
              className={
                activeRecommendation.status === "PENDING"
                  ? "grid gap-3 sm:grid-cols-2"
                  : "hidden"
              }
            >
              <div
                className={`rounded-lg border border-paytm-cyan/30 bg-paytm-cyan-soft/50 p-3 text-xs leading-relaxed ${lang === "hi" ? "hidden sm:block" : ""}`}
              >
                <div className="font-semibold text-paytm-navy mb-1">
                  {activeRecommendation.aiMode === "GEMINI_LIVE"
                    ? "Gemini"
                    : activeRecommendation.aiMode === "OLLAMA_FALLBACK"
                      ? "Local AI"
                      : "Offline explanation"}
                </div>
                <p>{activeRecommendation.explanationEn}</p>
              </div>
              <div
                className={`rounded-lg border border-paytm-cyan/30 bg-paytm-ice p-3 text-xs leading-relaxed ${lang === "en" ? "hidden sm:block" : ""}`}
              >
                <div className="font-semibold text-paytm-navy mb-1">
                  हिन्दी स्पष्टीकरण (Hindi)
                </div>
                <p>{activeRecommendation.explanationHi}</p>
              </div>
            </div>

            {/* Interactive Sliders */}
            <div className="space-y-3 rounded-lg border border-border bg-paytm-ice p-4">
              {(["fuel", "maintenance", "bills", "emergency"] as const).map(
                (key) => {
                  const val = draftPockets[key];
                  return (
                    <div key={key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-paytm-navy">
                          {POCKET_META[key].label}
                        </span>
                        <span className="paytm-amount text-paytm-navy">
                          {formatINR(val)}
                        </span>
                      </div>
                      <Slider
                        value={[val]}
                        min={0}
                        max={Math.max(100, totalPaise)}
                        step={totalPaise < 5000 ? 1 : 5000}
                        aria-label={POCKET_META[key].label}
                        disabled={
                          busyAction !== null ||
                          activeRecommendation.status !== "PENDING"
                        }
                        onValueChange={(vals) => {
                          const v = Array.isArray(vals) ? vals[0] : vals;
                          handlePocketSlide(key, v);
                        }}
                      />
                    </div>
                  );
                },
              )}

              <div className="flex items-center justify-between border-t border-border pt-2 text-xs">
                <span className="font-medium text-paytm-navy">
                  Free to spend
                </span>
                <span className="paytm-amount text-sm text-paytm-navy">
                  {formatINR(draftPockets.free)}
                </span>
              </div>
            </div>

            {activeRecommendation.status === "PENDING" && (
              <div className="grid gap-2 sm:flex sm:flex-wrap">
                <Button
                  size="sm"
                  disabled={busyAction !== null || draftSum !== totalPaise}
                  onClick={() =>
                    void onDecideRecommendation(
                      activeRecommendation.recommendationId,
                      edited ? "MODIFY" : "APPROVE",
                      edited ? draftPockets : undefined,
                    ).catch(() => undefined)
                  }
                  className="rounded-full bg-paytm-navy px-5 text-white"
                >
                  <Check size={16} />{" "}
                  {edited
                    ? "Apply my modified split"
                    : "Approve suggested split"}
                </Button>
                {edited && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="rounded-full"
                    disabled={!!busyAction}
                    onClick={() => setDraftOverride(null)}
                  >
                    Restore suggestion
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busyAction !== null}
                  onClick={() =>
                    void onDecideRecommendation(
                      activeRecommendation.recommendationId,
                      "REJECT",
                    ).catch(() => undefined)
                  }
                  className="rounded-full px-5 gap-1 text-status-danger border-status-danger/30 hover:bg-status-danger-bg"
                >
                  <X className="h-3.5 w-3.5" /> Reject Recommendation
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Recommendation Decision History */}
      <Card className="paytm-card">
        <CardHeader>
          <CardTitle className="paytm-section-heading">
            Recent Allocation Decisions
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {recommendationHistory.map((r) => (
            <div
              key={r.recommendationId}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
            >
              <div>
                <div className="font-medium text-paytm-navy">
                  {r.triggerReason}
                </div>
                <div className="paytm-caption">
                  {new Date(r.createdAt).toLocaleString("en-IN")} · Mode:{" "}
                  {r.aiMode}
                </div>
              </div>
              <span
                className={
                  r.status === "APPROVED" || r.status === "MODIFIED"
                    ? "status-pill-success"
                    : r.status === "PENDING"
                      ? "status-pill-info"
                      : "status-pill-warning"
                }
              >
                {r.status}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
