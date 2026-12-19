# Paytm Flow — REST API Documentation

All API routes run under Next.js App Router (`/api/*`), validate payloads with **Zod**, and store all monetary amounts as **integer paise** (`100 paise = ₹1`).

---

## 1. `GET /api/wallet`
Returns the complete hydrated wallet workspace for the primary worker (`worker-rakesh-01`), including:
- `worker`: Profile, AI toggle (`aiEnabled`), `preferredLanguage`, and DPDP `consent` object.
- `wallet`: `totalBalancePaise` and the 5 virtual `pockets` (`fuel`, `maintenance`, `bills`, `emergency`, `free`).
- `reconciliation`: Result of `verifyWalletReconciliation` checking `walletTotalPaise === pocketsSumPaise === totalCredits - totalDebits`.
- `forecast` & `baselineForecast`: 14-day projected series, shortage risk, and chronological backtest metrics.
- `activeRecommendation` & `recommendationHistory`: Deterministic allocation split + English/Hindi explanations + `aiMode` (`GEMINI_LIVE` | `OLLAMA_FALLBACK` | `DEGRADED_FALLBACK`).
- `recentTransactions` & `dailyHistory`: 95-day synthetic + live ledger history.
- `platformConsole`: Fleet worker balances and settled `PlatformBatch` history.
- `auditLogs`: Immutable consent and financial event trail.

---

## 2. `POST /api/webhooks/payout`
Simulates a gig platform crediting a worker wallet via an idempotent webhook.

**Request Body:**
```json
{
  "workerId": "worker-rakesh-01",
  "platformName": "Zomato",
  "amountPaise": 185000,
  "idempotencyKey": "wh_zom_991234",
  "description": "Evening Surge Payout"
}
```
**Responses:**
- `200 OK` (`status: "CREDITED"`): Wallet credited, `LedgerEntry` & `AuditLog` created, forecast & recommendation recomputed.
- `200 OK` (`status: "IDEMPOTENT_REPLAY"`): Duplicate `idempotencyKey` detected; no duplicate credit applied.
- `400 Bad Request`: Zod validation failure.

---

## 3. `POST /api/payments/merchant`
Simulates a merchant UPI/QR payment: classifies raw description using Gemini, Ollama or deterministic rules, debits the target virtual pocket (spilling over to `free` if needed, rejecting overdrafts), and recomputes the 14-day forecast.

**Request Body:**
```json
{
  "workerId": "worker-rakesh-01",
  "merchantName": "Ramu Hero Garage",
  "rawDescription": "UPI RAMU AUTO GARAGE BRAKE SHOE ENGINE OIL",
  "amountPaise": 145000,
  "idempotencyKey": "pay_1734521000_ab12"
}
```
**Responses:**
- `200 OK` (`status: "DEBITED"`): Includes `classification`, `ledgerEntry`, `wallet`, `forecast`, `recommendation`, and `reconciliation`.
- `400 Bad Request`: Validation error or insufficient total wallet balance.

---

## 4. `POST /api/recommendations/decision`
Processes explicit worker approval, slider modification, or rejection of an AI pocket allocation recommendation.

**Request Body:**
```json
{
  "recommendationId": "rec_123456789abc",
  "decision": "MODIFY",
  "modifiedPockets": {
    "fuel": 90000,
    "maintenance": 80000,
    "bills": 280000,
    "emergency": 110000,
    "free": 120000
  }
}
```
**Invariants Enforced:**
- `decision` must be `"APPROVE" | "MODIFY" | "REJECT"`.
- For `MODIFY`, `sum(modifiedPockets)` must equal `wallet.totalBalancePaise` exactly, with all integer values `>= 0`.

---

## 5. `POST /api/platform/batch-payout`
Dispatches a multi-worker batch settlement from a simulated gig platform.

**Request Body:**
```json
{
  "platformName": "Zomato",
  "batchId": "ZOM_BATCH_51",
  "idempotencyKey": "key_ZOM_BATCH_51",
  "payouts": [
    {
      "workerId": "worker-rakesh-01",
      "workerLabel": "Rakesh Kumar",
      "amountPaise": 285000,
      "description": "Zomato NCR Batch #51"
    }
  ]
}
```

---

## 6. `POST /api/ai/toggle`
Switches between AI-Enabled forecasting (`aiEnabled: true`) and Static Allocation Baseline (`aiEnabled: false`), or toggles preferred language (`"en" | "hi"`).

```json
{ "aiEnabled": false }
```

---

## 7. `POST /api/consent`
Updates granular DPDP consent toggles and logs a `CONSENT_UPDATED` audit entry.

```json
{
  "forecasting": true,
  "aiClassification": true,
  "bfsiDiscovery": false,
  "platformDataShare": true
}
```

---

## 8. `POST /api/scenarios`
Applies a repeatable demo scenario (`"A" | "B" | "C" | "D" | "E" | "RESET"`).

```json
{ "scenario": "B" }
```

---

## 9. `POST /api/reconcile`
Runs an on-demand double-check reconciliation (`verifyWalletReconciliation`) across `WalletAccount`, virtual pockets, and `LedgerEntry` sum, writing a `RECONCILIATION_CHECK` audit log.

## Response checks

Invalid input returns 400. Cross-origin browser writes and disabled settlement sync return 403. Unknown wallets return 404. Conflicting transaction keys or batch IDs return 409. Batch recipients must be unique. MODIFY requires a complete, nonnegative split equal to the current wallet total. Scenario resets preserve consent and language.
