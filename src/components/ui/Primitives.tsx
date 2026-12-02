import React, { useEffect, useRef, useState } from 'react';
import type { ClusterMember, User } from '../../types/gsc';
import { CfCornerTicks, CfTechIllustration } from '../brand/CloudflareArt';

interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'cf-primary' | 'primary' | 'secondary' | 'outline' | 'ghost' | 'tau' | 'danger';
  size?: 'sm' | 'md';
}

/**
 * 统一按钮原语：Cloudflare 6px 利落圆角 + 顶部微高光倒角 + 按压微沉触感
 */
export const ActionButton: React.FC<ActionButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  ...props
}) => {
  const sizeClass =
    size === 'sm' ? 'h-8 px-3 text-[12px]' : 'h-9 px-4 text-[13px]';

  const variantClass =
    variant === 'cf-primary'
      ? 'bg-gradient-to-b from-[#ff8f33] to-[var(--cf-orange)] text-white hover:brightness-[1.04] border border-[var(--cf-orange-hover)]/40 shadow-[var(--shadow-btn-primary)]'
      : variant === 'primary'
      ? 'bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] hover:opacity-92 border border-transparent shadow-[var(--shadow-btn-secondary)]'
      : variant === 'tau'
      ? 'bg-gradient-to-b from-[#ea6da0] to-[var(--gsc-tau)] text-white hover:brightness-[1.04] border border-[var(--gsc-tau-hover)]/40 shadow-[var(--shadow-btn-tau)]'
      : variant === 'danger'
      ? 'bg-[var(--gsc-crimson)] text-white hover:opacity-92 border border-transparent shadow-[var(--shadow-btn-secondary)]'
      : variant === 'ghost'
      ? 'bg-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] border border-transparent'
      : variant === 'outline'
      ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] border border-[var(--gsc-border)] hover:border-[var(--gsc-border-strong)] hover:bg-[var(--gsc-surface-muted)]/60 shadow-[var(--shadow-btn-secondary)]'
      : 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-primary)] border border-[var(--gsc-border)] hover:border-[var(--gsc-border-strong)] shadow-[var(--shadow-btn-secondary)]';

  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-[6px] font-medium whitespace-nowrap shrink-0 transition-all duration-75 active:translate-y-[0.5px] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:active:translate-y-0 ${sizeClass} ${variantClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

/**
 * “待确认”伴灵粉标牌（仅在机器待裁决处出现，严格遵循 Zero-Pill 无胶囊规范）
 */
export const PendingMarker: React.FC<{ label?: string }> = ({ label = '待确认' }) => (
  <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--gsc-tau)] whitespace-nowrap shrink-0">
    <span className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-tau)]" aria-hidden="true" />
    <span>{label}</span>
  </span>
);

/**
 * 200ms 数字计数动画（Tier 0+）
 */
export const AnimatedNumber: React.FC<{ value: number; className?: string }> = ({
  value,
  className = '',
}) => {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const startVal = prevRef.current;
    if (startVal === value) return;
    prevRef.current = value;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(value);
      return;
    }

    const duration = 200;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const next = Math.round(startVal + (value - startVal) * progress);
      setDisplay(next);
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span className={`tabular-nums ${className}`}>{display}</span>;
};

/**
 * 成员首字母圆点组（最多 5 个圆点后接 +N）
 */
export const MemberDots: React.FC<{
  members: ClusterMember[];
  users: User[];
  maxVisible?: number;
}> = ({ members, users, maxVisible = 5 }) => {
  const visible = members.slice(0, maxVisible);
  const overflow = members.length - visible.length;

  return (
    <div className="inline-flex items-center -space-x-1.5">
      {visible.map((m, idx) => {
        const u = users.find((user) => user.id === m.userId);
        const initial = u?.initial ?? m.userId.replace('user_', '').slice(0, 1).toUpperCase();
        const bg = u?.color ?? '#475569';
        const title = u ? `${u.name}（${u.roleLabel}）` : m.userId;
        return (
          <span
            key={`${m.userId}-${idx}`}
            title={title}
            className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-medium text-white ring-2 ring-[var(--gsc-surface)]"
            style={{ backgroundColor: bg }}
          >
            {initial}
          </span>
        );
      })}
      {overflow > 0 && (
        <span className="inline-flex h-5 px-1.5 items-center justify-center rounded-full bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] text-[10px] font-medium text-[var(--gsc-ink-secondary)] ring-2 ring-[var(--gsc-surface)] tabular-nums">
          +{overflow}
        </span>
      )}
    </div>
  );
};

/**
 * 空态规范组件：高精等距线框插画 + 工程角标准星 + 可执行动词动作
 */
export const EmptyState: React.FC<{
  description: string;
  actionLabel: string;
  onAction: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}> = ({ description, actionLabel, onAction, secondaryLabel, onSecondaryAction }) => (
  <div className="relative flex flex-col sm:flex-row sm:items-center justify-between cf-card p-6 gap-5">
    <CfCornerTicks />
    <div className="space-y-3 min-w-0 relative z-10">
      <p className="text-[14px] text-[var(--gsc-ink-secondary)] leading-relaxed">{description}</p>
      <div className="flex flex-wrap items-center gap-2">
        <ActionButton variant="cf-primary" size="sm" onClick={onAction}>
          {actionLabel}
        </ActionButton>
        {secondaryLabel && onSecondaryAction && (
          <ActionButton variant="outline" size="sm" onClick={onSecondaryAction}>
            {secondaryLabel}
          </ActionButton>
        )}
      </div>
    </div>
    <CfTechIllustration variant="empty" className="hidden sm:block relative z-10" />
  </div>
);
