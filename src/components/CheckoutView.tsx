import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  Loader2,
  Lock,
  Radio,
  ShieldCheck,
  Shuffle,
  Smartphone,
  Sparkles,
  Store,
  XCircle,
} from 'lucide-react';
import {
  BANK_LIST,
  CART_PRESETS,
  CIRCUIT_BREAKER_SR_THRESHOLD,
  formatINR,
  MAX_UPI_TICKET_INR,
  MIN_CARD_TICKET_INR,
  RAIL_SHORT_LABELS,
} from '../engine/config';
import {
  BankId,
  CheckoutSession,
  LiveNetworkMap,
  PaymentMethodChoice,
  RoutingEvaluation,
} from '../engine/types';

interface CheckoutViewProps {
  amount: number;
  onAmountChange: (amount: number) => void;
  bank: BankId;
  onBankChange: (bank: BankId) => void;
  selectedMethod: PaymentMethodChoice;
  onSelectMethod: (method: PaymentMethodChoice) => void;
  merchantAcceptsCreditOnUpi: boolean;
  evaluation: RoutingEvaluation;
  liveNetwork: LiveNetworkMap;
  onShuffleNetwork: () => void;
  previewOrderId: string;
  session: CheckoutSession | null;
  onPay: () => void;
  onApproveConsent: () => void;
  onDeclineConsent: () => void;
  onResetCheckout: () => void;
  onInspectBackendTrace: () => void;
}

export function CheckoutView({
  amount,
  onAmountChange,
  bank,
  onBankChange,
  selectedMethod,
  onSelectMethod,
  merchantAcceptsCreditOnUpi,
  evaluation,
  liveNetwork,
  onShuffleNetwork,
  previewOrderId,
  session,
  onPay,
  onApproveConsent,
  onDeclineConsent,
  onResetCheckout,
  onInspectBackendTrace,
}: CheckoutViewProps) {
  const bankLabel = BANK_LIST.find((b) => b.id === bank)?.label ?? bank;
  const activeOrderId = session?.orderId ?? previewOrderId;

  // Summarize live network pulse for customer view (subtle, reassuring)
  const netEntries = Object.values(liveNetwork);
  const degradedCount = netEntries.filter((e) => e.sr < CIRCUIT_BREAKER_SR_THRESHOLD).length;

  const getRailHealth = (rail: 'UPI' | 'RUPAY_CREDIT_UPI' | 'CARD') => {
    const candidates = evaluation.candidates.filter((c) => c.rail === rail);
    const eligible = candidates.filter((c) => c.eligible);
    if (eligible.length === 0) return { ok: false, bestSr: 0, label: 'Unavailable' };
    const bestSr = Math.max(...eligible.map((c) => c.sr));
    if (bestSr >= 0.9) return { ok: true, bestSr, label: 'Fast' };
    if (bestSr >= 0.78) return { ok: true, bestSr, label: 'Normal' };
    return { ok: true, bestSr, label: 'Slow' };
  };

  const upiHealth = getRailHealth('UPI');
  const rupayHealth = getRailHealth('RUPAY_CREDIT_UPI');
  const cardHealth = getRailHealth('CARD');

  const cardBlockedMin = amount < MIN_CARD_TICKET_INR;
  const upiBlockedMax = amount > MAX_UPI_TICKET_INR;

  // Derive processing stepper progress (1, 2, or 3)
  const attemptsCount = session?.attempts.length ?? 0;
  const hasRetried = attemptsCount > 1;
  const stepperIndex =
    session?.status === 'PROCESSING'
      ? attemptsCount === 0
        ? 0
        : session.attempts[attemptsCount - 1]?.status === 'ATTEMPTING'
          ? 1
          : 2
      : 2;

  const isTerminal =
    session?.status === 'CAPTURED' ||
    session?.status === 'FAILED_HARD' ||
    session?.status === 'FAILED_EXHAUSTED' ||
    session?.status === 'CANCELLED';

  const formatCustomerInstrument = (rail: string) => {
    if (rail === 'CARD') return 'Card ending ••4242';
    if (rail === 'RUPAY_CREDIT_UPI') return 'RuPay Credit UPI ••8819';
    return `UPI (${bank.toLowerCase()}@okctrl)`;
  };

  const selectedPreset = CART_PRESETS.find((p) => p.price === amount);

  const methodCards: {
    id: PaymentMethodChoice;
    title: string;
    subtitle: string;
    icon: typeof Sparkles;
    disabled?: boolean;
    disabledNote?: string;
    badge?: string;
    healthDot?: 'green' | 'amber' | 'rose';
  }[] = [
    {
      id: 'AUTO',
      title: 'Auto · Smart Recommended',
      subtitle: evaluation.primary
        ? `Best live route: ${RAIL_SHORT_LABELS[evaluation.primary.rail]} (${(evaluation.primary.sr * 100).toFixed(0)}% success)`
        : 'No healthy route available',
      icon: Sparkles,
      badge: 'FASTEST',
      healthDot: evaluation.primary
        ? evaluation.primary.sr >= 0.9
          ? 'green'
          : 'amber'
        : 'rose',
    },
    {
      id: 'UPI',
      title: 'UPI',
      subtitle: 'GPay, PhonePe, Paytm or any BHIM app',
      icon: Smartphone,
      disabled: upiBlockedMax || !upiHealth.ok,
      disabledNote: upiBlockedMax
        ? 'Exceeds ₹1,00,000 standard UPI limit'
        : 'Temporarily unavailable — choose another method',
      healthDot: upiBlockedMax || !upiHealth.ok ? 'rose' : upiHealth.bestSr >= 0.9 ? 'green' : 'amber',
    },
    {
      id: 'RUPAY_CREDIT_UPI',
      title: 'RuPay Credit on UPI',
      subtitle: 'Pay via credit line linked to UPI',
      icon: CreditCard,
      disabled: !merchantAcceptsCreditOnUpi || !rupayHealth.ok,
      disabledNote: !merchantAcceptsCreditOnUpi
        ? 'Not enabled for this merchant category (enable in Backend View)'
        : 'Temporarily unavailable',
      healthDot:
        !merchantAcceptsCreditOnUpi || !rupayHealth.ok
          ? 'rose'
          : rupayHealth.bestSr >= 0.9
            ? 'green'
            : 'amber',
    },
    {
      id: 'CARD',
      title: 'Card · •••• 4242',
      subtitle: 'Visa, Mastercard or RuPay debit/credit',
      icon: CreditCard,
      disabled: cardBlockedMin || !cardHealth.ok,
      disabledNote: cardBlockedMin
        ? `Minimum ₹${MIN_CARD_TICKET_INR} required for Card payments`
        : 'Temporarily unavailable',
      healthDot:
        cardBlockedMin || !cardHealth.ok ? 'rose' : cardHealth.bestSr >= 0.9 ? 'green' : 'amber',
    },
  ];

  const dotClass = (color?: 'green' | 'amber' | 'rose') =>
    color === 'green'
      ? 'bg-emerald-400'
      : color === 'amber'
        ? 'bg-amber-400'
        : 'bg-rose-400';

  const canPay =
    amount > 0 &&
    evaluation.eligibleCandidates.length > 0 &&
    (selectedMethod === 'AUTO' ||
      evaluation.eligibleCandidates.some((c) => c.rail === selectedMethod));

  return (
    <div className="max-w-5xl mx-auto py-4 sm:py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Merchant Order Summary Card */}
        <section
          aria-label="Order Summary"
          className="lg:col-span-5 ctrl-card rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl"
        >
          {/* Merchant Identity */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#22D3EE]/25 to-[#0C1D2E] border border-[#22D3EE]/40 flex items-center justify-center shadow-glowCyan">
                <Store className="w-5 h-5 text-[#22D3EE]" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h1 className="text-base font-bold text-white">CTRL Store</h1>
                  <ShieldCheck className="w-4 h-4 text-[#22D3EE]" />
                </div>
                <p className="text-[11px] text-slate-400 font-mono">
                  Order #{activeOrderId}
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-amber-500/12 text-amber-300 border border-amber-500/35">
              TEST MODE
            </span>
          </div>

          {/* Payable Amount Hero */}
          <div className="pt-1 pb-4 border-b border-[#1E3A56]/70">
            <div className="text-xs font-medium text-slate-400 mb-1">Amount Due</div>
            <div className="text-4xl font-bold font-mono font-tabular tracking-tight text-white">
              {formatINR(amount || 0)}
            </div>
            {selectedPreset && (
              <p className="text-xs text-[#22D3EE] mt-1 font-medium">
                {selectedPreset.name}{' '}
                <span className="text-slate-400 font-normal">· {selectedPreset.subtitle}</span>
              </p>
            )}
          </div>

          {/* Editable Cart Amount & Presets */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor="checkout-amount"
                className="text-xs font-semibold text-slate-300 uppercase tracking-wider"
              >
                Edit Cart Amount
              </label>
              <span className="text-[10px] font-mono text-slate-400">
                {amount <= 2000 ? 'Small' : amount <= 10000 ? 'Medium' : 'High'} Tier
              </span>
            </div>

            <div className="relative">
              <IndianRupee className="w-4 h-4 text-[#22D3EE] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="checkout-amount"
                type="number"
                min={1}
                max={500000}
                value={amount === 0 ? '' : amount}
                disabled={session?.status === 'PROCESSING'}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  onAmountChange(Number.isFinite(v) ? Math.max(0, Math.min(500000, v)) : 0);
                }}
                className="w-full h-11 pl-9 pr-3 rounded-xl bg-[#08121B] border border-[#1E3A56] focus:border-[#22D3EE] focus:ring-1 focus:ring-[#22D3EE]/50 outline-none text-white font-mono text-base font-semibold font-tabular disabled:opacity-60 transition-colors"
                placeholder="5000"
              />
            </div>

            <div className="space-y-1.5">
              {CART_PRESETS.map((item) => {
                const active = amount === item.price;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={session?.status === 'PROCESSING'}
                    onClick={() => onAmountChange(item.price)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-left transition-all ${
                      active
                        ? 'bg-[#22D3EE]/12 border-[#22D3EE]/50 text-white'
                        : 'bg-[#08121B]/65 border-[#1E3A56]/70 text-slate-300 hover:border-slate-500'
                    } disabled:opacity-60`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{item.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{item.subtitle}</div>
                    </div>
                    <span
                      className={`font-mono text-xs font-bold font-tabular shrink-0 ml-2 ${
                        active ? 'text-[#22D3EE]' : 'text-slate-300'
                      }`}
                    >
                      {formatINR(item.price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Summary Lines */}
          <div className="pt-3 border-t border-[#1E3A56]/70 space-y-2 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Subtotal</span>
              <span className="font-mono font-tabular text-slate-200">
                {formatINR(amount || 0, 2)}
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Convenience fee</span>
              <span className="font-mono text-emerald-400">₹0.00</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-white pt-1.5 border-t border-[#1E3A56]/50">
              <span>Total payable</span>
              <span className="font-mono font-tabular">{formatINR(amount || 0, 2)}</span>
            </div>
          </div>

          {/* Subtle Live Network Pulse Summary */}
          <div className="rounded-xl bg-[#08121B]/85 border border-[#1E3A56] px-3 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 text-[11px]">
              <Radio
                className={`w-3.5 h-3.5 shrink-0 ${
                  degradedCount > 0 ? 'text-amber-400 animate-pulse' : 'text-emerald-400'
                }`}
              />
              <span className="text-slate-300 truncate">
                {degradedCount > 0
                  ? `${degradedCount} rail${degradedCount > 1 ? 's' : ''} slow · Smart routing active`
                  : 'All payment rails healthy'}
              </span>
            </div>
            <button
              type="button"
              onClick={onShuffleNetwork}
              title="Simulate live market condition shift"
              className="p-1.5 rounded-lg bg-[#10263C] hover:bg-[#14304B] border border-[#1E3A56] text-[#22D3EE] transition-colors shrink-0"
            >
              <Shuffle className="w-3 h-3" />
            </button>
          </div>
        </section>

        {/* RIGHT: Customer-Facing Payment Card */}
        <section
          aria-label="Payment Method"
          className="lg:col-span-7 ctrl-card rounded-2xl p-5 sm:p-7 shadow-xl min-h-[520px] flex flex-col"
        >
          {/* STATE 1: PROCESSING STEPPER */}
          {session?.status === 'PROCESSING' && (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 animate-slide-in">
              <div className="w-16 h-16 rounded-2xl bg-[#22D3EE]/12 border border-[#22D3EE]/40 flex items-center justify-center mb-5 shadow-glowCyan">
                <Loader2 className="w-8 h-8 text-[#22D3EE] animate-spin" />
              </div>
              <h2 className="text-lg font-bold text-white">Completing your payment</h2>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                {hasRetried
                  ? 'First bank path was slow — seamlessly trying a faster backup route…'
                  : `Securely processing ${formatINR(session.amount)} via CTRL Route`}
              </p>

              {/* 3-Step Animated Stepper */}
              <div className="mt-7 w-full max-w-sm space-y-3 text-left">
                {[
                  { label: 'Evaluating live rails', desc: 'Picking highest success-rate route' },
                  { label: 'Connecting to gateway', desc: `Authorizing with ${bankLabel}` },
                  { label: 'Confirming payment', desc: 'Finalizing receipt safely' },
                ].map((step, i) => {
                  const done = i < stepperIndex;
                  const active = i === stepperIndex;
                  return (
                    <div
                      key={step.label}
                      className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
                        active
                          ? 'bg-[#22D3EE]/10 border-[#22D3EE]/50'
                          : done
                            ? 'bg-emerald-500/8 border-emerald-500/30'
                            : 'bg-[#08121B]/50 border-[#1E3A56]/60 opacity-55'
                      }`}
                    >
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                          done
                            ? 'bg-emerald-500 text-[#06121C]'
                            : active
                              ? 'bg-[#22D3EE]/20 border border-[#22D3EE] text-[#22D3EE]'
                              : 'bg-[#10263C] text-slate-500'
                        }`}
                      >
                        {done ? (
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        ) : active ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <span className="text-[10px] font-mono">{i + 1}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">{step.label}</div>
                        <div className="text-[11px] text-slate-400">{step.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STATE 2: CUSTOMER-FRIENDLY 1-TAP CROSS-RAIL SWITCH PROMPT */}
          {session?.status === 'AWAITING_CONSENT' && session.pendingConsent && (
            <div className="flex-1 flex flex-col justify-center py-6 animate-slide-in">
              <div className="rounded-2xl bg-[#08121B]/90 border border-amber-400/50 p-6 space-y-5">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center shrink-0">
                    <AlertCircle className="w-5 h-5 text-amber-300" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">
                      Switch payment method to finish?
                    </h2>
                    <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
                      <span className="text-amber-300 font-medium">
                        {session.pendingConsent.previousRailLabel}
                      </span>{' '}
                      is experiencing slowness at <strong className="text-white">{bank}</strong>.
                      Switch to{' '}
                      <strong className="text-white">
                        {formatCustomerInstrument(session.pendingConsent.suggestedCandidate.rail)}
                      </strong>{' '}
                      to finish?
                    </p>
                  </div>
                </div>

                {/* Suggested Instrument Preview */}
                <div className="rounded-xl bg-[#10263C] border border-[#1E3A56] p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#22D3EE]/15 border border-[#22D3EE]/40 flex items-center justify-center">
                      <CreditCard className="w-4 h-4 text-[#22D3EE]" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {formatCustomerInstrument(session.pendingConsent.suggestedCandidate.rail)}
                      </div>
                      <div className="text-xs text-emerald-400 font-mono">
                        {(session.pendingConsent.suggestedCandidate.sr * 100).toFixed(0)}% live success rate · Ready now
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono text-sm font-bold text-white font-tabular">
                    {formatINR(session.amount)}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={onApproveConsent}
                    className="flex-1 h-11 px-5 rounded-xl bg-[#22D3EE] hover:bg-[#38E1F8] text-[#06121C] font-bold text-sm transition-all shadow-glowCyan flex items-center justify-center gap-2"
                  >
                    <span>
                      Pay {formatINR(session.amount)} with{' '}
                      {session.pendingConsent.suggestedCandidate.rail === 'CARD'
                        ? 'Card ••4242'
                        : session.pendingConsent.suggestedCandidate.railLabel}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onDeclineConsent}
                    className="h-11 px-5 rounded-xl bg-[#10263C] hover:bg-slate-800 border border-[#1E3A56] text-slate-300 font-medium text-sm transition-colors"
                  >
                    Cancel
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 text-center">
                  You will never be charged twice — order <code className="text-slate-400">{session.orderId}</code> is protected by idempotency.
                </p>
              </div>
            </div>
          )}

          {/* STATE 3: PAYMENT RECEIPT / DECLINE / CANCELLED */}
          {session && isTerminal && (
            <div className="flex-1 flex flex-col justify-center py-4 animate-slide-in">
              <div className="text-center mb-6">
                <div
                  className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center mb-4 border ${
                    session.status === 'CAPTURED'
                      ? 'bg-emerald-500/15 border-emerald-400/50 shadow-glowEmerald'
                      : 'bg-rose-500/15 border-rose-400/50 shadow-glowRose'
                  }`}
                >
                  {session.status === 'CAPTURED' ? (
                    <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                  ) : (
                    <XCircle className="w-8 h-8 text-rose-400" />
                  )}
                </div>

                <h2 className="text-xl font-bold text-white">
                  {session.status === 'CAPTURED'
                    ? 'Payment successful'
                    : session.status === 'CANCELLED'
                      ? 'Payment cancelled'
                      : session.status === 'FAILED_HARD'
                        ? 'Payment declined'
                        : 'Payment could not be completed'}
                </h2>
                <p className="text-sm text-slate-400 mt-1">
                  {session.status === 'CAPTURED'
                    ? `Receipt sent from CTRL Store · Completed in ${(session.totalElapsedMs / 1000).toFixed(2)}s`
                    : session.status === 'FAILED_HARD'
                      ? session.attempts[session.attempts.length - 1]?.declineMessage ??
                        'Please check your payment details and try again.'
                      : 'No amount was debited from your account.'}
                </p>

                {session.status === 'CAPTURED' && session.attempts.length > 1 && (
                  <span className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full text-[11px] font-medium bg-[#22D3EE]/12 border border-[#22D3EE]/35 text-[#22D3EE]">
                    <Sparkles className="w-3 h-3" />
                    Auto-recovered via smart backup routing
                  </span>
                )}
              </div>

              {/* Clean Receipt Summary */}
              <div className="rounded-xl bg-[#08121B] border border-[#1E3A56] p-4 space-y-2.5 text-xs mb-6">
                <div className="flex justify-between">
                  <span className="text-slate-400">Amount</span>
                  <span className="font-mono font-bold text-white font-tabular text-sm">
                    {formatINR(session.amount, 2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Order ID</span>
                  <span className="font-mono text-slate-200">{session.orderId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Issuing Bank</span>
                  <span className="text-slate-200">{bankLabel}</span>
                </div>
                {session.finalCandidate && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Payment Method</span>
                    <span className="text-slate-200 font-medium">
                      {formatCustomerInstrument(session.finalCandidate.rail)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-400">Status</span>
                  <span
                    className={`font-mono font-semibold ${
                      session.status === 'CAPTURED' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {session.status}
                  </span>
                </div>
              </div>

              {/* Actions: Inspect Backend Trace + New Payment */}
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={onInspectBackendTrace}
                  className="flex-1 h-11 px-5 rounded-xl bg-[#22D3EE] hover:bg-[#38E1F8] text-[#06121C] font-bold text-sm transition-all shadow-glowCyan flex items-center justify-center gap-2"
                >
                  <span>Inspect Backend Trace</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onResetCheckout}
                  className="h-11 px-5 rounded-xl bg-[#08121B] hover:bg-[#14304B] border border-[#1E3A56] text-slate-200 font-semibold text-sm transition-colors"
                >
                  New Payment
                </button>
              </div>
            </div>
          )}

          {/* STATE 4: READY TO PAY (DEFAULT) */}
          {!session && (
            <div className="flex flex-col flex-1 justify-between gap-5">
              <div className="space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-white">Choose payment method</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Select your preferred option or let CTRL Route automatically pick the fastest live rail.
                  </p>
                </div>

                {/* Method Selector Cards */}
                <div className="space-y-2.5">
                  {methodCards.map((m) => {
                    const Icon = m.icon;
                    const active = selectedMethod === m.id && !m.disabled;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={m.disabled}
                        onClick={() => onSelectMethod(m.id)}
                        className={`w-full p-3.5 rounded-xl border text-left transition-all flex items-center justify-between gap-3 ${
                          m.disabled
                            ? 'bg-[#08121B]/40 border-[#1E3A56]/50 opacity-50 cursor-not-allowed'
                            : active
                              ? 'bg-[#22D3EE]/12 border-[#22D3EE]/70 shadow-glowCyan'
                              : 'bg-[#08121B]/80 border-[#1E3A56] hover:border-[#22D3EE]/40'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {/* Radio circle */}
                          <span
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              active ? 'border-[#22D3EE]' : 'border-slate-500'
                            }`}
                          >
                            {active && <span className="w-2 h-2 rounded-full bg-[#22D3EE]" />}
                          </span>

                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                              active
                                ? 'bg-[#22D3EE]/20 text-[#22D3EE]'
                                : 'bg-[#10263C] text-slate-300'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-white">{m.title}</span>
                              {m.badge && (
                                <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                                  {m.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 truncate mt-0.5">
                              {m.disabled ? m.disabledNote : m.subtitle}
                            </p>
                          </div>
                        </div>

                        {m.healthDot && (
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${dotClass(m.healthDot)}`}
                            title={`Route health: ${m.healthDot}`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Issuing Bank Picker */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="checkout-bank"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-300"
                  >
                    <Building2 className="w-3.5 h-3.5 text-[#22D3EE]" />
                    Issuing Bank
                  </label>
                  <select
                    id="checkout-bank"
                    value={bank}
                    onChange={(e) => onBankChange(e.target.value as BankId)}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#08121B] border border-[#1E3A56] focus:border-[#22D3EE] focus:ring-1 focus:ring-[#22D3EE]/50 outline-none text-white text-sm font-medium cursor-pointer transition-colors"
                  >
                    {BANK_LIST.map((b) => (
                      <option key={b.id} value={b.id} className="bg-[#0C1D2E]">
                        {b.label} ({b.shortCode})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Pay Button */}
              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={onPay}
                  disabled={!canPay}
                  className={`w-full h-12 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all ${
                    canPay
                      ? 'bg-[#22D3EE] hover:bg-[#38E1F8] text-[#06121C] shadow-glowCyan active:scale-[0.99]'
                      : 'bg-[#22D3EE]/25 text-slate-900 cursor-not-allowed'
                  }`}
                >
                  <Lock className="w-4 h-4" />
                  <span>Pay {formatINR(amount || 0)}</span>
                </button>
                <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Secured by CTRL Route · Automatic failover · Zero double-debit</span>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
