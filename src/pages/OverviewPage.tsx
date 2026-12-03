import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  FilePlus2,
  FolderPlus,
  IdCard,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { CoverageMeter } from '../components/brand/CloudflareArt';
import { OverviewAnalyticsDeck } from '../components/overview/OverviewAnalyticsDeck';
import { OverviewCommandDock } from '../components/overview/OverviewCommandDock';
import {
  OverviewInspectorDrawer,
  type OverviewInspectorTarget,
} from '../components/overview/OverviewInspectorDrawer';
import { ContextPassportModal } from '../components/passport/ContextPassportModal';
import { VerdictModal } from '../components/proposals/VerdictModal';
import {
  ActionButton,
  emitTactileToast,
  EmptyState,
  inertialScrollIntoView,
  MemberDots,
  PendingMarker,
  SegmentedControl,
  useInertialScroll,
} from '../components/ui/Primitives';
import { ClusterSymbol, TypeIcon } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { AxisType, ChatMentionRef, Cluster, Proposal } from '../types/gsc';
import {
  computeOverviewAnalytics,
  type MaterialTrackFilter,
} from '../utils/overviewAnalytics';
import { buildContextPassport } from '../utils/passport';
import { formatRelativeTime } from '../utils/time';

type ActionFocusTab =
  | 'all'
  | 'proposals'
  | 'drafts'
  | 'projects'
  | 'materials'
  | 'events';

type ProposalSettlementPhase =
  | 'accepted'
  | 'rejected'
  | 'collapsing-accepted'
  | 'collapsing-rejected';

type DraftSettlementPhase =
  | 'confirmed'
  | 'discarded'
  | 'collapsing-confirmed'
  | 'collapsing-discarded';

export const OverviewPage: React.FC = () => {
  const store = useGscStore();
  const stripRef = useRef<HTMLDivElement>(null);
  const proposalsSectionRef = useRef<HTMLDivElement>(null);
  const draftsSectionRef = useRef<HTMLDivElement>(null);
  const projectsSectionRef = useRef<HTMLElement>(null);
  const materialsSectionRef = useRef<HTMLDivElement>(null);
  const commandDockRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<number[]>([]);

  const [verdictTarget, setVerdictTarget] = useState<Proposal | null>(null);
  const [passportOpen, setPassportOpen] = useState(false);
  const [copiedPassport, setCopiedPassport] = useState(false);

  const [inspectorTarget, setInspectorTarget] =
    useState<OverviewInspectorTarget>(null);
  const [focusTab, setFocusTab] = useState<ActionFocusTab>('all');
  const [trackFilter, setTrackFilter] = useState<MaterialTrackFilter>('all');
  const [axisFilter, setAxisFilter] = useState<AxisType | 'all'>('all');
  const [showAllProposals, setShowAllProposals] = useState(false);

  const [settledProposals, setSettledProposals] = useState<
    Record<string, ProposalSettlementPhase>
  >({});
  const [settledDrafts, setSettledDrafts] = useState<
    Record<string, DraftSettlementPhase>
  >({});

  const [inlineDraftText, setInlineDraftText] = useState('');
  const [copiedCloudUri, setCopiedCloudUri] = useState<string | null>(null);
  const [externalTauPrompt, setExternalTauPrompt] = useState<{
    text: string;
    mentions?: ChatMentionRef[];
    nonce: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const currentUser =
    store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];
  const companionName = store.settings.companionName || 'Tau';

  const analytics = useMemo(() => computeOverviewAnalytics(store), [store]);
  const { scrollBySmooth: scrollStripBy } = useInertialScroll(stripRef, {
    axis: 'x',
    damping: 4.5,
    dragThrow: true,
  });

  const scrollStrip = (dir: -1 | 1) => {
    scrollStripBy(dir * 360);
  };

  const handleCopySummary = () => {
    const compiled = buildContextPassport(store, { format: 'prompt' });
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(compiled.content);
    }
    setCopiedPassport(true);
    emitTactileToast('已复制工作台上下文摘要到剪贴板', 'success');
    window.setTimeout(() => setCopiedPassport(false), 2000);
  };

  const handleCopyUri = (uri: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(uri);
    }
    setCopiedCloudUri(uri);
    emitTactileToast('云端视觉地址已复制', 'success');
    window.setTimeout(() => setCopiedCloudUri(null), 1800);
  };

  // 两段式高权重裁决动画：定格确认 (280ms) -> 平滑收起 (220ms) -> 写入状态
  const handleWeightedAdjudicate = (
    proposal: Proposal,
    decision: 'accepted' | 'rejected'
  ) => {
    if (settledProposals[proposal.id]) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.classList.contains('reduce-motion'));

    if (prefersReduced) {
      gscActions.adjudicateProposal(proposal.id, decision);
      emitTactileToast(
        decision === 'accepted'
          ? `已采纳「${proposal.title}」`
          : `已归档跳过「${proposal.title}」`,
        decision === 'accepted' ? 'tau' : 'info'
      );
      return;
    }

    setSettledProposals((prev) => ({ ...prev, [proposal.id]: decision }));

    const t1 = window.setTimeout(() => {
      setSettledProposals((prev) => ({
        ...prev,
        [proposal.id]:
          decision === 'accepted' ? 'collapsing-accepted' : 'collapsing-rejected',
      }));
    }, 260);

    const t2 = window.setTimeout(() => {
      gscActions.adjudicateProposal(proposal.id, decision);
      setSettledProposals((prev) => {
        const next = { ...prev };
        delete next[proposal.id];
        return next;
      });
      emitTactileToast(
        decision === 'accepted'
          ? `已采纳「${proposal.title}」`
          : `已归档跳过「${proposal.title}」`,
        decision === 'accepted' ? 'tau' : 'info'
      );
    }, 620);

    timersRef.current.push(t1, t2);
  };

  // 草稿转正 / 丢弃同样具备定格确认再平滑收起手感
  const handleWeightedDraftAction = (
    draftId: string,
    draftTitle: string,
    action: 'confirmed' | 'discarded'
  ) => {
    if (settledDrafts[draftId]) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.classList.contains('reduce-motion'));

    if (prefersReduced) {
      if (action === 'confirmed') {
        gscActions.confirmDraftItem(draftId);
        emitTactileToast(`已将「${draftTitle}」转正入库`, 'success');
      } else {
        gscActions.discardDraftItem(draftId);
        emitTactileToast(`已丢弃草稿「${draftTitle}」`, 'info');
      }
      return;
    }

    setSettledDrafts((prev) => ({ ...prev, [draftId]: action }));

    const t1 = window.setTimeout(() => {
      setSettledDrafts((prev) => ({
        ...prev,
        [draftId]:
          action === 'confirmed' ? 'collapsing-confirmed' : 'collapsing-discarded',
      }));
    }, 220);

    const t2 = window.setTimeout(() => {
      if (action === 'confirmed') {
        gscActions.confirmDraftItem(draftId);
        emitTactileToast(`已将「${draftTitle}」转正入库`, 'success');
      } else {
        gscActions.discardDraftItem(draftId);
        emitTactileToast(`已丢弃草稿「${draftTitle}」`, 'info');
      }
      setSettledDrafts((prev) => {
        const next = { ...prev };
        delete next[draftId];
        return next;
      });
    }, 580);

    timersRef.current.push(t1, t2);
  };

  const handleFocusZone = (
    zone: 'proposals' | 'drafts' | 'projects' | 'materials'
  ) => {
    setFocusTab('all');
    window.requestAnimationFrame(() => {
      const targetEl =
        zone === 'proposals'
          ? proposalsSectionRef.current
          : zone === 'drafts'
          ? draftsSectionRef.current
          : zone === 'projects'
          ? projectsSectionRef.current
          : materialsSectionRef.current;
      inertialScrollIntoView(targetEl ?? null, 20);
    });
  };

  const handleAskTauAboutCluster = (cluster: Cluster) => {
    const mention: ChatMentionRef = {
      id: cluster.id,
      label: cluster.name,
      kind: 'cluster',
      clusterId: cluster.id,
    };
    setExternalTauPrompt({
      text: `帮我梳理「${cluster.name}」的现状、关键依据与待补齐缺口`,
      mentions: [mention],
      nonce: Date.now(),
    });
    inertialScrollIntoView(commandDockRef.current, 20);
  };

  const handleEventClick = (clusterId?: string, itemId?: string) => {
    if (itemId && analytics.activeItems.some((i) => i.id === itemId)) {
      setInspectorTarget({ kind: 'item', itemId });
      return;
    }
    if (clusterId && store.clusters.some((c) => c.id === clusterId)) {
      setInspectorTarget({ kind: 'cluster', clusterId });
    }
  };

  const handleInlineDraftSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inlineDraftText.trim();
    if (!clean) return;
    const res = gscActions.quickFeedDrop(clean);
    setInlineDraftText('');
    if (res) {
      emitTactileToast(`已存入草稿「${res.item.title}」`, 'success');
    }
  };

  const proposalGroups = [
    { type: 'pipeline_doc', label: '标准化文档定稿（采纳后清理原件）' },
    { type: 'definition', label: '项目定义草案' },
    { type: 'group', label: '归组建议' },
    { type: 'rename', label: '重命名建议' },
    { type: 'tag', label: '标签与字段建议' },
  ] as const;

  const filteredMaterials = useMemo(() => {
    return [...analytics.activeItems]
      .filter((item) => {
        if (axisFilter !== 'all' && (item.axis ?? '信息') !== axisFilter) {
          return false;
        }
        if (trackFilter === 'cloud_visual') {
          return item.storageMode === 'cloud_visual' || Boolean(item.cloudAsset);
        }
        if (trackFilter === 'canonical_doc') {
          return item.storageMode === 'canonical_doc';
        }
        if (trackFilter === 'standard_raw') {
          return (
            item.category === 'raw' &&
            item.storageMode !== 'cloud_visual' &&
            !item.cloudAsset
          );
        }
        return true;
      })
      .sort((a, b) => b.lastTouchedAt.localeCompare(a.lastTouchedAt));
  }, [analytics.activeItems, axisFilter, trackFilter]);

  const displayedMaterials =
    focusTab === 'materials'
      ? filteredMaterials.slice(0, 24)
      : filteredMaterials.slice(0, 6);

  const displayedEvents =
    focusTab === 'events' ? store.events.slice(0, 20) : store.events.slice(0, 6);

  const focusTabs: Array<{ id: ActionFocusTab; label: string; count?: number }> = [
    { id: 'all', label: '全部行动' },
    { id: 'proposals', label: '待拍板', count: analytics.pendingProposals.length },
    { id: 'drafts', label: '草稿箱', count: analytics.draftItems.length },
    { id: 'projects', label: '推进项目', count: store.clusters.length },
    { id: 'materials', label: '资料与云图', count: analytics.activeItems.length },
    { id: 'events', label: '动态', count: store.events.length },
  ];

  const showProposals = focusTab === 'all' || focusTab === 'proposals';
  const showDrafts = focusTab === 'all' || focusTab === 'drafts';
  const showProjects = focusTab === 'all' || focusTab === 'projects';
  const showMaterials = focusTab === 'all' || focusTab === 'materials';
  const showEvents = focusTab === 'all' || focusTab === 'events';

  const pendingToRender =
    focusTab === 'all' && !showAllProposals && analytics.pendingProposals.length > 4
      ? analytics.pendingProposals.slice(0, 4)
      : analytics.pendingProposals;

  return (
    <div className="gsc-page-enter max-w-[1240px] space-y-6 pb-12">
      {/* 1. 顶部工作台标题 & 高频导出条 */}
      <section className="grid grid-cols-1 lg:grid-cols-[1fr_auto] items-end gap-4">
        <div className="space-y-1">
          <h1 className="text-[26px] sm:text-[28px] font-semibold tracking-tight text-balance">
            {currentUser?.name ?? 'Ceaser'} 的工作台
          </h1>
          <p className="text-[13.5px] text-[var(--gsc-ink-secondary)]">
            今天有{' '}
            <span className="font-semibold font-mono-tabular text-[var(--gsc-tau)]">
              {analytics.pendingProposals.length}
            </span>{' '}
            条来自 {companionName} 的建议等待你拍板，{store.clusters.length} 个项目推进中，单页即可完成全流程处理。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ActionButton
            size="sm"
            variant="outline"
            onClick={() => gscActions.openAddMaterialModal()}
          >
            <FilePlus2
              className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0"
              strokeWidth={1.7}
            />
            <span>添加资料</span>
          </ActionButton>
          <ActionButton
            size="sm"
            variant="outline"
            onClick={handleCopySummary}
          >
            {copiedPassport ? (
              <Check className="h-3.5 w-3.5 text-[var(--gsc-emerald)] shrink-0" strokeWidth={1.8} />
            ) : (
              <Copy className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            )}
            <span>{copiedPassport ? '已复制上下文' : '复制上下文'}</span>
          </ActionButton>
          <ActionButton
            size="sm"
            variant="cf-primary"
            onClick={() => setPassportOpen(true)}
          >
            <IdCard className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
            <span>带走 Context Passport</span>
          </ActionButton>
        </div>
      </section>

      {/* 2. 顶部合一指令栏（提问不强跳 + 实时检索 + 随手记 + 拖拽直传） */}
      <div ref={commandDockRef}>
        <OverviewCommandDock
          externalTauPrompt={externalTauPrompt}
          onOpenCluster={(clusterId) =>
            setInspectorTarget({ kind: 'cluster', clusterId })
          }
          onOpenItem={(itemId) => setInspectorTarget({ kind: 'item', itemId })}
          onOpenVerdict={(proposal) => setVerdictTarget(proposal)}
        />
      </div>

      {/* 3 & 4. 上半区：全局数据看板区（保留并扩展） */}
      <OverviewAnalyticsDeck
        analytics={analytics}
        activeTrackFilter={trackFilter}
        activeAxisFilter={axisFilter}
        onSelectTrackFilter={setTrackFilter}
        onSelectAxisFilter={setAxisFilter}
        onOpenCluster={(clusterId) =>
          setInspectorTarget({ kind: 'cluster', clusterId })
        }
        onFocusZone={handleFocusZone}
      />

      {/* 5. 分界线与工作区聚焦切换条（数据面板下方开启行动工作区） */}
      <section aria-label="行动与处理工作区" className="pt-2 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border)] pb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
              工作区行动与内容处理
            </h2>
            <span className="text-[12px] text-[var(--gsc-ink-muted)] hidden sm:inline">
              · 点击任意卡片或条目均在右侧抽屉就地打开
            </span>
          </div>

          <SegmentedControl<ActionFocusTab>
            ariaLabel="行动区视图筛选"
            value={focusTab}
            onChange={setFocusTab}
            options={focusTabs}
            className="flex-wrap"
          />
        </div>

        <div key={focusTab} className="gsc-tab-glide space-y-5">
        {/* 6A & 6B: 待拍板提案 + 随手记与草稿收件箱 */}
        {(showProposals || showDrafts) && (
          <div
            className={`grid grid-cols-1 gap-5 ${
              showProposals && showDrafts ? 'lg:grid-cols-[1.35fr_1fr]' : ''
            }`}
          >
            {/* 6A: 待你拍板的建议 */}
            {showProposals && (
              <div ref={proposalsSectionRef} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-[15px] font-semibold">待你拍板的建议</h3>
                    {analytics.pendingProposals.length > 0 && (
                      <PendingMarker
                        label={`${analytics.pendingProposals.length} 条待确认`}
                      />
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/chat/chat_002')}
                    className="text-[12px] font-medium text-[var(--cf-blue)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    在对话流中集中裁决 →
                  </button>
                </div>

                {store.lastVerdict && (
                  <div className="cf-card flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-[12px]">
                    <span className="text-[var(--gsc-ink-secondary)] truncate">
                      刚刚已
                      {store.lastVerdict.decision === 'accepted' ? '采纳' : '跳过'}
                      ：「
                      <span className="font-medium text-[var(--gsc-ink-primary)]">
                        {store.lastVerdict.proposalTitle}
                      </span>
                      」
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <ActionButton
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          gscActions.undoLastVerdict();
                          emitTactileToast('已撤回上一次裁决', 'info');
                        }}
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

                {analytics.pendingProposals.length === 0 ? (
                  <EmptyState
                    description="所有机器建议均已由你拍板完毕，当前没有积压提案。"
                    actionLabel="打开智能床垫补充新材料"
                    onAction={() =>
                      setInspectorTarget({
                        kind: 'cluster',
                        clusterId: store.clusters[0]?.id ?? 'cluster_001',
                      })
                    }
                  />
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {proposalGroups.map((grp) => {
                        const groupItems = pendingToRender.filter(
                          (p) => p.type === grp.type
                        );
                        if (groupItems.length === 0) return null;
                        return (
                          <div key={grp.type} className="cf-card p-4 space-y-2.5">
                            <div className="flex items-center justify-between text-[12.5px] font-semibold">
                              <span className="truncate">{grp.label}</span>
                              <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-tau)] shrink-0 ml-2">
                                {groupItems.length} 条
                              </span>
                            </div>

                            <ul className="space-y-2">
                              {groupItems.map((p) => {
                                const phase = settledProposals[p.id];
                                const isSettling = Boolean(phase);
                                const isAccepted =
                                  phase === 'accepted' || phase === 'collapsing-accepted';
                                const isCollapsed =
                                  phase === 'collapsing-accepted' ||
                                  phase === 'collapsing-rejected';

                                return (
                                  <li
                                    key={p.id}
                                    className="gsc-collapse-wrap"
                                    data-collapsed={isCollapsed ? 'true' : 'false'}
                                  >
                                    <div className="gsc-collapse-inner">
                                      <div
                                        className={`rounded-[6px] border p-3 space-y-2 transition-all duration-[180ms] [transition-timing-function:var(--ease-detent)] ${
                                          isSettling
                                            ? isAccepted
                                              ? 'border-[var(--gsc-tau)] bg-[var(--gsc-tau-soft)]/70 shadow-[var(--shadow-card)]'
                                              : 'border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)] opacity-75'
                                            : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/75 hover:bg-[var(--gsc-surface-muted)]'
                                        }`}
                                      >
                                        <div className="flex items-start justify-between gap-2">
                                          <button
                                            type="button"
                                            disabled={isSettling}
                                            onClick={() => setVerdictTarget(p)}
                                            className="text-left text-[13px] font-medium text-[var(--gsc-ink-primary)] hover:text-[var(--cf-blue)] transition-colors duration-100 cursor-pointer"
                                          >
                                            {p.title}
                                          </button>
                                          {isSettling ? (
                                            <span
                                              className={`text-[11.5px] font-semibold whitespace-nowrap shrink-0 ${
                                                isAccepted
                                                  ? 'text-[var(--gsc-tau)]'
                                                  : 'text-[var(--gsc-ink-muted)]'
                                              }`}
                                            >
                                              {isAccepted ? '✓ 已采纳落定' : '已归档不用'}
                                            </span>
                                          ) : (
                                            <PendingMarker />
                                          )}
                                        </div>
                                        <p className="text-[12px] text-[var(--gsc-ink-muted)] line-clamp-2">
                                          {p.reason}
                                        </p>
                                        <div className="flex items-center justify-between gap-2 pt-0.5">
                                          <div className="flex items-center gap-2">
                                            <ActionButton
                                              size="sm"
                                              variant="tau"
                                              disabled={isSettling}
                                              onClick={() =>
                                                handleWeightedAdjudicate(p, 'accepted')
                                              }
                                            >
                                              <Check className="h-3 w-3" strokeWidth={1.6} />
                                              <span>
                                                {isAccepted ? '已落定' : '采用'}
                                              </span>
                                            </ActionButton>
                                            <ActionButton
                                              size="sm"
                                              variant="outline"
                                              disabled={isSettling}
                                              onClick={() =>
                                                handleWeightedAdjudicate(p, 'rejected')
                                              }
                                            >
                                              <X className="h-3 w-3" strokeWidth={1.6} />
                                              <span>
                                                {isSettling && !isAccepted
                                                  ? '已跳过'
                                                  : '不用'}
                                              </span>
                                            </ActionButton>
                                          </div>
                                          <button
                                            type="button"
                                            disabled={isSettling}
                                            onClick={() => setVerdictTarget(p)}
                                            className="text-[11.5px] text-[var(--cf-blue)] hover:underline whitespace-nowrap cursor-pointer disabled:opacity-40"
                                          >
                                            看详情
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        );
                      })}
                    </div>

                    {focusTab === 'all' &&
                      analytics.pendingProposals.length > 4 && (
                        <div className="flex justify-center">
                          <ActionButton
                            size="sm"
                            variant="outline"
                            onClick={() => setShowAllProposals((v) => !v)}
                          >
                            <span>
                              {showAllProposals
                                ? '收起部分待拍板建议'
                                : `展开其余 ${
                                    analytics.pendingProposals.length - 4
                                  } 条待拍板建议`}
                            </span>
                          </ActionButton>
                        </div>
                      )}
                  </div>
                )}
              </div>
            )}

            {/* 6B: 随手记 & 草稿收件箱 */}
            {showDrafts && (
              <div ref={draftsSectionRef} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[15px] font-semibold">
                      随手记 & 草稿收件箱
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                      {analytics.draftItems.length} 条草稿
                    </span>
                    {analytics.draftItems.length > 0 && (
                      <ActionButton
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          gscActions.confirmAllDraftItems();
                          emitTactileToast('已将全部草稿一键转正入库', 'success');
                        }}
                      >
                        <Check
                          className="h-3 w-3 text-[var(--gsc-emerald)]"
                          strokeWidth={1.8}
                        />
                        <span>全部转正</span>
                      </ActionButton>
                    )}
                  </div>
                </div>

                <div className="cf-card p-4 space-y-3">
                  <form
                    onSubmit={handleInlineDraftSubmit}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={inlineDraftText}
                      onChange={(e) => setInlineDraftText(e.target.value)}
                      placeholder="快速写一条备忘、会议要点或链接…"
                      className="cf-input-well flex-1 h-8 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:border-[var(--cf-orange)] focus:outline-none"
                    />
                    <ActionButton
                      type="submit"
                      size="sm"
                      variant="outline"
                      disabled={!inlineDraftText.trim()}
                    >
                      <Plus className="h-3 w-3" strokeWidth={1.8} />
                      <span>存入</span>
                    </ActionButton>
                  </form>

                  {analytics.draftItems.length === 0 ? (
                    <div className="rounded-[6px] border border-dashed border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 px-3 py-5 text-center text-[12px] text-[var(--gsc-ink-muted)]">
                      当前没有待确认草稿，上方输入框随时可快速记下灵感或链接。
                    </div>
                  ) : (
                    <ul className="divide-y divide-[var(--gsc-border)] rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-3">
                      {analytics.draftItems.map((draft) => {
                        const phase = settledDrafts[draft.id];
                        const isSettling = Boolean(phase);
                        const isConfirmed =
                          phase === 'confirmed' || phase === 'collapsing-confirmed';
                        const isCollapsed =
                          phase === 'collapsing-confirmed' ||
                          phase === 'collapsing-discarded';

                        return (
                          <li
                            key={draft.id}
                            className="gsc-collapse-wrap"
                            data-collapsed={isCollapsed ? 'true' : 'false'}
                          >
                            <div className="gsc-collapse-inner">
                              <div
                                className={`flex flex-wrap items-center justify-between gap-2 py-2.5 transition-colors duration-150 ${
                                  isSettling
                                    ? isConfirmed
                                      ? 'text-[var(--gsc-emerald)]'
                                      : 'opacity-55'
                                    : ''
                                }`}
                              >
                                <button
                                  type="button"
                                  disabled={isSettling}
                                  onClick={() =>
                                    setInspectorTarget({
                                      kind: 'item',
                                      itemId: draft.id,
                                    })
                                  }
                                  className="flex items-center gap-2 min-w-0 flex-1 text-left hover:text-[var(--cf-blue)] cursor-pointer"
                                >
                                  <TypeIcon
                                    kind={draft.kind}
                                    size={14}
                                    className="text-[var(--gsc-ink-muted)] shrink-0"
                                  />
                                  <span className="text-[12.5px] font-medium truncate">
                                    {draft.title}
                                  </span>
                                  <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                                    · {formatRelativeTime(draft.createdAt)}
                                  </span>
                                </button>

                                {isSettling ? (
                                  <span className="text-[11.5px] font-semibold whitespace-nowrap shrink-0">
                                    {isConfirmed ? '✓ 已转正入库' : '已丢弃'}
                                  </span>
                                ) : (
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <ActionButton
                                      size="sm"
                                      variant="outline"
                                      onClick={() =>
                                        handleWeightedDraftAction(
                                          draft.id,
                                          draft.title,
                                          'confirmed'
                                        )
                                      }
                                    >
                                      <Check
                                        className="h-3 w-3 text-[var(--gsc-emerald)]"
                                        strokeWidth={1.75}
                                      />
                                      <span>转正</span>
                                    </ActionButton>
                                    <ActionButton
                                      size="sm"
                                      variant="ghost"
                                      onClick={() =>
                                        handleWeightedDraftAction(
                                          draft.id,
                                          draft.title,
                                          'discarded'
                                        )
                                      }
                                      aria-label={`丢弃草稿 ${draft.title}`}
                                    >
                                      <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                                    </ActionButton>
                                  </div>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 6C: 推进中的项目卡片带（点击直开右侧抽屉 + 新建项目快捷卡） */}
        {showProjects && (
          <section ref={projectsSectionRef} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <h3 className="text-[15px] font-semibold">推进中的项目</h3>
                <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                  点击卡片在右侧抽屉查看与补全证据
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => setInspectorTarget({ kind: 'create_project' })}
                >
                  <FolderPlus className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={1.6} />
                  <span>新建项目</span>
                </ActionButton>
                <button
                  type="button"
                  onClick={() => scrollStrip(-1)}
                  className="cf-keycap cf-keycap-secondary rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-1.5 text-[var(--gsc-ink-muted)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  aria-label="向左滚动项目"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() => scrollStrip(1)}
                  className="cf-keycap cf-keycap-secondary rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-1.5 text-[var(--gsc-ink-muted)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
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
                className="flex gap-3.5 overflow-x-auto pt-0.5 pb-2 focus:outline-none"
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
                      onClick={() =>
                        setInspectorTarget({ kind: 'cluster', clusterId: cluster.id })
                      }
                      className="cf-card-interactive w-[272px] shrink-0 hover:border-[var(--cf-orange)] p-4 text-left flex flex-col justify-between min-h-[144px] cursor-pointer"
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
                        {total > 0 && (
                          <CoverageMeter
                            value={answered}
                            max={total}
                            accent={answered < total ? 'orange' : 'emerald'}
                          />
                        )}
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

                {/* Quick Create Project Card */}
                <button
                  type="button"
                  onClick={() => setInspectorTarget({ kind: 'create_project' })}
                  className="cf-keycap w-[210px] shrink-0 rounded-[8px] border border-dashed border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)]/40 hover:border-[var(--cf-orange)] hover:bg-[var(--cf-orange-soft)]/50 p-4 flex flex-col items-center justify-center gap-2 text-center cursor-pointer min-h-[144px]"
                >
                  <FolderPlus
                    className="h-5 w-5 text-[var(--cf-orange)]"
                    strokeWidth={1.6}
                  />
                  <span className="text-[13px] font-medium text-[var(--gsc-ink-primary)]">
                    新建推进项目
                  </span>
                  <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                    在抽屉内快速创建并套用问题模板
                  </span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 6D & 6E: 近期资料与云端视觉资产速查 + 今天发生了什么 */}
        {(showMaterials || showEvents) && (
          <div
            className={`grid grid-cols-1 gap-5 ${
              showMaterials && showEvents ? 'lg:grid-cols-[1.28fr_1fr]' : ''
            }`}
          >
            {/* 6D: 近期资料 & 云端视觉资产速查 */}
            {showMaterials && (
              <div ref={materialsSectionRef} className="cf-card p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <h3 className="text-[15px] font-semibold">
                      近期资料与云端视觉资产
                    </h3>
                    {axisFilter !== 'all' && (
                      <div className="flex items-center gap-2 text-[11.5px] text-[var(--cf-orange)]">
                        <span>当前按维度筛选：{axisFilter}</span>
                        <button
                          type="button"
                          onClick={() => setAxisFilter('all')}
                          className="text-[var(--cf-blue)] hover:underline cursor-pointer"
                        >
                          清除
                        </button>
                      </div>
                    )}
                  </div>

                  <SegmentedControl<MaterialTrackFilter>
                    ariaLabel="资料轨道筛选"
                    size="xs"
                    value={trackFilter}
                    onChange={setTrackFilter}
                    options={[
                      { id: 'all', label: '全部' },
                      { id: 'cloud_visual', label: '云端视觉' },
                      { id: 'canonical_doc', label: '标准文档' },
                      { id: 'standard_raw', label: '原始材料' },
                    ]}
                  />
                </div>

                {displayedMaterials.length === 0 ? (
                  <EmptyState
                    description="当前筛选条件下暂无资料，可上传视觉原件或文档。"
                    actionLabel="立即添加资料"
                    onAction={() => gscActions.openAddMaterialModal()}
                  />
                ) : (
                  <ul className="divide-y divide-[var(--gsc-border)]">
                    {displayedMaterials.map((item) => {
                      const trackLabel =
                        item.storageMode === 'cloud_visual'
                          ? '云端视觉'
                          : item.storageMode === 'canonical_doc'
                          ? '标准文档'
                          : item.category === 'object'
                          ? '结构结论'
                          : item.isDraft
                          ? '草稿'
                          : '原始材料';
                      return (
                        <li
                          key={item.id}
                          className="gsc-row-glide flex items-center justify-between gap-3 py-2.5 px-1.5 rounded-[5px] hover:bg-[var(--gsc-surface-muted)]/60"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setInspectorTarget({ kind: 'item', itemId: item.id })
                            }
                            className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer active:translate-y-[0.75px] transition-transform duration-100"
                          >
                            {item.cloudAsset?.previewDataUrl ? (
                              <div
                                className="h-9 w-9 rounded-[5px] border border-[var(--gsc-border)] p-0.5 flex items-center justify-center shrink-0"
                                style={{
                                  backgroundImage:
                                    'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
                                  backgroundSize: '8px 8px',
                                  backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
                                }}
                              >
                                <img
                                  src={item.cloudAsset.previewDataUrl}
                                  alt={item.title}
                                  className="max-h-full max-w-full object-contain"
                                />
                              </div>
                            ) : (
                              <div className="h-9 w-9 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] flex items-center justify-center shrink-0">
                                <TypeIcon
                                  kind={item.kind}
                                  size={16}
                                  className="text-[var(--gsc-ink-muted)]"
                                />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="text-[13px] font-medium text-[var(--gsc-ink-primary)] truncate">
                                {item.title}
                              </div>
                              <div className="text-[11.5px] text-[var(--gsc-ink-muted)] truncate">
                                {trackLabel} · {item.domain} ·{' '}
                                <span className="font-mono-tabular">
                                  {formatRelativeTime(item.lastTouchedAt)}
                                </span>
                              </div>
                            </div>
                          </button>

                          {item.cloudAsset ? (
                            <button
                              type="button"
                              onClick={() => handleCopyUri(item.cloudAsset!.uri)}
                              className="cf-keycap cf-keycap-secondary inline-flex items-center gap-1 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 h-7 text-[11.5px] text-[var(--gsc-ink-secondary)] hover:border-[var(--cf-blue)] hover:text-[var(--gsc-ink-primary)] whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              {copiedCloudUri === item.cloudAsset.uri ? (
                                <>
                                  <Check className="h-3 w-3 text-[var(--gsc-emerald)]" />
                                  <span>已复制</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>复制云地址</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setInspectorTarget({ kind: 'item', itemId: item.id })
                              }
                              className="text-[12px] text-[var(--cf-blue)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              抽屉阅读
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

            {/* 6E: 今天发生了什么（点击在抽屉内溯源） */}
            {showEvents && (
              <div className="cf-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold">最近工作动态</h3>
                  <button
                    type="button"
                    onClick={() => navigate('/recent')}
                    className="text-[12px] font-medium text-[var(--cf-blue)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    查看全部记录 →
                  </button>
                </div>

                {store.events.length === 0 ? (
                  <EmptyState
                    description="工作台还没有活动记录，添加资料或向 Tau 提问后将自动留痕。"
                    actionLabel="添加第一份资料"
                    onAction={() => gscActions.openAddMaterialModal()}
                  />
                ) : (
                  <ul className="divide-y divide-[var(--gsc-border)]">
                    {displayedEvents.map((evt) => {
                      const clickable = Boolean(
                        (evt.itemId &&
                          analytics.activeItems.some((i) => i.id === evt.itemId)) ||
                          (evt.clusterId &&
                            store.clusters.some((c) => c.id === evt.clusterId))
                      );
                      return (
                        <li
                          key={evt.id}
                          onClick={() =>
                            clickable && handleEventClick(evt.clusterId, evt.itemId)
                          }
                          className={`flex min-h-[42px] items-center justify-between gap-3 py-2 px-2 rounded-[6px] ${
                            clickable
                              ? 'gsc-row-glide hover:bg-[var(--gsc-surface-muted)]/75 cursor-pointer'
                              : ''
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <TypeIcon
                              kind={evt.sourceIcon}
                              size={14}
                              className="text-[var(--gsc-ink-muted)] shrink-0"
                            />
                            <span className="text-[12.5px] text-[var(--gsc-ink-primary)] truncate">
                              {evt.narrative}
                            </span>
                          </div>
                          <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                            {formatRelativeTime(evt.createdAt)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
        </div>
      </section>

      {/* 7. 页内右侧抽屉 + 提案裁决弹窗 + Context Passport 弹窗 */}
      <OverviewInspectorDrawer
        target={inspectorTarget}
        onChangeTarget={setInspectorTarget}
        onAskTauAboutCluster={handleAskTauAboutCluster}
      />

      <VerdictModal
        proposal={verdictTarget}
        onClose={() => setVerdictTarget(null)}
        onAdjudicate={(id, decision) =>
          gscActions.adjudicateProposal(id, decision)
        }
      />

      <ContextPassportModal
        open={passportOpen}
        onClose={() => setPassportOpen(false)}
      />
    </div>
  );
};
