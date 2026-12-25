import {
  AlertOctagon,
  ArrowRight,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Fingerprint,
  History,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { formatINR, MAX_TOTAL_ATTEMPTS } from '../engine/config';
import { CheckoutAttempt, CheckoutSession, DecisionLogRecord } from '../engine/types';

interface FailoverTimelineProps {
  session: CheckoutSession | null;
  history: DecisionLogRecord[];
  onApproveConsent: () => void;
  onDeclineConsent: () => void;
  onClearHistory: () => void;
}

export function FailoverTimeline({
  session,
  history,
  onApproveConsent,
  onDeclineConsent,
  onClearHistory,
}: FailoverTimelineProps) {
  const [showHistory, setShowHistory] = useState(true);

  const statusPill = (status: CheckoutSession['status']) => {
    switch (status) {
      case 'PROCESSING':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[#22D3EE]/15 text-[#22D3EE] border border-[#22D3EE]/40">
            <Loader2 className="w-3 h-3 animate-spin" />
            ROUTING
          </span>
        );
      case 'AWAITING_CONSENT':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/45 animate-pulse">
            <ShieldAlert className="w-3 h-3" />
            USER CONSENT
          </span>
        );
      case 'CAPTURED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/45">
            <CheckCircle2 className="w-3 h-3" />
            CAPTURED
          </span>
        );
      case 'FAILED_HARD':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/45">
            <Ban className="w-3 h-3" />
            HARD DECLINE
          </span>
        );
      case 'FAILED_EXHAUSTED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/45">
            <AlertOctagon className="w-3 h-3" />
            EXHAUSTED
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-slate-600/30 text-slate-300 border border-slate-500/40">
            CANCELLED
          </span>
        );
      default:
        return null;
    }
  };

  const renderAttemptIcon = (attempt: CheckoutAttempt) => {
    if (attempt.status === 'ATTEMPTING') {
      return (
        <div className="w-7 h-7 rounded-full bg-[#22D3EE]/15 border border-[#22D3EE] flex items-center justify-center shrink-0 z-10">
          <Loader2 className="w-3.5 h-3.5 text-[#22D3EE] animate-spin" />
        </div>
      );
    }
    if (attempt.status === 'CAPTURED') {
      return (
        <div className="w-7 h-7 rounded-full bg-emerald-500/20 border border-emerald-400 flex items-center justify-center shrink-0 z-10 shadow-glowEmerald">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
        </div>
      );
    }
    if (attempt.status === 'HARD_DECLINED') {
      return (
        <div className="w-7 h-7 rounded-full bg-rose-500/25 border border-rose-400 flex items-center justify-center shrink-0 z-10">
          <Ban className="w-3.5 h-3.5 text-rose-400" />
        </div>
      );
    }
    return (
      <div className="w-7 h-7 rounded-full bg-amber-500/20 border border-amber-400 flex items-center justify-center shrink-0 z-10">
        <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
      </div>
    );
  };

  return (
    <div className="ctrl-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4 h-full">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
            Failover Timeline & Decision Log
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Idempotent retries (same <code className="text-slate-300">order_id</code>, fresh{' '}
            <code className="text-slate-300">attempt_id</code>) · Max {MAX_TOTAL_ATTEMPTS} tries
          </p>
        </div>
        {session && statusPill(session.status)}
      </div>

      {/* Empty State */}
      {!session && (
        <div className="flex-1 min-h-[240px] rounded-xl bg-[#08121B]/70 border border-dashed border-[#1E3A56] flex flex-col items-center justify-center p-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#22D3EE]/10 border border-[#22D3EE]/30 flex items-center justify-center mb-3 animate-pulse-ring">
            <Sparkles className="w-5 h-5 text-[#22D3EE]" />
          </div>
          <h3 className="text-sm font-semibold text-white mb-1">
            Ready to Orchestrate Checkout
          </h3>
          <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
            Configure ticket size, issuing bank, or toggle{' '}
            <span className="text-rose-300 font-medium">HDFC UPI Down</span> /{' '}
            <span className="text-rose-300 font-medium">PG-A Timeout</span>, then click{' '}
            <span className="text-[#22D3EE] font-semibold">Pay</span> to watch live scoring,
            silent failover, and consent prompts.
          </p>
        </div>
      )}

      {/* Active Session Timeline */}
      {session && (
        <div className="flex flex-col gap-3 flex-1">
          {/* Idempotency Header Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-xl bg-[#08121B] border border-[#1E3A56] font-mono text-[11px]">
            <div className="min-w-0">
              <div className="text-[10px] text-slate-500 flex items-center gap-1">
                <Fingerprint className="w-3 h-3 text-[#22D3EE]" />
                order_id
              </div>
              <div className="text-slate-100 font-semibold truncate">{session.orderId}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Ticket · Bank</div>
              <div className="text-slate-100 font-semibold font-tabular">
                {formatINR(session.amount)} · {session.bank}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Attempts Used</div>
              <div className="text-[#22D3EE] font-semibold font-tabular">
                {session.attempts.length} / {MAX_TOTAL_ATTEMPTS} max
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 flex items-center gap-1">
                <Clock className="w-3 h-3 text-emerald-400" />
                Total Elapsed
              </div>
              <div className="text-emerald-400 font-semibold font-tabular">
                {(session.totalElapsedMs / 1000).toFixed(2)}s
              </div>
            </div>
          </div>

          {/* Step-by-step Attempts */}
          <div className="relative flex flex-col gap-2.5 pl-1">
            {/* Engine Scoring Node */}
            <div className="relative flex items-start gap-3">
              <div className="absolute left-[13px] top-7 bottom-[-14px] w-px bg-[#1E3A56]" />
              <div className="w-7 h-7 rounded-full bg-[#10263C] border border-[#22D3EE]/60 flex items-center justify-center shrink-0 z-10">
                <ShieldCheck className="w-3.5 h-3.5 text-[#22D3EE]" />
              </div>
              <div className="flex-1 rounded-xl bg-[#08121B]/80 border border-[#1E3A56]/80 px-3 py-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-200">
                    Router Evaluation & Hard Filters
                  </span>
                  <span className="font-mono text-[11px] text-[#22D3EE]">
                    {session.routingOverheadMs.toFixed(1)}ms
                  </span>
                </div>
                {session.decisionNotes.length > 0 && (
                  <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                    {session.decisionNotes[0]}
                  </p>
                )}
              </div>
            </div>

            {/* Each Attempt */}
            {session.attempts.map((attempt, idx) => {
              const isLast =
                idx === session.attempts.length - 1 && !session.pendingConsent;

              return (
                <div key={attempt.attemptId} className="relative flex items-start gap-3 animate-slide-in">
                  {!isLast && (
                    <div
                      className={`absolute left-[13px] top-7 bottom-[-14px] w-px ${
                        attempt.status === 'SOFT_DECLINED'
                          ? 'bg-amber-500/50'
                          : 'bg-[#1E3A56]'
                      }`}
                    />
                  )}
                  {renderAttemptIcon(attempt)}
                  <div
                    className={`flex-1 rounded-xl border px-3 py-2.5 transition-colors ${
                      attempt.status === 'CAPTURED'
                        ? 'bg-emerald-500/8 border-emerald-500/40'
                        : attempt.status === 'HARD_DECLINED'
                          ? 'bg-rose-500/10 border-rose-500/45'
                          : attempt.status === 'SOFT_DECLINED'
                            ? 'bg-amber-500/8 border-amber-500/35'
                            : 'bg-[#0D2134] border-[#22D3EE]/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-white">
                        <span>
                          Attempt {attempt.attemptNumber}: {attempt.railLabel} via{' '}
                          <span className="font-mono text-[#22D3EE]">{attempt.pg}</span>
                        </span>
                        {attempt.isRetry && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#22D3EE]/15 text-[#22D3EE] border border-[#22D3EE]/30">
                            {attempt.isCrossRailSwitch ? 'CROSS-RAIL' : 'SILENT FAILOVER'}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[11px] font-tabular text-slate-300">
                        {(attempt.latencyMs / 1000).toFixed(2)}s
                      </span>
                    </div>

                    {/* Idempotency IDs */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 font-mono text-[10px] text-slate-400">
                      <span>
                        attempt_id:{' '}
                        <span className="text-slate-200">{attempt.attemptId}</span>
                      </span>
                      <span>Score {attempt.score.toFixed(1)}</span>
                      <span>
                        Fee {formatINR(attempt.feeInr, attempt.feeInr % 1 === 0 ? 0 : 2)} (
                        {attempt.mdrPct.toFixed(2)}%)
                      </span>
                    </div>

                    {/* Outcome Line */}
                    {attempt.status === 'ATTEMPTING' && (
                      <p className="text-[11px] text-[#22D3EE] mt-1.5 font-medium">
                        Awaiting acquirer / issuer response…
                      </p>
                    )}
                    {attempt.status === 'CAPTURED' && (
                      <p className="text-[11px] text-emerald-300 mt-1.5 font-medium">
                        ✓ Authorized & captured cleanly with zero double-debit risk (idempotent).
                      </p>
                    )}
                    {attempt.status === 'SOFT_DECLINED' && (
                      <p className="text-[11px] text-amber-300 mt-1.5">
                        <span className="font-mono font-bold">{attempt.declineCode}</span> —{' '}
                        {attempt.declineMessage}. Triggering idempotent retry…
                      </p>
                    )}
                    {attempt.status === 'HARD_DECLINED' && (
                      <div className="mt-1.5 text-[11px] text-rose-300 flex items-start gap-1.5">
                        <Ban className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          <span className="font-mono font-bold">{attempt.declineCode}</span> —{' '}
                          {attempt.declineMessage}.{' '}
                          <strong className="text-rose-200">
                            No Retry (Hard Decline Policy).
                          </strong>
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* 1-Tap Cross-Rail Consent Prompt */}
            {session.pendingConsent && (
              <div className="relative flex items-start gap-3 animate-slide-in">
                <div className="w-7 h-7 rounded-full bg-amber-500/20 border border-amber-400 flex items-center justify-center shrink-0 z-10">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-300" />
                </div>
                <div className="flex-1 rounded-xl bg-gradient-to-br from-amber-500/12 to-[#10263C] border border-amber-400/60 p-3.5 shadow-lg">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-amber-200 uppercase tracking-wider font-mono">
                      1-Tap Rail Switching Consent Required
                    </span>
                    <span className="text-[10px] font-mono text-amber-300">
                      {session.pendingConsent.remainingAttempts} try left
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    <span className="text-rose-300 font-medium">
                      {session.pendingConsent.previousRailLabel}
                    </span>{' '}
                    is unavailable ({session.pendingConsent.previousReason}). Complete this{' '}
                    <span className="font-mono font-semibold text-white">
                      {formatINR(session.amount)}
                    </span>{' '}
                    checkout using a different payment rail?
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#08121B]/90 border border-[#1E3A56]">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-slate-400">
                        {session.pendingConsent.previousRailLabel}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#22D3EE]" />
                      <span className="font-semibold text-white">
                        {session.pendingConsent.suggestedCandidate.railLabel} via{' '}
                        <span className="font-mono text-[#22D3EE]">
                          {session.pendingConsent.suggestedCandidate.pg}
                        </span>
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-300 flex items-center gap-2">
                      <span>
                        Score{' '}
                        <strong className="text-[#22D3EE]">
                          {session.pendingConsent.suggestedCandidate.score.toFixed(1)}
                        </strong>
                      </span>
                      <span className="text-slate-600">·</span>
                      <span>
                        MDR{' '}
                        {session.pendingConsent.suggestedCandidate.mdrPct.toFixed(2)}% (
                        {formatINR(
                          session.pendingConsent.suggestedCandidate.feeInr,
                          session.pendingConsent.suggestedCandidate.feeInr % 1 === 0 ? 0 : 2
                        )}
                        )
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={onApproveConsent}
                      className="flex-1 sm:flex-none px-4 py-2 rounded-lg bg-[#22D3EE] hover:bg-[#38E1F8] text-[#06121C] font-semibold text-xs transition-colors"
                    >
                      Approve & Pay via {session.pendingConsent.suggestedCandidate.railLabel}
                    </button>
                    <button
                      type="button"
                      onClick={onDeclineConsent}
                      className="px-3.5 py-2 rounded-lg bg-[#08121B] hover:bg-slate-800 text-slate-300 border border-[#1E3A56] text-xs font-medium transition-colors"
                    >
                      Cancel Payment
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recent Orchestration Log History */}
      {history.length > 0 && (
        <div className="mt-auto pt-2 border-t border-[#1E3A56]/70">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowHistory((s) => !s)}
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-200 transition-colors"
            >
              <History className="w-3.5 h-3.5 text-[#22D3EE]" />
              Recent Checkout Log ({history.length})
              {showHistory ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={onClearHistory}
              className="text-[11px] text-slate-500 hover:text-rose-300 transition-colors"
            >
              Clear
            </button>
          </div>
          {showHistory && (
            <div className="mt-2 max-h-36 overflow-y-auto space-y-1.5 pr-1">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#08121B]/80 border border-[#1E3A56]/60 text-[11px] font-mono"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        item.finalStatus === 'CAPTURED'
                          ? 'bg-emerald-400'
                          : 'bg-rose-400'
                      }`}
                    />
                    <span className="text-slate-300 truncate">{item.orderId}</span>
                    <span className="text-slate-500">·</span>
                    <span className="text-white font-tabular">{formatINR(item.amount)}</span>
                    <span className="hidden sm:inline text-slate-400 truncate">
                      {item.finalRoute}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.savedByFailover && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[9px] font-semibold">
                        SAVED
                      </span>
                    )}
                    <span className="text-slate-400 font-tabular">
                      {(item.totalLatencyMs / 1000).toFixed(2)}s
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
