import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Radio,
  Shuffle,
  Timer,
} from 'lucide-react';
import { CIRCUIT_BREAKER_SR_THRESHOLD, GATEWAYS, RAIL_SHORT_LABELS, RAILS } from '../engine/config';
import { LiveNetworkMap } from '../engine/types';

interface LiveNetworkWeatherProps {
  liveNetwork: LiveNetworkMap;
  onShuffle: () => void;
  autoDrift: boolean;
  onToggleAutoDrift: () => void;
  driftCountdownSec: number;
  lastUpdatedLabel: string;
}

export function LiveNetworkWeather({
  liveNetwork,
  onShuffle,
  autoDrift,
  onToggleAutoDrift,
  driftCountdownSec,
  lastUpdatedLabel,
}: LiveNetworkWeatherProps) {
  const entries = Object.values(liveNetwork);
  const degradedCount = entries.filter((e) => e.sr < CIRCUIT_BREAKER_SR_THRESHOLD).length;
  const avgSr =
    entries.length > 0
      ? (entries.reduce((acc, e) => acc + e.sr, 0) / entries.length) * 100
      : 0;

  return (
    <section
      aria-label="Live Network Weather"
      className="ctrl-card rounded-2xl p-4 sm:p-5 space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#22D3EE]/12 border border-[#22D3EE]/35 flex items-center justify-center shrink-0">
            <Radio className={`w-4 h-4 text-[#22D3EE] ${autoDrift ? 'animate-pulse' : ''}`} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-white">
                Live Network Weather
              </h2>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#08121B] border border-[#1E3A56] text-slate-300 font-tabular">
                Avg SR {avgSr.toFixed(1)}%
              </span>
              {degradedCount > 0 ? (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/40 text-rose-300 font-semibold">
                  {degradedCount} Circuit-Broken (&lt;70%)
                </span>
              ) : (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/35 text-emerald-300">
                  All Routes Healthy
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Real-time simulated SR (62%–99%) & P95 latency fed directly into{' '}
              <code className="text-[#22D3EE]">router.ts</code> · Updated {lastUpdatedLabel}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onShuffle}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#22D3EE]/12 hover:bg-[#22D3EE]/22 border border-[#22D3EE]/50 text-[#22D3EE] text-xs font-semibold transition-all active:scale-[0.98]"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Simulate Market Conditions</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={autoDrift}
            onClick={onToggleAutoDrift}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-all ${
              autoDrift
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                : 'bg-[#08121B] border-[#1E3A56] text-slate-300 hover:border-slate-500'
            }`}
          >
            <Timer className={`w-3.5 h-3.5 ${autoDrift ? 'text-emerald-400' : 'text-slate-400'}`} />
            <span>Auto-drift every 8s</span>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/30 font-tabular">
              {autoDrift ? `${driftCountdownSec}s` : 'OFF'}
            </span>
          </button>
        </div>
      </div>

      {/* 3x3 Live Route Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {RAILS.map((rail) => (
          <div
            key={rail}
            className="rounded-xl bg-[#08121B]/85 border border-[#1E3A56]/80 p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Activity
                  className={`w-3 h-3 ${
                    rail === 'UPI'
                      ? 'text-emerald-400'
                      : rail === 'RUPAY_CREDIT_UPI'
                        ? 'text-violet-400'
                        : 'text-sky-400'
                  }`}
                />
                {RAIL_SHORT_LABELS[rail]}
              </span>
              <span className="text-[10px] font-mono text-slate-500">PG-A / B / C</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {GATEWAYS.map((pg) => {
                const key = `${rail}::${pg}`;
                const snap = liveNetwork[key];
                if (!snap) return null;
                const srPct = snap.sr * 100;
                const isCB = snap.sr < CIRCUIT_BREAKER_SR_THRESHOLD;
                const isWarn = !isCB && (snap.sr < 0.85 || snap.latencyMs >= 2600);

                return (
                  <div
                    key={key}
                    className={`rounded-lg px-2 py-2 border transition-all ${
                      isCB
                        ? 'bg-rose-500/12 border-rose-500/50'
                        : isWarn
                          ? 'bg-amber-500/10 border-amber-500/40'
                          : 'bg-[#10263C]/70 border-[#1E3A56]/70'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-slate-300 font-semibold">{pg}</span>
                      {snap.deltaSr > 0.005 ? (
                        <ArrowUpRight className="w-3 h-3 text-emerald-400" />
                      ) : snap.deltaSr < -0.005 ? (
                        <ArrowDownRight className="w-3 h-3 text-rose-400" />
                      ) : null}
                    </div>
                    <div
                      className={`text-sm font-bold font-mono font-tabular mt-0.5 ${
                        isCB
                          ? 'text-rose-400'
                          : isWarn
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                      }`}
                    >
                      {srPct.toFixed(0)}%
                    </div>
                    <div className="text-[10px] font-mono font-tabular text-slate-400">
                      {snap.latencyMs}ms
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
