"use client";

import { IncomeScreen } from "@/components/paytm-flow/screens/IncomeScreen";
import { WalletPageGuard } from "@/components/paytm-flow/WalletPageGuard";
import { useWallet } from "@/components/paytm-flow/WalletProvider";

export default function IncomePage() {
  const { busyAction, triggerPayoutWebhook } = useWallet();

  return (
    <WalletPageGuard>
      {(data) => (
        <IncomeScreen
          data={data}
          busyAction={busyAction}
          onTriggerPayoutWebhook={triggerPayoutWebhook}
        />
      )}
    </WalletPageGuard>
  );
}
