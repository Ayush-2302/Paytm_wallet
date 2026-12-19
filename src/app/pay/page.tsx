"use client";

import { MerchantPayScreen } from "@/components/paytm-flow/screens/MerchantPayScreen";
import { WalletPageGuard } from "@/components/paytm-flow/WalletPageGuard";
import { useWallet } from "@/components/paytm-flow/WalletProvider";

export default function MerchantPayPage() {
  const { busyAction, payMerchant } = useWallet();

  return (
    <WalletPageGuard>
      {(data) => (
        <MerchantPayScreen
          data={data}
          busyAction={busyAction}
          onMerchantPay={payMerchant}
        />
      )}
    </WalletPageGuard>
  );
}
