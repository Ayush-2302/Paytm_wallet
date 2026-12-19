# Paytm Flow — System Architecture & Regulatory Compliance

## 1. Modular Architecture

Paytm Flow uses a single, clean Next.js App Router codebase rather than fragmented microservices:

```
┌─────────────────────────────────────────────────────────────────────────┐
│ Next.js Frontend (Mobile-First Paytm UI + Recharts + shadcn/ui)         │
│ Dashboard │ Income │ Forecast │ Pockets │ Merchant Pay │ BFSI │ Console │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ Zod-Validated JSON REST APIs (/api/*)
┌───────────────────────────────▼─────────────────────────────────────────┐
│ Application Services Layer (src/lib/)                                   │
│  ├─ ledger/ledger-service.ts  (Integer paise, atomic updates, idemp.)   │
│  ├─ ai/forecasting.ts         (Seasonal EWMA + chronological backtest)  │
│  ├─ ai/allocation-engine.ts   (Deterministic constrained optimizer)     │
│  ├─ ai/gemini.ts              (Gemini JSON + Zod + Honest Degraded Mode)│
│  └─ scenarios.ts              (Demo Scenarios A–E & Reset)              │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ Mongoose ODM + Unique Indexes
┌───────────────────────────────▼─────────────────────────────────────────┐
│ MongoDB Collections                                                     │
│ WorkerProfile · WalletAccount · LedgerEntry · ForecastSnapshot          │
│ AllocationRecommendation · AuditLog · PlatformBatch · DemoState         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Financial Integrity & Ledger Design

1. **Integer Paise Representation**: All amounts (`1 INR = 100 paise`) are validated via `Number.isSafeInteger` and Zod `.int()` schemas — eliminating floating-point rounding drift.
2. **Idempotency Keys**: `LedgerEntry.idempotencyKey` and `PlatformBatch.idempotencyKey` enforce MongoDB unique indexes. Replaying any webhook or payment returns the original record (`IDEMPOTENT_REPLAY`) without mutating balances.
3. **Atomic Conditional Updates**: Debits and pocket reallocations execute via conditional `findOneAndUpdate` guards (`totalBalancePaise: { $gte: amount }` and per-pocket `$gte` checks), preventing overdrafts and race conditions even on standalone MongoDB instances.
4. **Continuous Reconciliation**: `verifyWalletReconciliation(workerId)` asserts:
   - `wallet.totalBalancePaise === sum(pockets)`
   - `wallet.totalBalancePaise === sum(CREDIT entries) - sum(DEBIT entries)`
   - Zero negative pocket balances.
5. **Hard AI Safety Boundary**: Gemini **never** executes ledger writes, sets pocket numbers, or approves transactions. All pocket totals come from `computeConstrainedAllocation()` using largest-remainder integer rounding, and require explicit worker action (`APPROVE`, `MODIFY`, or `REJECT`).

---

## 3. Forecasting & AI Evaluation Methodology

- **Model**: Day-of-Week Seasonal Decomposition + Exponentially Weighted Moving Average (EWMA, `alpha = 0.25`) + short-term 7d/30d momentum damping + recurring monthly bill detector (`Rent`, `Electricity`, `Mobile Recharge`).
- **Backtest Evaluation**: Chronological walk-forward split (first ~76% days training, last 21 days out-of-sample testing) comparing Seasonal EWMA against a simple Historical-Average baseline on MAE, RMSE, and MAPE.
- **Honest Degraded Mode**: If `GEMINI_API_KEY` is missing, worker consent is revoked, or Gemini fails/times out/fails Zod validation, the app executes deterministic keyword classification and bilingual templates and surfaces an explicit warning indicator in the UI and `AuditLog`.

---

## 4. Regulatory Architecture & Compliance Guardrails

| Domain | MVP Implementation & Production Requirement |
|---|---|
| **PPI Authorisation** | PPSL received **in-principle PPI authorisation on November 13, 2026**. Final authorisation is not assumed; all flows in this MVP are simulated with zero real funds. |
| **Full-KYC PPI & Limits** | Production wallet balances, P2P/merchant limits, and cash withdrawal rules follow RBI Master Direction on Prepaid Payment Instruments (PPIs) for Full-KYC wallets after final authorisation. |
| **Escrow Account** | In production, all stored PPI customer balances (including virtual pocket allocations) sit in an RBI-mandated escrow account with a Scheduled Commercial Bank; virtual pockets are strictly UI/ledger sub-buckets, **never** separate bank or investment accounts. |
| **AML / CFT & Transaction Monitoring** | Every ledger entry records `idempotencyKey`, merchant/platform counterparty, and timestamp, feeding velocity & threshold monitoring under PMLA/RBI KYC norms. |
| **NPCI Interoperability** | Production Full-KYC PPI wallets support UPI interoperability via NPCI PPI-on-UPI rails so gig workers can pay any UPI QR merchant from their retained wallet balance. |
| **DPDP Act 2023 Consent** | Granular opt-in/opt-out switches (`forecasting`, `aiClassification`, `bfsiDiscovery`, `platformDataShare`) with timestamped `AuditLog` entries; revoking AI consent immediately stops LLM calls. |
| **Lending / Insurance / Wealth Partners** | BFSI Discovery surfaces contextual partner information only. Production loan underwriting/KFS belongs solely to **RBI-regulated NBFC/bank partners**; insurance issuance belongs to **IRDAI-licensed insurers**; wealth/investment distribution belongs to **SEBI-registered intermediaries**. |
