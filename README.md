# CTRL Route

**Smart UPI, RuPay Credit on UPI & Card Payment Orchestrator Prototype**

A two-view interactive fintech SaaS prototype demonstrating dynamic payment routing, circuit breaking, idempotent failover, cross-rail user consent, live market-condition simulation, and batch analytics comparing Static vs. Smart routing across 1,000 synthetic transactions.

> **Note:** All NPCI, issuing bank, gateway, and downtime events are simulated locally in the browser for portfolio demonstration purposes.

---

## Features

### 1. Checkout View (Default)
A clean, customer-facing 2-column checkout experience modeled after Stripe/Razorpay:
- **Order Summary (`CTRL Store`)** — Editable cart amount, quick presets (`₹85`, `₹450`, `₹5,000`, `₹18,000`, `₹1,20,000`), live `order_id`, and a subtle **Live Network Pulse** pill.
- **Payment Method Selector** — `Auto · Smart Recommended`, `UPI`, `RuPay Credit on UPI` (MCC-gated), and `Card •••• 4242` with live route health indicators.
- **Animated Processing Stepper** — *Evaluating live rails → Connecting to gateway → Confirming payment*.
- **1-Tap Cross-Rail Switch Prompt** — Never silently switches payment rails; asks customer consent before moving from a degraded rail (e.g., UPI → Card ••4242).
- **Payment Receipt** — Clean success/decline summary with **`Inspect Backend Trace →`** jumping directly to that exact order in Backend View.

### 2. Backend View (Orchestration Engine & Telemetry)
- **Live Network Weather** — Real-time simulated SR (`62%–99%`) and P95 latency across `UPI`, `RuPay Credit on UPI`, and `Card` × `PG-A / PG-B / PG-C`. Includes **Simulate Market Conditions** (shuffle) and **Auto-drift every 8s** toggle.
- **Collapsible Manual Overrides Drawer** — Ticket size, issuing bank, outcome simulation mode (soft failover, rail switch consent, hard declines), `RuPay Credit MCC` toggle, and 3 downtime switches (`HDFC UPI Down`, `PG-A Timeout`, `PG-B High Latency`).
- **Live Candidate Scorecard** — Shows hard-filter eligibility, circuit breakers (`SR < 70%` with live 30s cooldown), normalized score (`0–100`), rolling SR, MDR (% + ₹ fee), P95 latency, and an interactive **Formula Audit** breakdown.
- **Failover Timeline & Decision Log** — Proves idempotency (shared `order_id`, fresh `attempt_id` per retry, max 2 failover retries / 3 total attempts), hard-decline abort policy (`INSUFFICIENT_FUNDS`, `WRONG_PIN`, `EXPIRED_CARD`), and recent checkout log history.
- **Batch Mode Analytics (1,000 Txns)** — Side-by-side comparison of Static (`PG-A`) vs. CTRL Route across SR lift, blended MDR cost saved per 1,000 successful transactions, failover recovery rate, P95 latency, ticket-tier SR breakdown, rail mix, and soft vs. hard decline taxonomy.

---

## Routing Logic

### Hard Filters (Applied First)
| Rule | Condition | Action |
|---|---|---|
| Minimum Card Ticket | `< ₹100` | Exclude `Card` (MDR fixed fee hurts unit economics) |
| Standard UPI Cap | `> ₹1,00,000` | Exclude standard `UPI`; route to `Card` |
| MCC Eligibility | `merchant_accepts_credit_on_upi == false` | Exclude `RuPay Credit on UPI` |
| Circuit Breaker | Rolling 5m `SR < 70%` or active downtime toggle | Mark `UNAVAILABLE` with cool-down |
| Max Retry Cap | `2` failover retries (`3` total tries) | Prevent infinite retry loops |

### Scoring Formula
For every eligible `(rail, PG)` candidate $i$:

$$\text{Score}_i = \left(w_s \cdot \text{SR}_i + w_c \cdot \left(1 - \frac{\text{MDR}_i}{\text{MDR}_{\max}}\right) + w_l \cdot \left(1 - \frac{L_i}{L_{\max}}\right)\right) \times 100$$

with $\text{MDR}_{\max} = 2.5\%$ and $L_{\max} = 5000\text{ ms}$.

| Ticket Tier | $w_s$ (SR) | $w_c$ (MDR) | $w_l$ (Latency) |
|---|---:|---:|---:|
| Small (`≤ ₹2,000`) | `0.50` | `0.40` | `0.10` |
| Medium (`₹2,000 – ₹10,000`) | `0.65` | `0.25` | `0.10` |
| High (`> ₹10,000`) | `0.80` | `0.10` | `0.10` |

**Baseline Worked Example (`₹5,000`, `HDFC Bank`):**
- `UPI via PG-A`: `SR = 0.94`, `MDR = 0.00%`, `L = 1200ms` → **`93.7`** (`PRIMARY`)
- `Card via PG-B`: `SR = 0.96`, `MDR = 2.00%`, `L = 1800ms` → **`73.8`** (`ELIGIBLE`)

---

## Tech Stack
- **React 18** + **TypeScript**
- **Vite 6**
- **Tailwind CSS 3**
- **Lucide React** icons

---

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

---

## Author
**Shivam Kumar** — [github.com/Shivamkr2509](https://github.com/Shivamkr2509)
