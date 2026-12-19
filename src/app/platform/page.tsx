"use client";

import { PlatformConsoleScreen } from "@/components/paytm-flow/screens/PlatformConsoleScreen";
import { WalletPageGuard } from "@/components/paytm-flow/WalletPageGuard";
import { useWallet } from "@/components/paytm-flow/WalletProvider";

export default function PlatformPage() {
  const { busyAction, dispatchBatch, runReconcile, updateConsent } =
    useWallet();

  return (
    <WalletPageGuard>
      {(data) => (
        <PlatformConsoleScreen
          data={data}
          busyAction={busyAction}
          onDispatchBatch={dispatchBatch}
          onRunReconcile={runReconcile}
          onUpdateConsent={updateConsent}
        />
      )}
    </WalletPageGuard>
  );
}
