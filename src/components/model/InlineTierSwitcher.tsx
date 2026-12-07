import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Crown, Lock, SlidersHorizontal } from 'lucide-react';
import { MODEL_TIERS, getPlanSpec } from '../../data/plans';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type { ModelTierId } from '../../types/gsc';
import { PROVIDER_CATALOG, ProviderLogo } from '../brand/ProviderLogos';
import { emitTactileToast } from '../ui/Primitives';

interface InlineTierSwitcherProps {
  compact?: boolean;
}

export const InlineTierSwitcher: React.FC<InlineTierSwitcherProps> = ({
  compact = false,
}) => {
  const store = useGscStore();
  const s = store.settings;
  const sub = store.subscription;
  const planSpec = getPlanSpec(sub.plan);
  const canCustomApi = planSpec.allowCustomApi;
  const isCustomMode = s.modelSourceMode === 'custom_api' && canCustomApi;
  const activeTier: ModelTierId = s.modelTier ?? 'heavy';

  const [popoverOpen, setPopoverOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!popoverOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopoverOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [popoverOpen]);

  const handleSelectTier = (tier: ModelTierId) => {
    gscActions.selectModelTier(tier);
  };

  return (
    <div ref={wrapRef} className="relative inline-flex items-center gap-1">
      {/* Direct 1-click inline tier switcher (Fast / Heavy / MAX backed by DeepSeek) */}
      <div
        role="group"
        aria-label="模型挡位快速切换"
        className="inline-flex h-7 items-center rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/75 p-0.5"
      >
        <span
          className="inline-flex items-center justify-center pl-1.5 pr-1 shrink-0"
          title="默认托管 DeepSeek 推理引擎"
        >
          <ProviderLogo
            id={isCustomMode ? s.providerId : 'deepseek'}
            size={13}
            className="rounded-[3px]"
          />
        </span>
        {MODEL_TIERS.map((tier) => {
          const active = !isCustomMode && activeTier === tier.id;
          return (
            <button
              key={tier.id}
              type="button"
              onClick={() => handleSelectTier(tier.id)}
              aria-pressed={active}
              title={`${tier.label} · ${tier.engineLabel}（${tier.latencyHint}）`}
              className={`h-6 rounded-[6px] px-2 text-[11.5px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                  : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
              }`}
            >
              <span className="inline-flex items-center gap-1">
                <span>{tier.label}</span>
                {tier.id === 'max' && active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--cf-orange)]" aria-hidden="true" />
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Optional details / Plus custom API switcher */}
      <button
        type="button"
        onClick={() => setPopoverOpen((v) => !v)}
        aria-expanded={popoverOpen}
        aria-haspopup="dialog"
        title="查看挡位额度或切换自定义 API"
        className={`inline-flex h-7 items-center gap-1 rounded-[8px] px-1.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
          popoverOpen
            ? 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-primary)]'
            : 'text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)]'
        }`}
      >
        {isCustomMode ? (
          <span className="max-w-[92px] truncate text-[var(--gsc-ink-primary)] font-semibold">
            {s.modelName}
          </span>
        ) : (
          !compact && (
            <span className="hidden md:inline font-mono-tabular">
              {sub.tierUsage[activeTier].limit - sub.tierUsage[activeTier].used} 余量
            </span>
          )
        )}
        <ChevronDown
          className={`h-3 w-3 transition-transform duration-150 ${
            popoverOpen ? 'rotate-180' : ''
          }`}
          strokeWidth={2}
        />
      </button>

      {popoverOpen && (
        <div
          role="dialog"
          aria-label="模型挡位额度与自定义 API"
          className="cf-card absolute left-0 bottom-full mb-2 z-50 w-[min(360px,calc(100vw-40px))] overflow-hidden"
          style={{ boxShadow: 'var(--shadow-overlay)' }}
        >
          <div className="flex items-center justify-between border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <ProviderLogo id="deepseek" size={16} />
              <span className="text-[12px] font-bold text-[var(--gsc-ink-primary)]">
                DeepSeek 托管挡位额度
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setPopoverOpen(false);
                navigate('/billing');
              }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--cf-orange)] hover:underline cursor-pointer shrink-0"
            >
              <span>{planSpec.name} 套餐</span>
              <span>· 升级</span>
            </button>
          </div>

          <div className="p-2 space-y-1">
            {MODEL_TIERS.map((tier) => {
              const active = !isCustomMode && activeTier === tier.id;
              const usage = sub.tierUsage[tier.id];
              const pct = Math.min(100, Math.round((usage.used / Math.max(1, usage.limit)) * 100));
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => {
                    handleSelectTier(tier.id);
                    setPopoverOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-[9px] px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-primary)]'
                      : 'hover:bg-[var(--gsc-surface-muted)]/60 text-[var(--gsc-ink-secondary)]'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[12.5px] font-bold text-[var(--gsc-ink-primary)]">
                        {tier.label}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                        {tier.engineLabel}
                      </span>
                      <span className="text-[10.5px] text-[var(--gsc-ink-muted)]">
                        · {tier.latencyHint}
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-[var(--gsc-border)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--cf-orange)] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                      {usage.used}/{usage.limit}
                    </span>
                    {active && (
                      <Check className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={2.2} />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="border-t border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/30 px-3.5 py-2.5">
            {canCustomApi ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="font-semibold text-[var(--gsc-ink-primary)] inline-flex items-center gap-1.5">
                    <Crown className="h-3.5 w-3.5 text-[var(--cf-orange)]" />
                    <span>自定义第三方 API（已解锁）</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPopoverOpen(false);
                      navigate('/settings/model');
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--cf-orange)] hover:underline cursor-pointer"
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    <span>密钥与路由设置</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {PROVIDER_CATALOG.slice(0, 6).map((p) => {
                    const selected = isCustomMode && s.providerId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          const ok = gscActions.selectStartModel({
                            providerId: p.id,
                            provider: p.label,
                            modelName: p.models[0],
                            baseUrl: p.defaultUrl,
                          });
                          if (ok) {
                            emitTactileToast(`已切换自定义模型 ${p.models[0]}`, 'info');
                            setPopoverOpen(false);
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-[7px] border px-2 py-1 text-[11px] cursor-pointer transition-colors ${
                          selected
                            ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)] text-[var(--gsc-ink-primary)] font-semibold'
                            : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                        }`}
                      >
                        <ProviderLogo id={p.id} size={12} />
                        <span>{p.label.replace('Google ', '').replace('Anthropic ', '')}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--gsc-ink-secondary)] min-w-0">
                  <Lock className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] shrink-0" />
                  <span className="truncate">自定义外部 API 仅限 Plus 及以上套餐</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPopoverOpen(false);
                    navigate('/billing?plan=plus');
                  }}
                  className="rounded-[7px] bg-[var(--cf-orange)] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[var(--cf-orange-hover)] transition-colors cursor-pointer shrink-0"
                >
                  升级 Plus
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
