# Paytm Flow — Market Sizing (Verified Facts vs. Assumptions)

> **Methodology Guardrail:** This document explicitly separates verified public/regulatory facts from hackathon modeling assumptions. No unverified external survey numbers are presented as hard facts.

---

## 1. Verified Facts

1. **Regulatory Context**:
   - Paytm Payments Services Limited (PPSL) received **in-principle authorisation from the RBI to operate as a Prepaid Payment Instrument (PPI) issuer / wallet operator context dated November 13, 2026** (per hackathon problem baseline; final authorisation is pending and not assumed).
   - Full-KYC PPIs in India are governed by RBI Master Directions on PPIs, requiring escrow maintenance with a Scheduled Commercial Bank and supporting NPCI UPI interoperability.
   - Personal financial data processing in India is governed by the **Digital Personal Data Protection (DPDP) Act, 2023**, requiring explicit, granular, revocable consent.
2. **Gig & Digital Payment Infrastructure Facts**:
   - Major Indian food-delivery, quick-commerce, and two-wheeler mobility platforms (Zomato, Swiggy, Blinkit, Zepto, Rapido, Uber, Ola) rely primarily on weekly or daily digital payouts to delivery and driver partners.
   - India’s NITI Aayog *India’s Booming Gig and Platform Economy* (June 2022 public report) estimated **77 lakh (7.7 million) gig workers in 2020–21** and projected expansion toward **2.35 crore (23.5 million) by 2029–30**.
   - Paytm’s merchant QR and BBPS bill-payment network already covers urban/semi-urban fuel stations, kirana stores, two-wheeler garages, telecom recharges, and electricity boards across NCR and Tier 1–3 cities.

---

## 2. Explicit Modeling Assumptions (TAM / SAM / SOM)

All rupee and conversion figures below are **planning assumptions** to be validated during the 45-day pilot:

| Tier | Scope | Explicit Assumptions |
|---|---|---|
| **TAM** (India Platform Gig Workforce) | Active app-based delivery, logistics & mobility workers nationwide | Assuming ~10–12 million active platform workers in 2026 (interpolated from NITI Aayog’s 2020–21 baseline and 2029–30 trajectory) earning ~₹18,000–₹25,000/month gross payouts. |
| **SAM** (Digitally Active Urban & NCR/Metro Riders) | Full-KYC-eligible gig workers in Top 25 Indian cities on major food/q-commerce/ride apps | Assuming ~35% of TAM (~3.5–4.2 million workers) operate in dense UPI/Paytm QR corridors with recurring fuel, bike maintenance, and monthly rent/utility obligations. |
| **SOM** (Year-1 Target Post-Final PPI Authorisation) | Initial multi-platform cohort across Delhi-NCR, Bengaluru, Mumbai, Hyderabad | Assuming 3%–5% penetration of SAM (~120,000–200,000 active Paytm Flow workers) via 2–3 anchor platform payout integrations, targeting ₹3,000–₹4,500 average retained balance per active worker. |

---

## 3. Key Hypotheses to Validate in Pilot
1. **Retention Hypothesis**: Do virtual pockets + cash-shortage alerts increase 14-day retained wallet balance by `>= 25%` compared to a control cohort without AI pockets?
2. **Forecast Accuracy Hypothesis**: What is the real-world MAE/MAPE of our Seasonal EWMA model on actual rider payouts (vs. our synthetic-data backtest)?
3. **Bilingual Adoption Hypothesis**: Does providing Hindi + English explanations increase recommendation approval rates among NCR gig workers?
