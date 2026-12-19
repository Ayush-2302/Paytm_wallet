"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { WalletDashboardPayload } from "@/lib/client-types";
import { useWallet } from "./WalletProvider";

export function WalletPageGuard({
  children,
  padded = true,
}: {
  children: (data: WalletDashboardPayload) => React.ReactNode;
  padded?: boolean;
}) {
  const { data, loading, errorMsg, fetchWallet } = useWallet();

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="paytm-card flex flex-col items-center justify-center gap-3 py-16 text-paytm-navy">
          <Loader2 className="h-7 w-7 animate-spin text-paytm-cyan" />
          <p className="text-sm font-semibold">Loading Paytm Flow Wallet...</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <Alert variant="destructive">
          <AlertTitle>Unable to load Paytm Flow</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>{errorMsg ?? "Check MongoDB connection and reload."}</p>
            <Button size="sm" onClick={() => void fetchWallet()}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!padded) {
    return <>{children(data)}</>;
  }

  return <div className="mx-auto max-w-6xl px-4 py-7">{children(data)}</div>;
}
