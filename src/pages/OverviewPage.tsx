import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  FileCheck2,
  FileEdit,
  FilePlus2,
  FolderGit2,
  FolderPlus,
  GitBranch,
  IdCard,
  Palette,
  Plus,
  RotateCcw,
  Tag,
  Trash2,
  Type,
  X,
} from 'lucide-react';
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
} from '../components/ui/Primitives';
import { MaterialFormatLogo, resolveMaterialFormat } from '../components/ui/MaterialFormatLogo';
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

type ActionFocusTab = 'triage' | 'clusters' | 'materials' | 'events';
type ProposalFilterType = 'all' | Proposal['type'];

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

const PROPOSAL_KIND_META: Record<
  Proposal['type'],
  {
    short: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    toneClass: string;
  }
> = {
  pipeline_doc: {
    short: '定稿',
    icon: FileCheck2,
    toneClass: 'text-[var(--cf-blue)] bg-[var(--cf-blue-soft)] border-[var(--cf-blue)]/25',
  },
  definition: {
    short: '定义',
    icon: FileEdit,
    toneClass: 'text-[var(--cf-orange)] bg-[var(--cf-orange-soft)] border-[var(--cf-orange)]/25',
  },
  group: {
    short: '归组',
    icon: FolderGit2,
    toneClass: 'text-[var(--gsc-tau)] bg-[var(--gsc-tau-soft)] border-[var(--gsc-tau)]/25',
  },
  rename: {
    short: '命名',
    icon: Type,
    toneClass: 'text-[var(--cf-blue)] bg-[var(--cf-blue-soft)] border-[var(--cf-blue)]/25',
  },
  tag: {
    short: '标签',
    icon: Tag,
    toneClass: 'text-[var(--gsc-emerald)] bg-[var(--gsc-surface-muted)] border-[var(--gsc-emerald)]/30',
  },
  style: {
    short: '风格',
    icon: Palette,
    toneClass: 'text-[var(--gsc-tau)] bg-[var(--gsc-tau-soft)] border-[var(--gsc-tau)]/25',
  },
  portrait: {
    short: '画像',
    icon: IdCard,
    toneClass: 'text-[var(--gsc-tau)] bg-[var(--gsc-tau-soft)] border-[var(--gsc-tau)]/25',
  },
  plan_patch: {
    short: '计划',
    icon: GitBranch,
    toneClass: 'text-[var(--cf-blue)] bg-[var(--cf-blue-soft)] border-[var(--cf-blue)]/25',
  },
};

export const OverviewPage: React.FC = () => {
  const store = useGscStore();
  const workspaceSectionRef = useRef<HTMLElement>(null);
  const proposalsSectionRef = useRef<HTMLDivElement>(null);
  const draftsSectionRef = useRef<HTMLDivElement>(null);
  const commandDockRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<number[]>([]);

  const [verdictTarget, setVerdictTarget] = useState<Proposal | null>(null);
  const [passportOpen, setPassportOpen] = useState(false);
  const [copiedPassport, setCopiedPassport] = useState(false);

  const [inspectorTarget, setInspectorTarget] =
    useState<OverviewInspectorTarget>(null);
  const [focusTab, setFocusTab] = useState<ActionFocusTab>('triage');
  const [proposalFilter, setProposalFilter] = useState<ProposalFilterType>('all');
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

  const clusterById = useMemo(() => {
    const map = new Map<string, Cluster>();
    store.clusters.forEach((c) => map.set(c.id, c));
    return map;
  }, [store.clusters]);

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

  // 两段式高权重裁决动画：定格确认 (260ms) -> 平滑收起 (360ms) -> 写入状态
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
    if (zone === 'projects') {
      setFocusTab('clusters');
    } else if (zone === 'materials') {
      setFocusTab('materials');
    } else {
      setFocusTab('triage');
    }

    window.requestAnimationFrame(() => {
      const targetEl =
        zone === 'proposals'
          ? proposalsSectionRef.current ?? workspaceSectionRef.current
          : zone === 'drafts'
          ? draftsSectionRef.current ?? workspaceSectionRef.current
          : workspaceSectionRef.current;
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
      text: `帮我梳理 Cluster「${cluster.name}」的现状、关键依据与待补齐缺口`,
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

  const filteredProposals = useMemo(() => {
    if (proposalFilter === 'all') return analytics.pendingProposals;
    return analytics.pendingProposals.filter((p) => p.type === proposalFilter);
  }, [analytics.pendingProposals, proposalFilter]);

  const pendingToRender =
    !showAllProposals && filteredProposals.length > 5
      ? filteredProposals.slice(0, 5)
      : filteredProposals;

  const proposalTypeCounts = useMemo(() => {
    const counts: Record<Proposal['type'], number> = {
      pipeline_doc: 0,
      definition: 0,
      group: 0,
      rename: 0,
      tag: 0,
      style: 0,
      portrait: 0,
      plan_patch: 0,
    };
    analytics.pendingProposals.forEach((p) => {
      counts[p.type] = (counts[p.type] ?? 0) + 1;
    });
    return counts;
  }, [analytics.pendingProposals]);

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

  const displayedMaterials = filteredMaterials.slice(0, 18);
  const displayedEvents = store.events.slice(0, 20);

  const triageCount =
    analytics.pendingProposals.length + analytics.draftItems.length;

  const focusTabs: Array<{ id: ActionFocusTab; label: string; count?: number }> = [
    { id: 'triage', label: '待处理', count: triageCount },
    { id: 'clusters', label: 'Cluster', count: store.clusters.length },
    { id: 'materials', label: '近期资料', count: analytics.activeItems.length },
    { id: 'events', label: '动态', count: store.events.length },
  ];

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
            条来自 {companionName} 的建议等待你拍板，{store.clusters.length} 个 Cluster 推进中。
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

      {/* 2. 顶部合一指令栏 */}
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

      {/* 3 & 4. 全局数据看板区 */}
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

      {/* 5. 视觉降噪后的「工作区行动与内容处理」 */}
      <section
        ref={workspaceSectionRef}
        aria-label="行动与处理工作区"
        className="pt-2 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border)] pb-3">
          <h2 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
            工作区行动与内容处理
          </h2>

          <SegmentedControl<ActionFocusTab>
            ariaLabel="行动区视图筛选"
            value={focusTab}
            onChange={setFocusTab}
            options={focusTabs}
          />
        </div>

        <div key={focusTab} className="gsc-tab-glide">
          {/* ============================================================== */}
          {/* 视图 1：待处理（默认聚焦：单层扁平细线队列 + 随手记收件箱） */}
          {/* ============================================================== */}
          {focusTab === 'triage' && (
            <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-5 items-start">
              {/* 左侧：扁平细线提案队列（无嵌套卡片、单行摘要） */}
              <div ref={proposalsSectionRef} className="space-y-3 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-[14.5px] font-semibold">待拍板建议</h3>
                    {analytics.pendingProposals.length > 0 && (
                      <PendingMarker
                        label={`${analytics.pendingProposals.length} 条`}
                      />
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/chat/chat_002')}
                    className="text-[12px] font-medium text-[var(--cf-blue)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    对话流裁决 →
                  </button>
                </div>

                {store.lastVerdict && (
                  <div className="cf-panel flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 text-[12px]">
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
                        <span>撤回</span>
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
                  <div className="cf-card overflow-hidden">
                    {/* 顶部紧凑类型过滤条（替代原来的 4 个嵌套卡片头） */}
                    <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/55 px-3 py-2">
                      {(
                        [
                          { id: 'all', label: '全部', count: analytics.pendingProposals.length },
                          { id: 'portrait', label: '画像', count: proposalTypeCounts.portrait },
                          { id: 'pipeline_doc', label: '定稿', count: proposalTypeCounts.pipeline_doc },
                          { id: 'definition', label: '定义', count: proposalTypeCounts.definition },
                          { id: 'group', label: '归组', count: proposalTypeCounts.group },
                          { id: 'rename', label: '命名', count: proposalTypeCounts.rename },
                          { id: 'tag', label: '标签', count: proposalTypeCounts.tag },
                        ] as const
                      )
                        .filter((f) => f.id === 'all' || f.count > 0)
                        .map((f) => {
                          const active = proposalFilter === f.id;
                          return (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setProposalFilter(f.id)}
                              className={`cf-keycap inline-flex items-center gap-1 rounded-[5px] px-2.5 h-6 text-[11.5px] whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                                active
                                  ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border-strong)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                                  : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                              }`}
                            >
                              <span>{f.label}</span>
                              <span className="font-mono-tabular text-[10.5px] opacity-75">
                                {f.count}
                              </span>
                            </button>
                          );
                        })}
                    </div>

                    {/* 扁平细线队列 */}
                    <ul className="divide-y divide-[var(--gsc-border)]">
                      {pendingToRender.map((p) => {
                        const phase = settledProposals[p.id];
                        const isSettling = Boolean(phase);
                        const isAccepted =
                          phase === 'accepted' || phase === 'collapsing-accepted';
                        const isCollapsed =
                          phase === 'collapsing-accepted' ||
                          phase === 'collapsing-rejected';
                        const meta = PROPOSAL_KIND_META[p.type];
                        const KindIcon = meta.icon;
                        const targetCluster = p.targetClusterId
                          ? clusterById.get(p.targetClusterId)
                          : undefined;

                        return (
                          <li
                            key={p.id}
                            className="gsc-collapse-wrap"
                            data-collapsed={isCollapsed ? 'true' : 'false'}
                          >
                            <div className="gsc-collapse-inner">
                              <div
                                className={`gsc-row-glide flex items-center justify-between gap-3 px-4 py-3 transition-colors duration-150 ${
                                  isSettling
                                    ? isAccepted
                                      ? 'bg-[var(--gsc-tau-soft)]/55'
                                      : 'bg-[var(--gsc-surface-muted)] opacity-70'
                                    : 'hover:bg-[var(--gsc-surface-muted)]/50'
                                }`}
                              >
                                {/* 左侧：类型图形小方章 + 单行标题 + 一句核心理由 */}
                                <button
                                  type="button"
                                  disabled={isSettling}
                                  onClick={() => setVerdictTarget(p)}
                                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                                >
                                  <span
                                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] border ${meta.toneClass}`}
                                    title={meta.short}
                                  >
                                    <KindIcon className="h-3.5 w-3.5" strokeWidth={1.7} />
                                  </span>

                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="text-[11px] font-medium text-[var(--gsc-ink-muted)] shrink-0">
                                        [{meta.short}]
                                      </span>
                                      <span className="text-[13px] font-medium text-[var(--gsc-ink-primary)] group-hover:text-[var(--cf-blue)] truncate transition-colors">
                                        {p.title}
                                      </span>
                                      {targetCluster && (
                                        <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                                          <ClusterSymbol symbol={targetCluster.symbol} size={11} />
                                          <span className="max-w-[90px] truncate">
                                            {targetCluster.name}
                                          </span>
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
                                      {p.reason}
                                    </p>
                                  </div>
                                </button>

                                {/* 右侧：直接采用 / 不用键帽 */}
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
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <ActionButton
                                      size="sm"
                                      variant="tau"
                                      onClick={() =>
                                        handleWeightedAdjudicate(p, 'accepted')
                                      }
                                    >
                                      <Check className="h-3 w-3" strokeWidth={1.7} />
                                      <span>采用</span>
                                    </ActionButton>
                                    <ActionButton
                                      size="sm"
                                      variant="outline"
                                      onClick={() =>
                                        handleWeightedAdjudicate(p, 'rejected')
                                      }
                                    >
                                      <X className="h-3 w-3" strokeWidth={1.7} />
                                      <span>不用</span>
                                    </ActionButton>
                                  </div>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>

                    {filteredProposals.length > 5 && (
                      <div className="border-t border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 px-4 py-2 flex justify-center">
                        <button
                          type="button"
                          onClick={() => setShowAllProposals((v) => !v)}
                          className="text-[12px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
                        >
                          {showAllProposals
                            ? '收起部分待拍板建议'
                            : `展开其余 ${filteredProposals.length - 5} 条待拍板建议`}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 右侧：随手记 & 草稿收件箱 */}
              <div ref={draftsSectionRef} className="space-y-3 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[14.5px] font-semibold">
                    随手记 & 草稿收件箱
                  </h3>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                      {analytics.draftItems.length} 条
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

                <div className="cf-card overflow-hidden">
                  <form
                    onSubmit={handleInlineDraftSubmit}
                    className="flex items-center gap-2 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/55 p-3"
                  >
                    <input
                      type="text"
                      value={inlineDraftText}
                      onChange={(e) => setInlineDraftText(e.target.value)}
                      placeholder="快速记一条备忘、要点或链接…"
                      className="cf-input-well flex-1 h-8 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:border-[var(--cf-orange)] focus:outline-none"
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
                    <div className="px-4 py-7 text-center text-[12px] text-[var(--gsc-ink-muted)]">
                      草稿箱已清空，上方输入随时可记下新灵感。
                    </div>
                  ) : (
                    <ul className="divide-y divide-[var(--gsc-border)]">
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
                                className={`gsc-row-glide flex items-center justify-between gap-2.5 px-3.5 py-2.5 transition-colors duration-150 ${
                                  isSettling
                                    ? isConfirmed
                                      ? 'text-[var(--gsc-emerald)] bg-[var(--gsc-surface-muted)]/60'
                                      : 'opacity-55'
                                    : 'hover:bg-[var(--gsc-surface-muted)]/45'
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
                                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left hover:text-[var(--cf-blue)] cursor-pointer"
                                >
                                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]">
                                    <TypeIcon
                                      kind={draft.kind}
                                      size={13}
                                      className="text-[var(--gsc-ink-muted)]"
                                    />
                                  </span>
                                  <span className="text-[12.5px] font-medium truncate">
                                    {draft.title}
                                  </span>
                                  <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                                    {formatRelativeTime(draft.createdAt)}
                                  </span>
                                </button>

                                {isSettling ? (
                                  <span className="text-[11.5px] font-semibold whitespace-nowrap shrink-0">
                                    {isConfirmed ? '✓ 已转正' : '已丢弃'}
                                  </span>
                                ) : (
                                  <div className="flex items-center gap-1 shrink-0">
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
            </div>
          )}

          {/* ============================================================== */}
          {/* 视图 2：Cluster 进度（视觉信号网格：大符号 + 3 格就绪槽 + 成员圆点） */}
          {/* ============================================================== */}
          {focusTab === 'clusters' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[14.5px] font-semibold">推进中的 Cluster</h3>
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => setInspectorTarget({ kind: 'create_project' })}
                >
                  <FolderPlus className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={1.6} />
                  <span>新建 Cluster</span>
                </ActionButton>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {store.clusters.map((cluster) => {
                  const answered = cluster.questions.filter(
                    (q) => q.supportingItemIds.length > 0
                  ).length;
                  const total = cluster.questions.length;
                  const pendingForCluster = store.proposals.filter(
                    (p) => p.status === 'pending' && p.targetClusterId === cluster.id
                  ).length;

                  return (
                    <button
                      key={cluster.id}
                      type="button"
                      onClick={() =>
                        setInspectorTarget({ kind: 'cluster', clusterId: cluster.id })
                      }
                      className="cf-card-interactive group p-4 text-left flex flex-col justify-between gap-4 hover:border-[var(--cf-orange)] cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]">
                            <ClusterSymbol symbol={cluster.symbol} size={18} />
                          </span>
                          <div className="min-w-0">
                            <div className="text-[14px] font-semibold truncate text-[var(--gsc-ink-primary)] group-hover:text-[var(--cf-orange)] transition-colors">
                              {cluster.name}
                            </div>
                            <div className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                              {cluster.itemIds.length} 份材料
                              {pendingForCluster > 0 ? ` · ${pendingForCluster} 待确认` : ''}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 3-槽可视化准备度信号（替代大段文字定义） */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-[var(--gsc-ink-muted)]">
                          <span>能力问题就绪槽</span>
                          <span className="font-mono-tabular font-medium text-[var(--gsc-ink-primary)]">
                            {total > 0 ? `${answered}/${total}` : '未设问题'}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(total > 0
                            ? cluster.questions.slice(0, 3)
                            : [null, null, null]
                          ).map((q, idx) => {
                            const filled = Boolean(q && q.supportingItemIds.length > 0);
                            const label = q?.axis ?? ['信息', '轨迹', '立场'][idx];
                            return (
                              <div
                                key={q?.id ?? idx}
                                className={`flex items-center justify-between rounded-[4px] border px-2 py-1 text-[10.5px] ${
                                  filled
                                    ? answered === total
                                      ? 'border-[var(--gsc-emerald)]/35 bg-[var(--gsc-surface-muted)] text-[var(--gsc-emerald)] font-medium'
                                      : 'border-[var(--cf-orange)]/40 bg-[var(--cf-orange-soft)] text-[var(--cf-orange)] font-medium'
                                    : 'border-dashed border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)]/40 text-[var(--gsc-ink-muted)]'
                                }`}
                              >
                                <span>{label}</span>
                                <span className="font-mono-tabular">
                                  {q ? q.supportingItemIds.length : 0}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-[var(--gsc-border)]/70">
                        <MemberDots members={cluster.members} users={store.users} />
                        <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                          {formatRelativeTime(cluster.lastTouchedAt)}
                        </span>
                      </div>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setInspectorTarget({ kind: 'create_project' })}
                  className="cf-keycap rounded-[8px] border border-dashed border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)]/40 hover:border-[var(--cf-orange)] hover:bg-[var(--cf-orange-soft)]/50 p-4 flex flex-col items-center justify-center gap-2 text-center cursor-pointer min-h-[164px]"
                >
                  <FolderPlus
                    className="h-5 w-5 text-[var(--cf-orange)]"
                    strokeWidth={1.6}
                  />
                  <span className="text-[13px] font-medium text-[var(--gsc-ink-primary)]">
                    新建 Cluster
                  </span>
                  <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                    在抽屉内创建并套用模板
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* 视图 3：近期资料与云端视觉资产（缩略图视觉画廊，去文字化） */}
          {/* ============================================================== */}
          {focusTab === 'materials' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <h3 className="text-[14.5px] font-semibold">
                    近期资料与云端视觉资产
                  </h3>
                  {axisFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setAxisFilter('all')}
                      className="text-[11.5px] text-[var(--cf-orange)] hover:underline cursor-pointer"
                    >
                      维度：{axisFilter} ×
                    </button>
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {displayedMaterials.map((item) => {
                    const { badgeLabel } = resolveMaterialFormat(item);
                    const trackLabel =
                      item.storageMode === 'cloud_visual'
                        ? '云端视觉'
                        : item.storageMode === 'canonical_doc'
                        ? '标准文档'
                        : badgeLabel;
                    return (
                      <div
                        key={item.id}
                        className="cf-card-interactive group overflow-hidden flex flex-col"
                      >
                        {/* 上半区：真实文件格式/来源品牌 Logo 或云图缩略舞台 */}
                        <div className="relative h-[96px] border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              setInspectorTarget({ kind: 'item', itemId: item.id })
                            }
                            className="w-full h-full flex items-center justify-center cursor-pointer"
                            aria-label={`预览 ${item.title}`}
                          >
                            {item.cloudAsset?.previewDataUrl ? (
                              <div
                                className="w-full h-full p-2.5 flex items-center justify-center"
                                style={{
                                  backgroundImage:
                                    'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
                                  backgroundSize: '10px 10px',
                                  backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0',
                                }}
                              >
                                <img
                                  src={item.cloudAsset.previewDataUrl}
                                  alt={item.title}
                                  className="max-h-full max-w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                                />
                              </div>
                            ) : (
                              <div className="relative w-full h-full cf-dot-grid flex flex-col items-center justify-center gap-1.5">
                                <div className="transition-transform duration-300 [transition-timing-function:var(--ease-glide-lag)] group-hover:scale-105">
                                  <MaterialFormatLogo item={item} size={40} />
                                </div>
                                <span className="text-[10.5px] font-mono-tabular text-[var(--gsc-ink-muted)] truncate max-w-[85%]">
                                  {item.sourceName}
                                </span>
                              </div>
                            )}
                          </button>

                          <span className="pointer-events-none absolute left-2 top-2 rounded-[4px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/92 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--gsc-ink-secondary)]">
                            {trackLabel}
                          </span>

                          {item.cloudAsset && (
                            <button
                              type="button"
                              onClick={() => handleCopyUri(item.cloudAsset!.uri)}
                              className="cf-keycap absolute right-2 top-2 inline-flex items-center gap-1 rounded-[4px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/95 px-2 h-6 text-[10.5px] text-[var(--gsc-ink-secondary)] hover:border-[var(--cf-blue)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                            >
                              {copiedCloudUri === item.cloudAsset.uri ? (
                                <>
                                  <Check className="h-3 w-3 text-[var(--gsc-emerald)]" />
                                  <span>已复制</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>URI</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>

                        {/* 下半区：单行标题 + 极简时间 */}
                        <button
                          type="button"
                          onClick={() =>
                            setInspectorTarget({ kind: 'item', itemId: item.id })
                          }
                          className="px-3.5 py-2.5 text-left flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="text-[13px] font-medium text-[var(--gsc-ink-primary)] group-hover:text-[var(--cf-blue)] truncate">
                            {item.title}
                          </span>
                          <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                            {formatRelativeTime(item.lastTouchedAt)}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* 视图 4：最近工作动态（时间线节点视图） */}
          {/* ============================================================== */}
          {focusTab === 'events' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[14.5px] font-semibold">最近工作动态</h3>
                <button
                  type="button"
                  onClick={() => navigate('/recent')}
                  className="text-[12px] font-medium text-[var(--cf-blue)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  查看完整时间线 →
                </button>
              </div>

              {store.events.length === 0 ? (
                <EmptyState
                  description="工作台还没有活动记录，添加资料或向 Tau 提问后将自动留痕。"
                  actionLabel="添加第一份资料"
                  onAction={() => gscActions.openAddMaterialModal()}
                />
              ) : (
                <div className="cf-card px-5 py-4">
                  <ul className="relative space-y-1 before:absolute before:left-[13px] before:top-3 before:bottom-3 before:w-[1px] before:bg-[var(--gsc-border)]">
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
                          className={`relative flex items-center justify-between gap-3 py-2 pl-9 pr-2 rounded-[6px] ${
                            clickable
                              ? 'gsc-row-glide hover:bg-[var(--gsc-surface-muted)]/75 cursor-pointer'
                              : ''
                          }`}
                        >
                          <span className="absolute left-0 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full border border-[var(--gsc-border)] bg-[var(--gsc-surface)]">
                            <TypeIcon
                              kind={evt.sourceIcon}
                              size={13}
                              className="text-[var(--gsc-ink-muted)]"
                            />
                          </span>
                          <span className="text-[12.5px] text-[var(--gsc-ink-primary)] truncate">
                            {evt.narrative}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                            <Clock className="h-3 w-3 opacity-60" strokeWidth={1.5} />
                            {formatRelativeTime(evt.createdAt)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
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
