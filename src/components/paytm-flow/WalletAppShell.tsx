"use client";

import React from "react";
import Link from "next/link";
import {
  Building2,
  Compass,
  IndianRupee,
  LayoutDashboard,
  PieChart,
  QrCode,
  TrendingUp,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { ScreenTab } from "@/lib/client-types";
import { SCREEN_ROUTES } from "@/lib/routes";
import { TopControlBar } from "./TopControlBar";
import { useWallet } from "./WalletProvider";

const MOBILE_NAV: Array<{
  id: ScreenTab;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "dashboard", label: "Wallet", href: SCREEN_ROUTES.dashboard, icon: LayoutDashboard },
  { id: "income", label: "Income", href: SCREEN_ROUTES.income, icon: IndianRupee },
  { id: "forecast", label: "Forecast", href: SCREEN_ROUTES.forecast, icon: TrendingUp },
  { id: "pockets", label: "Pockets", href: SCREEN_ROUTES.pockets, icon: PieChart },
  { id: "pay", label: "Pay", href: SCREEN_ROUTES.pay, icon: QrCode },
  { id: "bfsi", label: "Services", href: SCREEN_ROUTES.bfsi, icon: Compass },
  { id: "platform", label: "Console", href: SCREEN_ROUTES.platform, icon: Building2 },
];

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
    <div className="flex min-h-screen flex-col pb-16 lg:pb-0">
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
      <footer className="paytm-band-navy mt-auto">
        <div className="mx-auto max-w-6xl px-4 py-7 text-xs text-white/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
            <div className="text-base font-extrabold tracking-tight text-white">
              pay<span className="text-paytm-cyan">tm</span>{" "}
              <span className="font-semibold text-white/90">Flow</span>
            </div>
            <div className="text-white/75">
              Paytm Build for India AI Hackathon · Gurugram · Dec 19, 2026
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

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile wallet navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card lg:hidden"
      >
        <div className="grid grid-cols-7 gap-0.5 px-1 py-1.5">
          {MOBILE_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`flex flex-col items-center justify-center rounded-lg py-1 text-[10px] font-semibold ${
                  active ? "text-paytm-cyan" : "text-muted-foreground"
                }`}
              >
                <Icon className="h-4 w-4 mb-0.5" />
                <span className="truncate max-w-full px-0.5">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
