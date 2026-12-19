"use client";

import { ForecastScreen } from "@/components/paytm-flow/screens/ForecastScreen";
import { WalletPageGuard } from "@/components/paytm-flow/WalletPageGuard";
import { useWallet } from "@/components/paytm-flow/WalletProvider";

export default function ForecastPage() {
  const { busyAction, toggleAi } = useWallet();

  return (
    <WalletPageGuard>
      {(data) => (
        <ForecastScreen
          data={data}
          busyAction={busyAction}
          onToggleAi={toggleAi}
        />
      )}
    </WalletPageGuard>
  );
}
