# Paytm Flow — One-Page Hackathon Submission

**Event:** Paytm Build for India AI Hackathon · Gurugram · December 19, 2026  
**Project:** Paytm Flow — AI-Powered Income & Spending Wallet for India’s Gig Workforce

---

### 1. Problem Statement
India’s gig delivery and ride-hailing workers earn variable daily/weekly payouts across platforms (Zomato, Swiggy, Blinkit, Rapido) while facing lumpy work and household obligations (fuel every 2 days, sudden two-wheeler repairs, monthly room rent, electricity). Because standard wallets show one flat balance, workers either cash out immediately (losing Paytm Wallet retention) or overspend mid-week and miss rent or fuel for shifts.

### 2. Solution: Paytm Flow
Paytm Flow turns a single Paytm PPI wallet into an **intelligent cash-flow companion**:
- **90+ Day Cash-Flow Forecasting**: A Seasonal EWMA + Momentum statistical model forecasts 14-day earnings, detects recurring rent/utility obligations, and alerts workers early when a dip in weekly earnings creates a cash shortage.
- **Constrained Virtual Wallet Pockets**: Deterministically partitions stored balance into *Fuel Reserve*, *Bike Maintenance*, *Upcoming Bills*, *Emergency Buffer*, and *Free-to-Spend* — clearly structured as ledger sub-buckets inside one wallet (not bank or investment accounts).
- **Gemini AI Classification & Bilingual Explanations**: Uses Google Gemini (with Zod validation and honest degraded-mode fallback) to classify unstructured UPI merchant narratives and explain every allocation recommendation in clear **English and Hindi**.
- **Human-in-the-Loop Control**: Workers explicitly **Approve**, **Modify** (with balance-conserving sliders), or **Reject** every recommendation. An LLM never touches balances directly.
- **Ecosystem & BFSI Flywheel**: Gig platforms trigger idempotent single/batch payouts via Enterprise Console; consented wallet consistency signals power strictly non-advisory discovery of RBI-regulated credit and IRDAI-licensed insurance partners.

### 3. Technical & AI Rigor
- **Integer Paise Ledger + Idempotency**: MongoDB atomic updates, unique `idempotencyKey` enforcement, overdraft prevention, and zero-discrepancy reconciliation (`total === sum(pockets) === credits - debits`).
- **Chronological Backtesting**: Evaluates our forecasting model on a strict chronological train/test split against a simple historical-average baseline (MAE, RMSE, MAPE), clearly distinguishing synthetic evaluation from real-world pilot validation.
- **AI On/Off Comparison**: Live toggle lets judges compare AI dynamic allocation against a static fixed-percentage baseline across 5 interactive scenarios (A–E).

### 4. Regulatory Readiness
Built with explicit awareness of **PPSL’s in-principle PPI authorisation (November 13, 2026)** without assuming final authorisation: simulated balances only, DPDP granular consent + audit logs, escrow/KYC/AML/NPCI interoperability design, and strict partner boundaries for lending, insurance, and wealth discovery.
