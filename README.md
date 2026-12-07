# QuoteForge — Job-Costing & Margin-Leakage Engine for Manufacturing MSMEs

## Chosen Vertical
**Industries** (Manufacturing, Fabrication & CNC Job Shops)

## Live Application Link
[https://quateforge-orcin.vercel.app](https://quateforge-orcin.vercel.app)

## Problem Identified
Small fabrication, CNC machining, and sheet-metal workshops frequently quote custom client orders using manual estimates or static spreadsheets. Because they rarely model machine setup amortization across small batches, process-specific scrap rates, rush-order labor surcharges, and raw material price volatility, they routinely lose **15–25% of their intended profit margin**—or unknowingly accept loss-making discounts during client negotiations.

## Target Audience & Persona
* **Primary User:** Workshop owners, production estimators, and operations managers at small-to-medium fabrication, CNC, and welding job shops (MSMEs).
* **Persona:** A job-shop estimator who receives an urgent client RFQ (Request for Quote) for 5 custom Aluminum brackets and needs to generate an accurate, profitable quote in under 2 minutes without risking hidden margin loss.

## Proposed Solution
**QuoteForge** is a deterministic job-costing, margin-leakage detection, and real-time pricing simulator. It transforms raw job specifications into an itemized production cost breakdown, calculates a **Minimum Walk-Away Price** floor for client negotiations, flags context-aware margin leaks with concrete batch-optimization advice, and lets estimators stress-test quotes against raw material price spikes and scrap drift.

## Approach & Logic
QuoteForge separates all business logic from the UI into pure, unit-tested TypeScript modules (`src/lib/`):
1. **Input Validation (`validators.ts`):** Enforces strict domain rules (rejects zero/negative weight, quantity, or machine hours, and out-of-range target margins) with clear field-level error states.
2. **Deterministic Pricing Engine (`pricingEngine.ts`):**
   * Computes **Material Cost** using material-specific INR/kg rates and machinability factors (`src/data/materials.json`).
   * Applies **Scrap Loss** based on base material scrap rate + live sensitivity drift.
   * Amortizes **Machine Setup Cost** across the batch quantity so unit economics accurately reflect batch size.
   * Calculates **Labor/Machine Run Cost** and applies **Urgency Multipliers** (`Standard`, `Express`, `Rush`).
   * Outputs **Total Production Cost**, **Unit Cost**, **Recommended Quote Price**, **Minimum Walk-Away Floor** (production cost + 5% safety buffer), and **Net Profit Margin %**.
3. **Context-Aware Margin-Leakage Detector (`leakageDetector.ts`):** Evaluates the calculated breakdown against operational thresholds to surface prioritized alerts (`high`, `medium`, `low`)—such as high setup-to-unit cost ratios (with calculated savings if batch size increases), thin/negative margins, excessive scrap loss, and rush-order bottlenecks.
4. **Sensitivity Simulator:** Dynamically recalculates all outputs and alerts in real time as the user adjusts **Raw Material Price Change (-10% to +30%)** and **Scrap Rate Drift (0% to +15%)**.

## Technology Stack
* **Framework:** Next.js (App Router), React, TypeScript
* **Styling:** Tailwind CSS (high-contrast, mobile-responsive industrial UI)
* **Testing:** Vitest (8 automated unit tests covering pricing math, sensitivity overrides, leakage alerts, and input validation)
* **Persistence:** Local JSON seed data + browser `localStorage` for saved quotes history
* **Deployment:** Vercel

## How It Works
1. **Load a Sample or Enter Specs:** Click one of the 3 pre-built workshop job buttons (e.g., *Urgent CNC Aluminum Bracket*) or enter custom material, weight, process, batch size, machine hours, urgency, and target margin.
2. **Inspect Cost Breakdown & Alerts:** Review the itemized INR (`₹`) costs, Recommended Quote, Walk-Away Floor, and color-coded Margin-Leakage Alerts.
3. **Stress-Test with Sliders:** Drag the Raw Material Price and Scrap Rate Drift sliders to see how market volatility impacts net margin and break-even status.
4. **Save & Track (`/history`):** Save quotes to `localStorage`, copy a client-ready quote summary, and track total pipeline value, average margin, and high-risk quotes in the Saved Quotes Dashboard.

## Deployment Instructions (Running Locally)
```bash
git clone <your-public-github-repo-url>
cd quateforge
npm install
npm test        # Run all 8 Vitest unit tests
npm run dev     # Start local dev server at http://localhost:3000
