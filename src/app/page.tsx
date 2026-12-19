"use client";

import { WalletOverview } from "@/components/paytm-flow/WalletOverview";
import { DashboardScreen } from "@/components/paytm-flow/screens/DashboardScreen";
import { WalletPageGuard } from "@/components/paytm-flow/WalletPageGuard";
import { useWallet } from "@/components/paytm-flow/WalletProvider";

export default function WalletDashboardPage() {
  const { busyAction, navigateTo, decideRecommendation } = useWallet();

  return (
    <WalletPageGuard padded={false}>
      {(data) => (
        <>
          <div className="lg:hidden">
            <WalletOverview data={data} home />
          </div>
          <div className="hidden lg:block">
            <DashboardScreen
              data={data}
              busyAction={busyAction}
              onNavigate={navigateTo}
              onDecideRecommendation={decideRecommendation}
            />
          </div>
        </>
      )}
    </WalletPageGuard>
  );
}
