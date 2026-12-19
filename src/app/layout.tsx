import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { WalletProvider } from "@/components/paytm-flow/WalletProvider";
import { WalletAppShell } from "@/components/paytm-flow/WalletAppShell";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Paytm Flow — AI-Powered Income & Spending Wallet",
  description:
    "Simulated gig-worker cash-flow forecasting, adaptive virtual pockets, and ecosystem wallet MVP for the Paytm Build for India AI Hackathon.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="paytm-shell flex min-h-full flex-col"
      >
        <WalletProvider>
          <WalletAppShell>{children}</WalletAppShell>
        </WalletProvider>
      </body>
    </html>
  );
}
