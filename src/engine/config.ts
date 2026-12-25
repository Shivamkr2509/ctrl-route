import {
  BankId,
  GatewayId,
  HardDeclineCode,
  LiveNetworkMap,
  PaymentRail,
  RouteMetrics,
  ScoringWeights,
  SoftDeclineCode,
  TicketTier,
} from './types';

export const MDR_MAX = 2.5; // %
export const L_MAX = 5000; // ms
export const MIN_CARD_TICKET_INR = 100;
export const MAX_UPI_TICKET_INR = 100000;
export const CIRCUIT_BREAKER_SR_THRESHOLD = 0.7;
export const CIRCUIT_BREAKER_COOLDOWN_MS = 30000; // 30s visual cooldown
export const MAX_FAILOVER_RETRIES = 2; // max 2 failover attempts = 3 total tries
export const MAX_TOTAL_ATTEMPTS = MAX_FAILOVER_RETRIES + 1;

export const RAIL_LABELS: Record<PaymentRail, string> = {
  UPI: 'UPI',
  RUPAY_CREDIT_UPI: 'RuPay Credit on UPI',
  CARD: 'Card',
};

export const RAIL_SHORT_LABELS: Record<PaymentRail, string> = {
  UPI: 'UPI',
  RUPAY_CREDIT_UPI: 'RuPay Credit',
  CARD: 'Card',
};

export const BANK_LIST: { id: BankId; label: string; shortCode: string }[] = [
  { id: 'HDFC', label: 'HDFC Bank', shortCode: 'HDFC' },
  { id: 'SBI', label: 'State Bank of India', shortCode: 'SBI' },
  { id: 'ICICI', label: 'ICICI Bank', shortCode: 'ICICI' },
  { id: 'AXIS', label: 'Axis Bank', shortCode: 'AXIS' },
  { id: 'KOTAK', label: 'Kotak Mahindra Bank', shortCode: 'KOTAK' },
];

export const GATEWAYS: GatewayId[] = ['PG-A', 'PG-B', 'PG-C'];
export const RAILS: PaymentRail[] = ['UPI', 'RUPAY_CREDIT_UPI', 'CARD'];

export interface CartItemPreset {
  id: string;
  name: string;
  subtitle: string;
  price: number;
}

export const CART_PRESETS: CartItemPreset[] = [
  { id: 'coffee', name: 'CTRL Brew Pack', subtitle: 'Micro-ticket test (<₹100 Card rule)', price: 85 },
  { id: 'cable', name: 'Braided USB-C Cable', subtitle: 'Small tier checkout', price: 450 },
  { id: 'pro', name: 'CTRL Pro Annual Pass', subtitle: 'Worked example (₹5,000)', price: 5000 },
  { id: 'headset', name: 'Studio ANC Headphones', subtitle: 'High tier checkout', price: 18000 },
  { id: 'workstation', name: 'CTRL Studio Display', subtitle: 'Exceeds ₹1L UPI cap', price: 120000 },
];

export const TICKET_PRESETS = [
  { label: '₹85', value: 85, hint: 'Card excluded (<₹100)' },
  { label: '₹450', value: 450, hint: 'Small tier' },
  { label: '₹5,000', value: 5000, hint: 'PRD Worked Example' },
  { label: '₹18,000', value: 18000, hint: 'High tier' },
  { label: '₹1,20,000', value: 120000, hint: 'UPI excluded (>₹1L)' },
];

export const WEIGHT_TIERS: Record<TicketTier, ScoringWeights> = {
  SMALL: {
    tier: 'SMALL',
    label: 'Small Ticket',
    rangeLabel: '≤ ₹2,000',
    rationale: 'Protect margin on low-value orders; heavily favors UPI.',
    ws: 0.5,
    wc: 0.4,
    wl: 0.1,
  },
  MEDIUM: {
    tier: 'MEDIUM',
    label: 'Medium Ticket',
    rangeLabel: '₹2,000 – ₹10,000',
    rationale: 'Balanced conversion-vs.-cost trade-off.',
    ws: 0.65,
    wc: 0.25,
    wl: 0.1,
  },
  HIGH: {
    tier: 'HIGH',
    label: 'High Ticket',
    rangeLabel: '> ₹10,000',
    rationale: 'Losing a high-value checkout costs far more than 1–2% MDR.',
    ws: 0.8,
    wc: 0.1,
    wl: 0.1,
  },
};

export function getWeightsForAmount(amount: number): ScoringWeights {
  if (amount <= 2000) return WEIGHT_TIERS.SMALL;
  if (amount <= 10000) return WEIGHT_TIERS.MEDIUM;
  return WEIGHT_TIERS.HIGH;
}

export const SOFT_DECLINE_CODES: SoftDeclineCode[] = [
  'TIMEOUT',
  'BANK_DOWN',
  'PSP_ERROR',
  'HTTP_5XX',
];

export const HARD_DECLINE_CODES: HardDeclineCode[] = [
  'INSUFFICIENT_FUNDS',
  'WRONG_PIN',
  'EXPIRED_CARD',
];

export const DECLINE_MESSAGES: Record<SoftDeclineCode | HardDeclineCode, string> = {
  TIMEOUT: 'Gateway timed out waiting for issuer response (read timeout)',
  BANK_DOWN: 'Issuing bank CBS/UPI switch unavailable (CBS_DEGRADED)',
  PSP_ERROR: 'PSP routing layer returned transient error (ERR_PSP_BUSY)',
  HTTP_5XX: 'Acquirer returned HTTP 503 Service Unavailable',
  INSUFFICIENT_FUNDS: 'Account balance / credit limit insufficient for debit',
  WRONG_PIN: 'Incorrect UPI PIN or 3DS OTP verification failed',
  EXPIRED_CARD: 'Card expiry date has passed; issuer rejected instrument',
};

/**
 * Baseline (rail, bank, PG) performance matrix.
 * HDFC Bank numbers for UPI · PG-A and Card · PG-B match the PRD worked example verbatim:
 *   - HDFC UPI via PG-A:   SR = 0.94, MDR = 0.00%, L = 1200ms -> Score 93.7 at ₹5,000
 *   - HDFC Card via PG-B:  SR = 0.96, MDR = 2.00%, L = 1800ms -> Score 73.8 at ₹5,000
 */
const BASE_PROFILES: Record<PaymentRail, Record<GatewayId, Omit<RouteMetrics, 'rail' | 'pg'>>> = {
  UPI: {
    'PG-A': { sr: 0.94, mdrPct: 0.0, fixedFeeInr: 0, latencyMs: 1200 },
    'PG-B': { sr: 0.92, mdrPct: 0.02, fixedFeeInr: 0, latencyMs: 1450 },
    'PG-C': { sr: 0.89, mdrPct: 0.05, fixedFeeInr: 0, latencyMs: 1650 },
  },
  RUPAY_CREDIT_UPI: {
    'PG-A': { sr: 0.93, mdrPct: 1.4, fixedFeeInr: 0, latencyMs: 1550 },
    'PG-B': { sr: 0.94, mdrPct: 1.55, fixedFeeInr: 0, latencyMs: 1650 },
    'PG-C': { sr: 0.91, mdrPct: 1.25, fixedFeeInr: 0, latencyMs: 1900 },
  },
  CARD: {
    'PG-A': { sr: 0.91, mdrPct: 2.15, fixedFeeInr: 2.5, latencyMs: 2050 },
    'PG-B': { sr: 0.96, mdrPct: 2.0, fixedFeeInr: 2.0, latencyMs: 1800 },
    'PG-C': { sr: 0.93, mdrPct: 1.85, fixedFeeInr: 2.0, latencyMs: 2250 },
  },
};

/** Subtle bank-level deltas so switching issuing banks visibly changes real-time SR/latency. */
const BANK_MODIFIERS: Record<
  BankId,
  {
    upiSrDelta: number;
    upiLatDelta: number;
    cardSrDelta: number;
    cardLatDelta: number;
    pgBSrBonus?: number;
  }
> = {
  // HDFC uses exact PRD worked example values (zero modifier)
  HDFC: { upiSrDelta: 0, upiLatDelta: 0, cardSrDelta: 0, cardLatDelta: 0 },
  // SBI has slightly lower UPI SR and higher latency, realistic in Indian payments
  SBI: { upiSrDelta: -0.05, upiLatDelta: 480, cardSrDelta: -0.02, cardLatDelta: 220, pgBSrBonus: 0.02 },
  // ICICI strong across both rails
  ICICI: { upiSrDelta: 0.01, upiLatDelta: -100, cardSrDelta: 0.01, cardLatDelta: -120 },
  // Axis balanced, slight PG-B affinity
  AXIS: { upiSrDelta: -0.02, upiLatDelta: 150, cardSrDelta: -0.01, cardLatDelta: 80, pgBSrBonus: 0.015 },
  // Kotak solid UPI, slightly slower cards
  KOTAK: { upiSrDelta: 0.0, upiLatDelta: 90, cardSrDelta: -0.015, cardLatDelta: 260 },
};

export function getRouteMetrics(
  bank: BankId,
  rail: PaymentRail,
  pg: GatewayId
): RouteMetrics {
  const base = BASE_PROFILES[rail][pg];
  const mod = BANK_MODIFIERS[bank];

  const isUpiRail = rail === 'UPI' || rail === 'RUPAY_CREDIT_UPI';
  let sr = base.sr + (isUpiRail ? mod.upiSrDelta : mod.cardSrDelta);
  if (pg === 'PG-B' && mod.pgBSrBonus) sr += mod.pgBSrBonus;

  const latencyMs = Math.max(
    650,
    Math.min(4800, base.latencyMs + (isUpiRail ? mod.upiLatDelta : mod.cardLatDelta))
  );

  // Clamp SR to realistic range
  sr = Math.max(0.55, Math.min(0.99, Number(sr.toFixed(4))));

  return {
    rail,
    pg,
    sr,
    mdrPct: base.mdrPct,
    fixedFeeInr: base.fixedFeeInr,
    latencyMs,
  };
}

export function formatINR(amount: number, decimals = 0): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

export function generateId(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}_${suffix}`;
}

export function createBaselineNetworkMap(): LiveNetworkMap {
  const now = Date.now();
  const map: LiveNetworkMap = {};
  for (const rail of RAILS) {
    for (const pg of GATEWAYS) {
      const base = BASE_PROFILES[rail][pg];
      map[`${rail}::${pg}`] = {
        sr: base.sr,
        latencyMs: base.latencyMs,
        deltaSr: 0,
        updatedAt: now,
      };
    }
  }
  return map;
}

/**
 * Generates randomized realistic live market conditions across all (rail, PG) pairs.
 * Deliberately allows 1–2 routes to dip into 62%–69% (circuit-breaker territory) so
 * the orchestrator dynamically routes around degraded paths without manual toggles.
 */
export function randomizeNetworkMap(prev?: LiveNetworkMap): LiveNetworkMap {
  const now = Date.now();
  const map: LiveNetworkMap = {};
  const keys: string[] = [];
  for (const rail of RAILS) {
    for (const pg of GATEWAYS) {
      keys.push(`${rail}::${pg}`);
    }
  }

  // Pick 1–2 random routes to experience real-world brownout/degradation
  const degradedCount = Math.random() < 0.65 ? 2 : 1;
  const degradedKeys = new Set<string>();
  while (degradedKeys.size < degradedCount) {
    degradedKeys.add(keys[Math.floor(Math.random() * keys.length)]);
  }

  for (const rail of RAILS) {
    for (const pg of GATEWAYS) {
      const key = `${rail}::${pg}`;
      const isDegraded = degradedKeys.has(key);
      const isSlightlySlow = !isDegraded && Math.random() < 0.25;

      const sr = isDegraded
        ? Number((0.62 + Math.random() * 0.075).toFixed(3)) // 62%–69.5%
        : isSlightlySlow
          ? Number((0.76 + Math.random() * 0.11).toFixed(3)) // 76%–87%
          : Number((0.89 + Math.random() * 0.095).toFixed(3)); // 89%–98.5%

      const latencyMs = isDegraded
        ? Math.round(2800 + Math.random() * 1700)
        : isSlightlySlow
          ? Math.round(1850 + Math.random() * 1100)
          : Math.round(780 + Math.random() * 1150);

      const oldSr = prev?.[key]?.sr ?? sr;
      map[key] = {
        sr,
        latencyMs,
        deltaSr: Number((sr - oldSr).toFixed(3)),
        updatedAt: now,
      };
    }
  }

  return map;
}

/** Smooth realistic drift used by the optional 8-second auto-drift loop. */
export function driftNetworkMap(prev: LiveNetworkMap): LiveNetworkMap {
  const now = Date.now();
  const next: LiveNetworkMap = {};

  for (const [key, entry] of Object.entries(prev)) {
    const spikeChance = Math.random();
    let targetSr = entry.sr;
    let targetLatency = entry.latencyMs;

    if (spikeChance < 0.12) {
      // Sudden brownout dip
      targetSr = entry.sr - (0.08 + Math.random() * 0.14);
      targetLatency = entry.latencyMs + Math.round(600 + Math.random() * 1300);
    } else if (spikeChance > 0.85 && entry.sr < 0.85) {
      // Route recovery after brownout
      targetSr = entry.sr + (0.08 + Math.random() * 0.15);
      targetLatency = entry.latencyMs - Math.round(500 + Math.random() * 1100);
    } else {
      // Gentle random walk
      targetSr = entry.sr + (Math.random() - 0.5) * 0.05;
      targetLatency = entry.latencyMs + Math.round((Math.random() - 0.5) * 320);
    }

    const clampedSr = Number(Math.max(0.62, Math.min(0.99, targetSr)).toFixed(3));
    const clampedLatency = Math.round(Math.max(680, Math.min(4600, targetLatency)));

    next[key] = {
      sr: clampedSr,
      latencyMs: clampedLatency,
      deltaSr: Number((clampedSr - entry.sr).toFixed(3)),
      updatedAt: now,
    };
  }

  return next;
}
