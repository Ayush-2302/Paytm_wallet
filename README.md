# Paytm Flow — AI-Powered Income & Spending Wallet

> **Paytm Build for India AI Hackathon · Gurugram · December 19, 2026**
>
> **Simulation & Regulatory Notice:** All wallet balances, platform payouts, merchant payments, and BFSI partner cards in this MVP are simulated. No real customer money or banking credentials are used. Paytm Payments Services Limited (PPSL) received **in-principle PPI authorisation on November 13, 2026**; final authorisation is not assumed. Virtual wallet pockets are ledger allocations inside one stored-value wallet — not bank accounts or investment accounts.

---

## 1. Product Objective

**Paytm Flow** increases Paytm wallet adoption and retained balances among Indian gig workers (delivery & ride-hailing partners) by turning unpredictable daily/weekly payouts into structured financial stability:

1. **Default Stored Balance**: Auto-partitions incoming platform payouts into purpose-built virtual pockets (*Fuel Reserve*, *Bike Maintenance*, *Upcoming Bills*, *Emergency Buffer*, *Free-to-Spend*) so workers retain funds inside Paytm Wallet rather than immediately cashing out.
2. **Ecosystem Integration**: Simulated gig platforms (Zomato, Swiggy, Blinkit, Rapido) settle single and batch payouts via idempotent webhooks while merchants participate via instant UPI/QR category-routed debits.
3. **Contextual BFSI Discovery**: Uses consented wallet consistency signals to surface relevant RBI-regulated lending, IRDAI-licensed insurance, and SEBI-regulated wealth literacy partners — strictly as discovery without issuing loans, activating policies, or giving personalised investment advice.

---

## 2. Technology Stack

- **Framework**: Next.js 16 (App Router, TypeScript, Unified Full-Stack API Routes + UI)
- **Styling & UI**: Tailwind CSS v4 + shadcn/ui (centralized Paytm tokens in `src/app/globals.css`)
- **Database**: MongoDB + Mongoose (integer paise ledger, unique `idempotencyKey` constraints, atomic conditional updates)
- **AI & ML**:
  - Statistical forecasting: Day-of-Week Seasonal Decomposition + EWMA Momentum Model with chronological train/test evaluation vs. Historical-Average baseline (`src/lib/ai/forecasting.ts`)
  - Deterministic constrained optimizer: Exact largest-remainder paise allocation engine (`src/lib/ai/allocation-engine.ts`)
  - LLM integration: Google Gemini via `@google/genai` (configurable `GEMINI_MODEL`, default `gemini-2.5-flash`) with Zod schema validation and honest degraded-mode fallback (`src/lib/ai/gemini.ts`)
- **Charts & Icons**: Recharts + Lucide React + custom SVG illustrations
- **Validation & Testing**: Zod v4 + Vitest

---

## 3. Local Setup & Running

### Prerequisites
- Node.js `>= 20` (tested on Node `v24.18.0`)
- MongoDB running locally on `mongodb://127.0.0.1:27017` (or MongoDB Atlas URI)
- Optional: Google Gemini API key (`GEMINI_API_KEY`). If omitted, the app tries local Ollama, then deterministic classification and bilingual templates. To skip local generation, set `OLLAMA_ENABLED=false`. `OLLAMA_TIMEOUT_MS` defaults to 55000. The seasonal forecast runs independently of both language models.
- Validated AI responses are saved under `.ai-cache/` by default. `AI_CACHE_DIR` overrides the directory. Repeating the same prompt with the same provider and model reads the saved response, while different transaction amounts or forecast values generate a new response. The cache is excluded from Git.

### Environment Variables

Copy `.env.example` to `.env.local`:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/paytm_flow
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
```

### Install, Run & Test

```bash
# 1. Install dependencies
npm install

# 2. Run automated test suite (ledger, forecasting, AI fallback, MongoDB idempotency)
npm test

# 3. Start development server
npm run dev

# 4. Production build check
npm run build
npm start
```

Open `http://localhost:3000`. On first load, `ensureSeeded()` automatically populates a reproducible **95-day synthetic dataset** (`isSynthetic: true`) for primary gig worker **Rakesh Kumar** (Gurugram, NCR) plus 3 fleet peer riders.

---

## 4. Demo Scenarios (Built-in Switcher)

Use the top control bar to trigger any scenario or reset cleanly:

- **Scenario A**: Normal weekly Zomato payout (`₹3,250`) arrives via idempotent webhook; healthy allocation across pockets.
- **Scenario B**: Seven daily payouts fall 65% over the last 7 days while Room Rent (`₹4,200`) and Electricity (`₹1,150`) approach. Forecasting detects a cash shortage and recommends protecting `Bills` & `Emergency`.
- **Scenario C**: Unplanned bike repair (`₹1,450`) + fuel (`₹320`) classified by AI, debited atomically from pockets, and triggers immediate forecast recomputation.
- **Scenario D**: Simulated Zomato NCR multi-rider batch payout settles 4 worker wallets simultaneously with reconciliation verification.
- **Scenario E**: Interactive recommendation review — adjust sliders (strictly summing to total balance), Approve, or Reject, with English & Hindi explanations and AuditLog entries.
- **AI On / Baseline Toggle**: Switch between AI Seasonal Forecasting + Dynamic Allocation and the Static Fixed-Percentage Baseline to compare projections side by side.

---

## 5. Deployment Notes

Use a private, single-process demo with a dedicated synthetic database. Scenario changes replace the demo collections. After upgrading an existing seed, select a demo scenario to regenerate chronological balances and pocket deltas. Consent preferences persist. See [QA findings](docs/QA.md) before sharing access.

1. Provision a MongoDB Atlas cluster (or managed MongoDB) and set `MONGODB_URI`.
2. Set `GEMINI_API_KEY` and optional `GEMINI_MODEL` in your hosting environment (e.g., Vercel or Node container).
3. Run `npm run build` and `npm start` (or deploy directly to Vercel).
4. Ensure `MONGODB_URI` network allowlists permit the Next.js server runtime.

---

## 6. Project Documentation Index

- [API Documentation](docs/API.md)
- [Architecture & Regulatory Compliance](docs/ARCHITECTURE.md)
- [One-Page Hackathon Submission](docs/HACKATHON_SUBMISSION.md)
- [Detailed Business Case](docs/BUSINESS_CASE.md)
- [Market Sizing (Facts vs. Assumptions)](docs/MARKET_SIZING.md)
- [45-Day Pilot Proposal](docs/PILOT_PROPOSAL.md)
- [Three-Minute Demo Script](docs/DEMO_SCRIPT.md)
- [Known Limitations & Roadmap](docs/ROADMAP.md)
