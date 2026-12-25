import {
  AlertTriangle,
  Building2,
  Clock,
  CreditCard,
  IndianRupee,
  Play,
  SlidersHorizontal,
  WifiOff,
  Zap,
} from 'lucide-react';
import { BANK_LIST, formatINR, TICKET_PRESETS } from '../engine/config';
import { BankId, DowntimeToggles, SimulationMode } from '../engine/types';

interface ControlBarProps {
  amount: number;
  onAmountChange: (amount: number) => void;
  bank: BankId;
  onBankChange: (bank: BankId) => void;
  toggles: DowntimeToggles;
  onToggleDowntime: (key: keyof DowntimeToggles) => void;
  simulationMode: SimulationMode;
  onSimulationModeChange: (mode: SimulationMode) => void;
  merchantAcceptsCreditOnUpi: boolean;
  onToggleCreditOnUpi: () => void;
  onPay: () => void;
  isProcessing: boolean;
  primaryRouteLabel: string | null;
}

export function ControlBar({
  amount,
  onAmountChange,
  bank,
  onBankChange,
  toggles,
  onToggleDowntime,
  simulationMode,
  onSimulationModeChange,
  merchantAcceptsCreditOnUpi,
  onToggleCreditOnUpi,
  onPay,
  isProcessing,
  primaryRouteLabel,
}: ControlBarProps) {
  const toggleItems: {
    key: keyof DowntimeToggles;
    label: string;
    desc: string;
    icon: typeof WifiOff;
  }[] = [
    {
      key: 'hdfcUpiDown',
      label: 'HDFC UPI Down',
      desc: 'Circuit-breaks HDFC UPI routes',
      icon: WifiOff,
    },
    {
      key: 'pgATimeout',
      label: 'PG-A Timeout',
      desc: 'Forces failover off PG-A',
      icon: AlertTriangle,
    },
    {
      key: 'pgBHighLatency',
      label: 'PG-B High Latency',
      desc: '+2,850ms P95 latency spike',
      icon: Clock,
    },
  ];

  return (
    <section
      aria-label="Checkout Simulator Controls"
      className="ctrl-card rounded-2xl p-4 sm:p-5 shadow-lg"
    >
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5">
        {/* Left: Ticket Size + Issuing Bank + Sim Mode */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 flex-1">
          {/* Ticket Size */}
          <div className="space-y-1.5">
            <label
              htmlFor="ticket-size"
              className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              <span className="flex items-center gap-1.5">
                <IndianRupee className="w-3.5 h-3.5 text-[#22D3EE]" />
                Ticket Size
              </span>
              <span className="font-mono text-[#22D3EE] normal-case tracking-normal">
                {amount <= 2000 ? 'Small' : amount <= 10000 ? 'Medium' : 'High'} Tier
              </span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#22D3EE] font-mono font-semibold text-sm">
                ₹
              </span>
              <input
                id="ticket-size"
                type="number"
                min={1}
                max={500000}
                step={10}
                value={amount === 0 ? '' : amount}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onAmountChange(Number.isFinite(val) ? Math.max(0, Math.min(500000, val)) : 0);
                }}
                className="w-full h-11 pl-8 pr-3 rounded-xl bg-[#08121B] border border-[#1E3A56] focus:border-[#22D3EE] focus:ring-1 focus:ring-[#22D3EE]/50 outline-none text-white font-mono text-base font-semibold font-tabular transition-colors"
                placeholder="5000"
              />
            </div>
            {/* Quick presets */}
            <div className="flex flex-wrap gap-1 pt-0.5">
              {TICKET_PRESETS.map((preset) => {
                const active = amount === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    title={preset.hint}
                    onClick={() => onAmountChange(preset.value)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-mono transition-all border ${
                      active
                        ? 'bg-[#22D3EE]/20 border-[#22D3EE]/60 text-[#22D3EE] font-semibold'
                        : 'bg-[#08121B]/80 border-[#1E3A56] text-slate-400 hover:text-slate-200 hover:border-slate-500'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Issuing Bank */}
          <div className="space-y-1.5">
            <label
              htmlFor="issuing-bank"
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              <Building2 className="w-3.5 h-3.5 text-[#22D3EE]" />
              Issuing Bank
            </label>
            <select
              id="issuing-bank"
              value={bank}
              onChange={(e) => onBankChange(e.target.value as BankId)}
              className="w-full h-11 px-3 rounded-xl bg-[#08121B] border border-[#1E3A56] focus:border-[#22D3EE] focus:ring-1 focus:ring-[#22D3EE]/50 outline-none text-white text-sm font-medium transition-colors cursor-pointer"
            >
              {BANK_LIST.map((b) => (
                <option key={b.id} value={b.id} className="bg-[#0C1D2E] text-white">
                  {b.label} ({b.shortCode})
                </option>
              ))}
            </select>
            {/* Mobile-friendly MCC toggle */}
            <button
              type="button"
              onClick={onToggleCreditOnUpi}
              className={`md:hidden flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                merchantAcceptsCreditOnUpi
                  ? 'bg-[#22D3EE]/15 border-[#22D3EE]/50 text-[#22D3EE]'
                  : 'bg-[#08121B] border-[#1E3A56] text-slate-400'
              }`}
            >
              <CreditCard className="w-3 h-3" />
              RuPay Credit MCC: {merchantAcceptsCreditOnUpi ? 'ON' : 'OFF'}
            </button>
            <p className="hidden md:block text-[11px] text-slate-500 pt-0.5 truncate">
              {bank === 'HDFC'
                ? 'Worked example profile: UPI PG-A (93.7) · Card PG-B (73.8)'
                : `Bank-specific rolling 5-min SR & P95 latency active`}
            </p>
          </div>

          {/* Outcome / Edge-Case Simulation Mode */}
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
            <label
              htmlFor="sim-mode"
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#22D3EE]" />
              Checkout Outcome Mode
            </label>
            <select
              id="sim-mode"
              value={simulationMode}
              onChange={(e) => onSimulationModeChange(e.target.value as SimulationMode)}
              className="w-full h-11 px-3 rounded-xl bg-[#08121B] border border-[#1E3A56] focus:border-[#22D3EE] focus:ring-1 focus:ring-[#22D3EE]/50 outline-none text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <option value="AUTO" className="bg-[#0C1D2E]">
                Live Realistic (Probabilistic SR)
              </option>
              <option value="SOFT_FAILOVER" className="bg-[#0C1D2E]">
                Force Soft Decline → Silent Failover
              </option>
              <option value="BANK_DOWN_RAIL_SWITCH" className="bg-[#0C1D2E]">
                Force Rail Down → 1-Tap Consent Switch
              </option>
              <option value="HARD_INSUFFICIENT_FUNDS" className="bg-[#0C1D2E]">
                Hard Decline: Insufficient Funds (No Retry)
              </option>
              <option value="HARD_WRONG_PIN" className="bg-[#0C1D2E]">
                Hard Decline: Wrong PIN (No Retry)
              </option>
              <option value="HARD_EXPIRED_CARD" className="bg-[#0C1D2E]">
                Hard Decline: Expired Card (No Retry)
              </option>
            </select>
            <p className="text-[11px] text-slate-500 pt-0.5 truncate">
              Test idempotent retries, consent prompts & hard declines
            </p>
          </div>
        </div>

        {/* Right: 3 Red/Cyan Downtime Toggles + Pay CTA */}
        <div className="flex flex-col sm:flex-row xl:items-end gap-3.5 shrink-0">
          <div className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Zap className="w-3.5 h-3.5 text-rose-400" />
              Simulated Downtime Toggles
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {toggleItems.map((item) => {
                const isOn = toggles[item.key];
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={isOn}
                    title={item.desc}
                    onClick={() => onToggleDowntime(item.key)}
                    className={`h-11 px-3 rounded-xl border flex items-center justify-between gap-2.5 text-xs font-medium transition-all ${
                      isOn
                        ? 'bg-rose-500/15 border-rose-500/70 text-rose-200 shadow-glowRose'
                        : 'bg-[#08121B] border-[#1E3A56] text-slate-300 hover:border-[#22D3EE]/50'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 whitespace-nowrap">
                      <Icon
                        className={`w-3.5 h-3.5 ${isOn ? 'text-rose-400' : 'text-[#22D3EE]'}`}
                      />
                      {item.label}
                    </span>
                    <span
                      className={`w-7 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                        isOn ? 'bg-rose-500 justify-end' : 'bg-[#1E3A56] justify-start'
                      }`}
                    >
                      <span
                        className={`w-3 h-3 rounded-full shadow-sm transition-colors ${
                          isOn ? 'bg-white' : 'bg-[#22D3EE]'
                        }`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Pay Button */}
          <button
            type="button"
            onClick={onPay}
            disabled={isProcessing || amount <= 0}
            className={`h-11 px-6 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 ${
              isProcessing || amount <= 0
                ? 'bg-[#22D3EE]/30 text-slate-900 cursor-not-allowed'
                : 'bg-[#22D3EE] hover:bg-[#38E1F8] text-[#06121C] shadow-glowCyan active:scale-[0.98]'
            }`}
            title={
              primaryRouteLabel
                ? `Primary route: ${primaryRouteLabel}`
                : 'No eligible route available'
            }
          >
            <Play className="w-4 h-4 fill-current" />
            <span>
              {isProcessing ? 'Routing…' : `Pay ${formatINR(amount || 0)}`}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
