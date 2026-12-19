import React from "react";

export function GigWalletIllustration({ className = "w-24 h-20" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Paytm Flow Gig Worker Wallet Illustration"
    >
      <rect x="10" y="20" width="84" height="58" rx="12" fill="var(--paytm-cyan-soft)" stroke="var(--paytm-navy)" strokeWidth="2.5" />
      <rect x="16" y="14" width="68" height="10" rx="5" fill="var(--paytm-cyan)" />
      <rect x="66" y="39" width="36" height="22" rx="7" fill="var(--card)" stroke="var(--paytm-navy)" strokeWidth="2.5" />
      <circle cx="78" cy="50" r="4" fill="var(--paytm-cyan)" />
      <path d="M24 42H52" stroke="var(--paytm-navy)" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M24 52H44" stroke="var(--paytm-cyan)" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M24 62H56" stroke="var(--border)" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="96" cy="22" r="13" fill="var(--paytm-navy)" />
      <path d="M92 22L95 25L101 19" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ForecastShieldIllustration({
  risk,
  className = "w-20 h-20",
}: {
  risk: "NONE" | "MODERATE" | "HIGH";
  className?: string;
}) {
  const accent =
    risk === "HIGH"
      ? "var(--status-danger)"
      : risk === "MODERATE"
        ? "var(--status-warning)"
        : "var(--status-success)";

  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Cash-flow forecast protection shield"
    >
      <path
        d="M48 10L80 22V45C80 65.5 66.2 81.2 48 86C29.8 81.2 16 65.5 16 45V22L48 10Z"
        fill="var(--paytm-ice)"
        stroke="var(--paytm-navy)"
        strokeWidth="2.5"
      />
      <path
        d="M28 54L40 44L50 51L67 34"
        stroke={accent}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="67" cy="34" r="4" fill={accent} />
    </svg>
  );
}

export function EcosystemFlowIllustration({ className = "w-24 h-20" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 88"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Gig platforms to worker wallet to merchants flow"
    >
      <rect x="6" y="28" width="28" height="32" rx="7" fill="var(--paytm-ice)" stroke="var(--paytm-navy)" strokeWidth="2" />
      <rect x="46" y="20" width="28" height="48" rx="8" fill="var(--paytm-cyan-soft)" stroke="var(--paytm-cyan)" strokeWidth="2.5" />
      <rect x="86" y="28" width="28" height="32" rx="7" fill="var(--paytm-ice)" stroke="var(--paytm-navy)" strokeWidth="2" />
      <path d="M34 44H46" stroke="var(--paytm-navy)" strokeWidth="2" strokeLinecap="round" />
      <path d="M74 44H86" stroke="var(--paytm-cyan)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="20" cy="44" r="5" fill="var(--paytm-navy)" />
      <circle cx="60" cy="44" r="6" fill="var(--paytm-cyan)" />
      <circle cx="100" cy="44" r="5" fill="var(--status-success)" />
    </svg>
  );
}
