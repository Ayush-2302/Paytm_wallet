# Paytm Flow demo QA · 19 December 2026

**Pass for a private, single-process hackathon demo with synthetic data.** Use the [three-minute script](DEMO_SCRIPT.md). The strongest evidence for the product is Scenario B. The seasonal model projects a ₹3,789.76 shortfall while the historical-average baseline reports no shortage. Demonstrate the change in proposed reserves and the rider's final decision. Wallet retention, distribution and partner conversion remain pilot hypotheses.

| Check | Result | Evidence |
| --- | --- | --- |
| Build and static checks | Pass | Next production build including TypeScript, ESLint and git diff check |
| Automated suite | Pass | 18 tests across three files, including MongoDB integration, concurrent retries, exact spend, one-paise overdraft, invalid AI output and chronological pocket replay |
| HTTP regression run | Pass | 32 requests with expected responses including invalid amounts, duplicate worker, changed key payload, concurrent deliveries, malformed decisions, withdrawn sync and reset |
| Chrome journeys | Pass | A–E, static model toggle, approve, edit, reject, payout replay, merchant payment, batch, reconciliation, language toggle and BFSI consent withdrawal |
| Responsive smoke test | Pass | Eight routes at 360, 768 and 1440 CSS pixels, rendered content and no document overflow. Chrome only |
| Local model | Partial | Qwen 3.5 4B via Ollama returned FUEL for HPCL and generated explanations. Two actions took about 29 and 36 seconds. One explanation misstated the income comparison period. Prompt clarified after the live run. Gemini was unconfigured |
| Public or real-money deployment | Fail | Shared unauthenticated simulation. No verified webhook signatures or account isolation. Process-local ordering cannot protect multiple instances or roll back a crash between wallet, ledger and batch writes |

## Rehearsal

Use a dedicated demo database. Existing synthetic histories may show a mismatch under stricter reconciliation. Reset only disposable data as it replaces transactions and audit history. Check consent for forecasting and settlement sync. For predictable timing leave GEMINI_API_KEY empty and set OLLAMA_ENABLED=false. The statistical forecast and allocation still run. Identify the explanation as a template. The fixtures are anchored to December 2026.

Run npm test with local MongoDB available, then npm run lint and npm run build. Browser and HTTP counts above are separate one-off QA runs. No live payments or partner handoffs were attempted.
