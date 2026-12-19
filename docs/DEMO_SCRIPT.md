# Paytm Flow — Three-Minute Hackathon Demo Script

**Target Duration:** 3 minutes (180 seconds)  
**Setup:** Open `http://localhost:3000` on desktop or mobile viewport. Use a dedicated synthetic database. For a timed offline demo leave `GEMINI_API_KEY` empty and set `OLLAMA_ENABLED=false` before starting. Enable forecasting and platform sync, select A, and confirm the green Reconciled indicator. Each scenario replaces the prior demo transactions.

## Mobile walkthrough

Open [/mobile-demo.html](http://localhost:3000/mobile-demo.html) for the interactive phone view on a laptop. On a narrow screen the home page already uses the mobile layout.

1. Tap **Open wallet** to see the five pockets and the free-to-spend balance.
2. Choose **Receive payout** and submit the simulated platform earnings. **Replay payout** demonstrates that a retry leaves the balance unchanged.
3. Select **Review pocket split**. Move a slider and apply the modified split, or approve the suggestion unchanged.
4. Return to the wallet, tap **Pay now**, choose HPCL and select Fuel Reserve. Review the debit, confirm and open the receipt from recent activity.
5. Open the top-right menu, select **B · Income Drop** and tap **Run selected demo**. This replaces the simulated transactions. Compare the forecast with the baseline and open the suggested split.

---

### 0:00 – 0:30 | Problem & Core Dashboard (Scenario A)
- **Say:** "Meet Rakesh, a Gurugram Zomato & Blinkit rider. His earnings fluctuate daily, yet his ₹4,200 room rent and ₹1,150 electricity bill hit on fixed dates. Standard wallets show one flat balance, so riders cash out immediately or overspend."
- **Show (Dashboard):** Point to the **₹ balance**, the **5 Virtual Pockets** (*Fuel, Bike Maintenance, Upcoming Bills, Emergency, Free-to-Spend*), and the disclosure that these are virtual ledger buckets inside one PPI wallet — not bank accounts.
- **Action:** Point to **Scenario A** active, showing a healthy weekly payout and 95-day synthetic history.

### 0:30 – 1:15 | AI Forecast & Shortage Detection (Scenario B)
- **Action:** Click **Scenario B: Earnings Drop Shortage** in the top bar (auto-switches to **AI Forecast**).
- **Say:** "Suppose monsoon rain cuts each of Rakesh’s last seven payouts by 65%. Our Seasonal EWMA forecasting model immediately detects the downward momentum against his upcoming Dec 23 Rent and Dec 28 Electricity bills, flagging a **HIGH cash shortage**."
- **Show:** Point to the red **Shortage Alert**, the **Cumulative Cash-Flow Chart** dipping below the ₹1,200 safety line, and the **Chronological Train/Test Backtest Table** comparing our Seasonal EWMA model (MAE, RMSE, MAPE) against the simple Historical-Average baseline — honestly labelled as synthetic-data evaluation.
- **Action:** Toggle **AI Model ON -> Baseline** briefly to show judges the static baseline misses the shortage adaptation, then toggle back **ON**.

### 1:15 – 2:00 | Merchant Classification & Bilingual Decision (Scenario C & E)
- **Action:** Click **Scenario C: Bike Repair + Fuel**, then open **Merchant Pay** or **Virtual Pockets**.
- **Say:** "Rakesh pays ₹1,450 at Ramu Hero Garage and ₹320 at HPCL. The classifier shown on screen categorizes unstructured UPI text, routes the debit through the pockets in integer paise, and recomputes the forecast."
- **Action:** Click **Scenario E: Approve / Reject AI** -> view **Virtual Pockets**. Show the **English & Hindi** explanation side-by-side, adjust a slider (showing total balance conservation in paise), and click **Approve AI Recommended** or **Apply My Modified Split**. Emphasize: *"The LLM never touches balances — only Rakesh’s explicit click executes the ledger transfer."*

### 2:00 – 2:40 | Platform Batch Payouts, Reconciliation & BFSI (Scenario D)
- **Action:** Click **Scenario D: Platform Batch Payout** (switches to **Platform & Consent**).
- **Say:** "Gig platforms like Zomato settle batch payouts across multiple NCR riders with strict idempotency keys and live reconciliation (`0 paise discrepancy`)."
- **Show:** Click **Verify Ledger**, toggle a **DPDP Consent** switch (showing the latest **Audit Log** entry), and open **BFSI Discovery** to show contextual partner products strictly gated by consent and non-advisory rules.

### 2:40 – 3:00 | Regulatory Readiness & Close
- **Say:** "Our proposed 45-day pilot would compare 1,000 riders across two groups. We would track how many voluntarily keep an average ₹500 and make four genuine wallet payments in 30 days. The goal is to test whether advance warnings and user-controlled pockets improve retention."
