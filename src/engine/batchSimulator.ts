import {
  BANK_LIST,
  generateId,
  getRouteMetrics,
  getWeightsForAmount,
  MAX_TOTAL_ATTEMPTS,
  SOFT_DECLINE_CODES,
} from './config';
import { evaluateRouting } from './router';
import {
  BankId,
  BatchSimulationResult,
  CandidateScore,
  DowntimeToggles,
  HardDeclineCode,
  LiveNetworkMap,
  PaymentRail,
  SoftDeclineCode,
  StrategyMetrics,
  TicketTier,
  TierComparison,
} from './types';

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

function pickWeightedBank(r: number): BankId {
  // Realistic Indian bank volume distribution
  if (r < 0.34) return 'HDFC';
  if (r < 0.56) return 'SBI';
  if (r < 0.74) return 'ICICI';
  if (r < 0.88) return 'AXIS';
  return 'KOTAK';
}

function generateTicketAmount(r: number): number {
  // Realistic mix across all 3 scoring tiers + boundary cases
  if (r < 0.04) return Math.round(45 + Math.random() * 50); // < ₹100 edge case
  if (r < 0.44) return Math.round(180 + Math.random() * 1750); // Small (<= ₹2,000)
  if (r < 0.78) return Math.round(2100 + Math.random() * 7600); // Medium (₹2k–₹10k)
  if (r < 0.97) return Math.round(10500 + Math.random() * 24000); // High (> ₹10k)
  return Math.round(102000 + Math.random() * 48000); // > ₹1,00,000 edge case
}

function pickSoftDecline(pgDown: boolean, bankDown: boolean, highLat: boolean): SoftDeclineCode {
  if (pgDown) return Math.random() < 0.7 ? 'TIMEOUT' : 'HTTP_5XX';
  if (bankDown) return Math.random() < 0.75 ? 'BANK_DOWN' : 'PSP_ERROR';
  if (highLat) return Math.random() < 0.65 ? 'TIMEOUT' : 'PSP_ERROR';
  return SOFT_DECLINE_CODES[Math.floor(Math.random() * SOFT_DECLINE_CODES.length)];
}

function pickHardDecline(rail: PaymentRail): HardDeclineCode {
  const r = Math.random();
  if (rail === 'CARD') {
    if (r < 0.5) return 'INSUFFICIENT_FUNDS';
    if (r < 0.8) return 'EXPIRED_CARD';
    return 'WRONG_PIN';
  }
  return r < 0.6 ? 'INSUFFICIENT_FUNDS' : 'WRONG_PIN';
}

interface SyntheticTxn {
  amount: number;
  bank: BankId;
  tier: TicketTier;
  isHardDeclineCustomer: boolean;
  consentAcceptance: boolean;
  transientPgAIssue: boolean;
  transientBankUpiIssue: boolean;
}

export function runBatchSimulation(
  toggles: DowntimeToggles,
  merchantAcceptsCreditOnUpi: boolean,
  totalTxns = 1000,
  liveNetwork?: LiveNetworkMap
): BatchSimulationResult {
  // Generate shared synthetic transaction stream so Static vs Smart face identical demand
  const txns: SyntheticTxn[] = [];
  for (let i = 0; i < totalTxns; i++) {
    const amount = generateTicketAmount(Math.random());
    const bank = pickWeightedBank(Math.random());
    const tier = getWeightsForAmount(amount).tier;
    txns.push({
      amount,
      bank,
      tier,
      // ~2.6% genuine customer hard declines (no router should retry these)
      isHardDeclineCustomer: Math.random() < 0.026,
      // ~84% of users accept 1-tap cross-rail switch consent when primary rail is down
      consentAcceptance: Math.random() < 0.84,
      // Realistic ambient brownouts affecting PG-A & bank-side switches even without toggles
      transientPgAIssue: Math.random() < 0.025,
      transientBankUpiIssue: Math.random() < 0.032,
    });
  }

  // Trackers
  const staticLatencies: number[] = [];
  const smartLatencies: number[] = [];
  const smartOverheads: number[] = [];

  const staticRails: Record<PaymentRail, number> = { UPI: 0, RUPAY_CREDIT_UPI: 0, CARD: 0 };
  const smartRails: Record<PaymentRail, number> = { UPI: 0, RUPAY_CREDIT_UPI: 0, CARD: 0 };

  const softDeclineBreakdown: Record<SoftDeclineCode, number> = {
    TIMEOUT: 0,
    BANK_DOWN: 0,
    PSP_ERROR: 0,
    HTTP_5XX: 0,
  };
  const hardDeclineBreakdown: Record<HardDeclineCode, number> = {
    INSUFFICIENT_FUNDS: 0,
    WRONG_PIN: 0,
    EXPIRED_CARD: 0,
  };

  let staticSuccess = 0;
  let staticFail = 0;
  let staticHard = 0;
  let staticPrimaryFail = 0;
  let staticCost = 0;
  let staticGmvSuccess = 0;

  let smartSuccess = 0;
  let smartFail = 0;
  let smartHard = 0;
  let smartPrimaryFail = 0;
  let smartRecovered = 0;
  let smartCost = 0;
  let smartGmvSuccess = 0;

  const tierStats: Record<
    TicketTier,
    { count: number; staticOk: number; smartOk: number; staticCost: number; smartCost: number }
  > = {
    SMALL: { count: 0, staticOk: 0, smartOk: 0, staticCost: 0, smartCost: 0 },
    MEDIUM: { count: 0, staticOk: 0, smartOk: 0, staticCost: 0, smartCost: 0 },
    HIGH: { count: 0, staticOk: 0, smartOk: 0, staticCost: 0, smartCost: 0 },
  };

  for (const txn of txns) {
    tierStats[txn.tier].count++;

    // =========================================================================
    // 1. STATIC ROUTING (Legacy Single PG-A, blind order, NO failover)
    // =========================================================================
    const staticRail: PaymentRail =
      txn.amount < 100
        ? 'UPI'
        : txn.amount > 100000
          ? 'CARD'
          : txn.tier === 'SMALL'
            ? 'UPI'
            : Math.random() < 0.27
              ? 'CARD'
              : 'UPI';

    const staticProfile = getRouteMetrics(txn.bank, staticRail, 'PG-A');
    const liveStatic = liveNetwork?.[`${staticRail}::PG-A`];
    let staticAttemptSr = liveStatic ? liveStatic.sr : staticProfile.sr;
    let staticLatency =
      (liveStatic ? liveStatic.latencyMs : staticProfile.latencyMs) +
      Math.round((Math.random() - 0.5) * 420);

    // Impact of toggles & ambient brownouts on blind static PG-A
    const staticHitsPgADown = toggles.pgATimeout;
    const staticHitsHdfcUpiDown = toggles.hdfcUpiDown && txn.bank === 'HDFC' && staticRail === 'UPI';

    if (staticHitsPgADown) {
      staticAttemptSr = 0.28;
      staticLatency = 3100 + Math.round(Math.random() * 900);
    } else if (staticHitsHdfcUpiDown) {
      staticAttemptSr = 0.22;
      staticLatency = 2600 + Math.round(Math.random() * 800);
    } else {
      if (txn.transientPgAIssue) staticAttemptSr -= 0.35;
      if (txn.transientBankUpiIssue && staticRail === 'UPI') staticAttemptSr -= 0.32;
    }

    staticLatencies.push(Math.max(450, staticLatency));

    if (txn.isHardDeclineCustomer) {
      staticFail++;
      staticHard++;
      staticPrimaryFail++;
    } else if (Math.random() < Math.max(0.05, staticAttemptSr)) {
      const fee = (txn.amount * staticProfile.mdrPct) / 100;
      staticSuccess++;
      staticCost += fee;
      staticGmvSuccess += txn.amount;
      staticRails[staticRail]++;
      tierStats[txn.tier].staticOk++;
      tierStats[txn.tier].staticCost += fee;
    } else {
      staticFail++;
      staticPrimaryFail++;
    }

    // =========================================================================
    // 2. CTRL ROUTE (Scoring + Circuit Breaker + Idempotent Failover)
    // =========================================================================
    const evaluation = evaluateRouting({
      amount: txn.amount,
      bank: txn.bank,
      toggles,
      merchantAcceptsCreditOnUpi,
      liveNetwork,
    });
    const overhead = evaluation.routingOverheadMs;
    smartOverheads.push(overhead);

    // Ordered queue of eligible candidates
    const queue: CandidateScore[] = [...evaluation.eligibleCandidates];
    let txnElapsed = overhead;
    let captured = false;
    let hitHardDecline = false;
    let primaryFailed = false;
    let attemptCount = 0;
    let prevRail: PaymentRail | null = null;

    // If all UPI PGs were circuit-broken by toggle, the first eligible candidate is a cross-rail switch
    const hadCircuitBrokenUpi =
      toggles.hdfcUpiDown && txn.bank === 'HDFC' && txn.amount <= 100000;

    for (const candidate of queue) {
      if (attemptCount >= MAX_TOTAL_ATTEMPTS) break;

      // Cross-rail consent check if switching away from failed rail (or bypassed rail)
      const isRailSwitch =
        (prevRail !== null && prevRail !== candidate.rail) ||
        (attemptCount === 0 && hadCircuitBrokenUpi && candidate.rail !== 'UPI');

      if (isRailSwitch && !txn.consentAcceptance) {
        // User declined 1-tap prompt to switch payment rail
        break;
      }

      attemptCount++;
      prevRail = candidate.rail;

      // Calculate effective attempt success probability & latency
      let effectiveSr = candidate.sr;
      let attemptLat = candidate.latencyMs + Math.round((Math.random() - 0.5) * 320);

      if (candidate.pg === 'PG-A' && txn.transientPgAIssue) {
        effectiveSr -= 0.34;
        attemptLat = Math.max(attemptLat, 1950);
      }
      if (candidate.rail === 'UPI' && txn.transientBankUpiIssue) {
        // Correlated issuer-side blip impacts all UPI PGs slightly during retry
        effectiveSr -= attemptCount === 1 ? 0.38 : 0.26;
        attemptLat = Math.max(attemptLat, 1750);
      }
      // Subtle user drop-off friction on retry attempts
      if (attemptCount > 1) {
        effectiveSr -= 0.14;
      }
      if (toggles.pgBHighLatency && candidate.pg === 'PG-B') {
        attemptLat = Math.min(4300, candidate.latencyMs);
      }

      if (txn.isHardDeclineCustomer) {
        // Hard decline — DO NOT RETRY!
        const hd = pickHardDecline(candidate.rail);
        hardDeclineBreakdown[hd]++;
        hitHardDecline = true;
        primaryFailed = true;
        txnElapsed += Math.max(480, Math.min(1800, attemptLat));
        break;
      }

      if (Math.random() < Math.max(0.08, Math.min(0.99, effectiveSr))) {
        // CAPTURED!
        captured = true;
        txnElapsed += Math.max(450, Math.min(2800, attemptLat));
        const fee = (txn.amount * candidate.mdrPct) / 100;
        smartSuccess++;
        smartCost += fee;
        smartGmvSuccess += txn.amount;
        smartRails[candidate.rail]++;
        tierStats[txn.tier].smartOk++;
        tierStats[txn.tier].smartCost += fee;
        if (attemptCount > 1) {
          smartRecovered++;
        }
        break;
      } else {
        // Soft decline — eligible for idempotent failover retry!
        if (attemptCount === 1) {
          primaryFailed = true;
          smartPrimaryFail++;
        }
        const sd = pickSoftDecline(
          toggles.pgATimeout && candidate.pg === 'PG-A',
          toggles.hdfcUpiDown && txn.bank === 'HDFC' && candidate.rail === 'UPI',
          toggles.pgBHighLatency && candidate.pg === 'PG-B'
        );
        softDeclineBreakdown[sd]++;
        // Keep retry timeout cap crisp (realistic 1.2s-2.1s timeout before retry)
        txnElapsed += Math.min(2100, Math.max(850, attemptLat));
      }
    }

    if (!captured) {
      smartFail++;
      if (hitHardDecline) {
        smartHard++;
      } else if (!primaryFailed) {
        smartPrimaryFail++;
      }
    }

    smartLatencies.push(Math.round(txnElapsed));
  }

  // Compute summary metrics
  const staticSrPct = Number(((staticSuccess / totalTxns) * 100).toFixed(1));
  const smartSrPct = Number(((smartSuccess / totalTxns) * 100).toFixed(1));

  const staticCostPer1000 =
    staticSuccess > 0 ? Math.round((staticCost / staticSuccess) * 1000) : 0;
  const smartCostPer1000 =
    smartSuccess > 0 ? Math.round((smartCost / smartSuccess) * 1000) : 0;

  const staticBlendedMdrPct =
    staticGmvSuccess > 0 ? Number(((staticCost / staticGmvSuccess) * 100).toFixed(2)) : 0;
  const smartBlendedMdrPct =
    smartGmvSuccess > 0 ? Number(((smartCost / smartGmvSuccess) * 100).toFixed(2)) : 0;

  const recoveryRatePct =
    smartPrimaryFail > 0
      ? Number(((smartRecovered / smartPrimaryFail) * 100).toFixed(1))
      : 0;

  const avgOverhead =
    smartOverheads.length > 0
      ? Number(
          (smartOverheads.reduce((acc, v) => acc + v, 0) / smartOverheads.length).toFixed(1)
        )
      : 0;

  const staticMetrics: StrategyMetrics = {
    totalTxns,
    successfulTxns: staticSuccess,
    failedTxns: staticFail,
    hardDeclines: staticHard,
    primaryFailures: staticPrimaryFail,
    recoveredByFailover: 0,
    srPct: staticSrPct,
    failoverRecoveryRatePct: 0,
    totalMdrCostInr: Math.round(staticCost),
    blendedMdrPct: staticBlendedMdrPct,
    costPer1000SuccessInr: staticCostPer1000,
    p95LatencyMs: Math.round(percentile(staticLatencies, 95)),
    avgRoutingOverheadMs: 0,
    railBreakdown: staticRails,
  };

  const smartMetrics: StrategyMetrics = {
    totalTxns,
    successfulTxns: smartSuccess,
    failedTxns: smartFail,
    hardDeclines: smartHard,
    primaryFailures: smartPrimaryFail,
    recoveredByFailover: smartRecovered,
    srPct: smartSrPct,
    failoverRecoveryRatePct: Math.min(100, recoveryRatePct),
    totalMdrCostInr: Math.round(smartCost),
    blendedMdrPct: smartBlendedMdrPct,
    costPer1000SuccessInr: smartCostPer1000,
    p95LatencyMs: Math.round(percentile(smartLatencies, 95)),
    avgRoutingOverheadMs: avgOverhead,
    railBreakdown: smartRails,
  };

  const costSavedInr = staticCostPer1000 - smartCostPer1000;
  const costSavedPct =
    staticCostPer1000 > 0
      ? Number(((costSavedInr / staticCostPer1000) * 100).toFixed(1))
      : 0;

  const tierBreakdown: TierComparison[] = (['SMALL', 'MEDIUM', 'HIGH'] as TicketTier[]).map(
    (tier) => {
      const s = tierStats[tier];
      return {
        tier,
        label: tier === 'SMALL' ? 'Small (≤ ₹2k)' : tier === 'MEDIUM' ? 'Medium (₹2k–₹10k)' : 'High (> ₹10k)',
        count: s.count,
        staticSrPct: s.count > 0 ? Number(((s.staticOk / s.count) * 100).toFixed(1)) : 0,
        smartSrPct: s.count > 0 ? Number(((s.smartOk / s.count) * 100).toFixed(1)) : 0,
        staticCostInr: Math.round(s.staticCost),
        smartCostInr: Math.round(s.smartCost),
      };
    }
  );

  // Silence unused import warning safety check if BANK_LIST isn't needed here
  void BANK_LIST;

  return {
    runId: generateId('BATCH'),
    timestamp: Date.now(),
    totalTxns,
    staticMetrics,
    smartMetrics,
    srLiftPct: Number((smartSrPct - staticSrPct).toFixed(1)),
    costSavedInr,
    costSavedPct,
    tierBreakdown,
    softDeclineBreakdown,
    hardDeclineBreakdown,
  };
}
