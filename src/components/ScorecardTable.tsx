import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Filter,
  Lock,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { formatINR, L_MAX, MDR_MAX, RAIL_SHORT_LABELS } from '../engine/config';
import { CandidateScore, RoutingEvaluation } from '../engine/types';

interface ScorecardTableProps {
  evaluation: RoutingEvaluation;
  activeHighlightId?: string | null;
}

export function ScorecardTable({ evaluation, activeHighlightId }: ScorecardTableProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { weights, candidates, primary, routingOverheadMs } = evaluation;

  const inspectedCandidate: CandidateScore | null =
    candidates.find((c) => c.id === selectedId) ?? primary ?? candidates[0] ?? null;

  const roleBadge = (c: CandidateScore) => {
    switch (c.role) {
      case 'PRIMARY':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#22D3EE]/15 text-[#22D3EE] border border-[#22D3EE]/45">
            <Sparkles className="w-2.5 h-2.5" />
            PRIMARY
          </span>
        );
      case 'BACKUP':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/12 text-emerald-300 border border-emerald-500/35">
            <CheckCircle2 className="w-2.5 h-2.5" />
            BACKUP
          </span>
        );
      case 'ELIGIBLE':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-slate-700/40 text-slate-300 border border-slate-600/50">
            ELIGIBLE
          </span>
        );
      case 'UNAVAILABLE':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500/15 text-rose-300 border border-rose-500/45">
            <ShieldAlert className="w-2.5 h-2.5" />
            {c.cooldownRemainingSec ? `CB ${c.cooldownRemainingSec}s` : 'UNAVAILABLE'}
          </span>
        );
      case 'FILTERED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-amber-500/12 text-amber-300 border border-amber-500/35">
            <Lock className="w-2.5 h-2.5" />
            FILTERED
          </span>
        );
    }
  };

  return (
    <div className="ctrl-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4 h-full">
      {/* Header + Active Weight Tier */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm sm:text-base font-bold text-white">
              Live Candidate Scorecard
            </h2>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[#08121B] border border-[#1E3A56] text-slate-300">
              {evaluation.eligibleCandidates.length}/{candidates.length} Eligible
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Hard filters applied first, then scored 0–100 using{' '}
            <span className="text-[#22D3EE] font-medium">{weights.label}</span> weights (
            {weights.rangeLabel}). Click any row to inspect math.
          </p>
        </div>

        {/* Active Weight Pills */}
        <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px]">
          <div className="px-2.5 py-1 rounded-lg bg-[#08121B] border border-[#1E3A56]">
            <span className="text-slate-400">w</span>
            <sub className="text-slate-400">s</sub>
            <span className="text-emerald-400 font-bold ml-1">{weights.ws.toFixed(2)}</span>
          </div>
          <div className="px-2.5 py-1 rounded-lg bg-[#08121B] border border-[#1E3A56]">
            <span className="text-slate-400">w</span>
            <sub className="text-slate-400">c</sub>
            <span className="text-[#22D3EE] font-bold ml-1">{weights.wc.toFixed(2)}</span>
          </div>
          <div className="px-2.5 py-1 rounded-lg bg-[#08121B] border border-[#1E3A56]">
            <span className="text-slate-400">w</span>
            <sub className="text-slate-400">l</sub>
            <span className="text-amber-400 font-bold ml-1">{weights.wl.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Responsive Table */}
      <div className="overflow-x-auto -mx-4 sm:-mx-5 px-4 sm:px-5">
        <table className="w-full min-w-[600px] text-left border-separate border-spacing-y-1.5">
          <thead>
            <tr className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
              <th className="px-3 pb-1">Candidate (Rail · PG)</th>
              <th className="px-2 pb-1">Status</th>
              <th className="px-2 pb-1 text-right">SR (5m)</th>
              <th className="px-2 pb-1 text-right">MDR (Fee)</th>
              <th className="px-2 pb-1 text-right">P95 Lat</th>
              <th className="px-3 pb-1 text-right w-40">Score (0–100)</th>
            </tr>
          </thead>
          <tbody>
            {candidates.map((c) => {
              const isSelected = inspectedCandidate?.id === c.id;
              const isActiveRoute = activeHighlightId === c.id;
              const dimmed = !c.eligible;

              return (
                <tr
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={`group cursor-pointer transition-all rounded-xl ${
                    isActiveRoute
                      ? 'bg-[#22D3EE]/18 ring-1 ring-[#22D3EE]'
                      : isSelected
                        ? 'bg-[#14304B] ring-1 ring-[#22D3EE]/50'
                        : c.role === 'PRIMARY'
                          ? 'bg-[#0F2C44] hover:bg-[#14344F]'
                          : 'bg-[#08121B]/75 hover:bg-[#0D2134]'
                  }`}
                >
                  {/* Candidate Rail + PG */}
                  <td className="px-3 py-2.5 rounded-l-xl border-y border-l border-[#1E3A56]/70">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-6 h-6 rounded-md flex items-center justify-center font-mono text-[10px] font-bold shrink-0 ${
                          c.rail === 'UPI'
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : c.rail === 'RUPAY_CREDIT_UPI'
                              ? 'bg-violet-500/15 text-violet-300 border border-violet-500/30'
                              : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                        }`}
                      >
                        {c.rail === 'UPI' ? 'U' : c.rail === 'RUPAY_CREDIT_UPI' ? 'R' : 'C'}
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`text-xs font-semibold flex items-center gap-1.5 ${
                            dimmed ? 'text-slate-400' : 'text-slate-100'
                          }`}
                        >
                          <span>{RAIL_SHORT_LABELS[c.rail]}</span>
                          <span className="text-slate-500">via</span>
                          <span className="font-mono text-[#22D3EE]/90">{c.pg}</span>
                        </div>
                        {c.filterReasonText && (
                          <div
                            className={`text-[10px] flex items-center gap-1 mt-0.5 truncate max-w-[230px] ${
                              c.role === 'UNAVAILABLE' ? 'text-rose-400/90' : 'text-amber-400/90'
                            }`}
                            title={c.filterReasonText}
                          >
                            <Filter className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{c.filterReasonText}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Status Badge */}
                  <td className="px-2 py-2.5 border-y border-[#1E3A56]/70 whitespace-nowrap">
                    {roleBadge(c)}
                  </td>

                  {/* SR */}
                  <td className="px-2 py-2.5 border-y border-[#1E3A56]/70 text-right font-mono text-xs font-tabular">
                    <span
                      className={
                        c.sr < 0.7
                          ? 'text-rose-400 font-semibold'
                          : c.sr >= 0.94
                            ? 'text-emerald-400 font-semibold'
                            : 'text-slate-200'
                      }
                    >
                      {(c.sr * 100).toFixed(1)}%
                    </span>
                  </td>

                  {/* MDR */}
                  <td className="px-2 py-2.5 border-y border-[#1E3A56]/70 text-right font-mono text-xs font-tabular">
                    <div className={c.mdrPct === 0 ? 'text-emerald-400 font-semibold' : 'text-slate-200'}>
                      {c.mdrPct.toFixed(2)}%
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {formatINR(c.feeInr, c.feeInr % 1 === 0 ? 0 : 2)}
                    </div>
                  </td>

                  {/* P95 Latency */}
                  <td className="px-2 py-2.5 border-y border-[#1E3A56]/70 text-right font-mono text-xs font-tabular">
                    <span
                      className={`inline-flex items-center gap-1 justify-end ${
                        c.latencyMs >= 3500
                          ? 'text-rose-400 font-semibold'
                          : c.isHighLatencyWarning || c.latencyMs >= 2100
                            ? 'text-amber-400 font-medium'
                            : 'text-slate-200'
                      }`}
                    >
                      {c.isHighLatencyWarning && <AlertCircle className="w-3 h-3" />}
                      {c.latencyMs}ms
                    </span>
                  </td>

                  {/* Score + Bar */}
                  <td className="px-3 py-2.5 rounded-r-xl border-y border-r border-[#1E3A56]/70 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <div className="w-16 h-1.5 rounded-full bg-[#08121B] overflow-hidden border border-[#1E3A56]/70">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            !c.eligible
                              ? c.role === 'UNAVAILABLE'
                                ? 'bg-rose-500/50'
                                : 'bg-amber-500/40'
                              : c.role === 'PRIMARY'
                                ? 'bg-[#22D3EE]'
                                : 'bg-emerald-400/80'
                          }`}
                          style={{ width: `${c.score}%` }}
                        />
                      </div>
                      <span
                        className={`font-mono text-sm font-bold font-tabular w-11 text-right ${
                          !c.eligible
                            ? 'text-slate-500 line-through decoration-slate-600'
                            : c.role === 'PRIMARY'
                              ? 'text-[#22D3EE]'
                              : 'text-white'
                        }`}
                      >
                        {c.score.toFixed(1)}
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Live Formula Math Breakdown Strip */}
      {inspectedCandidate && (
        <div className="rounded-xl bg-[#08121B] border border-[#1E3A56] p-3 sm:p-3.5 mt-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 text-xs">
              <Cpu className="w-3.5 h-3.5 text-[#22D3EE]" />
              <span className="font-semibold text-slate-200">
                Formula Audit: {inspectedCandidate.railLabel} via {inspectedCandidate.pg}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#10263C] text-slate-400 border border-[#1E3A56]">
                MDR_max = {MDR_MAX}% · L_max = {L_MAX}ms
              </span>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Routing overhead:{' '}
              <span className="text-emerald-400 font-semibold">{routingOverheadMs.toFixed(1)}ms</span>{' '}
              (&lt;50ms target)
            </span>
          </div>

          <div className="font-mono text-[11px] sm:text-xs flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-300 font-tabular">
            <span className="text-slate-400">Score =</span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
              {weights.ws.toFixed(2)}×{inspectedCandidate.sr.toFixed(2)} ={' '}
              {inspectedCandidate.srComponent.toFixed(3)}
            </span>
            <span className="text-slate-500">+</span>
            <span className="px-1.5 py-0.5 rounded bg-[#22D3EE]/10 text-[#22D3EE] border border-[#22D3EE]/25">
              {weights.wc.toFixed(2)}×(1 − {inspectedCandidate.mdrPct.toFixed(2)}/{MDR_MAX}) ={' '}
              {inspectedCandidate.costComponent.toFixed(3)}
            </span>
            <span className="text-slate-500">+</span>
            <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/25">
              {weights.wl.toFixed(2)}×(1 − {inspectedCandidate.latencyMs}/{L_MAX}) ={' '}
              {inspectedCandidate.latencyComponent.toFixed(3)}
            </span>
            <span className="text-slate-500">→</span>
            <span className="text-white font-bold text-sm">
              {inspectedCandidate.score.toFixed(1)}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5">{weights.rationale}</p>
        </div>
      )}
    </div>
  );
}
