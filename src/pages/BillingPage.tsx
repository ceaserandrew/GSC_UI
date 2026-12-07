import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  Crown,
  KeyRound,
  Lock,
  Receipt,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import {
  MODEL_TIERS,
  SUBSCRIPTION_PLANS,
  getPlanCharge,
  getPlanSpec,
} from '../data/plans';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type {
  BillingCycle,
  PaymentMethodId,
  PaymentRecord,
  PlanTierId,
} from '../types/gsc';
import { ProviderLogo } from '../components/brand/ProviderLogos';
import { ActionButton, emitTactileToast } from '../components/ui/Primitives';

interface BillingPageProps {
  initialPlan?: string | null;
}

/* ============================================================================
 * Authentic Payment Brand SVGs & Deterministic Scannable-Style QR Matrix
 * ========================================================================== */

const PayPalMark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 92 24"
    className={`h-5 w-auto ${className}`}
    aria-label="PayPal"
    role="img"
  >
    <path
      d="M7.6 3.5h5.8c3.1 0 4.9 1.5 4.4 4.4-.6 3.6-2.9 5.5-6.2 5.5H9.9l-1 6.1H5.1L7.6 3.5zm3.3 6.8h1.5c1.5 0 2.5-.8 2.8-2.3.2-1.3-.5-1.9-2-1.9h-1.6l-.7 4.2z"
      fill="#003087"
    />
    <path
      d="M11.2 6.8h5.3c2.8 0 4.4 1.3 4 4-.5 3.2-2.6 4.9-5.6 4.9h-1.5l-.9 5.4H9l2.2-14.3z"
      fill="#0070BA"
      opacity="0.88"
    />
    <text
      x="24"
      y="17.5"
      fontFamily="Inter, system-ui, sans-serif"
      fontWeight="800"
      fontSize="14.5"
      letterSpacing="-0.4"
      fill="#003087"
    >
      Pay
    </text>
    <text
      x="50"
      y="17.5"
      fontFamily="Inter, system-ui, sans-serif"
      fontWeight="800"
      fontSize="14.5"
      letterSpacing="-0.4"
      fill="#0070BA"
    >
      Pal
    </text>
  </svg>
);

const WeChatPayIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <rect width="24" height="24" rx="6" fill="#07C160" />
    <path
      d="M12 5.5C7.85 5.5 4.5 8.27 4.5 11.7c0 1.94 1.09 3.67 2.8 4.82l-.7 2.13 2.47-1.26c.91.27 1.9.42 2.93.42 4.15 0 7.5-2.77 7.5-6.2S16.15 5.5 12 5.5zm-1.6 7.98l-2.3-2.25.88-.88 1.42 1.38 3.65-3.4.85.9-4.5 4.25z"
      fill="#FFFFFF"
    />
  </svg>
);

const AlipayIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <rect width="24" height="24" rx="6" fill="#1677FF" />
    <path
      d="M6.4 8.2h11.2v1.6H12.9v1.9h3.9v1.4h-3.9c-.4 1.35-1.15 2.55-2.18 3.46 2.16.76 4.73 1.44 7.78 2.02l-.68 1.62c-3.2-.65-5.93-1.45-8.46-2.4-1.38.94-3.05 1.54-4.78 1.72l-.48-1.65c1.38-.15 2.75-.61 3.88-1.36-.9-.57-1.67-1.34-2.06-2.31l1.48-.6c.35.72.97 1.28 1.78 1.71.77-.64 1.36-1.46 1.7-2.41H6.9v-1.4h4.4V9.8H6.4V8.2z"
      fill="#FFFFFF"
    />
  </svg>
);

const DeterministicQrMatrix: React.FC<{
  seed: string;
  accentColor: string;
  centerBadge: React.ReactNode;
}> = ({ seed, accentColor, centerBadge }) => {
  const cells = useMemo(() => {
    const size = 21;
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    const isFinder = (r: number, c: number) => {
      const inTL = r < 7 && c < 7;
      const inTR = r < 7 && c >= size - 7;
      const inBL = r >= size - 7 && c < 7;
      if (!inTL && !inTR && !inBL) return null;
      const lr = r >= size - 7 ? r - (size - 7) : r;
      const lc = c >= size - 7 ? c - (size - 7) : c;
      if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
      if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
      return false;
    };

    const grid: boolean[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inCenter = r >= 8 && r <= 12 && c >= 8 && c <= 12;
        if (inCenter) {
          grid.push(false);
          continue;
        }
        const finder = isFinder(r, c);
        if (finder !== null) {
          grid.push(finder);
          continue;
        }
        hash ^= (r * 31 + c * 17) & 0xff;
        hash = Math.imul(hash, 16777619);
        grid.push(((hash >>> 24) & 1) === 1);
      }
    }
    return { size, grid };
  }, [seed]);

  return (
    <div className="relative inline-flex items-center justify-center rounded-[14px] border border-slate-200 bg-white p-3.5 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.16)]">
      <svg
        width={168}
        height={168}
        viewBox={`0 0 ${cells.size} ${cells.size}`}
        className="block"
        role="img"
        aria-label="付款二维码"
      >
        {cells.grid.map((filled, idx) => {
          if (!filled) return null;
          const x = idx % cells.size;
          const y = Math.floor(idx / cells.size);
          return (
            <rect
              key={idx}
              x={x}
              y={y}
              width={0.92}
              height={0.92}
              rx={0.18}
              fill="#111827"
            />
          );
        })}
      </svg>
      <div
        className="absolute flex h-9 w-9 items-center justify-center rounded-[9px] bg-white p-1 shadow-md ring-2 ring-white"
        style={{ borderColor: accentColor }}
      >
        {centerBadge}
      </div>
    </div>
  );
};

export const BillingPage: React.FC<BillingPageProps> = ({ initialPlan }) => {
  const store = useGscStore();
  const sub = store.subscription;
  const activeTier = store.settings.modelTier ?? 'heavy';

  const resolvedInitialPlan: 'plus' | 'pro' =
    initialPlan === 'pro'
      ? 'pro'
      : initialPlan === 'plus'
      ? 'plus'
      : sub.plan === 'free'
      ? 'plus'
      : sub.plan;

  const [cycle, setCycle] = useState<BillingCycle>(sub.billingCycle ?? 'monthly');
  const [selectedPlan, setSelectedPlan] = useState<PlanTierId>(resolvedInitialPlan);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>('wechat');
  const [alipayMode, setAlipayMode] = useState<'qr' | 'express'>('qr');
  const [paypalFunding, setPaypalFunding] = useState<'balance' | 'card'>('card');
  const [paypalEmail, setPaypalEmail] = useState('zhaoceaser@gmail.com');
  const [checkoutStep, setCheckoutStep] = useState<'ready' | 'processing' | 'paid'>('ready');
  const [latestReceipt, setLatestReceipt] = useState<PaymentRecord | null>(null);
  const [countdownSec, setCountdownSec] = useState(900);

  const checkoutRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (paymentMethod === 'paypal') return;
    setCountdownSec(900);
    const id = window.setInterval(() => {
      setCountdownSec((prev) => (prev > 1 ? prev - 1 : 900));
    }, 1000);
    return () => window.clearInterval(id);
  }, [paymentMethod, selectedPlan, cycle]);

  const currentPlanSpec = getPlanSpec(sub.plan);
  const targetPlanSpec = getPlanSpec(selectedPlan);
  const charge = getPlanCharge(targetPlanSpec, cycle);

  const orderId = useMemo(
    () => `GSC-${selectedPlan.toUpperCase()}-${cycle === 'yearly' ? 'YR' : 'MO'}-8429`,
    [selectedPlan, cycle]
  );

  const countdownLabel = useMemo(() => {
    const mins = Math.floor(countdownSec / 60)
      .toString()
      .padStart(2, '0');
    const secs = (countdownSec % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  }, [countdownSec]);

  const handleChoosePlan = (planId: PlanTierId) => {
    if (planId === 'free') return;
    setSelectedPlan(planId);
    setCheckoutStep('ready');
    setLatestReceipt(null);
    requestAnimationFrame(() => {
      checkoutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleConfirmPayment = () => {
    if (checkoutStep === 'processing') return;
    setCheckoutStep('processing');
    window.setTimeout(() => {
      const receipt = gscActions.upgradeSubscription({
        plan: selectedPlan,
        cycle,
        paymentMethod,
        amountCny: charge.cny,
        amountUsd: charge.usd,
      });
      setLatestReceipt(receipt);
      setCheckoutStep('paid');
      emitTactileToast(
        `支付成功！已升级为 ${targetPlanSpec.name}，自定义 API 与新额度已生效`,
        'success'
      );
    }, 850);
  };

  return (
    <div className="gsc-page-enter mx-auto max-w-[1080px] space-y-8 pb-10">
      {/* Top Bar */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--gsc-border)] pb-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
            <button
              type="button"
              onClick={() => navigate('/settings/model')}
              className="inline-flex items-center gap-1 hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>模型与 API 设置</span>
            </button>
          </div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--gsc-ink-primary)]">
            订阅套餐与模型挡位额度
          </h1>
          <p className="text-[13.5px] text-[var(--gsc-ink-secondary)]">
            默认内置 DeepSeek 托管引擎（Fast / Heavy / MAX）；升级 Plus 及以上可扩容调用额度并配置自有外部 API。
          </p>
        </div>

        {/* Billing Cycle Toggle */}
        <div
          role="group"
          aria-label="计费周期"
          className="inline-flex items-center rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-1"
        >
          <button
            type="button"
            onClick={() => {
              setCycle('monthly');
              setCheckoutStep('ready');
            }}
            className={`h-8 rounded-[8px] px-3.5 text-[12.5px] font-semibold transition-all cursor-pointer ${
              cycle === 'monthly'
                ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
            }`}
          >
            按月订阅
          </button>
          <button
            type="button"
            onClick={() => {
              setCycle('yearly');
              setCheckoutStep('ready');
            }}
            className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] px-3.5 text-[12.5px] font-semibold transition-all cursor-pointer ${
              cycle === 'yearly'
                ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
            }`}
          >
            <span>按年订阅</span>
            <span className="font-mono-tabular text-[11px] text-[var(--cf-orange)]">
              -20%
            </span>
          </button>
        </div>
      </header>

      {/* Current Plan & Live DeepSeek Tier Quota Overview */}
      <section className="cf-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ProviderLogo id="deepseek" size={28} />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[14.5px] font-bold text-[var(--gsc-ink-primary)]">
                  当前方案：{currentPlanSpec.name}
                </span>
                <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                  {currentPlanSpec.allowCustomApi
                    ? '· 已解锁自定义第三方 API'
                    : '· 托管 DeepSeek 挡位配额'}
                </span>
              </div>
              <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                点击下方挡位可直接设为当前默认推理挡位，无需进入二级设置页面。
              </p>
            </div>
          </div>

          <div className="text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)]">
            {sub.plan === 'free'
              ? '每月 1 日重置免费额度'
              : `有效期至 ${sub.renewalDate.slice(0, 10)}`}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {MODEL_TIERS.map((tier) => {
            const usage = sub.tierUsage[tier.id];
            const remaining = Math.max(0, usage.limit - usage.used);
            const pct = Math.min(
              100,
              Math.round((usage.used / Math.max(1, usage.limit)) * 100)
            );
            const isActiveTier =
              store.settings.modelSourceMode !== 'custom_api' &&
              activeTier === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => {
                  gscActions.selectModelTier(tier.id);
                  emitTactileToast(`默认挡位已切至 ${tier.label}`, 'info');
                }}
                className={`rounded-[12px] border p-3.5 text-left transition-all cursor-pointer ${
                  isActiveTier
                    ? 'border-[var(--cf-orange)]/75 bg-[var(--gsc-surface-muted)]/60'
                    : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/25 hover:border-[var(--gsc-border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-bold text-[var(--gsc-ink-primary)]">
                      {tier.label}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                      {tier.engineLabel}
                    </span>
                  </div>
                  {isActiveTier && (
                    <span className="text-[11px] font-semibold text-[var(--cf-orange)]">
                      使用中
                    </span>
                  )}
                </div>
                <div className="mt-2.5 h-1.5 w-full rounded-full bg-[var(--gsc-border)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--cf-orange)] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                  <span>
                    已用 {usage.used} / {usage.limit}
                  </span>
                  <span>剩余 {remaining}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3-Tier Plan Comparison */}
      <section aria-label="套餐对比" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {SUBSCRIPTION_PLANS.map((plan) => {
          const isCurrent = sub.plan === plan.id;
          const isSelectedForCheckout =
            plan.id !== 'free' && selectedPlan === plan.id;
          const planCharge = getPlanCharge(plan, cycle);

          return (
            <div
              key={plan.id}
              className={`cf-card flex flex-col justify-between p-5 transition-all ${
                isSelectedForCheckout
                  ? 'border-[var(--cf-orange)] ring-1 ring-[var(--cf-orange)]/25'
                  : plan.id === 'plus'
                  ? 'border-[var(--gsc-border-strong)]'
                  : ''
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[19px] font-bold text-[var(--gsc-ink-primary)] flex items-center gap-2">
                      <span>{plan.name}</span>
                      {plan.id !== 'free' && (
                        <Crown
                          className={`h-4 w-4 ${
                            plan.id === 'pro'
                              ? 'text-[var(--cf-blue)]'
                              : 'text-[var(--cf-orange)]'
                          }`}
                        />
                      )}
                    </h2>
                    <p className="mt-1 text-[12px] text-[var(--gsc-ink-secondary)] leading-relaxed min-h-[38px]">
                      {plan.tagline}
                    </p>
                  </div>
                  {plan.badge && (
                    <span className="font-mono-tabular text-[11px] font-semibold text-[var(--cf-orange)] shrink-0">
                      {plan.badge}
                    </span>
                  )}
                </div>

                {/* Price */}
                <div className="flex items-baseline gap-1.5 border-y border-[var(--gsc-border)] py-3.5">
                  <span className="font-mono-tabular text-[30px] font-bold tracking-tight text-[var(--gsc-ink-primary)]">
                    ¥{planCharge.unitCny}
                  </span>
                  <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                    / 月{cycle === 'yearly' && plan.id !== 'free' ? '（按年付）' : ''}
                  </span>
                  {plan.id !== 'free' && (
                    <span className="ml-auto font-mono-tabular text-[12px] text-[var(--gsc-ink-muted)]">
                      ${planCharge.unitUsd} USD
                    </span>
                  )}
                </div>

                {/* DeepSeek Tier Allowance Snapshot */}
                <div className="grid grid-cols-3 gap-2 rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/50 p-2.5 text-center">
                  <div>
                    <div className="text-[10.5px] text-[var(--gsc-ink-muted)]">Fast</div>
                    <div className="font-mono-tabular text-[13px] font-bold text-[var(--gsc-ink-primary)]">
                      {plan.quotas.fast.toLocaleString()}
                    </div>
                  </div>
                  <div className="border-x border-[var(--gsc-border)]">
                    <div className="text-[10.5px] text-[var(--gsc-ink-muted)]">Heavy</div>
                    <div className="font-mono-tabular text-[13px] font-bold text-[var(--gsc-ink-primary)]">
                      {plan.quotas.heavy.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10.5px] text-[var(--gsc-ink-muted)]">MAX</div>
                    <div className="font-mono-tabular text-[13px] font-bold text-[var(--gsc-ink-primary)]">
                      {plan.quotas.max.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Custom API Permission Line */}
                <div
                  className={`flex items-center gap-2 rounded-[9px] px-3 py-2 text-[12px] font-medium ${
                    plan.allowCustomApi
                      ? 'bg-[var(--gsc-emerald-soft)] text-[var(--gsc-emerald)]'
                      : 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-muted)]'
                  }`}
                >
                  {plan.allowCustomApi ? (
                    <KeyRound className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>
                    {plan.allowCustomApi
                      ? '支持自定义第三方 API 与独立路由'
                      : '仅内置 DeepSeek 挡位 · 不可配置自定义 API'}
                  </span>
                </div>

                <ul className="space-y-2 text-[12.5px] text-[var(--gsc-ink-secondary)]">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--cf-orange)]"
                        strokeWidth={2.3}
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-5">
                {plan.id === 'free' ? (
                  <button
                    type="button"
                    disabled
                    className="w-full h-9 rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 text-[12.5px] font-semibold text-[var(--gsc-ink-muted)]"
                  >
                    {isCurrent ? '当前基础版本' : '基础版本'}
                  </button>
                ) : (
                  <ActionButton
                    size="md"
                    variant={isSelectedForCheckout ? 'cf-primary' : 'outline'}
                    className="w-full justify-center"
                    onClick={() => handleChoosePlan(plan.id)}
                  >
                    <span>
                      {isCurrent
                        ? `续费 / 切换 ${plan.name}`
                        : isSelectedForCheckout
                        ? `已选定 ${plan.name} · 下方完成支付`
                        : `选择 ${plan.name} 并支付`}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </ActionButton>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Pre-Built Multi-Channel Payment Checkout Console */}
      <section
        ref={checkoutRef}
        aria-label="收银台"
        className="cf-card overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[var(--gsc-emerald)]" />
            <h2 className="text-[16px] font-bold text-[var(--gsc-ink-primary)]">
              收银台 · 选择支付方式（PayPal / 微信支付 / 支付宝）
            </h2>
          </div>
          <span className="font-mono-tabular text-[12px] text-[var(--gsc-ink-muted)]">
            订单号 {orderId}
          </span>
        </div>

        {checkoutStep === 'paid' && latestReceipt ? (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 rounded-[14px] border border-[var(--gsc-emerald)]/35 bg-[var(--gsc-emerald-soft)]/55 p-5">
              <div className="flex items-start gap-3.5">
                <CheckCircle2 className="h-7 w-7 text-[var(--gsc-emerald)] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-[17px] font-bold text-[var(--gsc-ink-primary)]">
                    支付成功，{targetPlanSpec.name} 套餐已即时生效
                  </h3>
                  <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
                    DeepSeek Fast / Heavy / MAX 月度调用配额已完成扩容，第三方自定义 API 配置与模型路由权限已全部解锁。
                  </p>
                </div>
              </div>
              <div className="font-mono-tabular text-right">
                <div className="text-[18px] font-bold text-[var(--gsc-ink-primary)]">
                  {latestReceipt.method === 'paypal'
                    ? `$${latestReceipt.amountUsd.toFixed(2)} USD`
                    : `¥${latestReceipt.amountCny.toFixed(2)}`}
                </div>
                <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                  凭证 {latestReceipt.receiptCode}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-[12px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 p-4 text-[12.5px]">
              <div>
                <div className="text-[var(--gsc-ink-muted)] text-[11px]">订阅方案</div>
                <div className="font-bold text-[var(--gsc-ink-primary)] mt-0.5">
                  GSC {getPlanSpec(latestReceipt.plan).name}（
                  {latestReceipt.cycle === 'yearly' ? '年付' : '月付'}）
                </div>
              </div>
              <div>
                <div className="text-[var(--gsc-ink-muted)] text-[11px]">支付渠道</div>
                <div className="font-semibold text-[var(--gsc-ink-primary)] mt-0.5">
                  {latestReceipt.method === 'paypal'
                    ? 'PayPal Express'
                    : latestReceipt.method === 'wechat'
                    ? '微信支付 WeChat Pay'
                    : '支付宝 Alipay'}
                </div>
              </div>
              <div>
                <div className="text-[var(--gsc-ink-muted)] text-[11px]">DeepSeek 配额</div>
                <div className="font-mono-tabular font-semibold text-[var(--gsc-ink-primary)] mt-0.5">
                  {getPlanSpec(latestReceipt.plan).quotas.fast} /{' '}
                  {getPlanSpec(latestReceipt.plan).quotas.heavy} /{' '}
                  {getPlanSpec(latestReceipt.plan).quotas.max}
                </div>
              </div>
              <div>
                <div className="text-[var(--gsc-ink-muted)] text-[11px]">自有 API 权限</div>
                <div className="font-semibold text-[var(--gsc-emerald)] mt-0.5">
                  已永久解锁
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <ActionButton
                size="md"
                variant="cf-primary"
                onClick={() => navigate('/settings/model')}
              >
                <KeyRound className="h-4 w-4" />
                <span>去配置自有第三方 API</span>
              </ActionButton>
              <ActionButton
                size="md"
                variant="outline"
                onClick={() => navigate('/')}
              >
                <Sparkles className="h-4 w-4" />
                <span>返回 Start 开始工作</span>
              </ActionButton>
              <button
                type="button"
                onClick={() => {
                  setCheckoutStep('ready');
                  setLatestReceipt(null);
                }}
                className="ml-auto text-[12px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              >
                继续管理或升级其他方案
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left: Order Summary */}
            <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/25 p-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-[var(--gsc-ink-muted)]">
                    结算方案
                  </span>
                  <div className="inline-flex rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-0.5">
                    {(['plus', 'pro'] as const).map((pid) => (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => setSelectedPlan(pid)}
                        className={`h-7 rounded-[6px] px-3 text-[12px] font-semibold cursor-pointer transition-colors ${
                          selectedPlan === pid
                            ? 'bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)]'
                            : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                        }`}
                      >
                        {pid === 'plus' ? 'Plus' : 'Pro'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-[12px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <div className="text-[16px] font-bold text-[var(--gsc-ink-primary)]">
                        GSC {targetPlanSpec.name} 会员
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {cycle === 'yearly' ? '按年订阅（12 个月，已享 8 折）' : '按月订阅 · 随时可取消'}
                      </div>
                    </div>
                    <div className="text-right font-mono-tabular">
                      <div className="text-[18px] font-bold text-[var(--gsc-ink-primary)]">
                        ¥{charge.cny}
                      </div>
                      <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                        ≈ ${charge.usd} USD
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[var(--gsc-border)] pt-3 space-y-1.5 text-[12px] text-[var(--gsc-ink-secondary)]">
                    <div className="flex items-center justify-between font-mono-tabular">
                      <span>DeepSeek Fast 月度额度</span>
                      <span className="font-semibold text-[var(--gsc-ink-primary)]">
                        {targetPlanSpec.quotas.fast.toLocaleString()} 次
                      </span>
                    </div>
                    <div className="flex items-center justify-between font-mono-tabular">
                      <span>DeepSeek Heavy 月度额度</span>
                      <span className="font-semibold text-[var(--gsc-ink-primary)]">
                        {targetPlanSpec.quotas.heavy.toLocaleString()} 次
                      </span>
                    </div>
                    <div className="flex items-center justify-between font-mono-tabular">
                      <span>DeepSeek MAX 月度额度</span>
                      <span className="font-semibold text-[var(--gsc-ink-primary)]">
                        {targetPlanSpec.quotas.max.toLocaleString()} 次
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1 text-[var(--gsc-emerald)] font-medium">
                      <span>自定义外部 API 密钥与路由</span>
                      <span>包含</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--gsc-border)] pt-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-[13px] font-semibold text-[var(--gsc-ink-secondary)]">
                    应付总额
                  </span>
                  <div className="text-right font-mono-tabular">
                    <span className="text-[26px] font-bold text-[var(--gsc-ink-primary)]">
                      {paymentMethod === 'paypal'
                        ? `$${charge.usd.toFixed(2)}`
                        : `¥${charge.cny.toFixed(2)}`}
                    </span>
                    <span className="ml-1.5 text-[12px] text-[var(--gsc-ink-muted)]">
                      {paymentMethod === 'paypal' ? 'USD' : 'CNY'}
                    </span>
                  </div>
                </div>
                <p className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                  含即时电子收据与本地权限即时同步，支持 PayPal 全球结算及微信 / 支付宝扫码。
                </p>
              </div>
            </div>

            {/* Right: 3 Pre-Built Checkout Channels */}
            <div className="lg:col-span-7 p-6 space-y-5">
              {/* Channel Selector Tabs */}
              <div
                role="tablist"
                aria-label="支付渠道"
                className="grid grid-cols-3 gap-2.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={paymentMethod === 'wechat'}
                  onClick={() => setPaymentMethod('wechat')}
                  className={`flex items-center justify-center gap-2 h-11 rounded-[10px] border text-[13px] font-semibold transition-all cursor-pointer ${
                    paymentMethod === 'wechat'
                      ? 'border-[#07C160] bg-[#07C160]/10 text-[var(--gsc-ink-primary)] ring-1 ring-[#07C160]/30'
                      : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
                  }`}
                >
                  <WeChatPayIcon size={18} />
                  <span>微信支付</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={paymentMethod === 'alipay'}
                  onClick={() => setPaymentMethod('alipay')}
                  className={`flex items-center justify-center gap-2 h-11 rounded-[10px] border text-[13px] font-semibold transition-all cursor-pointer ${
                    paymentMethod === 'alipay'
                      ? 'border-[#1677FF] bg-[#1677FF]/10 text-[var(--gsc-ink-primary)] ring-1 ring-[#1677FF]/30'
                      : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
                  }`}
                >
                  <AlipayIcon size={18} />
                  <span>支付宝</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={paymentMethod === 'paypal'}
                  onClick={() => setPaymentMethod('paypal')}
                  className={`flex items-center justify-center gap-2 h-11 rounded-[10px] border text-[13px] font-semibold transition-all cursor-pointer ${
                    paymentMethod === 'paypal'
                      ? 'border-[#0070BA] bg-[#0070BA]/10 text-[var(--gsc-ink-primary)] ring-1 ring-[#0070BA]/30'
                      : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
                  }`}
                >
                  <span className="rounded-[5px] bg-white px-2 py-0.5">
                    <PayPalMark className="h-4" />
                  </span>
                </button>
              </div>

              {/* ============================================================ */}
              {/* Channel 1: WeChat Pay (微信支付)                                */}
              {/* ============================================================ */}
              {paymentMethod === 'wechat' && (
                <div className="rounded-[14px] border border-[#07C160]/30 overflow-hidden bg-[var(--gsc-surface)]">
                  <div className="flex items-center justify-between bg-[#07C160] px-5 py-3 text-white">
                    <div className="flex items-center gap-2.5">
                      <WeChatPayIcon size={22} />
                      <span className="text-[14px] font-bold">微信支付 · WeChat Pay</span>
                    </div>
                    <span className="font-mono-tabular text-[12px] opacity-95">
                      二维码有效 {countdownLabel}
                    </span>
                  </div>

                  <div className="p-6 flex flex-col sm:flex-row items-center gap-6">
                    <DeterministicQrMatrix
                      seed={`wxpay://f2f0?order=${orderId}&amt=${charge.cny}`}
                      accentColor="#07C160"
                      centerBadge={<WeChatPayIcon size={24} />}
                    />

                    <div className="flex-1 space-y-4 text-center sm:text-left">
                      <div className="space-y-1">
                        <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                          微信扫一扫支付（人民币结算）
                        </div>
                        <div className="font-mono-tabular text-[28px] font-bold text-[var(--gsc-ink-primary)]">
                          ¥{charge.cny.toFixed(2)}
                        </div>
                        <div className="text-[12px] text-[var(--gsc-ink-secondary)]">
                          收款商户：GSC Global Shared Context · {targetPlanSpec.name}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                        <button
                          type="button"
                          disabled={checkoutStep === 'processing'}
                          onClick={handleConfirmPayment}
                          className="inline-flex h-10 items-center justify-center gap-2 rounded-[9px] bg-[#07C160] px-5 text-[13px] font-bold text-white hover:bg-[#06ad56] disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          <Smartphone className="h-4 w-4" />
                          <span>
                            {checkoutStep === 'processing'
                              ? '正在核验微信入账…'
                              : '我已扫码完成微信支付'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================ */}
              {/* Channel 2: Alipay (支付宝)                                    */}
              {/* ============================================================ */}
              {paymentMethod === 'alipay' && (
                <div className="rounded-[14px] border border-[#1677FF]/30 overflow-hidden bg-[var(--gsc-surface)]">
                  <div className="flex items-center justify-between bg-[#1677FF] px-5 py-3 text-white">
                    <div className="flex items-center gap-2.5">
                      <AlipayIcon size={22} />
                      <span className="text-[14px] font-bold">支付宝 · Alipay 收银台</span>
                    </div>
                    <div className="inline-flex rounded-[7px] bg-white/15 p-0.5 text-[11.5px]">
                      <button
                        type="button"
                        onClick={() => setAlipayMode('qr')}
                        className={`rounded-[5px] px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                          alipayMode === 'qr' ? 'bg-white text-[#1677FF]' : 'text-white'
                        }`}
                      >
                        扫码支付
                      </button>
                      <button
                        type="button"
                        onClick={() => setAlipayMode('express')}
                        className={`rounded-[5px] px-2.5 py-1 font-medium cursor-pointer transition-colors ${
                          alipayMode === 'express' ? 'bg-white text-[#1677FF]' : 'text-white'
                        }`}
                      >
                        账户快捷付
                      </button>
                    </div>
                  </div>

                  {alipayMode === 'qr' ? (
                    <div className="p-6 flex flex-col sm:flex-row items-center gap-6">
                      <DeterministicQrMatrix
                        seed={`https://qr.alipay.com/bax/${orderId}/${charge.cny}`}
                        accentColor="#1677FF"
                        centerBadge={<AlipayIcon size={24} />}
                      />
                      <div className="flex-1 space-y-4 text-center sm:text-left">
                        <div className="space-y-1">
                          <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                            打开手机支付宝扫一扫（支持花呗 / 余额宝）
                          </div>
                          <div className="font-mono-tabular text-[28px] font-bold text-[var(--gsc-ink-primary)]">
                            ¥{charge.cny.toFixed(2)}
                          </div>
                          <div className="text-[12px] text-[var(--gsc-ink-secondary)]">
                            订单剩余有效期 <span className="font-mono-tabular">{countdownLabel}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={checkoutStep === 'processing'}
                          onClick={handleConfirmPayment}
                          className="inline-flex h-10 items-center justify-center gap-2 rounded-[9px] bg-[#1677FF] px-5 text-[13px] font-bold text-white hover:bg-[#0e67e8] disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          <Check className="h-4 w-4" />
                          <span>
                            {checkoutStep === 'processing'
                              ? '正在确认支付宝回执…'
                              : `确认已完成支付宝付款 ¥${charge.cny}`}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-6 space-y-4">
                      <div className="flex items-center justify-between rounded-[11px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 p-4">
                        <div className="flex items-center gap-3">
                          <AlipayIcon size={32} />
                          <div>
                            <div className="text-[13.5px] font-bold text-[var(--gsc-ink-primary)]">
                              已绑定支付宝账户：138••••8042
                            </div>
                            <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                              扣款方式：余额宝 / 招商银行储蓄卡（尾号 6190）
                            </div>
                          </div>
                        </div>
                        <span className="font-mono-tabular text-[18px] font-bold text-[#1677FF]">
                          ¥{charge.cny.toFixed(2)}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={checkoutStep === 'processing'}
                        onClick={handleConfirmPayment}
                        className="w-full h-10 rounded-[9px] bg-[#1677FF] text-[13.5px] font-bold text-white hover:bg-[#0e67e8] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {checkoutStep === 'processing'
                          ? '支付宝安全校验与扣款中…'
                          : `支付宝免密确认支付 ¥${charge.cny.toFixed(2)}`}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* ============================================================ */}
              {/* Channel 3: PayPal Express Checkout                            */}
              {/* ============================================================ */}
              {paymentMethod === 'paypal' && (
                <div className="rounded-[14px] border border-[#0070BA]/30 overflow-hidden bg-[var(--gsc-surface)]">
                  <div className="flex items-center justify-between border-b border-[var(--gsc-border)] bg-[#f5f8fd] px-5 py-3">
                    <PayPalMark />
                    <span className="text-[11.5px] font-semibold text-[#003087]">
                      Buyer Protection Included
                    </span>
                  </div>

                  <div className="p-6 space-y-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="paypal-email"
                        className="block text-[12px] font-semibold text-[var(--gsc-ink-secondary)]"
                      >
                        PayPal 账户邮箱
                      </label>
                      <input
                        id="paypal-email"
                        type="email"
                        value={paypalEmail}
                        onChange={(e) => setPaypalEmail(e.target.value)}
                        className="cf-input-well h-9 w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-3 text-[13px] font-mono-tabular focus:outline-none focus:border-[#0070BA]"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                        选择 PayPal 扣款方式
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setPaypalFunding('card')}
                          className={`flex items-center gap-3 rounded-[10px] border p-3 text-left transition-all cursor-pointer ${
                            paypalFunding === 'card'
                              ? 'border-[#0070BA] bg-[#0070BA]/8'
                              : 'border-[var(--gsc-border)] hover:border-[var(--gsc-border-strong)]'
                          }`}
                        >
                          <CreditCard className="h-4 w-4 text-[#0070BA] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-bold text-[var(--gsc-ink-primary)]">
                              Visa •••• 4242
                            </div>
                            <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                              国际信用卡直扣 · USD
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPaypalFunding('balance')}
                          className={`flex items-center gap-3 rounded-[10px] border p-3 text-left transition-all cursor-pointer ${
                            paypalFunding === 'balance'
                              ? 'border-[#0070BA] bg-[#0070BA]/8'
                              : 'border-[var(--gsc-border)] hover:border-[var(--gsc-border-strong)]'
                          }`}
                        >
                          <ShieldCheck className="h-4 w-4 text-[#003087] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-bold text-[var(--gsc-ink-primary)]">
                              PayPal Balance
                            </div>
                            <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                              可用余额 $248.50 USD
                            </div>
                          </div>
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={checkoutStep === 'processing'}
                      onClick={handleConfirmPayment}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#0070BA] text-[13.5px] font-bold text-white hover:bg-[#005ea6] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      <span>
                        {checkoutStep === 'processing'
                          ? 'Connecting to PayPal Express…'
                          : `Pay $${charge.usd.toFixed(2)} USD with PayPal`}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Payment Receipts History */}
      {sub.paymentHistory.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-[var(--gsc-ink-muted)]" />
            <h2 className="text-[15px] font-bold text-[var(--gsc-ink-primary)]">
              支付凭证记录
            </h2>
          </div>
          <div className="cf-card overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[11.5px] text-[var(--gsc-ink-muted)]">
                  <th className="py-2.5 px-4 font-medium">凭证号</th>
                  <th className="py-2.5 px-3 font-medium">订阅方案</th>
                  <th className="py-2.5 px-3 font-medium">支付渠道</th>
                  <th className="py-2.5 px-3 font-medium">金额</th>
                  <th className="py-2.5 px-4 font-medium text-right">时间</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--gsc-border)]">
                {sub.paymentHistory.map((rec) => (
                  <tr key={rec.id} className="h-11">
                    <td className="px-4 font-mono-tabular font-medium text-[var(--gsc-ink-primary)]">
                      {rec.receiptCode}
                    </td>
                    <td className="px-3 text-[var(--gsc-ink-secondary)]">
                      {getPlanSpec(rec.plan).name} ·{' '}
                      {rec.cycle === 'yearly' ? '年付' : '月付'}
                    </td>
                    <td className="px-3 text-[var(--gsc-ink-secondary)]">
                      {rec.method === 'paypal'
                        ? 'PayPal'
                        : rec.method === 'wechat'
                        ? '微信支付'
                        : '支付宝'}
                    </td>
                    <td className="px-3 font-mono-tabular font-semibold text-[var(--gsc-ink-primary)]">
                      {rec.method === 'paypal'
                        ? `$${rec.amountUsd.toFixed(2)}`
                        : `¥${rec.amountCny.toFixed(2)}`}
                    </td>
                    <td className="px-4 text-right font-mono-tabular text-[var(--gsc-ink-muted)]">
                      {rec.createdAt.slice(0, 16).replace('T', ' ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
