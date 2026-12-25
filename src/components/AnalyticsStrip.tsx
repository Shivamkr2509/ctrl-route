import {
  Activity,
  BarChart3,
  Clock,
  IndianRupee,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { formatINR } from '../engine/config';
import { BatchSimulationResult } from '../engine/types';

interface AnalyticsStripProps {
  batch: BatchSimulationResult;
  onRunBatch: () => void;
  isSimulating: boolean;
  activeTogglesLabel: string;
}

export function AnalyticsStrip({
  batch,
  onRunBatch,
  isSimulating,
  activeTogglesLabel,
}: AnalyticsStripProps) {
  const { staticMetrics, smartMetrics, srLiftPct, costSavedInr, costSavedPct } = batch;

  const totalStaticRail =
    staticMetrics.railBreakdown.UPI +
    staticMetrics.railBreakdown.RUPAY_CREDIT_UPI +
    staticMetrics.railBreakdown.CARD;
  const totalSmartRail =
    smartMetrics.railBreakdown.UPI +
    smartMetrics.railBreakdown.RUPAY_CREDIT_UPI +
    smartMetrics.railBreakdown.CARD;

  const pct = (val: number, total: number) => (total > 0 ? (val / total) * 100 : 0);

  const latencyOk = smartMetrics.p95LatencyMs < 4500;
  const srTargetMet = srLiftPct >= 4;
  const costTargetMet = costSavedPct >= 15;
  const recoveryTargetMet = smartMetrics.failoverRecoveryRatePct >= 60;

  return (
    <section aria-label="Batch Mode Analytics" className="space-y-4">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#22D3EE]" />
            <h2 className="text-sm sm:text-base font-bold text-white">
              Batch Mode Analytics — Static vs. Smart Routing (1,000 Txns)
            </h2>
            <span className="hidden md:inline-block text-[10px] font-mono px-2 py-0.5 rounded bg-[#10263C] border border-[#1E3A56] text-slate-400">
              {batch.runId}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Synthetic demand across HDFC, SBI, ICICI, Axis & Kotak · Scenario:{' '}
            <span className="text-[#22D3EE]">{activeTogglesLabel}</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* P95 Latency Target Pill */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10263C] border border-[#1E3A56] text-[11px] font-mono">
            <Clock className={`w-3.5 h-3.5 ${latencyOk ? 'text-emerald-400' : 'text-amber-400'}`} />
            <span className="text-slate-400">P95</span>
            <span className={`font-bold font-tabular ${latencyOk ? 'text-emerald-400' : 'text-amber-400'}`}>
              {(smartMetrics.p95LatencyMs / 1000).toFixed(2)}s
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-400">OH</span>
            <span className="text-[#22D3EE] font-tabular">
              {smartMetrics.avgRoutingOverheadMs.toFixed(1)}ms
            </span>
          </div>

          <button
            type="button"
            onClick={onRunBatch}
            disabled={isSimulating}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#10263C] hover:bg-[#14304B] border border-[#22D3EE]/50 text-[#22D3EE] text-xs font-semibold transition-all whitespace-nowrap active:scale-[0.98]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSimulating ? 'animate-spin' : ''}`} />
            {isSimulating ? 'Simulating…' : 'Run 1,000 Txns'}
          </button>
        </div>
      </div>

      {/* 3 Primary KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* KPI 1: SR Lift */}
        <div className="ctrl-card rounded-2xl p-4 sm:p-5 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-[#22D3EE]/5 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              Authorization SR Lift
            </span>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                srTargetMet
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
              }`}
            >
              Target +4–8%
            </span>
          </div>

          <div className="flex items-baseline gap-2.5">
            <span className="text-3xl font-bold font-mono font-tabular text-emerald-400">
              {srLiftPct >= 0 ? `+${srLiftPct.toFixed(1)}` : srLiftPct.toFixed(1)}%
            </span>
            <span className="text-xs text-slate-400 font-tabular">
              ({smartMetrics.successfulTxns - staticMetrics.successfulTxns >= 0 ? '+' : ''}
              {smartMetrics.successfulTxns - staticMetrics.successfulTxns} txns saved)
            </span>
          </div>

          <div className="mt-3 pt-3 border-t border-[#1E3A56]/70 grid grid-cols-2 gap-2 text-xs font-mono">
            <div>
              <div className="text-[10px] text-slate-500">Static (PG-A)</div>
              <div className="text-slate-300 font-semibold font-tabular">
                {staticMetrics.srPct.toFixed(1)}%
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-[#22D3EE]">CTRL Route</div>
              <div className="text-white font-bold font-tabular">
                {smartMetrics.srPct.toFixed(1)}%
              </div>
            </div>
          </div>
        </div>

        {/* KPI 2: Blended MDR Cost Saved */}
        <div className="ctrl-card rounded-2xl p-4 sm:p-5 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-[#22D3EE]/6 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <IndianRupee className="w-3.5 h-3.5 text-[#22D3EE]" />
              Cost Saved / 1,000 Txns
            </span>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                costTargetMet
                  ? 'bg-[#22D3EE]/15 border-[#22D3EE]/40 text-[#22D3EE]'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
              }`}
            >
              Target 15–30%
            </span>
          </div>

          <div className="flex items-baseline gap-2.5">
            <span className="text-3xl font-bold font-mono font-tabular text-[#22D3EE]">
              {formatINR(Math.abs(costSavedInr))}
            </span>
            <span className="text-xs text-emerald-300 font-mono font-semibold font-tabular">
              {costSavedPct >= 0 ? `↓ ${costSavedPct.toFixed(1)}%` : `↑ ${Math.abs(costSavedPct).toFixed(1)}%`}
            </span>
          </div>

          <div className="mt-3 pt-3 border-t border-[#1E3A56]/70 grid grid-cols-2 gap-2 text-xs font-mono">
            <div>
              <div className="text-[10px] text-slate-500">Static MDR ({staticMetrics.blendedMdrPct.toFixed(2)}%)</div>
              <div className="text-slate-300 font-semibold font-tabular">
                {formatINR(staticMetrics.costPer1000SuccessInr)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-[#22D3EE]">Smart MDR ({smartMetrics.blendedMdrPct.toFixed(2)}%)</div>
              <div className="text-white font-bold font-tabular">
                {formatINR(smartMetrics.costPer1000SuccessInr)}
              </div>
            </div>
          </div>
        </div>

        {/* KPI 3: Failover Recoveries */}
        <div className="ctrl-card rounded-2xl p-4 sm:p-5 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Failover Recoveries
            </span>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                recoveryTargetMet
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
              }`}
            >
              Target ≥ 60%
            </span>
          </div>

          <div className="flex items-baseline gap-2.5">
            <span className="text-3xl font-bold font-mono font-tabular text-white">
              {smartMetrics.recoveredByFailover}
            </span>
            <span className="text-xs text-emerald-400 font-mono font-semibold font-tabular">
              {smartMetrics.failoverRecoveryRatePct.toFixed(1)}% recovery rate
            </span>
          </div>

          <div className="mt-3 pt-3 border-t border-[#1E3A56]/70 grid grid-cols-2 gap-2 text-xs font-mono">
            <div>
              <div className="text-[10px] text-slate-500">Soft Primary Failures</div>
              <div className="text-slate-300 font-semibold font-tabular">
                {smartMetrics.primaryFailures}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-rose-400">Hard Declines (No Retry)</div>
              <div className="text-rose-300 font-bold font-tabular">
                {smartMetrics.hardDeclines}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Breakdown Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Ticket Tier SR Comparison */}
        <div className="ctrl-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              SR by Ticket Tier
            </h3>
            <div className="flex items-center gap-2 text-[10px] font-mono">
              <span className="flex items-center gap-1 text-slate-400">
                <span className="w-2 h-2 rounded-sm bg-slate-500" /> Static
              </span>
              <span className="flex items-center gap-1 text-[#22D3EE]">
                <span className="w-2 h-2 rounded-sm bg-[#22D3EE]" /> Smart
              </span>
            </div>
          </div>
          <div className="space-y-3">
            {batch.tierBreakdown.map((t) => (
              <div key={t.tier} className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono">
                  <span className="text-slate-200 font-sans font-medium">
                    {t.label}{' '}
                    <span className="text-slate-500 font-mono">({t.count})</span>
                  </span>
                  <span className="text-slate-400 font-tabular">
                    {t.staticSrPct.toFixed(1)}% →{' '}
                    <strong className="text-[#22D3EE]">{t.smartSrPct.toFixed(1)}%</strong>
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-[#08121B] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-slate-500/80 transition-all duration-500"
                      style={{ width: `${t.staticSrPct}%` }}
                    />
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#08121B] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#22D3EE] transition-all duration-500"
                      style={{ width: `${t.smartSrPct}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Captured Rail Mix Comparison */}
        <div className="ctrl-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Captured Rail Mix
            </h3>
            <div className="flex items-center gap-2 text-[10px] font-mono">
              <span className="flex items-center gap-1 text-emerald-300">
                <span className="w-2 h-2 rounded-sm bg-emerald-400" /> UPI
              </span>
              <span className="flex items-center gap-1 text-violet-300">
                <span className="w-2 h-2 rounded-sm bg-violet-400" /> RuPay Cr
              </span>
              <span className="flex items-center gap-1 text-sky-300">
                <span className="w-2 h-2 rounded-sm bg-sky-400" /> Card
              </span>
            </div>
          </div>

          <div className="space-y-3.5 pt-1">
            {/* Static Mix */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-mono text-slate-400">
                <span className="font-sans text-slate-300">Static (Legacy PG-A)</span>
                <span className="font-tabular">
                  UPI {pct(staticMetrics.railBreakdown.UPI, totalStaticRail).toFixed(0)}% · Card{' '}
                  {pct(staticMetrics.railBreakdown.CARD, totalStaticRail).toFixed(0)}%
                </span>
              </div>
              <div className="h-4 w-full rounded-lg bg-[#08121B] overflow-hidden flex border border-[#1E3A56]">
                <div
                  className="h-full bg-emerald-500/80 transition-all duration-500"
                  style={{ width: `${pct(staticMetrics.railBreakdown.UPI, totalStaticRail)}%` }}
                />
                <div
                  className="h-full bg-violet-500/80 transition-all duration-500"
                  style={{
                    width: `${pct(staticMetrics.railBreakdown.RUPAY_CREDIT_UPI, totalStaticRail)}%`,
                  }}
                />
                <div
                  className="h-full bg-sky-500/80 transition-all duration-500"
                  style={{ width: `${pct(staticMetrics.railBreakdown.CARD, totalStaticRail)}%` }}
                />
              </div>
            </div>

            {/* Smart Mix */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-mono text-slate-400">
                <span className="font-sans text-[#22D3EE] font-semibold">CTRL Route</span>
                <span className="font-tabular">
                  UPI {pct(smartMetrics.railBreakdown.UPI, totalSmartRail).toFixed(0)}% · Card{' '}
                  {pct(smartMetrics.railBreakdown.CARD, totalSmartRail).toFixed(0)}%
                </span>
              </div>
              <div className="h-4 w-full rounded-lg bg-[#08121B] overflow-hidden flex border border-[#22D3EE]/35">
                <div
                  className="h-full bg-emerald-400 transition-all duration-500"
                  style={{ width: `${pct(smartMetrics.railBreakdown.UPI, totalSmartRail)}%` }}
                />
                <div
                  className="h-full bg-violet-400 transition-all duration-500"
                  style={{
                    width: `${pct(smartMetrics.railBreakdown.RUPAY_CREDIT_UPI, totalSmartRail)}%`,
                  }}
                />
                <div
                  className="h-full bg-sky-400 transition-all duration-500"
                  style={{ width: `${pct(smartMetrics.railBreakdown.CARD, totalSmartRail)}%` }}
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-500 leading-snug pt-0.5">
              CTRL Route routes cost-efficient UPI first when healthy and reserves higher-MDR Card /
              RuPay Credit rails for failovers & &gt;₹1L checkouts.
            </p>
          </div>
        </div>

        {/* Soft vs Hard Decline Telemetry */}
        <div className="ctrl-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#22D3EE]" />
              Decline Taxonomy (Smart Run)
            </h3>
            <span className="text-[10px] font-mono text-slate-500">Soft → Retry | Hard → Abort</span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[11px] font-mono">
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-amber-300 font-semibold">
                Soft Declines (Retried)
              </div>
              {Object.entries(batch.softDeclineBreakdown).map(([code, count]) => (
                <div
                  key={code}
                  className="flex items-center justify-between px-2 py-1 rounded bg-[#08121B] border border-amber-500/20"
                >
                  <span className="text-slate-300 text-[10px]">{code}</span>
                  <span className="text-amber-300 font-bold font-tabular">{count}</span>
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-rose-300 font-semibold">
                Hard Declines (Aborted)
              </div>
              {Object.entries(batch.hardDeclineBreakdown).map(([code, count]) => (
                <div
                  key={code}
                  className="flex items-center justify-between px-2 py-1 rounded bg-[#08121B] border border-rose-500/20"
                >
                  <span className="text-slate-300 text-[10px] truncate mr-1">
                    {code.replace('INSUFFICIENT_FUNDS', 'INSUFF_FUNDS')}
                  </span>
                  <span className="text-rose-300 font-bold font-tabular">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
