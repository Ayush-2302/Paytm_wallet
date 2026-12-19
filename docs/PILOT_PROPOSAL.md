# Paytm Flow — 45-Day Gurugram NCR Pilot Proposal

## 1. Pilot Objective
Validate whether AI-driven cash-flow forecasting and virtual wallet pockets measurably improve **retained wallet balances**, **bill-payment timeliness**, and **merchant QR spend** among active gig workers in Gurugram NCR — using strict A/B testing against a static-pocket control group.

> **Prerequisite:** Live stored-value wallet activation is strictly contingent on PPSL obtaining final RBI PPI authorisation and partner sign-offs. During pre-authorisation readiness, Phase 1 can run in shadow/advisory telemetry mode on consented pilot participants.

---

## 2. Cohort & Design (45 Days)

- **Geography**: Gurugram NCR (Sectors 14, 29, 44, CyberHub, Sohna Road hubs).
- **Sample Size**: **300 active multi-platform two-wheeler riders** (e.g., Zomato/Blinkit/Rapido), randomized 1:1 into:
  - **Treatment Group (150 riders)**: Paytm Flow with Seasonal EWMA Forecast, Shortage Alerts, Dynamic Pockets, and Bilingual EN/HI Explanations.
  - **Control Group (150 riders)**: Standard flat wallet or static fixed-ratio pockets (AI disabled baseline).
- **Onboarding & Consent**: Assisted Full-KYC readiness check + explicit bilingual DPDP consent screen with one-tap opt-out.

---

## 3. Execution Timeline

| Days | Milestone | Key Activities |
|---|---|---|
| **Days 1–10** | Setup & Calibration | Partner webhook sandbox integration, shadow ingestion of 90-day consented payout logs, Hindi prompt UX review with 15 riders |
| **Days 11–35** | Live Pilot Run | Daily/weekly payout settlements, live shortage alerts ahead of rent/utility dates, fuel/garage merchant QR tracking, weekly rider feedback calls |
| **Days 36–45** | Evaluation & Readout | Compare Treatment vs. Control on retained balance, shortage avoidance, recommendation acceptance rate, and out-of-sample forecast MAE |

---

## 4. Success Metrics & Exit Criteria

1. **Primary Metric — Retained Balance Lift**: `>= 25%` higher average daily stored balance in Treatment vs. Control at Day 45.
2. **Bill-Coverage Reliability**: Reduction in missed or delayed monthly utility/rent payments reported by treatment riders.
3. **AI Utility**: `>= 55%` worker approval or customized-modification rate on dynamic pocket recommendations (vs. rejection).
4. **Model Accuracy**: Real-world out-of-sample MAE outperforms simple historical-average baseline across the 45-day test window.
5. **Zero Ledger Defects**: 100% reconciliation accuracy (`0 paise` discrepancy) and 100% idempotency on platform webhook retries.
