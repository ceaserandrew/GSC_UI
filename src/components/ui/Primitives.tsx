import React, { useEffect, useRef, useState } from 'react';
import type { ClusterMember, User } from '../../types/gsc';

interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'tau' | 'danger';
  size?: 'sm' | 'md';
}

/**
 * 统一按钮原语：全站统一 8px 圆角，动词文案，150-200ms 过渡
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
    variant === 'primary'
      ? 'bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] hover:opacity-90'
      : variant === 'tau'
      ? 'bg-[var(--gsc-tau)] text-white hover:bg-[var(--gsc-tau-hover)]'
      : variant === 'danger'
      ? 'bg-[var(--gsc-crimson)] text-white hover:opacity-90'
      : variant === 'ghost'
      ? 'bg-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)]'
      : 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-border)]/45';

  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-[8px] font-medium whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${sizeClass} ${variantClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

/**
 * “待确认”伴灵粉标牌（仅在机器待裁决处出现）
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
        const bg = u?.color ?? '#6B7280';
        const title = u ? `${u.name}（${u.roleLabel}）` : m.userId;
        return (
          <span
            key={`${m.userId}-${idx}`}
            title={title}
            className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-medium text-white ring-2 ring-[var(--gsc-canvas)]"
            style={{ backgroundColor: bg }}
          >
            {initial}
          </span>
        );
      })}
      {overflow > 0 && (
        <span className="inline-flex h-5 px-1.5 items-center justify-center rounded-full bg-[var(--gsc-surface)] text-[10px] font-medium text-[var(--gsc-ink-secondary)] ring-2 ring-[var(--gsc-canvas)] tabular-nums">
          +{overflow}
        </span>
      )}
    </div>
  );
};

/**
 * 空态规范组件：一句说明 + 一个可执行动作（严禁“暂无数据”）
 */
export const EmptyState: React.FC<{
  description: string;
  actionLabel: string;
  onAction: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}> = ({ description, actionLabel, onAction, secondaryLabel, onSecondaryAction }) => (
  <div className="flex flex-col items-start justify-center rounded-[12px] bg-[var(--gsc-surface)] p-6 gap-3">
    <p className="text-[14px] text-[var(--gsc-ink-secondary)]">{description}</p>
    <div className="flex items-center gap-2">
      <ActionButton variant="primary" size="sm" onClick={onAction}>
        {actionLabel}
      </ActionButton>
      {secondaryLabel && onSecondaryAction && (
        <ActionButton variant="ghost" size="sm" onClick={onSecondaryAction}>
          {secondaryLabel}
        </ActionButton>
      )}
    </div>
  </div>
);
