"use client";

import { PocketsScreen } from "@/components/paytm-flow/screens/PocketsScreen";
import { WalletPageGuard } from "@/components/paytm-flow/WalletPageGuard";
import { useWallet } from "@/components/paytm-flow/WalletProvider";

export default function PocketsPage() {
  const { busyAction, decideRecommendation } = useWallet();

  return (
    <WalletPageGuard>
      {(data) => (
        <PocketsScreen
          data={data}
          busyAction={busyAction}
          onDecideRecommendation={decideRecommendation}
        />
      )}
    </WalletPageGuard>
  );
}
