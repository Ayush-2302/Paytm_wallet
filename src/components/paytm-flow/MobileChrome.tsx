"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  ChartNoAxesCombined,
  ChevronRight,
  CircleUserRound,
  House,
  LayoutGrid,
  LoaderCircle,
  Menu,
  ScanLine,
  Wallet,
  X,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import type { WalletDashboardPayload } from "@/lib/client-types";
import { SCREEN_ROUTES } from "@/lib/routes";
import { SCENARIOS } from "./TopControlBar";
import { useWallet } from "./WalletProvider";

const tabs = [
  ["dashboard", "Home", House],
  ["wallet", "Wallet", Wallet],
  ["pay", "Pay", ScanLine],
  ["forecast", "Forecast", ChartNoAxesCombined],
  ["bfsi", "Services", LayoutGrid],
] as const;

const titles = {
  dashboard: "Paytm",
  wallet: "Paytm Wallet",
  pay: "Pay merchant",
  income: "Platform payouts",
  pockets: "Wallet pockets",
  forecast: "Cash flow",
  platform: "Platform & consent",
  bfsi: "Partner services",
};

export function MobileChrome({ data }: { data: WalletDashboardPayload }) {
  const { activeTab, busyAction, triggerScenario, toggleLanguage, toggleAi } =
    useWallet();
  const [menu, setMenu] = useState(false);
  const [scenario, setScenario] = useState<string | null>(null);
  const home = activeTab === "dashboard";
  const selected = ["income", "pockets"].includes(activeTab)
    ? "wallet"
    : activeTab;
  const initials = data.worker.name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2);

  return (
    <>
      <header className="sticky top-0 z-40 bg-white shadow-[0_1px_0_#e4edf6] lg:hidden">
        <div className="mx-auto flex h-16 max-w-xl items-center justify-between px-4">
          {home ? (
            <button
              className="size-10 rounded-full bg-[#dcf6ff] font-bold text-paytm-navy"
              aria-label="Profile and controls"
              onClick={() => {
                setScenario(null);
                setMenu(true);
              }}
            >
              {initials}
            </button>
          ) : (
            <Link
              className="grid size-10 place-items-center text-paytm-navy"
              href={
                selected === "wallet" && activeTab !== "wallet"
                  ? "/wallet"
                  : "/"
              }
              aria-label="Back"
            >
              <ArrowLeft />
            </Link>
          )}
          {home ? (
            <h1 className="text-[28px] font-black tracking-[-0.065em] text-paytm-navy">
              pay<span className="text-paytm-cyan">tm</span>
            </h1>
          ) : (
            <h1 className="text-lg font-bold tracking-tight">
              {titles[activeTab]}
            </h1>
          )}
          <button
            aria-label="Open menu"
            className="grid size-10 place-items-center text-paytm-navy"
            onClick={() => {
              setScenario(null);
              setMenu(true);
            }}
          >
            <Menu />
          </button>
        </div>
        {busyAction && (
          <div
            role="status"
            className="flex items-center justify-center gap-2 bg-paytm-cyan-soft py-2 text-sm text-paytm-navy"
          >
            <LoaderCircle size={16} className="animate-spin" />
            Updating wallet…
          </div>
        )}
      </header>
      <nav
        aria-label="Mobile wallet navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_22px_#00297008] lg:hidden"
      >
        <div className="mx-auto grid max-w-xl grid-cols-5">
          {tabs.map(([id, label, Icon]) => (
            <Link
              key={id}
              href={SCREEN_ROUTES[id]}
              aria-current={selected === id ? "page" : undefined}
              className="flex h-[68px] flex-col items-center justify-end gap-1 pb-2 text-[11px] font-semibold text-slate-500 aria-[current=page]:text-paytm-navy"
            >
              <span
                className={
                  id === "pay"
                    ? "grid size-14 shrink-0 place-items-center rounded-full border-4 border-white bg-paytm-navy text-white shadow-md"
                    : selected === id
                      ? "rounded-full bg-paytm-cyan-soft px-3 py-1"
                      : "py-1"
                }
              >
                <Icon size={id === "pay" ? 26 : 21} />
              </span>
              {label}
            </Link>
          ))}
        </div>
      </nav>
      <Dialog open={menu} onOpenChange={setMenu}>
        <DialogContent className="flow-sheet" showCloseButton={false}>
          <div className="flex items-center gap-3">
            <CircleUserRound className="text-paytm-navy" size={32} />
            <div>
              <DialogTitle>{data.worker.name}</DialogTitle>
              <p className="text-xs text-slate-500">
                {data.worker.city} · Demo profile
              </p>
            </div>
            <button
              aria-label="Close menu"
              className="ml-auto grid size-10 place-items-center"
              onClick={() => setMenu(false)}
            >
              <X />
            </button>
          </div>
          <div className="divide-y">
            {(["wallet", "pockets", "income", "platform"] as const).map(
              (id) => (
                <Link
                  key={id}
                  href={SCREEN_ROUTES[id]}
                  className="flex min-h-11 items-center justify-between font-medium"
                  onClick={() => setMenu(false)}
                >
                  {titles[id]}
                  <ChevronRight size={17} />
                </Link>
              ),
            )}
            <label className="flex min-h-12 items-center justify-between">
              AI forecast
              <Switch
                checked={!!data.forecast?.aiEnabled}
                disabled={!!busyAction || !data.worker.consent.forecasting}
                onCheckedChange={(v) =>
                  void toggleAi(v).catch(() => setMenu(false))
                }
              />
            </label>
            <button
              className="flex min-h-12 w-full items-center justify-between"
              disabled={!!busyAction}
              onClick={() =>
                void toggleLanguage(
                  data.worker.preferredLanguage === "en" ? "hi" : "en",
                ).catch(() => setMenu(false))
              }
            >
              Pocket language{" "}
              <b className="text-paytm-navy">
                {data.worker.preferredLanguage === "en"
                  ? "English → हिन्दी"
                  : "हिन्दी → English"}
              </b>
            </button>
          </div>
          <div>
            <h3 className="font-bold">Demo scenarios</h3>
            <p className="mt-1 text-xs text-slate-600">
              Each scenario replaces the current simulated payments and payouts.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {SCENARIOS.map(({ code, label }) => (
                <button
                  key={code}
                  disabled={!!busyAction}
                  className="min-h-11 rounded-xl bg-paytm-ice p-2 text-xs font-medium text-paytm-navy aria-pressed:bg-paytm-navy aria-pressed:text-white"
                  aria-pressed={scenario === code}
                  onClick={() => setScenario(code)}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              className="flow-primary mt-3"
              disabled={!scenario || !!busyAction}
              onClick={() => {
                const code = SCENARIOS.find((item) => item.code === scenario)?.code;
                if (!code) return;
                setMenu(false);
                setScenario(null);
                void triggerScenario(code);
              }}
            >
              Run selected demo
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
