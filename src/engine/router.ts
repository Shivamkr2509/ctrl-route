import {
  CIRCUIT_BREAKER_SR_THRESHOLD,
  GATEWAYS,
  getRouteMetrics,
  getWeightsForAmount,
  L_MAX,
  MAX_UPI_TICKET_INR,
  MDR_MAX,
  MIN_CARD_TICKET_INR,
  RAIL_LABELS,
  RAILS,
} from './config';
import {
  BankId,
  CandidateScore,
  CircuitBreakerEntry,
  DowntimeToggles,
  FilterReasonCode,
  LiveNetworkMap,
  RoutingEvaluation,
} from './types';

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export interface EvaluateRoutingInput {
  amount: number;
  bank: BankId;
  toggles: DowntimeToggles;
  merchantAcceptsCreditOnUpi: boolean;
  liveNetwork?: LiveNetworkMap;
  circuitBreakers?: Record<string, CircuitBreakerEntry>;
  excludeCandidateIds?: string[];
  now?: number;
}

export function evaluateRouting({
  amount,
  bank,
  toggles,
  merchantAcceptsCreditOnUpi,
  liveNetwork,
  circuitBreakers = {},
  excludeCandidateIds = [],
  now = Date.now(),
}: EvaluateRoutingInput): RoutingEvaluation {
  const perfStart = performance.now();
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const weights = getWeightsForAmount(safeAmount);
  const candidates: CandidateScore[] = [];

  for (const rail of RAILS) {
    for (const pg of GATEWAYS) {
      const id = `${rail}::${pg}`;
      const metrics = getRouteMetrics(bank, rail, pg);

      // Feed live randomized market conditions directly into router scoring
      const liveEntry = liveNetwork?.[id];
      let sr = liveEntry ? liveEntry.sr : metrics.sr;
      let latencyMs = liveEntry ? liveEntry.latencyMs : metrics.latencyMs;
      const mdrPct = metrics.mdrPct;
      let isHighLatencyWarning = latencyMs >= 2600;

      // Apply live simulated PG-B High Latency toggle
      if (toggles.pgBHighLatency && pg === 'PG-B') {
        latencyMs = Math.min(L_MAX - 100, latencyMs + 2850);
        // Latency spikes cause minor timeout-driven SR drop
        sr = Math.max(0.71, Number((sr - 0.08).toFixed(4)));
        isHighLatencyWarning = true;
      }

      // Compute hard filter reasons
      const filterReasons: FilterReasonCode[] = [];
      let filterReasonText: string | undefined;
      let cooldownRemainingSec: number | undefined;

      // 1. Ticket size hard rules
      if (safeAmount < MIN_CARD_TICKET_INR && rail === 'CARD') {
        filterReasons.push('MIN_TICKET_CARD');
        filterReasonText = `Excluded: Ticket < ₹${MIN_CARD_TICKET_INR} (MDR fixed fee hurts unit economics)`;
      }
      if (safeAmount > MAX_UPI_TICKET_INR && rail === 'UPI') {
        filterReasons.push('MAX_TICKET_UPI');
        filterReasonText = `Excluded: Ticket > ₹1,00,000 (exceeds standard UPI cap)`;
      }

      // 2. Merchant / MCC eligibility for RuPay Credit on UPI
      if (rail === 'RUPAY_CREDIT_UPI' && !merchantAcceptsCreditOnUpi) {
        filterReasons.push('MCC_CREDIT_UPI_DISABLED');
        filterReasonText = 'Excluded: merchant_accepts_credit_on_upi = false (MCC ineligible)';
      }

      // 3. Downtime toggles (circuit breakers)
      if (toggles.hdfcUpiDown && bank === 'HDFC' && rail === 'UPI') {
        filterReasons.push('DOWNTIME_HDFC_UPI');
        filterReasonText = 'UNAVAILABLE: HDFC UPI Down toggle active (Circuit Breaker OPEN)';
        sr = Math.min(sr, 0.32);
      }

      if (toggles.pgATimeout && pg === 'PG-A') {
        filterReasons.push('DOWNTIME_PGA_TIMEOUT');
        filterReasonText = 'UNAVAILABLE: PG-A Timeout toggle active (Circuit Breaker OPEN)';
        sr = Math.min(sr, 0.41);
        latencyMs = 4900;
      }

      // 4. Rolling 5-min SR < 70% OR dynamic circuit breaker cooldown
      const cb = circuitBreakers[id];
      const cbActive = cb && cb.cooldownUntil > now;
      if (cbActive) {
        filterReasons.push('CIRCUIT_BREAKER_SR');
        cooldownRemainingSec = Math.max(1, Math.ceil((cb.cooldownUntil - now) / 1000));
        filterReasonText = `UNAVAILABLE: ${cb.reason} (Cool-down ${cooldownRemainingSec}s)`;
      } else if (sr < CIRCUIT_BREAKER_SR_THRESHOLD && !filterReasons.includes('DOWNTIME_HDFC_UPI') && !filterReasons.includes('DOWNTIME_PGA_TIMEOUT')) {
        filterReasons.push('CIRCUIT_BREAKER_SR');
        filterReasonText = `UNAVAILABLE: Rolling 5m SR ${(sr * 100).toFixed(1)}% < 70% threshold`;
      }

      // Exact normalized scoring formula (0 to 100)
      const normalizedCost = Math.max(0, 1 - mdrPct / MDR_MAX);
      const normalizedLatency = Math.max(0, 1 - latencyMs / L_MAX);

      const srComponent = weights.ws * sr;
      const costComponent = weights.wc * normalizedCost;
      const latencyComponent = weights.wl * normalizedLatency;
      const rawScore = (srComponent + costComponent + latencyComponent) * 100;
      const score = round1(Math.max(0, Math.min(100, rawScore)));

      const feeInr = Number(((safeAmount * mdrPct) / 100).toFixed(2));
      const isExcludedByAttempt = excludeCandidateIds.includes(id);
      const eligible = filterReasons.length === 0 && !isExcludedByAttempt;

      const isCircuitBroken = filterReasons.some(
        (r) => r === 'CIRCUIT_BREAKER_SR' || r === 'DOWNTIME_HDFC_UPI' || r === 'DOWNTIME_PGA_TIMEOUT'
      );

      candidates.push({
        id,
        rail,
        pg,
        railLabel: RAIL_LABELS[rail],
        eligible,
        filterReasons,
        filterReasonText,
        sr,
        mdrPct,
        feeInr,
        latencyMs,
        srComponent: round3(srComponent),
        costComponent: round3(costComponent),
        latencyComponent: round3(latencyComponent),
        score,
        rank: null,
        role: isCircuitBroken ? 'UNAVAILABLE' : 'FILTERED',
        isHighLatencyWarning,
        cooldownRemainingSec,
      });
    }
  }

  // Sort eligible first by score desc, then unavailable/filtered by score desc
  const eligibleCandidates = candidates
    .filter((c) => c.eligible)
    .sort((a, b) => b.score - a.score || a.latencyMs - b.latencyMs);

  eligibleCandidates.forEach((c, idx) => {
    c.rank = idx + 1;
    c.role = idx === 0 ? 'PRIMARY' : idx === 1 ? 'BACKUP' : 'ELIGIBLE';
  });

  const sortedAll = [
    ...eligibleCandidates,
    ...candidates
      .filter((c) => !c.eligible)
      .sort((a, b) => {
        // Put unavailable before rule-filtered for clarity, then by score
        const aUnavail = a.role === 'UNAVAILABLE' ? 0 : 1;
        const bUnavail = b.role === 'UNAVAILABLE' ? 0 : 1;
        if (aUnavail !== bUnavail) return aUnavail - bUnavail;
        return b.score - a.score;
      }),
  ];

  // Realistic sub-50ms routing engine overhead simulation (measured + tiny deterministic lookup floor)
  const measured = performance.now() - perfStart;
  const routingOverheadMs = Number(Math.min(48, Math.max(4.2, measured + 6.8 + Math.random() * 5.4)).toFixed(1));

  return {
    amount: safeAmount,
    bank,
    weights,
    candidates: sortedAll,
    eligibleCandidates,
    primary: eligibleCandidates[0] ?? null,
    routingOverheadMs,
    timestamp: now,
  };
}
