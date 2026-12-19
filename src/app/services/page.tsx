"use client";

import { BfsiDiscoveryScreen } from "@/components/paytm-flow/screens/BfsiDiscoveryScreen";
import { WalletPageGuard } from "@/components/paytm-flow/WalletPageGuard";
import { useWallet } from "@/components/paytm-flow/WalletProvider";

export default function ServicesPage() {
  const { navigateTo } = useWallet();

  return (
    <WalletPageGuard>
      {(data) => <BfsiDiscoveryScreen data={data} onNavigate={navigateTo} />}
    </WalletPageGuard>
  );
}
