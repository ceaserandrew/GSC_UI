import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, IdCard, RotateCcw, Trash2, X } from 'lucide-react';
import { ContextPassportModal } from '../components/passport/ContextPassportModal';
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
import { DEMO_BASE_NOW_MS, formatRelativeTime } from '../utils/time';

export const OverviewPage: React.FC = () => {
  const store = useGscStore();
  const stripRef = useRef<HTMLDivElement>(null);
  const [verdictTarget, setVerdictTarget] = useState<Proposal | null>(null);
  const [passportOpen, setPassportOpen] = useState(false);

  const currentUser =
    store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];

  const pendingProposals = useMemo(
    () => store.proposals.filter((p) => p.status === 'pending'),
    [store.proposals]
  );

  const draftItems = useMemo(
    () => store.items.filter((i) => i.isDraft),
    [store.items]
  );

  const connectedCount = store.syncSources.filter((s) => s.status === 'connected').length;
  const latestSyncIso = useMemo(() => {
    if (store.syncSources.length === 0) return '';
    return [...store.syncSources].sort((a, b) =>
      b.lastSyncedAt.localeCompare(a.lastSyncedAt)
    )[0].lastSyncedAt;
  }, [store.syncSources]);

  // 基于真实 TraceEvent 时间戳聚合近 7 日上下文沉淀趋势
  const sevenDayBars = useMemo(() => {
    const dayMs = 86400000;
    const baseDayStart = new Date(DEMO_BASE_NOW_MS);
    baseDayStart.setUTCHours(0, 0, 0, 0);
    const todayStartMs = baseDayStart.getTime();

    const baselineHistory = [3, 5, 4, 6, 5, 7, 0];
    return Array.from({ length: 7 }, (_, idx) => {
      const offsetDays = 6 - idx;
      const winStart = todayStartMs - offsetDays * dayMs;
      const winEnd = winStart + dayMs;
      const d = new Date(winStart);
      const label =
        offsetDays === 0 ? '今天' : `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;

      const realHits = store.events.filter((e) => {
        const ts = new Date(e.createdAt).getTime();
        return ts >= winStart && ts < winEnd;
      }).length;

      return {
        day: label,
        count: baselineHistory[idx] + realHits,
        isToday: offsetDays === 0,
      };
    });
  }, [store.events]);

  const maxBarCount = Math.max(8, ...sevenDayBars.map((b) => b.count));
  const todayCount = sevenDayBars[sevenDayBars.length - 1]?.count ?? 0;

  const isDark = store.settings.theme === 'dark';

  const scrollStrip = (dir: -1 | 1) => {
    stripRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  const handleEventClick = (clusterId?: string, itemId?: string) => {
    if (clusterId) {
      navigate(`/clusters/${clusterId}`);
      return;
    }
    if (itemId) {
      const found = store.items.find((i) => i.id === itemId);
      if (found) {
        navigate(found.category === 'raw' ? `/raw/${found.id}` : `/objects/${found.id}`);
      }
    }
  };

  const proposalGroups = [
    { type: 'definition', label: '项目定义草案' },
    { type: 'group', label: '归组建议' },
    { type: 'rename', label: '重命名建议' },
    { type: 'tag', label: '标签与字段建议' },
  ] as const;

  return (
    <div className="gsc-page-enter max-w-[1200px] space-y-8">
      <section className="grid grid-cols-1 lg:grid-cols-[1fr_auto] items-end gap-4">
        <div className="space-y-1">
          <h1 className="text-[28px] font-semibold tracking-tight">
            {currentUser?.name ?? 'Ceaser'} 的工作台
          </h1>
          <p className="text-[14px] text-[var(--gsc-ink-secondary)]">
            今天有{' '}
            <AnimatedNumber
              value={pendingProposals.length}
              className="font-semibold text-[var(--gsc-tau)]"
            />{' '}
            条来自 {store.settings.companionName || 'Tau'} 的建议等待你裁决，
            {store.clusters.length} 个项目持续推进中。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() => setPassportOpen(true)}
          >
            <IdCard className="h-3.5 w-3.5 text-[var(--gsc-tau)]" strokeWidth={1.6} />
            <span>带走 Context Passport</span>
          </ActionButton>
          <button
            type="button"
            onClick={() => navigate('/sync')}
            className="rounded-[12px] bg-[var(--gsc-surface)] px-4 py-2 text-[12px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer whitespace-nowrap tabular-nums"
          >
            已连接 {connectedCount} 个来源 ·{' '}
            {latestSyncIso ? `最后同步 ${formatRelativeTime(latestSyncIso)}` : '等待首次同步'}
          </button>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6">
        <div className="rounded-[12px] bg-[var(--gsc-surface)] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-baseline justify-between">
            <span className="text-[14px] font-semibold">近 7 日上下文沉淀</span>
            <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
              今日 +{todayCount} 条变化
            </span>
          </div>

          <div className="flex items-end justify-between gap-2 h-28 pt-2">
            {sevenDayBars.map((b) => {
              const heightPct = Math.round((b.count / maxBarCount) * 100);
              return (
                <div
                  key={b.day}
                  className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end"
                >
                  <span className="text-[11px] text-[var(--gsc-ink-muted)] tabular-nums">
                    {b.count}
                  </span>
                  <div
                    className="w-full rounded-[4px] transition-all duration-200"
                    style={{
                      height: `${Math.max(14, Math.round(heightPct * 0.65))}%`,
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
              {store.events.slice(0, 5).map((evt) => {
                const clickable = Boolean(evt.clusterId || evt.itemId);
                return (
                  <li
                    key={evt.id}
                    onClick={() => handleEventClick(evt.clusterId, evt.itemId)}
                    className={`flex min-h-[44px] items-center justify-between gap-4 py-2 px-2 rounded-[8px] transition-colors ${
                      clickable
                        ? 'hover:bg-[var(--gsc-surface)]/60 cursor-pointer'
                        : ''
                    }`}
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
                );
              })}
            </ul>
          )}
        </div>
      </section>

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

      {draftItems.length > 0 && (
        <section className="rounded-[12px] bg-[var(--gsc-surface)] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold">投喂草稿收件箱（可撤回轻确认）</h2>
              <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                随手丢入的链接与碎片默认存为草稿，随时一键转正为正式上下文或直接丢弃。
              </p>
            </div>
            <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
              {draftItems.length} 条草稿
            </span>
          </div>

          <ul className="divide-y divide-[var(--gsc-border)]">
            {draftItems.map((draft) => (
              <li
                key={draft.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => navigate(`/raw/${draft.id}`)}
                  className="flex items-center gap-2.5 min-w-0 text-left hover:underline cursor-pointer"
                >
                  <TypeIcon kind={draft.kind} size={14} className="text-[var(--gsc-ink-muted)]" />
                  <span className="text-[13px] font-medium truncate">{draft.title}</span>
                  <span className="text-[12px] text-[var(--gsc-ink-muted)] shrink-0 tabular-nums">
                    {formatRelativeTime(draft.createdAt)}
                  </span>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() => gscActions.confirmDraftItem(draft.id)}
                  >
                    <Check className="h-3 w-3" strokeWidth={1.5} />
                    <span>转正</span>
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    onClick={() => gscActions.discardDraftItem(draft.id)}
                  >
                    <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                    <span>丢弃</span>
                  </ActionButton>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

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

        {/* 可撤销裁决轻量回退条 */}
        {store.lastVerdict && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-[var(--gsc-surface)] border border-[var(--gsc-border)] px-4 py-2.5 text-[12px]">
            <span className="text-[var(--gsc-ink-secondary)] truncate">
              刚刚已{store.lastVerdict.decision === 'accepted' ? '采纳' : '跳过'}：「
              <span className="font-medium text-[var(--gsc-ink-primary)]">
                {store.lastVerdict.proposalTitle}
              </span>
              」
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => gscActions.undoLastVerdict()}
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                <span>撤回本次裁决</span>
              </ActionButton>
              <button
                type="button"
                onClick={() => gscActions.dismissLastVerdict()}
                className="p-1 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                aria-label="关闭撤回提示"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        )}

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

      <ContextPassportModal
        open={passportOpen}
        onClose={() => setPassportOpen(false)}
      />
    </div>
  );
};
