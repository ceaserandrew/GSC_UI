import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, IdCard, RotateCcw, Trash2, X } from 'lucide-react';
import { CoverageMeter } from '../components/brand/CloudflareArt';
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

  const confirmedCount = store.items.filter((i) => !i.isDraft).length;

  return (
    <div className="gsc-page-enter max-w-[1200px] space-y-7">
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

        <div className="flex flex-wrap items-center gap-2">
          <ActionButton
            size="sm"
            variant="cf-primary"
            onClick={() => setPassportOpen(true)}
          >
            <IdCard className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>带走 Context Passport</span>
          </ActionButton>
          <button
            type="button"
            onClick={() => navigate('/sync')}
            className="h-8 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--shadow-btn-secondary)] px-3 text-[12px] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)] transition-all duration-75 cursor-pointer whitespace-nowrap tabular-nums"
          >
            已连接 {connectedCount} 个来源 ·{' '}
            {latestSyncIso ? `最后同步 ${formatRelativeTime(latestSyncIso)}` : '等待首次同步'}
          </button>
        </div>
      </section>

      {/* Cloudflare 风格 4 格结构化 KPI 标尺 */}
      <section className="cf-card grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--gsc-border)]">
        <div className="p-4 space-y-1">
          <div className="text-[12px] text-[var(--gsc-ink-muted)]">待你裁决提案</div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[22px] font-semibold font-mono-tabular text-[var(--gsc-tau)]">
              <AnimatedNumber value={pendingProposals.length} />
            </span>
            <span className="text-[11px] text-[var(--gsc-ink-muted)]">机器隔离态</span>
          </div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-[12px] text-[var(--gsc-ink-muted)]">活跃项目上下文</div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[22px] font-semibold font-mono-tabular text-[var(--gsc-ink-primary)]">
              <AnimatedNumber value={store.clusters.length} />
            </span>
            <span className="text-[11px] text-[var(--cf-orange)] font-medium">运行中</span>
          </div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-[12px] text-[var(--gsc-ink-muted)]">已确认事实条目</div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[22px] font-semibold font-mono-tabular text-[var(--gsc-ink-primary)]">
              <AnimatedNumber value={confirmedCount} />
            </span>
            <span className="text-[11px] text-[var(--gsc-ink-muted)]">
              含草稿 {draftItems.length} 条
            </span>
          </div>
        </div>
        <div className="p-4 space-y-1">
          <div className="text-[12px] text-[var(--gsc-ink-muted)]">近 24h 上下文变更</div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[22px] font-semibold font-mono-tabular text-[var(--cf-orange)]">
              +{todayCount}
            </span>
            <span className="text-[11px] text-[var(--gsc-ink-muted)]">实时轨迹</span>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6">
        <div className="cf-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-baseline justify-between">
            <span className="text-[14px] font-semibold">近 7 日上下文沉淀</span>
            <span className="text-[12px] font-mono-tabular text-[var(--cf-orange)]">
              今日 +{todayCount}
            </span>
          </div>

          <div className="relative h-28 pt-2 border-b border-[var(--gsc-border)] pb-1">
            {/* Subtle horizontal dashed baseline reference lines */}
            <div className="pointer-events-none absolute inset-x-0 top-3 bottom-6 flex flex-col justify-between" aria-hidden="true">
              <div className="border-t border-dashed border-[var(--gsc-border)]/75" />
              <div className="border-t border-dashed border-[var(--gsc-border)]/75" />
              <div className="border-t border-dashed border-[var(--gsc-border)]/75" />
            </div>

            <div className="relative z-10 flex items-end justify-between gap-2 h-full">
              {sevenDayBars.map((b) => {
                const heightPct = Math.round((b.count / maxBarCount) * 100);
                return (
                  <div
                    key={b.day}
                    className="group flex flex-1 flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] group-hover:text-[var(--gsc-ink-primary)] transition-colors">
                      {b.count}
                    </span>
                    <div
                      className="w-full rounded-[3px] transition-all duration-150"
                      style={{
                        height: `${Math.max(14, Math.round(heightPct * 0.62))}%`,
                        background: b.isToday
                          ? 'linear-gradient(180deg, #ff953d 0%, var(--cf-orange) 100%)'
                          : 'linear-gradient(180deg, var(--gsc-border-strong) 0%, var(--gsc-border) 100%)',
                        boxShadow: b.isToday
                          ? 'inset 0 1px 0 rgba(255,255,255,0.34), 0 1px 2px rgba(246,130,31,0.22)'
                          : 'inset 0 1px 0 rgba(255,255,255,0.2)',
                      }}
                    />
                    <span
                      className={`text-[11px] font-mono-tabular ${
                        b.isToday
                          ? 'font-semibold text-[var(--gsc-ink-primary)]'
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
        </div>

        <div className="cf-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">今天发生了什么</h2>
            <button
              type="button"
              onClick={() => navigate('/recent')}
              className="text-[12px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
            >
              查看最近记录 →
            </button>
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
                    className={`flex min-h-[42px] items-center justify-between gap-4 py-2 px-2 rounded-[6px] transition-colors duration-75 ${
                      clickable
                        ? 'hover:bg-[var(--gsc-surface-muted)]/75 cursor-pointer'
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
                    <span className="text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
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
              className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--shadow-btn-secondary)] p-1.5 text-[var(--gsc-ink-muted)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)] transition-all duration-75 cursor-pointer"
              aria-label="向左滚动项目"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => scrollStrip(1)}
              className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--shadow-btn-secondary)] p-1.5 text-[var(--gsc-ink-muted)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)] transition-all duration-75 cursor-pointer"
              aria-label="向右滚动项目"
            >
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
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
            className="flex gap-3.5 overflow-x-auto pb-2 scroll-smooth focus:outline-none"
          >
            {store.clusters.map((cluster) => {
              const answered = cluster.questions.filter(
                (q) => q.supportingItemIds.length > 0
              ).length;
              const total = cluster.questions.length;
              return (
                <button
                  key={cluster.id}
                  type="button"
                  onClick={() => navigate(`/clusters/${cluster.id}`)}
                  className="cf-card-interactive w-[280px] shrink-0 hover:border-[var(--cf-orange)] p-4 text-left flex flex-col justify-between min-h-[148px] cursor-pointer"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <ClusterSymbol symbol={cluster.symbol} size={17} />
                        <span className="text-[14px] font-semibold truncate text-[var(--gsc-ink-primary)]">
                          {cluster.name}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                        {cluster.itemIds.length} 份
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--gsc-ink-secondary)] line-clamp-2 leading-relaxed">
                      {cluster.definition}
                    </p>
                  </div>
                  <div className="pt-3 space-y-2">
                    {total > 0 && <CoverageMeter value={answered} max={total} accent="orange" />}
                    <div className="flex items-center justify-between">
                      <MemberDots members={cluster.members} users={store.users} />
                      <span className="text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                        {total > 0 ? `已答 ${answered}/${total}` : '尚无问题'}
                      </span>
                    </div>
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
        <section className="cf-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold">投喂草稿收件箱（可撤回轻确认）</h2>
              <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                随手丢入的链接与碎片默认存为草稿，随时一键转正为正式上下文或直接丢弃。
              </p>
            </div>
            <span className="text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)]">
              {draftItems.length} 条草稿
            </span>
          </div>

          <ul className="divide-y divide-[var(--gsc-border)] rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-3">
            {draftItems.map((draft) => (
              <li
                key={draft.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => navigate(`/raw/${draft.id}`)}
                  className="flex items-center gap-2.5 min-w-0 text-left hover:text-[var(--cf-blue)] cursor-pointer"
                >
                  <TypeIcon kind={draft.kind} size={14} className="text-[var(--gsc-ink-muted)]" />
                  <span className="text-[13px] font-medium truncate">{draft.title}</span>
                  <span className="text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                    {formatRelativeTime(draft.createdAt)}
                  </span>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <ActionButton
                    size="sm"
                    variant="outline"
                    onClick={() => gscActions.confirmDraftItem(draft.id)}
                  >
                    <Check className="h-3 w-3 text-[var(--gsc-emerald)]" strokeWidth={1.75} />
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
          <button
            type="button"
            onClick={() => navigate('/chat/chat_002')}
            className="text-[12px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
          >
            在对话流中集中裁决 →
          </button>
        </div>

        {/* 可撤销裁决轻量回退条 */}
        {store.lastVerdict && (
          <div className="cf-card flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-[12px]">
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
                variant="outline"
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
                  className="cf-card p-4 space-y-3"
                >
                  <div className="flex items-center justify-between text-[13px] font-semibold">
                    <span>{grp.label}</span>
                    <span className="text-[12px] font-mono-tabular text-[var(--gsc-tau)]">
                      {items.length} 条
                    </span>
                  </div>

                  <ul className="space-y-2">
                    {items.map((p) => (
                      <li
                        key={p.id}
                        className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/75 hover:bg-[var(--gsc-surface-muted)] p-3 space-y-2 transition-colors duration-75"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setVerdictTarget(p)}
                            className="text-left text-[13px] font-medium text-[var(--gsc-ink-primary)] hover:text-[var(--cf-blue)] transition-colors duration-75 cursor-pointer"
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
                            variant="outline"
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
