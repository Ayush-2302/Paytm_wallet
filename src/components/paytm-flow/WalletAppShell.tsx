"use client";

import React from "react";
import Link from "next/link";
import { MobileChrome } from "./MobileChrome";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { TopControlBar } from "./TopControlBar";
import { useWallet } from "./WalletProvider";

export function WalletAppShell({ children }: { children: React.ReactNode }) {
  const {
    data,
    activeTab,
    busyAction,
    errorMsg,
    triggerScenario,
    toggleAi,
    toggleLanguage,
  } = useWallet();

  return (
    <div className="flex min-h-screen flex-col pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0">
      {data && <MobileChrome data={data} />}
      {data ? (
        <TopControlBar
          data={data}
          activeTab={activeTab}
          busyAction={busyAction}
          onTriggerScenario={triggerScenario}
          onToggleAi={toggleAi}
          onToggleLanguage={toggleLanguage}
        />
      ) : (
        <header className="paytm-header">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
            <Link href="/" className="flex items-center gap-2 text-left">
              <span className="text-2xl font-extrabold tracking-tight leading-none">
                <span className="text-paytm-navy">pay</span>
                <span className="text-paytm-cyan">tm</span>
              </span>
              <span className="border-l border-border pl-2 text-xs font-bold uppercase tracking-wider text-paytm-navy">
                Flow
              </span>
            </Link>
          </div>
        </header>
      )}

      {errorMsg && data && (
        <div className="mx-auto w-full max-w-6xl px-4 pt-4">
          <Alert variant="destructive">
            <AlertTitle>Action Notice</AlertTitle>
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>
        </div>
      )}

      <main className="flex-1">{children}</main>

      {/* Paytm.com-style Deep Navy Footer */}
      <footer className="paytm-band-navy mt-auto hidden lg:block">
        <div className="mx-auto max-w-6xl px-4 py-7 text-xs text-white/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
            <div className="text-base font-extrabold tracking-tight text-white">
              pay<span className="text-paytm-cyan">tm</span>{" "}
              <span className="font-semibold text-white/90">Flow</span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-white/85">
              <Link href="/demo" className="font-semibold text-paytm-cyan hover:underline">
                Watch 90s Demo Video
              </Link>
              <a href="/mobile-demo.html" className="hover:underline">
                Mobile Preview
              </a>
              <span className="text-white/75">
                Paytm Build for India AI Hackathon · Gurugram · Dec 19, 2026
              </span>
            </div>
          </div>
          <p className="leading-relaxed">
            <strong>Regulatory &amp; Simulation Disclosure:</strong> All wallet
            balances, platform payouts, merchant payments, and partner discovery
            cards are simulated. No real customer money or banking credentials
            are used. PPSL received in-principle PPI authorisation on November
            13, 2026; final authorisation is not assumed. Virtual pockets are
            ledger allocations inside a single wallet — never bank or investment
            accounts.
          </p>
        </div>
      </footer>

      <p className="px-4 py-5 text-center text-xs text-muted-foreground lg:hidden">
        Simulated wallet · No real money moves ·{" "}
        <Link href="/demo" className="font-semibold text-paytm-navy underline">
          Watch 90s Demo Video
        </Link>
      </p>
    </div>
  );
}
