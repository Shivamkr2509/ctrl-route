export type ViewMode = 'CHECKOUT' | 'BACKEND';
export type PaymentRail = 'UPI' | 'RUPAY_CREDIT_UPI' | 'CARD';
export type PaymentMethodChoice = 'AUTO' | PaymentRail;
export type GatewayId = 'PG-A' | 'PG-B' | 'PG-C';
export type BankId = 'HDFC' | 'SBI' | 'ICICI' | 'AXIS' | 'KOTAK';

export type TicketTier = 'SMALL' | 'MEDIUM' | 'HIGH';

export interface LiveNetworkSnapshot {
  sr: number; // 0.62 .. 0.99
  latencyMs: number; // 650 .. 4600
  deltaSr: number; // difference from previous tick
  updatedAt: number;
}

export type LiveNetworkMap = Record<string, LiveNetworkSnapshot>; // key: `${rail}::${pg}`

export interface ScoringWeights {
  tier: TicketTier;
  label: string;
  rangeLabel: string;
  rationale: string;
  ws: number; // Success Rate weight
  wc: number; // Cost / MDR weight
  wl: number; // Latency weight
}

export interface DowntimeToggles {
  hdfcUpiDown: boolean;
  pgATimeout: boolean;
  pgBHighLatency: boolean;
}

export type SimulationMode =
  | 'AUTO'
  | 'SOFT_FAILOVER'
  | 'BANK_DOWN_RAIL_SWITCH'
  | 'HARD_INSUFFICIENT_FUNDS'
  | 'HARD_WRONG_PIN'
  | 'HARD_EXPIRED_CARD';

export type SoftDeclineCode = 'TIMEOUT' | 'BANK_DOWN' | 'PSP_ERROR' | 'HTTP_5XX';
export type HardDeclineCode = 'INSUFFICIENT_FUNDS' | 'WRONG_PIN' | 'EXPIRED_CARD';
export type DeclineCode = SoftDeclineCode | HardDeclineCode;

export interface RouteMetrics {
  rail: PaymentRail;
  pg: GatewayId;
  sr: number; // 0..1 rolling 5-min success rate
  mdrPct: number; // effective % of ticket size
  fixedFeeInr: number; // fixed infra fee for small-ticket note
  latencyMs: number; // rolling P95 latency in ms
}

export type FilterReasonCode =
  | 'MIN_TICKET_CARD'
  | 'MAX_TICKET_UPI'
  | 'MCC_CREDIT_UPI_DISABLED'
  | 'CIRCUIT_BREAKER_SR'
  | 'DOWNTIME_HDFC_UPI'
  | 'DOWNTIME_PGA_TIMEOUT';

export interface CandidateScore {
  id: string; // `${rail}::${pg}`
  rail: PaymentRail;
  pg: GatewayId;
  railLabel: string;
  eligible: boolean;
  filterReasons: FilterReasonCode[];
  filterReasonText?: string;
  sr: number;
  mdrPct: number;
  feeInr: number;
  latencyMs: number;
  // Normalized formula components
  srComponent: number; // ws * SR
  costComponent: number; // wc * (1 - MDR/MDR_max)
  latencyComponent: number; // wl * (1 - L/L_max)
  score: number; // 0..100
  rank: number | null; // 1 = primary, 2 = backup, etc.
  role: 'PRIMARY' | 'BACKUP' | 'ELIGIBLE' | 'UNAVAILABLE' | 'FILTERED';
  isHighLatencyWarning: boolean;
  cooldownRemainingSec?: number;
}

export interface RoutingEvaluation {
  amount: number;
  bank: BankId;
  weights: ScoringWeights;
  candidates: CandidateScore[];
  eligibleCandidates: CandidateScore[];
  primary: CandidateScore | null;
  routingOverheadMs: number;
  timestamp: number;
}

export type AttemptStatus =
  | 'EVALUATING'
  | 'ATTEMPTING'
  | 'CAPTURED'
  | 'SOFT_DECLINED'
  | 'HARD_DECLINED'
  | 'AWAITING_CONSENT'
  | 'CANCELLED'
  | 'EXHAUSTED';

export interface CheckoutAttempt {
  attemptNumber: number; // 1..3
  orderId: string; // shared across retries (idempotency!)
  attemptId: string; // unique per attempt
  rail: PaymentRail;
  railLabel: string;
  pg: GatewayId;
  score: number;
  mdrPct: number;
  feeInr: number;
  latencyMs: number;
  isRetry: boolean;
  isCrossRailSwitch: boolean;
  status: AttemptStatus;
  declineCode?: DeclineCode;
  declineMessage?: string;
  declineKind?: 'SOFT' | 'HARD';
  timestamp: number;
}

export interface PendingConsentPrompt {
  orderId: string;
  previousRail: PaymentRail;
  previousRailLabel: string;
  previousReason: string;
  suggestedCandidate: CandidateScore;
  remainingAttempts: number;
}

export interface CheckoutSession {
  orderId: string;
  amount: number;
  bank: BankId;
  status:
    | 'IDLE'
    | 'PROCESSING'
    | 'AWAITING_CONSENT'
    | 'CAPTURED'
    | 'FAILED_HARD'
    | 'FAILED_EXHAUSTED'
    | 'CANCELLED';
  routingOverheadMs: number;
  totalElapsedMs: number;
  attempts: CheckoutAttempt[];
  finalCandidate: CandidateScore | null;
  pendingConsent: PendingConsentPrompt | null;
  decisionNotes: string[];
  startedAt: number;
  completedAt?: number;
}

export interface DecisionLogRecord {
  id: string;
  orderId: string;
  amount: number;
  bank: BankId;
  finalStatus: CheckoutSession['status'];
  attemptsCount: number;
  primaryRoute: string;
  finalRoute: string;
  totalLatencyMs: number;
  routingOverheadMs: number;
  feeInr: number;
  savedByFailover: boolean;
  timestamp: number;
}

export interface StrategyMetrics {
  totalTxns: number;
  successfulTxns: number;
  failedTxns: number;
  hardDeclines: number;
  primaryFailures: number;
  recoveredByFailover: number;
  srPct: number;
  failoverRecoveryRatePct: number;
  totalMdrCostInr: number;
  blendedMdrPct: number;
  costPer1000SuccessInr: number;
  p95LatencyMs: number;
  avgRoutingOverheadMs: number;
  railBreakdown: Record<PaymentRail, number>;
}

export interface TierComparison {
  tier: TicketTier;
  label: string;
  count: number;
  staticSrPct: number;
  smartSrPct: number;
  staticCostInr: number;
  smartCostInr: number;
}

export interface BatchSimulationResult {
  runId: string;
  timestamp: number;
  totalTxns: number;
  staticMetrics: StrategyMetrics;
  smartMetrics: StrategyMetrics;
  srLiftPct: number; // Smart - Static in percentage points
  costSavedInr: number; // Static - Smart per 1,000 txns
  costSavedPct: number; // % reduction
  tierBreakdown: TierComparison[];
  softDeclineBreakdown: Record<SoftDeclineCode, number>;
  hardDeclineBreakdown: Record<HardDeclineCode, number>;
}

export interface CircuitBreakerEntry {
  candidateId: string;
  openedAt: number;
  cooldownUntil: number;
  reason: string;
}
