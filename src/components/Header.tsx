import {
  Activity,
  GitBranch,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Terminal,
} from 'lucide-react';
import { ViewMode } from '../engine/types';

interface HeaderProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  activeCircuitBreakersCount: number;
  onResetCircuitBreakers: () => void;
  routingOverheadMs: number;
  hasActiveOverrides: boolean;
}

export function Header({
  viewMode,
  onViewModeChange,
  activeCircuitBreakersCount,
  onResetCircuitBreakers,
  routingOverheadMs,
  hasActiveOverrides,
}: HeaderProps) {
  return (
    <header className="border-b border-[#1E3A56]/80 bg-[#08121B]/92 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand: CTRL Route */}
        <button
          type="button"
          onClick={() => onViewModeChange('CHECKOUT')}
          className="flex items-center gap-2.5 min-w-0 text-left group shrink-0"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#22D3EE]/25 to-[#10263C] border border-[#22D3EE]/45 flex items-center justify-center shadow-glowCyan group-hover:border-[#22D3EE] transition-colors">
            <GitBranch className="w-4 h-4 text-[#22D3EE]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-white">
                CTRL Route
              </span>
              <span className="hidden lg:inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold bg-[#22D3EE]/10 text-[#22D3EE] border border-[#22D3EE]/25 uppercase tracking-wider">
                <Activity className="w-2.5 h-2.5" />
                Live Sim
              </span>
            </div>
            <p className="hidden sm:block text-[11px] text-slate-400 leading-none mt-0.5">
              Payment Orchestration Platform
            </p>
          </div>
        </button>

        {/* Center Segmented Mode Switcher */}
        <nav
          aria-label="View Switcher"
          className="flex items-center p-1 rounded-xl bg-[#0C1D2E] border border-[#1E3A56] shadow-inner"
        >
          <button
            type="button"
            onClick={() => onViewModeChange('CHECKOUT')}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
              viewMode === 'CHECKOUT'
                ? 'bg-[#22D3EE] text-[#06121C] shadow-glowCyan'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Checkout View</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('BACKEND')}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap relative ${
              viewMode === 'BACKEND'
                ? 'bg-[#22D3EE] text-[#06121C] shadow-glowCyan'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Backend View</span>
            {hasActiveOverrides && viewMode !== 'BACKEND' && (
              <span
                className="w-1.5 h-1.5 rounded-full bg-rose-400 absolute top-1 right-1"
                title="Manual overrides active"
              />
            )}
          </button>
        </nav>

        {/* Right Telemetry Indicators */}
        <div className="flex items-center gap-2 shrink-0">
          {activeCircuitBreakersCount > 0 && (
            <button
              type="button"
              onClick={onResetCircuitBreakers}
              title="Reset temporary circuit breakers opened by live declines"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-rose-500/15 border border-rose-500/40 text-rose-300 hover:bg-rose-500/25 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Reset CB</span>
              <span className="font-mono text-[10px] bg-rose-500/30 px-1.5 rounded">
                {activeCircuitBreakersCount}
              </span>
            </button>
          )}

          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#10263C] border border-[#1E3A56] text-[11px] font-mono">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-slate-400 hidden lg:inline">Engine</span>
            <span className="text-emerald-400 font-semibold font-tabular">
              {routingOverheadMs.toFixed(1)}ms
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
