# Paytm Flow — Known Limitations & Future Roadmap

## 1. Known Limitations (Hackathon MVP)
1. **Synthetic Training & Backtest Data**: All 95-day earnings, expenses, and backtest error metrics (MAE, RMSE, MAPE) are computed on a reproducible synthetic dataset (`isSynthetic: true`) rather than live production rider data.
2. **Simulated Money & Partner Endpoints**: Platform webhooks, batch settlements, merchant QR debits, and BFSI partner cards are simulated with zero real bank/escrow movement or live NPCI/RBI/IRDAI/SEBI integrations.
3. **Standalone MongoDB Concurrency Pattern**: Atomic updates use conditional `findOneAndUpdate` + unique `idempotencyKey` indexes so the app works reliably on standalone local MongoDB; production deployments on MongoDB replica sets or distributed ledgers should wrap multi-worker batches in multi-document ACID sessions + outbox queues.
4. **LLM Availability**: Without `GEMINI_API_KEY`, the app intentionally operates in honest Degraded Mode (deterministic keyword classifier + bilingual template generator). Even with a live key, Hindi phrasing should undergo native-speaker UX review with gig workers before production rollout.
5. **Single Primary Demo Persona**: UI flows center on primary rider `worker-rakesh-01` (with 3 fleet peers for batch payouts) rather than full multi-tenant authentication/RBAC.

---

## 2. Future Roadmap

### Phase 1 — Pilot & Shadow Telemetry Readiness (Days 1–45)
- Replace synthetic history with consented, anonymized partner payout webhooks in shadow mode.
- Add multilingual voice-assisted explanations (Hindi, Hinglish, Marathi, Tamil, Telugu) and WhatsApp/Paytm push alerts for upcoming rent/EMI dates.
- Integrate automated KYC tier status checks and velocity/AML rule triggers.

### Phase 2 — Production Wallet & Ecosystem Scale (Post-Final PPI Authorisation)
- Connect Full-KYC PPI ledger to Scheduled Commercial Bank escrow reconciliation and NPCI PPI-on-UPI merchant rails.
- Upgrade forecasting to multi-horizon quantile gradient boosting / temporal fusion models trained on real cohort seasonality (weather, festivals, city demand surges).
- Enable deep-link handoffs to RBI-regulated NBFC KFS flows, IRDAI sachet micro-insurance checkout, and SEBI-regulated goal products with full DPDP consent receipts.
