import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { VerdictModal } from '../components/proposals/VerdictModal';
import {
  ActionButton,
  AnimatedNumber,
  EmptyState,
  MemberDots,
  PendingMarker,
} from '../components/ui/Primitives';
import { ClusterSymbol, TypeIcon } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { Proposal } from '../types/gsc';
import { formatRelativeTime } from '../utils/time';

const SEVEN_DAYS_BARS = [
  { day: '11/24', count: 3 },
  { day: '11/25', count: 5 },
  { day: '11/26', count: 4 },
  { day: '11/27', count: 6 },
  { day: '11/28', count: 5 },
  { day: '11/29', count: 8 },
  { day: '今天', count: 9, isToday: true },
];

export const OverviewPage: React.FC = () => {
  const store = useGscStore();
  const stripRef = useRef<HTMLDivElement>(null);
  const [verdictTarget, setVerdictTarget] = useState<Proposal | null>(null);

  const pendingProposals = useMemo(
    () => store.proposals.filter((p) => p.status === 'pending'),
    [store.proposals]
  );

  const connectedCount = store.syncSources.filter((s) => s.status === 'connected').length;
  const isDark = store.settings.theme === 'dark';

  const scrollStrip = (dir: -1 | 1) => {
    stripRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  const proposalGroups = [
    { type: 'definition', label: '项目定义草案' },
    { type: 'group', label: '归组建议' },
    { type: 'rename', label: '重命名建议' },
    { type: 'tag', label: '标签与字段建议' },
  ] as const;

  return (
    <div className="gsc-page-enter max-w-[1200px] space-y-8">
      {/* 1. 欢迎区 + 源行 */}
      <section className="grid grid-cols-1 lg:grid-cols-[1fr_auto] items-end gap-4">
        <div className="space-y-1">
          <h1 className="text-[28px] font-semibold tracking-tight">
            Ceaser 的工作台
          </h1>
          <p className="text-[14px] text-[var(--gsc-ink-secondary)]">
            今天有 <AnimatedNumber value={pendingProposals.length} className="font-semibold text-[var(--gsc-tau)]" /> 条机器建议等待你裁决，{store.clusters.length} 个项目持续推进中。
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/sync')}
          className="rounded-[12px] bg-[var(--gsc-surface)] px-4 py-2.5 text-[12px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer whitespace-nowrap"
        >
          已连接 {connectedCount} 个来源 · 最后同步 3 小时前
        </button>
      </section>

      {/* 2. 数据卡（7 日柱状 + 今日强调） + 活动流（叙事短句） */}
      <section className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6">
        {/* 7 日柱状数据卡 */}
        <div className="rounded-[12px] bg-[var(--gsc-surface)] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-baseline justify-between">
            <span className="text-[14px] font-semibold">近 7 日上下文沉淀</span>
            <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
              今日 +9 条变化
            </span>
          </div>

          <div className="flex items-end justify-between gap-2 h-28 pt-2">
            {SEVEN_DAYS_BARS.map((b) => {
              const heightPct = Math.round((b.count / 10) * 100);
              return (
                <div key={b.day} className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[11px] text-[var(--gsc-ink-muted)] tabular-nums">
                    {b.count}
                  </span>
                  <div
                    className="w-full rounded-[4px] transition-all duration-200"
                    style={{
                      height: `${Math.max(16, heightPct * 0.65)}%`,
                      backgroundColor: b.isToday ? 'var(--gsc-tau)' : 'var(--gsc-border)',
                    }}
                  />
                  <span
                    className={`text-[11px] tabular-nums ${
                      b.isToday
                        ? 'font-medium text-[var(--gsc-ink-primary)]'
                        : 'text-[var(--gsc-ink-muted)]'
                    }`}
                  >
                    {b.day}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 活动流：人话短句 + 来源图标 + 时间 */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold">今天发生了什么</h2>
            <ActionButton size="sm" variant="ghost" onClick={() => navigate('/recent')}>
              最近打开
            </ActionButton>
          </div>

          {store.events.length === 0 ? (
            <EmptyState
              description="工作台还没有活动记录，去导入材料或发起一次对话。"
              actionLabel="回到开始页"
              onAction={() => navigate('/')}
            />
          ) : (
            <ul className="divide-y divide-[var(--gsc-border)]">
              {store.events.slice(0, 5).map((evt) => (
                <li
                  key={evt.id}
                  onClick={() => evt.clusterId && navigate(`/clusters/${evt.clusterId}`)}
                  className="flex min-h-[44px] items-center justify-between gap-4 py-2 px-2 rounded-[8px] hover:bg-[var(--gsc-surface)]/60 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <TypeIcon
                      kind={evt.sourceIcon}
                      size={15}
                      className="text-[var(--gsc-ink-muted)]"
                    />
                    <span className="text-[13px] text-[var(--gsc-ink-primary)] truncate">
                      {evt.narrative}
                    </span>
                  </div>
                  <span className="text-[12px] text-[var(--gsc-ink-muted)] shrink-0 tabular-nums">
                    {formatRelativeTime(evt.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* 3. 项目横滑区（无边界渐变，不给卡片描边，支持拖拽/←→键） */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold">活跃项目</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollStrip(-1)}
              className="rounded-[8px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              aria-label="向左滚动项目"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => scrollStrip(1)}
              className="rounded-[8px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              aria-label="向右滚动项目"
            >
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div className="relative">
          <div
            ref={stripRef}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') scrollStrip(-1);
              if (e.key === 'ArrowRight') scrollStrip(1);
            }}
            className="flex gap-4 overflow-x-auto pb-2 scroll-smooth focus:outline-none"
          >
            {store.clusters.map((cluster) => {
              const answered = cluster.questions.filter(
                (q) => q.supportingItemIds.length > 0
              ).length;
              const total = cluster.questions.length;
              const bg = isDark ? cluster.darkTintHex : cluster.tintHex;
              return (
                <button
                  key={cluster.id}
                  type="button"
                  onClick={() => navigate(`/clusters/${cluster.id}`)}
                  style={{ backgroundColor: bg }}
                  className="w-[272px] shrink-0 rounded-[12px] p-4 text-left flex flex-col justify-between min-h-[144px] transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <ClusterSymbol symbol={cluster.symbol} size={18} />
                      <span className="text-[14px] font-semibold truncate">
                        {cluster.name}
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--gsc-ink-secondary)] line-clamp-2">
                      {cluster.definition}
                    </p>
                  </div>
                  <div className="pt-3 flex items-center justify-between">
                    <MemberDots members={cluster.members} users={store.users} />
                    <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                      {total > 0 ? `已答 ${answered} / ${total}` : '尚无问题'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
          <div
            className="pointer-events-none absolute right-0 top-0 bottom-2 w-12"
            style={{
              background:
                'linear-gradient(to left, var(--gsc-canvas), transparent)',
            }}
          />
        </div>
      </section>

      {/* 4. 下沉区：待你裁决的提案（按类型分组） */}
      <section className="space-y-4 pb-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[16px] font-semibold">待你裁决的提案</h2>
            {pendingProposals.length > 0 && (
              <PendingMarker label={`${pendingProposals.length} 条待确认`} />
            )}
          </div>
          <ActionButton size="sm" variant="ghost" onClick={() => navigate('/chat/chat_002')}>
            在对话流中集中裁决
          </ActionButton>
        </div>

        {pendingProposals.length === 0 ? (
          <EmptyState
            description="所有机器建议均已由你裁决完毕，当前没有积压提案。"
            actionLabel="去「智能床垫」用材料起草新草案"
            onAction={() => navigate('/clusters/cluster_001')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {proposalGroups.map((grp) => {
              const items = pendingProposals.filter((p) => p.type === grp.type);
              if (items.length === 0) return null;
              return (
                <div
                  key={grp.type}
                  className="rounded-[12px] bg-[var(--gsc-surface)] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between text-[13px] font-medium">
                    <span>{grp.label}</span>
                    <span className="text-[12px] text-[var(--gsc-tau)] tabular-nums">
                      {items.length} 条
                    </span>
                  </div>

                  <ul className="space-y-2">
                    {items.map((p) => (
                      <li
                        key={p.id}
                        className="rounded-[8px] bg-[var(--gsc-canvas)] p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setVerdictTarget(p)}
                            className="text-left text-[13px] font-medium text-[var(--gsc-ink-primary)] hover:underline cursor-pointer"
                          >
                            {p.title}
                          </button>
                          <PendingMarker />
                        </div>
                        <p className="text-[12px] text-[var(--gsc-ink-muted)] line-clamp-2">
                          {p.reason}
                        </p>
                        <div className="flex items-center gap-2 pt-0.5">
                          <ActionButton
                            size="sm"
                            variant="tau"
                            onClick={() => gscActions.adjudicateProposal(p.id, 'accepted')}
                          >
                            <Check className="h-3 w-3" strokeWidth={1.5} />
                            <span>采用</span>
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            variant="secondary"
                            onClick={() => gscActions.adjudicateProposal(p.id, 'rejected')}
                          >
                            <X className="h-3 w-3" strokeWidth={1.5} />
                            <span>不用</span>
                          </ActionButton>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <VerdictModal
        proposal={verdictTarget}
        onClose={() => setVerdictTarget(null)}
        onAdjudicate={(id, decision) => gscActions.adjudicateProposal(id, decision)}
      />
    </div>
  );
};
