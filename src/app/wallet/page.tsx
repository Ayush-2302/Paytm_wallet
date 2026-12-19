"use client";

import { WalletPageGuard } from "@/components/paytm-flow/WalletPageGuard";
import { WalletOverview } from "@/components/paytm-flow/WalletOverview";

export default function WalletPage() {
  return (
    <WalletPageGuard padded={false}>
      {(data) => <WalletOverview data={data} />}
    </WalletPageGuard>
  );
}
