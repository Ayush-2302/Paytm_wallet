"use client";

import { DashboardScreen } from "@/components/paytm-flow/screens/DashboardScreen";
import { WalletPageGuard } from "@/components/paytm-flow/WalletPageGuard";
import { useWallet } from "@/components/paytm-flow/WalletProvider";

export default function WalletDashboardPage() {
  const { busyAction, navigateTo, decideRecommendation } = useWallet();

  return (
    <WalletPageGuard padded={false}>
      {(data) => (
        <DashboardScreen
          data={data}
          busyAction={busyAction}
          onNavigate={navigateTo}
          onDecideRecommendation={decideRecommendation}
        />
      )}
    </WalletPageGuard>
  );
}
