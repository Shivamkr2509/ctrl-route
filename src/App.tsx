import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  CreditCard,
  SlidersHorizontal,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnalyticsStrip } from './components/AnalyticsStrip';
import { CheckoutView } from './components/CheckoutView';
import { ControlBar } from './components/ControlBar';
import { FailoverTimeline } from './components/FailoverTimeline';
import { Header } from './components/Header';
import { LiveNetworkWeather } from './components/LiveNetworkWeather';
import { ScorecardTable } from './components/ScorecardTable';
import { runBatchSimulation } from './engine/batchSimulator';
import {
  CIRCUIT_BREAKER_COOLDOWN_MS,
  createBaselineNetworkMap,
  DECLINE_MESSAGES,
  driftNetworkMap,
  generateId,
  MAX_TOTAL_ATTEMPTS,
  RAIL_LABELS,
  randomizeNetworkMap,
} from './engine/config';
import { evaluateRouting } from './engine/router';
import {
  BankId,
  BatchSimulationResult,
  CandidateScore,
  CheckoutAttempt,
  CheckoutSession,
  CircuitBreakerEntry,
  DecisionLogRecord,
  DowntimeToggles,
  HardDeclineCode,
  LiveNetworkMap,
  PaymentMethodChoice,
  PaymentRail,
  SimulationMode,
  SoftDeclineCode,
  ViewMode,
} from './engine/types';

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function App() {
  // Two-view SaaS mode (default: Checkout View)
  const [viewMode, setViewMode] = useState<ViewMode>('CHECKOUT');
  const [showManualOverrides, setShowManualOverrides] = useState(false);

  // Core checkout configuration (defaults to ₹5,000 HDFC worked example)
  const [amount, setAmount] = useState<number>(5000);
  const [bank, setBank] = useState<BankId>('HDFC');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodChoice>('AUTO');
  const [previewOrderId, setPreviewOrderId] = useState<string>(() => generateId('ORD'));

  // Live Network Weather state (randomized real-time SR & latencies)
  const [liveNetwork, setLiveNetwork] = useState<LiveNetworkMap>(() =>
    createBaselineNetworkMap()
  );
  const [autoDrift, setAutoDrift] = useState<boolean>(false);
  const [driftCountdownSec, setDriftCountdownSec] = useState<number>(8);
  const [lastNetworkUpdate, setLastNetworkUpdate] = useState<number>(() => Date.now());
  const [isBaselineWeather, setIsBaselineWeather] = useState<boolean>(true);

  // Manual overrides (tucked inside collapsible drawer in Backend View)
  const [toggles, setToggles] = useState<DowntimeToggles>({
    hdfcUpiDown: false,
    pgATimeout: false,
    pgBHighLatency: false,
  });
  const [merchantAcceptsCreditOnUpi, setMerchantAcceptsCreditOnUpi] = useState<boolean>(false);
  const [simulationMode, setSimulationMode] = useState<SimulationMode>('AUTO');

  // Dynamic circuit breakers triggered during live checkout simulations
  const [circuitBreakers, setCircuitBreakers] = useState<Record<string, CircuitBreakerEntry>>({});
  const [clockTick, setClockTick] = useState<number>(() => Date.now());

  // Checkout orchestration state
  const [session, setSession] = useState<CheckoutSession | null>(null);
  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);
  const [history, setHistory] = useState<DecisionLogRecord[]>([]);
  const sessionQueueRef = useRef<CandidateScore[]>([]);
  const traceSectionRef = useRef<HTMLDivElement | null>(null);

  // Batch analytics state
  const [batch, setBatch] = useState<BatchSimulationResult>(() =>
    runBatchSimulation(
      { hdfcUpiDown: false, pgATimeout: false, pgBHighLatency: false },
      false,
      1000
    )
  );
  const [isSimulatingBatch, setIsSimulatingBatch] = useState(false);

  // Count active manual overrides
  const activeManualOverridesCount =
    Number(toggles.hdfcUpiDown) +
    Number(toggles.pgATimeout) +
    Number(toggles.pgBHighLatency) +
    Number(merchantAcceptsCreditOnUpi) +
    Number(simulationMode !== 'AUTO');

  // Auto-drift every 8s when enabled
  useEffect(() => {
    if (!autoDrift) {
      setDriftCountdownSec(8);
      return;
    }

    const timer = window.setInterval(() => {
      setDriftCountdownSec((prev) => {
        if (prev <= 1) {
          setLiveNetwork((net) => {
            const drifted = driftNetworkMap(net);
            setIsBaselineWeather(false);
            setLastNetworkUpdate(Date.now());
            setBatch(runBatchSimulation(toggles, merchantAcceptsCreditOnUpi, 1000, drifted));
            return drifted;
          });
          return 8;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [autoDrift, merchantAcceptsCreditOnUpi, toggles]);

  // Tick every second only while dynamic circuit breakers are open
  const activeBreakerEntries = Object.values(circuitBreakers).filter(
    (entry) => entry.cooldownUntil > clockTick
  );

  useEffect(() => {
    if (activeBreakerEntries.length === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setClockTick(now);
      setCircuitBreakers((prev) => {
        const next: Record<string, CircuitBreakerEntry> = {};
        let changed = false;
        for (const [k, v] of Object.entries(prev)) {
          if (v.cooldownUntil > now) next[k] = v;
          else changed = true;
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeBreakerEntries.length]);

  // Live routing evaluation (uses liveNetwork overrides once shuffled/drifted)
  const evaluation = useMemo(
    () =>
      evaluateRouting({
        amount,
        bank,
        toggles,
        merchantAcceptsCreditOnUpi,
        liveNetwork: isBaselineWeather ? undefined : liveNetwork,
        circuitBreakers,
        now: clockTick,
      }),
    [amount, bank, toggles, merchantAcceptsCreditOnUpi, isBaselineWeather, liveNetwork, circuitBreakers, clockTick]
  );

  const lastUpdatedLabel = useMemo(() => {
    const secs = Math.max(0, Math.round((clockTick - lastNetworkUpdate) / 1000));
    if (isBaselineWeather) return 'baseline';
    if (secs < 2) return 'just now';
    return `${secs}s ago`;
  }, [clockTick, isBaselineWeather, lastNetworkUpdate]);

  const activeScenarioLabel = useMemo(() => {
    const parts: string[] = [];
    if (!isBaselineWeather) parts.push('Live Network Weather');
    if (toggles.hdfcUpiDown) parts.push('HDFC UPI Down');
    if (toggles.pgATimeout) parts.push('PG-A Timeout');
    if (toggles.pgBHighLatency) parts.push('PG-B High Latency');
    if (merchantAcceptsCreditOnUpi) parts.push('RuPay Credit MCC ON');
    return parts.length > 0 ? parts.join(' · ') : 'Healthy Baseline';
  }, [isBaselineWeather, toggles, merchantAcceptsCreditOnUpi]);

  const handleShuffleNetwork = useCallback(() => {
    setLiveNetwork((prev) => {
      const next = randomizeNetworkMap(prev);
      setIsBaselineWeather(false);
      setLastNetworkUpdate(Date.now());
      setDriftCountdownSec(8);
      setBatch(runBatchSimulation(toggles, merchantAcceptsCreditOnUpi, 1000, next));
      return next;
    });
  }, [merchantAcceptsCreditOnUpi, toggles]);

  const handleToggleDowntime = useCallback(
    (key: keyof DowntimeToggles) => {
      setToggles((prev) => {
        const next = { ...prev, [key]: !prev[key] };
        setBatch(
          runBatchSimulation(
            next,
            merchantAcceptsCreditOnUpi,
            1000,
            isBaselineWeather ? undefined : liveNetwork
          )
        );
        return next;
      });
    },
    [isBaselineWeather, liveNetwork, merchantAcceptsCreditOnUpi]
  );

  const handleToggleCreditOnUpi = useCallback(() => {
    setMerchantAcceptsCreditOnUpi((prev) => {
      const next = !prev;
      setBatch(
        runBatchSimulation(
          toggles,
          next,
          1000,
          isBaselineWeather ? undefined : liveNetwork
        )
      );
      return next;
    });
  }, [isBaselineWeather, liveNetwork, toggles]);

  const handleRunBatch = useCallback(() => {
    setIsSimulatingBatch(true);
    window.setTimeout(() => {
      setBatch(
        runBatchSimulation(
          toggles,
          merchantAcceptsCreditOnUpi,
          1000,
          isBaselineWeather ? undefined : liveNetwork
        )
      );
      setIsSimulatingBatch(false);
    }, 220);
  }, [isBaselineWeather, liveNetwork, merchantAcceptsCreditOnUpi, toggles]);

  const pushDecisionLog = useCallback((finished: CheckoutSession) => {
    const first = finished.attempts[0];
    const last = finished.attempts[finished.attempts.length - 1];
    const record: DecisionLogRecord = {
      id: generateId('LOG'),
      orderId: finished.orderId,
      amount: finished.amount,
      bank: finished.bank,
      finalStatus: finished.status,
      attemptsCount: finished.attempts.length,
      primaryRoute: first ? `${first.railLabel} · ${first.pg}` : 'None',
      finalRoute: last ? `${last.railLabel} · ${last.pg}` : 'None',
      totalLatencyMs: finished.totalElapsedMs,
      routingOverheadMs: finished.routingOverheadMs,
      feeInr: finished.finalCandidate?.feeInr ?? 0,
      savedByFailover: finished.status === 'CAPTURED' && finished.attempts.length > 1,
      timestamp: Date.now(),
    };
    setHistory((prev) => [record, ...prev].slice(0, 12));
  }, []);

  const tripCircuitBreaker = useCallback((candidate: CandidateScore, reason: string) => {
    const now = Date.now();
    setClockTick(now);
    setCircuitBreakers((prev) => ({
      ...prev,
      [candidate.id]: {
        candidateId: candidate.id,
        openedAt: now,
        cooldownUntil: now + CIRCUIT_BREAKER_COOLDOWN_MS,
        reason,
      },
    }));
  }, []);

  const executeNextAttempt = useCallback(
    async (
      currentSession: CheckoutSession,
      queue: CandidateScore[],
      previousRail: PaymentRail | null,
      forceConsentBypassCheck = false
    ) => {
      if (currentSession.attempts.length >= MAX_TOTAL_ATTEMPTS) {
        const exhausted: CheckoutSession = {
          ...currentSession,
          status: 'FAILED_EXHAUSTED',
          pendingConsent: null,
          completedAt: Date.now(),
        };
        setSession(exhausted);
        setActiveHighlightId(null);
        pushDecisionLog(exhausted);
        return;
      }

      const nextCandidate = queue.shift();
      if (!nextCandidate) {
        const exhausted: CheckoutSession = {
          ...currentSession,
          status: 'FAILED_EXHAUSTED',
          pendingConsent: null,
          completedAt: Date.now(),
        };
        setSession(exhausted);
        setActiveHighlightId(null);
        pushDecisionLog(exhausted);
        return;
      }

      const isCrossRail =
        (previousRail !== null && previousRail !== nextCandidate.rail) ||
        forceConsentBypassCheck;

      // Cross-rail consent gate — NEVER silently switch rails
      if (isCrossRail && !currentSession.pendingConsent) {
        sessionQueueRef.current = queue;
        const promptSession: CheckoutSession = {
          ...currentSession,
          status: 'AWAITING_CONSENT',
          pendingConsent: {
            orderId: currentSession.orderId,
            previousRail: previousRail ?? 'UPI',
            previousRailLabel: RAIL_LABELS[previousRail ?? 'UPI'],
            previousReason:
              forceConsentBypassCheck && toggles.hdfcUpiDown && bank === 'HDFC'
                ? 'HDFC UPI Down (circuit breaker open)'
                : `All ${RAIL_LABELS[previousRail ?? 'UPI']} gateways degraded`,
            suggestedCandidate: nextCandidate,
            remainingAttempts: MAX_TOTAL_ATTEMPTS - currentSession.attempts.length,
          },
        };
        setSession(promptSession);
        setActiveHighlightId(nextCandidate.id);
        return;
      }

      const attemptNumber = currentSession.attempts.length + 1;
      const attemptId = generateId('ATT');
      const prevAttemptRail =
        currentSession.attempts[currentSession.attempts.length - 1]?.rail ?? null;

      const pendingAttempt: CheckoutAttempt = {
        attemptNumber,
        orderId: currentSession.orderId,
        attemptId,
        rail: nextCandidate.rail,
        railLabel: nextCandidate.railLabel,
        pg: nextCandidate.pg,
        score: nextCandidate.score,
        mdrPct: nextCandidate.mdrPct,
        feeInr: nextCandidate.feeInr,
        latencyMs: 0,
        isRetry: attemptNumber > 1,
        isCrossRailSwitch:
          isCrossRail ||
          (prevAttemptRail !== null && prevAttemptRail !== nextCandidate.rail) ||
          (attemptNumber === 1 &&
            toggles.hdfcUpiDown &&
            bank === 'HDFC' &&
            nextCandidate.rail !== 'UPI'),
        status: 'ATTEMPTING',
        timestamp: Date.now(),
      };

      const inFlightSession: CheckoutSession = {
        ...currentSession,
        status: 'PROCESSING',
        pendingConsent: null,
        attempts: [...currentSession.attempts, pendingAttempt],
      };
      setSession(inFlightSession);
      setActiveHighlightId(nextCandidate.id);

      await delay(560);

      // Determine simulated outcome based on mode & live SR
      let outcome: 'CAPTURED' | 'SOFT' | 'HARD' = 'CAPTURED';
      let softCode: SoftDeclineCode = 'TIMEOUT';
      let hardCode: HardDeclineCode = 'INSUFFICIENT_FUNDS';
      let simulatedLatencyMs = nextCandidate.latencyMs + Math.round((Math.random() - 0.5) * 260);

      if (simulationMode === 'HARD_INSUFFICIENT_FUNDS' && attemptNumber === 1) {
        outcome = 'HARD';
        hardCode = 'INSUFFICIENT_FUNDS';
        simulatedLatencyMs = 680;
      } else if (simulationMode === 'HARD_WRONG_PIN' && attemptNumber === 1) {
        outcome = 'HARD';
        hardCode = 'WRONG_PIN';
        simulatedLatencyMs = 740;
      } else if (simulationMode === 'HARD_EXPIRED_CARD' && attemptNumber === 1) {
        outcome = 'HARD';
        hardCode = 'EXPIRED_CARD';
        simulatedLatencyMs = 590;
      } else if (simulationMode === 'SOFT_FAILOVER' && attemptNumber === 1) {
        outcome = 'SOFT';
        softCode = 'TIMEOUT';
        simulatedLatencyMs = 2100;
      } else if (
        simulationMode === 'BANK_DOWN_RAIL_SWITCH' &&
        nextCandidate.rail === (previousRail ?? nextCandidate.rail) &&
        attemptNumber <= 3
      ) {
        const origRail = currentSession.attempts[0]?.rail ?? nextCandidate.rail;
        if (nextCandidate.rail === origRail && queue.some((c) => c.rail !== origRail)) {
          outcome = 'SOFT';
          softCode = 'BANK_DOWN';
          simulatedLatencyMs = 1850;
        }
      } else if (simulationMode === 'AUTO') {
        const r = Math.random();
        if (r < 0.03) {
          outcome = 'HARD';
          hardCode = nextCandidate.rail === 'CARD' ? 'EXPIRED_CARD' : 'INSUFFICIENT_FUNDS';
          simulatedLatencyMs = 650;
        } else if (r > nextCandidate.sr) {
          outcome = 'SOFT';
          softCode = nextCandidate.isHighLatencyWarning ? 'TIMEOUT' : 'PSP_ERROR';
          simulatedLatencyMs = Math.min(2400, nextCandidate.latencyMs + 450);
        }
      }

      simulatedLatencyMs = Math.max(480, Math.round(simulatedLatencyMs));

      const completedAttempt: CheckoutAttempt = {
        ...pendingAttempt,
        latencyMs: simulatedLatencyMs,
        status:
          outcome === 'CAPTURED'
            ? 'CAPTURED'
            : outcome === 'HARD'
              ? 'HARD_DECLINED'
              : 'SOFT_DECLINED',
        declineKind: outcome === 'HARD' ? 'HARD' : outcome === 'SOFT' ? 'SOFT' : undefined,
        declineCode: outcome === 'HARD' ? hardCode : outcome === 'SOFT' ? softCode : undefined,
        declineMessage:
          outcome === 'HARD'
            ? DECLINE_MESSAGES[hardCode]
            : outcome === 'SOFT'
              ? DECLINE_MESSAGES[softCode]
              : undefined,
      };

      const updatedAttempts = [...currentSession.attempts, completedAttempt];
      const updatedElapsed = Math.round(currentSession.totalElapsedMs + simulatedLatencyMs);

      const updatedSession: CheckoutSession = {
        ...inFlightSession,
        attempts: updatedAttempts,
        totalElapsedMs: updatedElapsed,
      };

      if (outcome === 'CAPTURED') {
        const done: CheckoutSession = {
          ...updatedSession,
          status: 'CAPTURED',
          finalCandidate: nextCandidate,
          completedAt: Date.now(),
        };
        setSession(done);
        pushDecisionLog(done);
        return;
      }

      if (outcome === 'HARD') {
        const done: CheckoutSession = {
          ...updatedSession,
          status: 'FAILED_HARD',
          completedAt: Date.now(),
        };
        setSession(done);
        setActiveHighlightId(null);
        pushDecisionLog(done);
        return;
      }

      // Soft decline: trip temporary circuit breaker & retry same rail first
      tripCircuitBreaker(nextCandidate, `${softCode} on live checkout`);
      setSession(updatedSession);
      await delay(420);

      const sameRailFirst = [...queue].sort((a, b) => {
        const aSame = a.rail === nextCandidate.rail ? 0 : 1;
        const bSame = b.rail === nextCandidate.rail ? 0 : 1;
        if (aSame !== bSame) return aSame - bSame;
        return b.score - a.score;
      });

      await executeNextAttempt(updatedSession, sameRailFirst, nextCandidate.rail, false);
    },
    [bank, pushDecisionLog, simulationMode, toggles.hdfcUpiDown, tripCircuitBreaker]
  );

  const handlePay = useCallback(() => {
    if (amount <= 0) return;
    const orderId = viewMode === 'CHECKOUT' ? previewOrderId : generateId('ORD');

    const freshEval = evaluateRouting({
      amount,
      bank,
      toggles,
      merchantAcceptsCreditOnUpi,
      liveNetwork: isBaselineWeather ? undefined : liveNetwork,
      circuitBreakers,
      now: Date.now(),
    });

    // Respect customer's explicit rail selection while keeping cross-rail fallbacks at the end
    let queue = [...freshEval.eligibleCandidates];
    if (viewMode === 'CHECKOUT' && selectedMethod !== 'AUTO') {
      const preferred = queue.filter((c) => c.rail === selectedMethod);
      const others = queue.filter((c) => c.rail !== selectedMethod);
      queue = [...preferred, ...others];
    }

    const hdfcUpiBlockedByToggle = toggles.hdfcUpiDown && bank === 'HDFC' && amount <= 100000;
    const decisionNotes: string[] = [];
    if (queue[0]) {
      const modeTag =
        viewMode === 'CHECKOUT' && selectedMethod !== 'AUTO'
          ? `Customer chose ${RAIL_LABELS[selectedMethod]}`
          : 'Auto Smart Route';
      decisionNotes.push(
        `${modeTag} · Ranked ${freshEval.eligibleCandidates.length} eligible pairs (${freshEval.weights.label} tier). First try: ${queue[0].railLabel} via ${queue[0].pg} (Score ${queue[0].score.toFixed(1)}).`
      );
    } else {
      decisionNotes.push('No eligible routes passed hard eligibility filters.');
    }

    const initialSession: CheckoutSession = {
      orderId,
      amount,
      bank,
      status: 'PROCESSING',
      routingOverheadMs: freshEval.routingOverheadMs,
      totalElapsedMs: Math.round(freshEval.routingOverheadMs),
      attempts: [],
      finalCandidate: null,
      pendingConsent: null,
      decisionNotes,
      startedAt: Date.now(),
    };

    if (queue.length === 0) {
      const failed: CheckoutSession = {
        ...initialSession,
        status: 'FAILED_EXHAUSTED',
        completedAt: Date.now(),
      };
      setSession(failed);
      pushDecisionLog(failed);
      return;
    }

    // Immediate consent prompt when HDFC UPI is down and top eligible route is another rail
    if (hdfcUpiBlockedByToggle && queue[0].rail !== 'UPI') {
      const suggested = queue.shift()!;
      sessionQueueRef.current = queue;
      const promptSession: CheckoutSession = {
        ...initialSession,
        status: 'AWAITING_CONSENT',
        pendingConsent: {
          orderId,
          previousRail: 'UPI',
          previousRailLabel: 'UPI',
          previousReason: 'HDFC UPI Down toggle active (circuit breaker open)',
          suggestedCandidate: suggested,
          remainingAttempts: MAX_TOTAL_ATTEMPTS,
        },
      };
      setSession(promptSession);
      setActiveHighlightId(suggested.id);
      return;
    }

    sessionQueueRef.current = queue;
    void executeNextAttempt(initialSession, queue, null, false);
  }, [
    amount,
    bank,
    circuitBreakers,
    executeNextAttempt,
    isBaselineWeather,
    liveNetwork,
    merchantAcceptsCreditOnUpi,
    previewOrderId,
    pushDecisionLog,
    selectedMethod,
    toggles,
    viewMode,
  ]);

  const handleApproveConsent = useCallback(() => {
    if (!session || !session.pendingConsent) return;
    const approved = session.pendingConsent.suggestedCandidate;
    const remaining = [...sessionQueueRef.current];
    const resumedSession: CheckoutSession = {
      ...session,
      status: 'PROCESSING',
      pendingConsent: null,
    };
    void executeNextAttempt(resumedSession, [approved, ...remaining], approved.rail, false);
  }, [executeNextAttempt, session]);

  const handleDeclineConsent = useCallback(() => {
    if (!session) return;
    const cancelled: CheckoutSession = {
      ...session,
      status: 'CANCELLED',
      pendingConsent: null,
      completedAt: Date.now(),
    };
    setSession(cancelled);
    setActiveHighlightId(null);
    pushDecisionLog(cancelled);
  }, [pushDecisionLog, session]);

  const handleResetCheckout = useCallback(() => {
    setSession(null);
    setActiveHighlightId(null);
    setPreviewOrderId(generateId('ORD'));
  }, []);

  const handleInspectBackendTrace = useCallback(() => {
    setViewMode('BACKEND');
    window.setTimeout(() => {
      traceSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }, []);

  const handleResetCircuitBreakers = useCallback(() => {
    setCircuitBreakers({});
    setClockTick(Date.now());
  }, []);

  const isProcessing = session?.status === 'PROCESSING';

  return (
    <div className="min-h-screen bg-[#08121B] text-slate-100 flex flex-col">
      {/* Persistent Header with Top Mode Switcher */}
      <Header
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        activeCircuitBreakersCount={activeBreakerEntries.length}
        onResetCircuitBreakers={handleResetCircuitBreakers}
        routingOverheadMs={evaluation.routingOverheadMs}
        hasActiveOverrides={activeManualOverridesCount > 0}
      />

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 sm:py-6">
        {viewMode === 'CHECKOUT' ? (
          <CheckoutView
            amount={amount}
            onAmountChange={setAmount}
            bank={bank}
            onBankChange={setBank}
            selectedMethod={selectedMethod}
            onSelectMethod={setSelectedMethod}
            merchantAcceptsCreditOnUpi={merchantAcceptsCreditOnUpi}
            evaluation={evaluation}
            liveNetwork={liveNetwork}
            onShuffleNetwork={handleShuffleNetwork}
            previewOrderId={previewOrderId}
            session={session}
            onPay={handlePay}
            onApproveConsent={handleApproveConsent}
            onDeclineConsent={handleDeclineConsent}
            onResetCheckout={handleResetCheckout}
            onInspectBackendTrace={handleInspectBackendTrace}
          />
        ) : (
          /* BACKEND VIEW */
          <div className="space-y-6">
            {/* Top Action Bar: Back to Checkout + Manual Overrides Drawer Toggle */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setViewMode('CHECKOUT')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#10263C] hover:bg-[#14304B] border border-[#1E3A56] text-slate-200 hover:text-white text-xs font-semibold transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-[#22D3EE]" />
                  Back to Checkout
                </button>
                <div>
                  <h1 className="text-base sm:text-lg font-bold text-white leading-tight">
                    Orchestration Engine & Telemetry
                  </h1>
                  <p className="text-xs text-slate-400">
                    {session
                      ? `Inspecting trace for order ${session.orderId}`
                      : 'Live scoring matrix, failover timeline & batch simulator'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Quick MCC toggle in Backend toolbar */}
                <button
                  type="button"
                  onClick={handleToggleCreditOnUpi}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-all ${
                    merchantAcceptsCreditOnUpi
                      ? 'bg-[#22D3EE]/12 border-[#22D3EE]/50 text-[#22D3EE]'
                      : 'bg-[#10263C] border-[#1E3A56] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>RuPay Credit MCC</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/30">
                    {merchantAcceptsCreditOnUpi ? 'ON' : 'OFF'}
                  </span>
                </button>

                {/* Collapsible Manual Overrides Toggle */}
                <button
                  type="button"
                  onClick={() => setShowManualOverrides((s) => !s)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all ${
                    showManualOverrides || activeManualOverridesCount > 0
                      ? 'bg-[#14304B] border-[#22D3EE]/50 text-white'
                      : 'bg-[#10263C] border-[#1E3A56] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#22D3EE]" />
                  <span>Manual Overrides</span>
                  {activeManualOverridesCount > 0 && (
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-rose-500/25 text-rose-300 border border-rose-500/40">
                      {activeManualOverridesCount}
                    </span>
                  )}
                  {showManualOverrides ? (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </button>
              </div>
            </div>

            {/* Live Network Weather Strip */}
            <LiveNetworkWeather
              liveNetwork={liveNetwork}
              onShuffle={handleShuffleNetwork}
              autoDrift={autoDrift}
              onToggleAutoDrift={() => setAutoDrift((a) => !a)}
              driftCountdownSec={driftCountdownSec}
              lastUpdatedLabel={lastUpdatedLabel}
            />

            {/* Collapsible Manual Overrides Drawer */}
            {showManualOverrides && (
              <div className="animate-slide-in">
                <ControlBar
                  amount={amount}
                  onAmountChange={setAmount}
                  bank={bank}
                  onBankChange={setBank}
                  toggles={toggles}
                  onToggleDowntime={handleToggleDowntime}
                  simulationMode={simulationMode}
                  onSimulationModeChange={setSimulationMode}
                  merchantAcceptsCreditOnUpi={merchantAcceptsCreditOnUpi}
                  onToggleCreditOnUpi={handleToggleCreditOnUpi}
                  onPay={handlePay}
                  isProcessing={isProcessing}
                  primaryRouteLabel={
                    evaluation.primary
                      ? `${evaluation.primary.railLabel} via ${evaluation.primary.pg}`
                      : null
                  }
                />
              </div>
            )}

            {/* Center Decision Canvas: Scorecard + Failover Timeline */}
            <div
              ref={traceSectionRef}
              className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch scroll-mt-20"
            >
              <div className="xl:col-span-7 min-w-0">
                <ScorecardTable
                  evaluation={evaluation}
                  activeHighlightId={activeHighlightId}
                />
              </div>
              <div className="xl:col-span-5 min-w-0">
                <FailoverTimeline
                  session={session}
                  history={history}
                  onApproveConsent={handleApproveConsent}
                  onDeclineConsent={handleDeclineConsent}
                  onClearHistory={() => setHistory([])}
                />
              </div>
            </div>

            {/* Bottom Analytics Strip */}
            <AnalyticsStrip
              batch={batch}
              onRunBatch={handleRunBatch}
              isSimulating={isSimulatingBatch}
              activeTogglesLabel={activeScenarioLabel}
            />
          </div>
        )}
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-[#1E3A56]/60 mt-4">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            CTRL Route · Simulated payment orchestration prototype (all bank, UPI & gateway events run locally)
          </span>
          <span className="font-mono text-slate-400">
            #08121B · #10263C · #22D3EE
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
