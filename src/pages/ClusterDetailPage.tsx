import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  FileText,
  FolderMinus,
  IdCard,
  Link2,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { MentionInputBar } from '../components/chat/MentionInputBar';
import { InlineCompanionDrawer } from '../components/clusters/InlineCompanionDrawer';
import { ProjectHomeOverview } from '../components/clusters/ProjectHomeOverview';
import { ProjectStyleDrawer } from '../components/clusters/ProjectStyleDrawer';
import { ProjectTopBar } from '../components/clusters/ProjectTopBar';
import { ContextPassportModal } from '../components/passport/ContextPassportModal';
import { VerdictModal } from '../components/proposals/VerdictModal';
import {
  ActionButton,
  EmptyState,
  PendingMarker,
} from '../components/ui/Primitives';
import { TypeIcon } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type {
  AxisType,
  ChatMentionRef,
  Item,
  ProjectHomeStyle,
  Proposal,
} from '../types/gsc';
import { resolveHomeStyle } from '../utils/projectHomeStyle';
import { formatRelativeTime } from '../utils/time';

interface ClusterDetailPageProps {
  clusterId?: string;
}

type LeftSourceFilter = 'all' | 'selected' | 'draft' | 'shared';
type CenterTab = 'overview' | 'questions' | 'objects' | 'sources';
type AxisFilter = 'all' | AxisType;
type ObjectKindFilter = 'all' | 'concept' | 'decision' | 'hypothesis';

const AXES: AxisType[] = ['信息', '轨迹', '方向', '立场'];

export const ClusterDetailPage: React.FC<ClusterDetailPageProps> = ({ clusterId }) => {
  const store = useGscStore();
  const cluster =
    store.clusters.find((c) => c.id === clusterId) ?? store.clusters[0];

  // 左栏状态
  const [leftCollapsed, setLeftCollapsed] = useState(() =>
    typeof window !== 'undefined' &&
    store.settings.rememberLeftCollapsed &&
    window.innerWidth < 1280
  );
  const [sourceFilter, setSourceFilter] = useState<LeftSourceFilter>('all');
  const [sourceSearch, setSourceSearch] = useState('');
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [newMatTitle, setNewMatTitle] = useState('');
  const [newMatContent, setNewMatContent] = useState('');
  const [dragOverLeft, setDragOverLeft] = useState(false);

  // 中栏状态（默认落在「项目概览」）
  const [activeTab, setActiveTab] = useState<CenterTab>('overview');
  const [styleDrawerOpen, setStyleDrawerOpen] = useState(false);
  const [previewStyleDraft, setPreviewStyleDraft] = useState<ProjectHomeStyle | null>(null);
  const [axisFilter, setAxisFilter] = useState<AxisFilter>('all');
  const [unansweredOnly, setUnansweredOnly] = useState(false);
  const [expandedCqIds, setExpandedCqIds] = useState<string[]>([]);

  // 新增/编辑能力问题
  const [showAddCqForm, setShowAddCqForm] = useState(false);
  const [newCqAxis, setNewCqAxis] = useState<AxisType>('信息');
  const [newCqPrompt, setNewCqPrompt] = useState('');
  const [newCqSummary, setNewCqSummary] = useState('');
  const [editingCqId, setEditingCqId] = useState<string | null>(null);
  const [cqAxisDraft, setCqAxisDraft] = useState<AxisType>('信息');
  const [cqPromptDraft, setCqPromptDraft] = useState('');
  const [cqSummaryDraft, setCqSummaryDraft] = useState('');

  // 结构化对象视图状态
  const [objKindFilter, setObjKindFilter] = useState<ObjectKindFilter>('all');
  const [showAddObjForm, setShowAddObjForm] = useState(false);
  const [newObjKind, setNewObjKind] = useState<'concept' | 'decision' | 'hypothesis'>('decision');
  const [newObjAxis, setNewObjAxis] = useState<AxisType>('立场');
  const [newObjTitle, setNewObjTitle] = useState('');
  const [newObjSummary, setNewObjSummary] = useState('');
  const [newObjEvidenceIds, setNewObjEvidenceIds] = useState<string[]>([]);
  const [editingObjId, setEditingObjId] = useState<string | null>(null);
  const [objTitleDraft, setObjTitleDraft] = useState('');
  const [objSummaryDraft, setObjSummaryDraft] = useState('');
  const [highlightedObjId, setHighlightedObjId] = useState<string | null>(null);

  // 来源深读焦点条目
  const [focusedSourceId, setFocusedSourceId] = useState<string | null>(null);

  // 底部指令 + 本页伴灵轻抽屉
  const [bottomPrompt, setBottomPrompt] = useState('');
  const [bottomMentions, setBottomMentions] = useState<ChatMentionRef[]>([]);
  const [activeDrawerChatId, setActiveDrawerChatId] = useState<string | null>(null);

  // 右栏状态
  const [recomputing, setRecomputing] = useState(false);
  const [verdictTarget, setVerdictTarget] = useState<Proposal | null>(null);
  const [fadingAcceptedId, setFadingAcceptedId] = useState<string | null>(null);
  const [showTraces, setShowTraces] = useState(true);
  const [copiedHandoff, setCopiedHandoff] = useState(false);
  const [passportOpen, setPassportOpen] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [newMemberId, setNewMemberId] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<'editor' | 'viewer'>('editor');

  const membersSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveTab('overview');
    setStyleDrawerOpen(false);
    setPreviewStyleDraft(null);
    setEditingCqId(null);
    setEditingObjId(null);
    setShowAddCqForm(false);
    setShowAddObjForm(false);
    setActiveDrawerChatId(null);
    setFocusedSourceId(null);
    setHighlightedObjId(null);
    setExpandedCqIds([]);
    setSourceFilter('all');
  }, [cluster?.id]);

  if (!cluster) {
    return (
      <div className="p-6">
        <EmptyState
          description="找不到该 Cluster，或列表已被清空。"
          actionLabel="返回 Cluster 列表"
          onAction={() => navigate('/clusters')}
        />
      </div>
    );
  }

  const clusterItems: Item[] = useMemo(
    () =>
      cluster.itemIds
        .map((id) => store.items.find((i) => i.id === id))
        .filter(
          (i): i is Item =>
            i !== undefined && i.storageMode !== 'ephemeral_pending_purge'
        ),
    [cluster.itemIds, store.items]
  );

  const clusterObjects: Item[] = useMemo(
    () =>
      store.items.filter(
        (i) => i.category === 'object' && i.clusterIds.includes(cluster.id)
      ),
    [store.items, cluster.id]
  );

  const draftItems = useMemo(
    () => clusterItems.filter((i) => Boolean(i.isDraft)),
    [clusterItems]
  );

  const filteredSources = useMemo(() => {
    const q = sourceSearch.trim().toLowerCase();
    return clusterItems.filter((item) => {
      if (sourceFilter === 'selected' && !cluster.selectedSourceIds.includes(item.id)) {
        return false;
      }
      if (sourceFilter === 'draft' && !item.isDraft) {
        return false;
      }
      if (sourceFilter === 'shared' && item.clusterIds.length <= 1) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.sourceType.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });
  }, [clusterItems, sourceFilter, sourceSearch, cluster.selectedSourceIds]);

  const unattachedGlobalItems = useMemo(
    () =>
      store.items.filter(
        (i) =>
          i.category === 'raw' &&
          i.storageMode !== 'ephemeral_pending_purge' &&
          !cluster.itemIds.includes(i.id)
      ),
    [store.items, cluster.itemIds]
  );

  const filteredQuestions = useMemo(() => {
    return cluster.questions.filter((q) => {
      if (axisFilter !== 'all' && q.axis !== axisFilter) return false;
      if (unansweredOnly && q.supportingItemIds.length > 0) return false;
      return true;
    });
  }, [cluster.questions, axisFilter, unansweredOnly]);

  const filteredObjects = useMemo(() => {
    if (objKindFilter === 'all') return clusterObjects;
    return clusterObjects.filter((o) => o.kind === objKindFilter);
  }, [clusterObjects, objKindFilter]);

  const resolvedFocusedSource = useMemo(() => {
    if (focusedSourceId) {
      const found = clusterItems.find((i) => i.id === focusedSourceId);
      if (found) return found;
    }
    return clusterItems[0] ?? null;
  }, [focusedSourceId, clusterItems]);

  const clusterProposals = useMemo(
    () => store.proposals.filter((p) => p.targetClusterId === cluster.id),
    [store.proposals, cluster.id]
  );

  const pendingProposals = clusterProposals.filter((p) => p.status === 'pending');
  const acceptedProposals = clusterProposals.filter((p) => p.status === 'accepted');

  const clusterEvents = useMemo(
    () =>
      store.events
        .filter((e) => e.clusterId === cluster.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [store.events, cluster.id]
  );

  const availableUsersToAdd = useMemo(
    () =>
      store.users.filter(
        (u) => !cluster.members.some((m) => m.userId === u.id)
      ),
    [store.users, cluster.members]
  );

  const answeredCount = cluster.questions.filter(
    (q) => q.supportingItemIds.length > 0
  ).length;
  const totalQuestions = cluster.questions.length;

  const isDark = store.settings.theme === 'dark';
  const ownerMember =
    cluster.members.find((m) => m.role === 'owner') ?? cluster.members[0];
  const ownerName =
    store.users.find((u) => u.id === ownerMember?.userId)?.name ?? 'Ceaser';

  const activeDrawerChat = activeDrawerChatId
    ? store.chats.find((c) => c.id === activeDrawerChatId)
    : undefined;

  const savedHomeStyle = resolveHomeStyle(cluster);
  const activeHomeStyle = previewStyleDraft ?? savedHomeStyle;
  const isPreviewingStyle =
    previewStyleDraft !== null &&
    JSON.stringify(previewStyleDraft) !== JSON.stringify(savedHomeStyle);

  const companionName = store.settings.companionName || 'Tau';

  const handleRecompute = () => {
    setRecomputing(true);
    window.setTimeout(() => {
      gscActions.recomputeCluster(cluster.id);
      setRecomputing(false);
    }, 500);
  };

  const handleDropFiles = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverLeft(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      files.forEach((f) => {
        gscActions.addMaterialToCluster(cluster.id, {
          title: f.name.replace(/\.[^.]+$/, ''),
          kind: 'file',
          content: `从本地拖入文件：${f.name}（${Math.max(1, Math.round(f.size / 1024))} KB）。`,
        });
      });
    } else {
      const droppedText = e.dataTransfer.getData('text/plain');
      if (droppedText) {
        gscActions.addMaterialToCluster(cluster.id, {
          title: droppedText.slice(0, 28),
          kind: 'document',
          content: droppedText,
        });
      }
    }
  };

  const handleAddNewMaterial = () => {
    if (!newMatTitle.trim()) return;
    gscActions.addMaterialToCluster(cluster.id, {
      title: newMatTitle,
      kind: 'document',
      content: newMatContent.trim() || undefined,
    });
    setNewMatTitle('');
    setNewMatContent('');
    setShowAddMenu(false);
  };

  const handleCreateQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCqPrompt.trim()) return;
    gscActions.addCapabilityQuestion(cluster.id, {
      axis: newCqAxis,
      prompt: newCqPrompt,
      answerSummary: newCqSummary,
    });
    setNewCqPrompt('');
    setNewCqSummary('');
    setShowAddCqForm(false);
  };

  const handleCreateObject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newObjTitle.trim() || !newObjSummary.trim()) return;
    const created = gscActions.createStructuredObjectInCluster(cluster.id, {
      title: newObjTitle,
      kind: newObjKind,
      axis: newObjAxis,
      summary: newObjSummary,
      evidenceItemIds: newObjEvidenceIds,
    });
    setNewObjTitle('');
    setNewObjSummary('');
    setNewObjEvidenceIds([]);
    setShowAddObjForm(false);
    if (created) {
      setHighlightedObjId(created.id);
    }
  };

  const handleBottomSubmit = () => {
    if (!bottomPrompt.trim() && bottomMentions.length === 0) return;
    const chatId = gscActions.startChatFromPrompt(
      bottomPrompt,
      cluster.id,
      bottomMentions
    );
    setBottomPrompt('');
    setBottomMentions([]);
    setActiveDrawerChatId(chatId);
  };

  const handleDraftQuestionWithCompanion = (promptText: string, supportingIds: string[]) => {
    const mentions: ChatMentionRef[] = supportingIds
      .map((id) => store.items.find((i) => i.id === id))
      .filter((it): it is Item => Boolean(it))
      .slice(0, 2)
      .map((it) => ({
        id: it.id,
        label: it.title,
        kind: 'raw',
        itemKind: it.kind,
        subLabel: it.sourceType,
      }));
    const chatId = gscActions.startChatFromPrompt(
      `围绕能力问题「${promptText}」，基于当前已勾选来源起草可验证结论与标签建议。`,
      cluster.id,
      mentions
    );
    setActiveDrawerChatId(chatId);
  };

  const handleAdjudicate = (id: string, decision: 'accepted' | 'rejected') => {
    if (decision === 'accepted') {
      setFadingAcceptedId(id);
      window.setTimeout(() => {
        gscActions.adjudicateProposal(id, decision);
        setFadingAcceptedId(null);
      }, 200);
    } else {
      gscActions.adjudicateProposal(id, decision);
    }
  };

  const handleCopyHandoff = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const lines = [
      `# ${cluster.name}`,
      `> ${cluster.definition}`,
      '',
      `## 能力问题（已答 ${answeredCount} / ${totalQuestions}）`,
      ...cluster.questions.map(
        (q) =>
          `- [${q.axis}] ${q.prompt}\n  - 摘要：${q.answerSummary || '待补充'}\n  - 支撑材料：${q.supportingItemIds.length} 份`
      ),
      '',
      `## 已沉淀结构化对象（${clusterObjects.length}）`,
      ...clusterObjects.map(
        (obj) => `- [${obj.sourceType}] ${obj.title}：${obj.summary}`
      ),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(lines);
      setCopiedHandoff(true);
      window.setTimeout(() => setCopiedHandoff(false), 1800);
    } catch {
      navigate('/sync');
    }
  };

  const openSourceInWorkbench = (itemId: string) => {
    setFocusedSourceId(itemId);
    setActiveTab('sources');
  };

  const toggleExpandCq = (cqId: string) => {
    setExpandedCqIds((prev) =>
      prev.includes(cqId) ? prev.filter((id) => id !== cqId) : [...prev, cqId]
    );
  };

  const allExpanded =
    filteredQuestions.length > 0 &&
    filteredQuestions.every((q) => expandedCqIds.includes(q.id));

  const toggleExpandAllCqs = () => {
    if (allExpanded) {
      setExpandedCqIds([]);
    } else {
      setExpandedCqIds(filteredQuestions.map((q) => q.id));
    }
  };

  const allSelected =
    clusterItems.length > 0 &&
    cluster.selectedSourceIds.length === clusterItems.length;

  return (
    <div className="gsc-page-enter flex flex-col h-[calc(100vh-52px)] w-full overflow-hidden">
      {/* ================================================================== */}
      {/* 顶部 · 单行轻识别顶栏（释放主区垂直视口）                         */}
      {/* ================================================================== */}
      <ProjectTopBar
        cluster={cluster}
        allClusters={store.clusters}
        users={store.users}
        itemCount={clusterItems.length}
        objectCount={clusterObjects.length}
        pendingCount={pendingProposals.length}
        draftCount={draftItems.length}
        activeHomeStyle={activeHomeStyle}
        isDark={isDark}
        recomputing={recomputing}
        styleDrawerOpen={styleDrawerOpen}
        onToggleStyleDrawer={() => {
          setStyleDrawerOpen((v) => {
            const next = !v;
            if (next) {
              setActiveTab('overview');
            }
            return next;
          });
        }}
        onRecompute={handleRecompute}
        onOpenPassport={() => setPassportOpen(true)}
        onFilterDrafts={() => {
          setLeftCollapsed(false);
          setSourceFilter('draft');
        }}
        onScrollToMembers={() => {
          membersSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }}
      />

      {/* 伴灵项目视觉风格实时定制抽屉 */}
      <ProjectStyleDrawer
        open={styleDrawerOpen}
        cluster={cluster}
        clusterItems={clusterItems}
        clusterObjects={clusterObjects}
        pendingCount={pendingProposals.length}
        companionName={companionName}
        draftStyle={activeHomeStyle}
        isDirty={isPreviewingStyle}
        isDark={isDark}
        onDraftChange={(next) => {
          setPreviewStyleDraft(next);
          setActiveTab('overview');
        }}
        onApply={() => {
          if (previewStyleDraft) {
            gscActions.updateClusterHomeStyle(cluster.id, previewStyleDraft);
            setPreviewStyleDraft(null);
          }
          setStyleDrawerOpen(false);
        }}
        onResetDefault={() => {
          gscActions.resetClusterHomeStyle(cluster.id);
          setPreviewStyleDraft(null);
        }}
        onClose={() => {
          setPreviewStyleDraft(null);
          setStyleDrawerOpen(false);
        }}
      />

      {/* ================================================================== */}
      {/* 下方 · 三栏工作台骨架                                               */}
      {/* ================================================================== */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
        {/* ---------------------------------------------------------------- */}
        {/* 左 · 来源边界台（桌面 296px，可折叠至 28px 竖条）               */}
        {/* ---------------------------------------------------------------- */}
        {leftCollapsed ? (
          <button
            type="button"
            onClick={() => setLeftCollapsed(false)}
            className="flex w-full lg:w-7 shrink-0 flex-row lg:flex-col items-center justify-between border-b lg:border-b-0 lg:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/80 px-4 py-2 lg:px-0 lg:py-4 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface)] transition-colors cursor-pointer"
            title="展开来源材料栏"
            aria-label="展开来源材料栏"
          >
            <PanelLeftOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="text-[11px] font-medium tabular-nums tracking-widest lg:[writing-mode:vertical-rl]">
              {clusterItems.length} 份材料（已选 {cluster.selectedSourceIds.length}）
            </span>
            <span className="h-3" />
          </button>
        ) : (
          <aside
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverLeft(true);
            }}
            onDragLeave={() => setDragOverLeft(false)}
            onDrop={handleDropFiles}
            className={`flex w-full lg:w-[296px] shrink-0 flex-col border-b lg:border-b-0 lg:border-r border-[var(--gsc-border)] bg-[var(--gsc-canvas)] transition-colors max-h-[360px] lg:max-h-none ${
              dragOverLeft ? 'bg-[var(--gsc-tau-soft)]' : ''
            }`}
          >
            <div className="p-3.5 space-y-2.5 border-b border-[var(--gsc-border)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-[14px] font-semibold">来源边界</span>
                  <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                    {clusterItems.length} 份
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => gscActions.openAddMaterialModal(cluster.id)}
                    className="rounded-[6px] px-2 h-7 text-[11.5px] font-medium text-[var(--cf-orange)] hover:bg-[var(--cf-orange-soft)] transition-colors duration-75 cursor-pointer whitespace-nowrap"
                    title="上传文件并智能分流（云端保留或 Pipeline 口径化）"
                  >
                    + 添加资料
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddMenu((v) => !v)}
                    className="rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
                    title="快速文本录入或关联已有材料"
                    aria-label="快速文本录入或关联已有材料"
                  >
                    <Plus className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeftCollapsed(true)}
                    className="rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
                    title="折叠左栏"
                    aria-label="折叠左栏"
                  >
                    <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>

              {showAddMenu && (
                <div className="cf-card p-3 space-y-2.5">
                  <div className="text-[12px] font-medium text-[var(--gsc-ink-primary)]">
                    录入或关联材料（也可直接拖入文件）
                  </div>
                  <input
                    type="text"
                    value={newMatTitle}
                    onChange={(e) => setNewMatTitle(e.target.value)}
                    placeholder="输入材料标题…"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newMatTitle.trim()) {
                        handleAddNewMaterial();
                      }
                    }}
                    className="cf-input-well w-full h-8 px-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)] transition-colors duration-75"
                  />
                  <textarea
                    rows={2}
                    value={newMatContent}
                    onChange={(e) => setNewMatContent(e.target.value)}
                    placeholder="可选：粘贴正文摘要或关键原话…"
                    className="cf-input-well w-full p-2 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)] transition-colors duration-75 resize-none"
                  />
                  <div className="flex justify-end gap-1.5">
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setShowAddMenu(false)}
                    >
                      收起
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="cf-primary"
                      disabled={!newMatTitle.trim()}
                      onClick={handleAddNewMaterial}
                    >
                      导入并勾选
                    </ActionButton>
                  </div>
                  {unattachedGlobalItems.length > 0 && (
                    <div className="pt-1.5 border-t border-[var(--gsc-border)] space-y-1">
                      <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                        从全局原始库关联：
                      </div>
                      <div className="max-h-24 overflow-y-auto space-y-0.5">
                        {unattachedGlobalItems.slice(0, 6).map((it) => (
                          <button
                            key={it.id}
                            type="button"
                            onClick={() => {
                              gscActions.addMaterialToCluster(cluster.id, {
                                existingItemId: it.id,
                              });
                              setShowAddMenu(false);
                            }}
                            className="block w-full text-left truncate rounded-[6px] px-2 py-1 text-[12px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-canvas)] cursor-pointer transition-colors duration-75"
                          >
                            + {it.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 分段筛选器：全部 / 已选 / 草稿 / 跨 Cluster */}
              <div
                className="grid grid-cols-4 gap-0.5 rounded-[6px] bg-[var(--gsc-surface-muted)] p-0.5 border border-[var(--gsc-border)]"
                style={{ boxShadow: 'var(--gsc-well-inset)' }}
                role="tablist"
                aria-label="来源筛选"
              >
                {(
                  [
                    { id: 'all', label: '全部' },
                    { id: 'selected', label: '已选' },
                    {
                      id: 'draft',
                      label: draftItems.length > 0 ? `草稿${draftItems.length}` : '草稿',
                    },
                    { id: 'shared', label: '跨 Cluster' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={sourceFilter === tab.id}
                    onClick={() => setSourceFilter(tab.id)}
                    className={`h-7 rounded-[4px] text-[11px] font-medium whitespace-nowrap cursor-pointer transition-all duration-75 ${
                      sourceFilter === tab.id
                        ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] border border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)]'
                        : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] border border-transparent'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--gsc-ink-muted)]"
                    strokeWidth={1.5}
                  />
                  <input
                    type="text"
                    value={sourceSearch}
                    onChange={(e) => setSourceSearch(e.target.value)}
                    placeholder="搜索标题或内容…"
                    className="cf-input-well w-full h-8 pl-8 pr-2.5 rounded-[6px] bg-[var(--gsc-surface)] border border-[var(--gsc-border)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)] transition-colors duration-75"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => gscActions.toggleAllClusterSources(cluster.id)}
                  className="text-[12px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] whitespace-nowrap cursor-pointer px-1.5"
                >
                  {allSelected ? '全不选' : '全选'}
                </button>
              </div>

              {sourceFilter === 'draft' && draftItems.length > 0 && (
                <div className="flex items-center justify-between pt-0.5 text-[11px]">
                  <span className="text-[var(--gsc-ink-muted)]">
                    {draftItems.length} 份随手草稿待清理
                  </span>
                  <button
                    type="button"
                    onClick={() => gscActions.confirmClusterDrafts(cluster.id)}
                    className="font-medium text-[var(--cf-orange)] hover:underline cursor-pointer"
                  >
                    全部转正
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {filteredSources.length === 0 ? (
                <div className="p-3">
                  <EmptyState
                    description={
                      clusterItems.length === 0
                        ? '这个 Cluster 还没有材料。'
                        : '当前筛选下没有匹配材料。'
                    }
                    actionLabel={
                      clusterItems.length === 0 ? '导入第一份材料' : '显示全部来源'
                    }
                    onAction={() => {
                      if (clusterItems.length === 0) {
                        setShowAddMenu(true);
                      } else {
                        setSourceFilter('all');
                        setSourceSearch('');
                      }
                    }}
                  />
                </div>
              ) : (
                filteredSources.map((item) => {
                  const checked = cluster.selectedSourceIds.includes(item.id);
                  const sharedAcross = item.clusterIds.length > 1;
                  const isFocused =
                    activeTab === 'sources' && resolvedFocusedSource?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`group flex min-h-[44px] items-start gap-2 rounded-[6px] border px-2.5 py-2 transition-all duration-75 ${
                        isFocused
                          ? 'bg-[var(--gsc-tau-soft)]/45 border-[var(--gsc-tau)]/55 shadow-[var(--shadow-card)]'
                          : checked
                          ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)]'
                          : 'border-transparent hover:bg-[var(--gsc-surface)]/65'
                      }`}
                    >
                      <label className="flex items-start gap-2.5 flex-1 min-w-0 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            gscActions.toggleClusterSource(cluster.id, item.id)
                          }
                          className="mt-1 h-3.5 w-3.5 accent-[var(--gsc-tau)] cursor-pointer shrink-0"
                        />
                        <div className="min-w-0 flex-1 flex items-start gap-2">
                          {item.cloudAsset?.previewDataUrl && (
                            <div
                              className="mt-0.5 h-7 w-7 shrink-0 rounded-[4px] border border-[var(--gsc-border)] flex items-center justify-center overflow-hidden p-0.5"
                              style={{
                                backgroundImage:
                                  'repeating-conic-gradient(var(--gsc-surface-muted) 0% 25%, transparent 0% 50%)',
                                backgroundSize: '8px 8px',
                              }}
                            >
                              <img
                                src={item.cloudAsset.previewDataUrl}
                                alt={item.title}
                                className="max-h-full max-w-full object-contain"
                              />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-medium text-[var(--gsc-ink-primary)] line-clamp-1">
                              {item.title}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--gsc-ink-muted)] mt-0.5">
                              <TypeIcon kind={item.kind} size={12} />
                              <span>
                                {item.storageMode === 'cloud_visual'
                                  ? '云端视觉文件'
                                  : item.storageMode === 'canonical_doc'
                                  ? '口径化文档（原件已销毁）'
                                  : item.sourceType}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{sharedAcross ? '跨 Cluster' : '当前 Cluster'}</span>
                              {item.isDraft && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[var(--gsc-tau)] font-medium">
                                    草稿
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </label>

                      <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                        {item.isDraft && (
                          <button
                            type="button"
                            onClick={() => gscActions.confirmDraftItem(item.id)}
                            className="p-1 rounded-[6px] text-[var(--gsc-tau)] hover:bg-[var(--gsc-canvas)] cursor-pointer"
                            title="转为正式材料"
                            aria-label={`转正 ${item.title}`}
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={1.6} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openSourceInWorkbench(item.id)}
                          className="p-1 rounded-[6px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-canvas)] cursor-pointer"
                          title="在中栏深读材料"
                          aria-label={`深读 ${item.title}`}
                        >
                          <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            gscActions.removeMaterialFromCluster(cluster.id, item.id)
                          }
                          className="p-1 rounded-[6px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] hover:bg-[var(--gsc-canvas)] cursor-pointer"
                          title="从当前 Cluster 移出（保留全局库）"
                          aria-label={`移出 ${item.title}`}
                        >
                          <FolderMinus className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-3.5 py-2.5 border-t border-[var(--gsc-border)] text-[11px] text-[var(--gsc-ink-muted)] flex items-center justify-between">
              <span>勾选即推理边界</span>
              <span className="tabular-nums">
                已选 {cluster.selectedSourceIds.length} / {clusterItems.length}
              </span>
            </div>
          </aside>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* 中 · 多标签项目工作台（能力问题 / 结构化对象 / 来源深读）       */}
        {/* ---------------------------------------------------------------- */}
        <section className="flex flex-1 min-w-0 lg:min-w-[520px] flex-col bg-[var(--gsc-canvas)]">
          {(cluster.needsRecompute || recomputing) && (
            <div className="shrink-0 flex items-center justify-between bg-[var(--gsc-tau-soft)] px-6 py-2 text-[12px]">
              <span className="text-[var(--gsc-ink-primary)]">
                {recomputing
                  ? '正在依据已勾选的来源重算能力问题与上下文…'
                  : '来源边界已变更，点击右侧重算以刷新依据'}
              </span>
              {!recomputing && (
                <ActionButton size="sm" variant="tau" onClick={handleRecompute}>
                  <RefreshCw className="h-3 w-3" strokeWidth={1.5} />
                  <span>立即重算</span>
                </ActionButton>
              )}
            </div>
          )}

          {/* 中栏顶部：四标签切换条（默认项目概览 + 三大精细工作台） */}
          <div className="cf-glass-bar shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-5 lg:px-7 py-2.5">
            <div
              className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] p-0.5 overflow-x-auto max-w-full"
              style={{ boxShadow: 'var(--gsc-well-inset)' }}
              role="tablist"
              aria-label="Cluster 工作台视图"
            >
              {(
                [
                  { id: 'overview', label: 'Cluster 概览', count: null },
                  { id: 'questions', label: '能力问题', count: totalQuestions },
                  { id: 'objects', label: '结构化对象', count: clusterObjects.length },
                  { id: 'sources', label: '来源深读', count: clusterItems.length },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 h-7 rounded-[4px] text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-all duration-75 tabular-nums ${
                      active
                        ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] border border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)]'
                        : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] border border-transparent'
                    }`}
                  >
                    {tab.count === null ? tab.label : `${tab.label} (${tab.count})`}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeTab === 'overview' && (
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setActiveTab('questions');
                    setShowAddCqForm(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>拆解新问题</span>
                </ActionButton>
              )}
              {activeTab === 'questions' && (
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => setShowAddCqForm((v) => !v)}
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>新增能力问题</span>
                </ActionButton>
              )}
              {activeTab === 'objects' && (
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => setShowAddObjForm((v) => !v)}
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>新建对象</span>
                </ActionButton>
              )}
              {activeTab === 'sources' && resolvedFocusedSource && (
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => navigate(`/raw/${resolvedFocusedSource.id}`)}
                >
                  <span>全局原始库打开</span>
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </ActionButton>
              )}
            </div>
          </div>

          {/* 中栏可滚动主工作区 */}
          <div className="flex-1 overflow-y-auto px-5 lg:px-7 py-5 space-y-5">
            {/* ============================================================ */}
            {/* 标签 0（默认）：活项目概览主页                               */}
            {/* ============================================================ */}
            {activeTab === 'overview' && (
              <ProjectHomeOverview
                cluster={cluster}
                allItems={store.items}
                clusterItems={clusterItems}
                clusterObjects={clusterObjects}
                pendingProposals={pendingProposals}
                draftItems={draftItems}
                clusterEvents={clusterEvents}
                homeStyle={activeHomeStyle}
                isPreviewingStyle={isPreviewingStyle}
                isDark={isDark}
                companionName={companionName}
                onApplyPreviewStyle={() => {
                  if (previewStyleDraft) {
                    gscActions.updateClusterHomeStyle(cluster.id, previewStyleDraft);
                    setPreviewStyleDraft(null);
                  }
                  setStyleDrawerOpen(false);
                }}
                onCancelPreviewStyle={() => setPreviewStyleDraft(null)}
                onOpenStyleDrawer={() => setStyleDrawerOpen(true)}
                onAdjudicate={handleAdjudicate}
                onInspectProposal={(p) => setVerdictTarget(p)}
                onOpenQuestion={(cqId) => {
                  setActiveTab('questions');
                  setAxisFilter('all');
                  setUnansweredOnly(false);
                  setExpandedCqIds((prev) =>
                    prev.includes(cqId) ? prev : [...prev, cqId]
                  );
                }}
                onOpenObject={(objId) => {
                  setActiveTab('objects');
                  setObjKindFilter('all');
                  setHighlightedObjId(objId);
                }}
                onOpenSource={(itemId) => openSourceInWorkbench(itemId)}
                onOpenAddMaterial={() => {
                  setLeftCollapsed(false);
                  setShowAddMenu(true);
                }}
                onOpenCreateQuestion={() => {
                  setActiveTab('questions');
                  setShowAddCqForm(true);
                }}
                onOpenCreateObject={() => {
                  setActiveTab('objects');
                  setShowAddObjForm(true);
                }}
                onDraftQuestionWithCompanion={handleDraftQuestionWithCompanion}
                onFilterDrafts={() => {
                  setLeftCollapsed(false);
                  setSourceFilter('draft');
                }}
              />
            )}

            {/* ============================================================ */}
            {/* 标签 1：能力问题工作台                                       */}
            {/* ============================================================ */}
            {activeTab === 'questions' && (
              <div className="space-y-4">
                {/* 轴向过滤器 + 批量展开 */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {(['all', ...AXES] as const).map((axis) => (
                      <button
                        key={axis}
                        type="button"
                        onClick={() => setAxisFilter(axis)}
                        className={`px-2.5 h-7 rounded-[6px] text-[12px] whitespace-nowrap cursor-pointer transition-all ${
                          axisFilter === axis
                            ? 'bg-[var(--gsc-surface)] border border-[var(--gsc-border)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                            : 'border border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                        }`}
                      >
                        {axis === 'all' ? '全部维度' : axis}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-3 text-[12px]">
                    <label className="inline-flex items-center gap-1.5 text-[var(--gsc-ink-secondary)] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={unansweredOnly}
                        onChange={(e) => setUnansweredOnly(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[var(--gsc-tau)] cursor-pointer"
                      />
                      <span>仅看未答</span>
                    </label>
                    {filteredQuestions.length > 0 && (
                      <button
                        type="button"
                        onClick={toggleExpandAllCqs}
                        className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                      >
                        {allExpanded ? '全部收起' : '全部展开'}
                      </button>
                    )}
                  </div>
                </div>

                {/* 新增能力问题行内表单 */}
                {showAddCqForm && (
                  <form
                    onSubmit={handleCreateQuestion}
                    className="cf-card p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-semibold">手动新增能力问题</span>
                      <button
                        type="button"
                        onClick={() => setShowAddCqForm(false)}
                        className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                        aria-label="取消新增问题"
                      >
                        <X className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[12px] text-[var(--gsc-ink-muted)]">所属轴向：</span>
                      {AXES.map((ax) => (
                        <button
                          key={ax}
                          type="button"
                          onClick={() => setNewCqAxis(ax)}
                          className={`px-2.5 h-7 rounded-[6px] text-[12px] border cursor-pointer transition-all duration-75 ${
                            newCqAxis === ax
                              ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                              : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
                          }`}
                        >
                          {ax}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={newCqPrompt}
                      onChange={(e) => setNewCqPrompt(e.target.value)}
                      placeholder="输入必须被该 Cluster 回答的核心问题，例如：目标用户为什么愿意放弃旧方案？"
                      className="cf-input-well w-full h-9 px-3 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[13px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)] transition-colors duration-75"
                      autoFocus
                    />

                    <textarea
                      rows={2}
                      value={newCqSummary}
                      onChange={(e) => setNewCqSummary(e.target.value)}
                      placeholder="可选：先写下目前的初步判断或结论摘要…"
                      className="cf-input-well w-full p-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)] transition-colors duration-75 resize-none"
                    />

                    <div className="flex justify-end gap-2">
                      <ActionButton
                        size="sm"
                        variant="ghost"
                        onClick={() => setShowAddCqForm(false)}
                      >
                        取消
                      </ActionButton>
                      <ActionButton
                        type="submit"
                        size="sm"
                        variant="cf-primary"
                        disabled={!newCqPrompt.trim()}
                      >
                        添加到 Cluster
                      </ActionButton>
                    </div>
                  </form>
                )}

                {filteredQuestions.length === 0 ? (
                  <EmptyState
                    description={
                      totalQuestions === 0
                        ? `这个 Cluster 还没有拆解能力问题。你可以手动新增问题，或点击顶部「用材料起草」由 ${store.settings.companionName || 'Tau'} 生成草案。`
                        : '当前筛选条件下没有匹配的能力问题。'
                    }
                    actionLabel={
                      totalQuestions === 0 ? '新增第一条能力问题' : '查看全部问题'
                    }
                    onAction={() => {
                      if (totalQuestions === 0) {
                        setShowAddCqForm(true);
                      } else {
                        setAxisFilter('all');
                        setUnansweredOnly(false);
                      }
                    }}
                  />
                ) : (
                  <div className="divide-y divide-[var(--gsc-border)]">
                    {filteredQuestions.map((q) => {
                      const supCount = q.supportingItemIds.length;
                      const isOpen = expandedCqIds.includes(q.id);
                      const isEditing = editingCqId === q.id;
                      const availableToAttach = clusterItems.filter(
                        (it) => !q.supportingItemIds.includes(it.id)
                      );

                      return (
                        <div key={q.id} className="py-3.5">
                          <button
                            type="button"
                            onClick={() => toggleExpandCq(q.id)}
                            className="flex w-full items-center justify-between gap-4 text-left py-0.5 cursor-pointer group"
                          >
                            <div className="flex items-baseline gap-3 min-w-0">
                              <span className="text-[12px] font-medium text-[var(--gsc-ink-muted)] shrink-0 w-8">
                                {q.axis}
                              </span>
                              <span className="text-[14px] font-medium text-[var(--gsc-ink-primary)] group-hover:underline">
                                {q.prompt}
                              </span>
                            </div>
                            <span
                              className={`text-[12px] font-medium shrink-0 tabular-nums ${
                                supCount > 0
                                  ? 'text-[var(--gsc-ink-secondary)]'
                                  : 'text-[var(--gsc-tau)]'
                              }`}
                            >
                              {supCount > 0 ? `已答 · ${supCount} 证据` : '未答'}
                            </span>
                          </button>

                          {q.answerSummary && !isEditing && (
                            <p className="mt-1 pl-11 text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                              {q.answerSummary}
                            </p>
                          )}

                          {isOpen && (
                            <div className="cf-card mt-3 ml-0 sm:ml-11 p-4 space-y-3.5">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--gsc-ink-muted)]">
                                <span>
                                  维度说明：
                                  {q.axis === '信息'
                                    ? '核心事实与约束边界'
                                    : q.axis === '轨迹'
                                    ? '历史尝试与踩坑依据'
                                    : q.axis === '方向'
                                    ? '阶段目标与优先级'
                                    : '判断准则与取舍底线'}
                                </span>

                                <div className="flex items-center gap-2">
                                  {!isEditing && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingCqId(q.id);
                                        setCqAxisDraft(q.axis);
                                        setCqPromptDraft(q.prompt);
                                        setCqSummaryDraft(q.answerSummary ?? '');
                                      }}
                                      className="inline-flex items-center gap-1 text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                                    >
                                      <Pencil className="h-3 w-3" strokeWidth={1.5} />
                                      <span>编辑问题与摘要</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDraftQuestionWithCompanion(
                                        q.prompt,
                                        q.supportingItemIds
                                      )
                                    }
                                    className="inline-flex items-center gap-1 text-[var(--gsc-tau)] hover:underline cursor-pointer"
                                  >
                                    <Sparkles className="h-3 w-3" strokeWidth={1.5} />
                                    <span>让{store.settings.companionName || 'Tau'}起草</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      gscActions.deleteCapabilityQuestion(cluster.id, q.id)
                                    }
                                    className="inline-flex items-center gap-1 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                                    title="删除此能力问题"
                                  >
                                    <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                                    <span>删除</span>
                                  </button>
                                </div>
                              </div>

                              {isEditing ? (
                                <div className="space-y-2.5 pt-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {AXES.map((ax) => (
                                      <button
                                        key={ax}
                                        type="button"
                                        onClick={() => setCqAxisDraft(ax)}
                                        className={`px-2.5 h-6 rounded-[6px] text-[11px] border cursor-pointer transition-all duration-75 ${
                                          cqAxisDraft === ax
                                            ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                                            : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
                                        }`}
                                      >
                                        {ax}
                                      </button>
                                    ))}
                                  </div>
                                  <input
                                    type="text"
                                    value={cqPromptDraft}
                                    onChange={(e) => setCqPromptDraft(e.target.value)}
                                    className="cf-input-well w-full h-8 px-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[13px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)] transition-colors duration-75"
                                  />
                                  <textarea
                                    rows={2}
                                    value={cqSummaryDraft}
                                    onChange={(e) => setCqSummaryDraft(e.target.value)}
                                    placeholder="用一两句话概括该能力问题当前的结论依据…"
                                    className="cf-input-well w-full p-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)] transition-colors duration-75 resize-none"
                                    autoFocus
                                  />
                                  <div className="flex gap-2">
                                    <ActionButton
                                      size="sm"
                                      variant="cf-primary"
                                      onClick={() => {
                                        gscActions.updateCapabilityQuestion(
                                          cluster.id,
                                          q.id,
                                          {
                                            axis: cqAxisDraft,
                                            prompt: cqPromptDraft,
                                            answerSummary: cqSummaryDraft,
                                          }
                                        );
                                        setEditingCqId(null);
                                      }}
                                    >
                                      保存修订
                                    </ActionButton>
                                    <ActionButton
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => setEditingCqId(null)}
                                    >
                                      放弃
                                    </ActionButton>
                                  </div>
                                </div>
                              ) : (
                                <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                                  {q.answerSummary ||
                                    '尚未填写结论摘要，可点击右上角「编辑问题与摘要」补充。'}
                                </p>
                              )}

                              <div className="space-y-1.5 pt-2 border-t border-[var(--gsc-border)]">
                                <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                                  已挂载的支撑材料（{supCount}）
                                </div>
                                {supCount === 0 ? (
                                  <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                                    尚未挂载支撑材料，从下方选取一份即可使该问题有实证依托。
                                  </p>
                                ) : (
                                  <ul className="space-y-1">
                                    {q.supportingItemIds.map((sid) => {
                                      const mat = store.items.find((i) => i.id === sid);
                                      return (
                                        <li
                                          key={sid}
                                          className="cf-panel flex items-center justify-between gap-2 text-[13px] px-3 py-1.5"
                                        >
                                          <button
                                            type="button"
                                            onClick={() => openSourceInWorkbench(sid)}
                                            className="truncate text-left hover:underline cursor-pointer"
                                          >
                                            {mat?.title ?? sid}
                                          </button>
                                          <ActionButton
                                            size="sm"
                                            variant="ghost"
                                            onClick={() =>
                                              gscActions.detachEvidenceFromCQ(
                                                cluster.id,
                                                q.id,
                                                sid
                                              )
                                            }
                                          >
                                            撤下
                                          </ActionButton>
                                        </li>
                                      );
                                    })}
                                  </ul>
                                )}
                              </div>

                              {availableToAttach.length > 0 && (
                                <div className="space-y-1.5 pt-2 border-t border-[var(--gsc-border)]">
                                  <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                                    挂上 Cluster 内材料：
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {availableToAttach.slice(0, 6).map((mat) => (
                                      <ActionButton
                                        key={mat.id}
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                          gscActions.attachEvidenceToCQ(
                                            cluster.id,
                                            q.id,
                                            mat.id
                                          )
                                        }
                                      >
                                        <Link2 className="h-3 w-3" strokeWidth={1.5} />
                                        <span className="max-w-[200px] truncate">
                                          挂材料：{mat.title}
                                        </span>
                                      </ActionButton>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ============================================================ */}
            {/* 标签 2：结构化对象台（项目内查看、编辑与新建概念/决策/假设） */}
            {/* ============================================================ */}
            {activeTab === 'objects' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { id: 'all', label: '全部对象' },
                        { id: 'decision', label: '决策' },
                        { id: 'concept', label: '概念' },
                        { id: 'hypothesis', label: '假设' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setObjKindFilter(opt.id)}
                        className={`px-2.5 h-7 rounded-[6px] text-[12px] whitespace-nowrap cursor-pointer transition-all ${
                          objKindFilter === opt.id
                            ? 'bg-[var(--gsc-surface)] border border-[var(--gsc-border)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                            : 'border border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate('/knowledge/objects')}
                    className="inline-flex items-center gap-1 text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  >
                    <span>在知识台查看全部对象</span>
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>

                {/* 项目内新建结构化对象表单 */}
                {showAddObjForm && (
                  <form
                    onSubmit={handleCreateObject}
                    className="cf-card p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-semibold">
                        在「{cluster.name}」内沉淀结构化对象
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAddObjForm(false)}
                        className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                        aria-label="取消新建对象"
                      >
                        <X className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[12px] text-[var(--gsc-ink-muted)]">类型：</span>
                        {(
                          [
                            { id: 'decision', label: '决策' },
                            { id: 'concept', label: '概念' },
                            { id: 'hypothesis', label: '假设' },
                          ] as const
                        ).map((k) => (
                          <button
                            key={k.id}
                            type="button"
                            onClick={() => setNewObjKind(k.id)}
                            className={`px-2.5 h-7 rounded-[6px] text-[12px] border cursor-pointer transition-all duration-75 ${
                              newObjKind === k.id
                                ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                                : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
                            }`}
                          >
                            {k.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-[12px] text-[var(--gsc-ink-muted)]">轴向：</span>
                        {AXES.map((ax) => (
                          <button
                            key={ax}
                            type="button"
                            onClick={() => setNewObjAxis(ax)}
                            className={`px-2 h-7 rounded-[6px] text-[11px] border cursor-pointer transition-all duration-75 ${
                              newObjAxis === ax
                                ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                                : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
                            }`}
                          >
                            {ax}
                          </button>
                        ))}
                      </div>
                    </div>

                    <input
                      type="text"
                      value={newObjTitle}
                      onChange={(e) => setNewObjTitle(e.target.value)}
                      placeholder="对象标题（如：首版只做分体薄垫、不碰整床替换）"
                      className="cf-input-well w-full h-9 px-3 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[13px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)] transition-colors duration-75"
                      autoFocus
                    />

                    <textarea
                      rows={2}
                      value={newObjSummary}
                      onChange={(e) => setNewObjSummary(e.target.value)}
                      placeholder="写下该对象确立的核心陈述或判断依据…"
                      className="cf-input-well w-full p-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)] transition-colors duration-75 resize-none"
                    />

                    {clusterItems.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                          关联依据材料（可选）：
                        </div>
                        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                          {clusterItems.slice(0, 8).map((mat) => {
                            const active = newObjEvidenceIds.includes(mat.id);
                            return (
                              <button
                                key={mat.id}
                                type="button"
                                onClick={() =>
                                  setNewObjEvidenceIds((prev) =>
                                    prev.includes(mat.id)
                                      ? prev.filter((id) => id !== mat.id)
                                      : [...prev, mat.id]
                                  )
                                }
                                className={`px-2.5 py-1 rounded-[6px] border text-[11px] truncate max-w-[210px] cursor-pointer transition-colors duration-75 ${
                                  active
                                    ? 'bg-[var(--cf-orange-soft)] border-[var(--cf-orange)] text-[var(--gsc-ink-primary)] font-medium'
                                    : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                                }`}
                              >
                                {active ? '✓ ' : '+ '}
                                {mat.title}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex justify-end gap-2">
                      <ActionButton
                        size="sm"
                        variant="ghost"
                        onClick={() => setShowAddObjForm(false)}
                      >
                        取消
                      </ActionButton>
                      <ActionButton
                        type="submit"
                        size="sm"
                        variant="cf-primary"
                        disabled={!newObjTitle.trim() || !newObjSummary.trim()}
                      >
                        沉淀到 Cluster
                      </ActionButton>
                    </div>
                  </form>
                )}

                {filteredObjects.length === 0 ? (
                  <EmptyState
                    description={
                      clusterObjects.length === 0
                        ? '该 Cluster 还没有沉淀出结构化对象。你可以手动新建概念、决策或假设，让结论长期可检索。'
                        : '当前类型筛选下暂无结构化对象。'
                    }
                    actionLabel={
                      clusterObjects.length === 0 ? '新建第一个对象' : '显示全部对象'
                    }
                    onAction={() => {
                      if (clusterObjects.length === 0) {
                        setShowAddObjForm(true);
                      } else {
                        setObjKindFilter('all');
                      }
                    }}
                  />
                ) : (
                  <div className="divide-y divide-[var(--gsc-border)]">
                    {filteredObjects.map((obj) => {
                      const isEditing = editingObjId === obj.id;
                      const isHighlighted = highlightedObjId === obj.id;
                      const evidenceIds = [
                        ...(obj.evidenceItemIds ?? []),
                        ...(obj.relations?.map((r) => r.targetId) ?? []),
                      ].filter((v, idx, arr) => arr.indexOf(v) === idx);

                      return (
                        <article
                          key={obj.id}
                          className={`py-4 space-y-2.5 transition-colors rounded-[8px] ${
                            isHighlighted
                              ? 'bg-[var(--gsc-tau-soft)]/35 border border-[var(--gsc-tau)]/40 px-3 -mx-3'
                              : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-baseline gap-2.5 min-w-0">
                              <TypeIcon kind={obj.kind} size={14} className="shrink-0 translate-y-0.5" />
                              <div className="min-w-0">
                                <h3 className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                                  {obj.title}
                                </h3>
                                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--gsc-ink-muted)] mt-0.5">
                                  <span>{obj.sourceType}</span>
                                  {obj.axis && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>{obj.axis}轴</span>
                                    </>
                                  )}
                                  <span aria-hidden="true">·</span>
                                  <span>{obj.sourceName}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {!isEditing && (
                                <ActionButton
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setEditingObjId(obj.id);
                                    setObjTitleDraft(obj.title);
                                    setObjSummaryDraft(obj.summary);
                                  }}
                                >
                                  <Pencil className="h-3 w-3" strokeWidth={1.5} />
                                  <span>编辑</span>
                                </ActionButton>
                              )}
                              <ActionButton
                                size="sm"
                                variant="ghost"
                                onClick={() => navigate(`/knowledge/objects/${obj.id}`)}
                              >
                                <span>详情</span>
                                <ArrowUpRight className="h-3 w-3" strokeWidth={1.5} />
                              </ActionButton>
                            </div>
                          </div>

                          {isEditing ? (
                            <div className="cf-card p-3 space-y-2">
                              <input
                                type="text"
                                value={objTitleDraft}
                                onChange={(e) => setObjTitleDraft(e.target.value)}
                                className="cf-input-well w-full h-8 px-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[13px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)] transition-colors duration-75"
                              />
                              <textarea
                                rows={2}
                                value={objSummaryDraft}
                                onChange={(e) => setObjSummaryDraft(e.target.value)}
                                className="cf-input-well w-full p-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)] transition-colors duration-75 resize-none"
                              />
                              <div className="flex gap-2">
                                <ActionButton
                                  size="sm"
                                  variant="cf-primary"
                                  onClick={() => {
                                    gscActions.updateStructuredObjectSummary(obj.id, {
                                      title: objTitleDraft,
                                      summary: objSummaryDraft,
                                    });
                                    setEditingObjId(null);
                                  }}
                                >
                                  保存修改
                                </ActionButton>
                                <ActionButton
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setEditingObjId(null)}
                                >
                                  取消
                                </ActionButton>
                              </div>
                            </div>
                          ) : (
                            <p className="text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                              {obj.summary}
                            </p>
                          )}

                          {obj.fields && Object.keys(obj.fields).length > 0 && (
                            <dl className="cf-panel grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 px-3.5 py-2.5 text-[12px]">
                              {Object.entries(obj.fields).slice(0, 4).map(([k, v]) => (
                                <div key={k} className="flex items-baseline gap-2 min-w-0">
                                  <dt className="text-[var(--gsc-ink-muted)] shrink-0">{k}：</dt>
                                  <dd className="text-[var(--gsc-ink-primary)] truncate">{v}</dd>
                                </div>
                              ))}
                            </dl>
                          )}

                          {evidenceIds.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <span className="text-[var(--gsc-ink-muted)]">依据关联：</span>
                              {evidenceIds.slice(0, 4).map((eid) => {
                                const linked = store.items.find((i) => i.id === eid);
                                if (!linked) return null;
                                const isRawInCluster = cluster.itemIds.includes(linked.id);
                                return (
                                  <button
                                    key={eid}
                                    type="button"
                                    onClick={() =>
                                      isRawInCluster
                                        ? openSourceInWorkbench(linked.id)
                                        : navigate(
                                            linked.category === 'object'
                                              ? `/knowledge/objects/${linked.id}`
                                              : `/raw/${linked.id}`
                                          )
                                    }
                                    className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--gsc-surface)] border border-[var(--gsc-border)] px-2 py-0.5 text-[var(--gsc-ink-secondary)] shadow-[var(--shadow-btn-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-all"
                                  >
                                    <FileText className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                                    <span className="max-w-[180px] truncate">{linked.title}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ============================================================ */}
            {/* 标签 3：来源深读与交叉关联台                                 */}
            {/* ============================================================ */}
            {activeTab === 'sources' && (
              <div className="space-y-4">
                {clusterItems.length === 0 ? (
                  <EmptyState
                    description="Cluster 内暂无来源材料，先在左栏导入或拖入一份吧。"
                    actionLabel="去左栏导入材料"
                    onAction={() => {
                      setLeftCollapsed(false);
                      setShowAddMenu(true);
                    }}
                  />
                ) : (
                  <>
                    {/* 材料切换横条 */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {clusterItems.map((it) => {
                        const active = resolvedFocusedSource?.id === it.id;
                        return (
                          <button
                            key={it.id}
                            type="button"
                            onClick={() => setFocusedSourceId(it.id)}
                            className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-[6px] border text-[12px] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-75 ${
                              active
                                ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] text-[var(--gsc-ink-primary)] font-medium shadow-[var(--shadow-btn-secondary)]'
                                : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                            }`}
                          >
                            <TypeIcon kind={it.kind} size={12} />
                            <span className="max-w-[160px] truncate">{it.title}</span>
                            {it.isDraft && <span className="text-[10px] opacity-80">草稿</span>}
                          </button>
                        );
                      })}
                    </div>

                    {resolvedFocusedSource && (
                      <div className="cf-card p-5 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <BookOpen
                                className="h-4 w-4 text-[var(--gsc-ink-muted)] shrink-0"
                                strokeWidth={1.5}
                              />
                              <h3 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
                                {resolvedFocusedSource.title}
                              </h3>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                              <span>{resolvedFocusedSource.sourceName}</span>
                              <span aria-hidden="true">·</span>
                              <span>{resolvedFocusedSource.sourceType}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                更新于 {formatRelativeTime(resolvedFocusedSource.lastTouchedAt)}
                              </span>
                              {resolvedFocusedSource.isDraft && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[var(--gsc-tau)] font-medium">
                                    待转正草稿
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <ActionButton
                              size="sm"
                              variant={
                                cluster.selectedSourceIds.includes(resolvedFocusedSource.id)
                                  ? 'tau'
                                  : 'outline'
                              }
                              onClick={() =>
                                gscActions.toggleClusterSource(
                                  cluster.id,
                                  resolvedFocusedSource.id
                                )
                              }
                            >
                              <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                              <span>
                                {cluster.selectedSourceIds.includes(resolvedFocusedSource.id)
                                  ? '已纳入边界'
                                  : '纳入边界'}
                              </span>
                            </ActionButton>

                            {resolvedFocusedSource.isDraft && (
                              <>
                                <ActionButton
                                  size="sm"
                                  variant="cf-primary"
                                  onClick={() =>
                                    gscActions.confirmDraftItem(resolvedFocusedSource.id)
                                  }
                                >
                                  转为正式材料
                                </ActionButton>
                                <ActionButton
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    gscActions.discardDraftItem(resolvedFocusedSource.id)
                                  }
                                >
                                  丢弃草稿
                                </ActionButton>
                              </>
                            )}

                            <ActionButton
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                gscActions.removeMaterialFromCluster(
                                  cluster.id,
                                  resolvedFocusedSource.id
                                )
                              }
                            >
                              <FolderMinus className="h-3.5 w-3.5" strokeWidth={1.5} />
                              <span>移出此 Cluster</span>
                            </ActionButton>
                          </div>
                        </div>

                        <div className="cf-panel cf-input-well p-4 text-[13px] text-[var(--gsc-ink-primary)] leading-relaxed whitespace-pre-wrap">
                          {resolvedFocusedSource.content}
                        </div>

                        {/* 该材料在当前项目中的被引用图谱 */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                          <div className="space-y-1.5">
                            <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                              支撑的能力问题
                            </div>
                            {(() => {
                              const linkedCqs = cluster.questions.filter((q) =>
                                q.supportingItemIds.includes(resolvedFocusedSource.id)
                              );
                              if (linkedCqs.length === 0) {
                                return (
                                  <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                                    尚未挂载到任何能力问题
                                  </p>
                                );
                              }
                              return (
                                <ul className="space-y-1">
                                  {linkedCqs.map((q) => (
                                    <li key={q.id}>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveTab('questions');
                                          setExpandedCqIds((prev) =>
                                            prev.includes(q.id) ? prev : [...prev, q.id]
                                          );
                                        }}
                                        className="text-left text-[12px] text-[var(--gsc-ink-primary)] hover:underline cursor-pointer"
                                      >
                                        [{q.axis}] {q.prompt}
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              );
                            })()}
                          </div>

                          <div className="space-y-1.5">
                            <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                              关联的结构化对象
                            </div>
                            {(() => {
                              const linkedObjs = clusterObjects.filter(
                                (o) =>
                                  o.evidenceItemIds?.includes(resolvedFocusedSource.id) ||
                                  o.relations?.some(
                                    (r) => r.targetId === resolvedFocusedSource.id
                                  )
                              );
                              if (linkedObjs.length === 0) {
                                return (
                                  <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                                    尚未关联任何 Cluster 对象
                                  </p>
                                );
                              }
                              return (
                                <ul className="space-y-1">
                                  {linkedObjs.map((o) => (
                                    <li key={o.id}>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveTab('objects');
                                          setHighlightedObjId(o.id);
                                        }}
                                        className="text-left text-[12px] text-[var(--gsc-ink-primary)] hover:underline cursor-pointer"
                                      >
                                        [{o.sourceType}] {o.title}
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              );
                            })()}
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* 本页即时伴灵抽屉（发指令后先留在本页展示，需要深聊再转去对话页） */}
          <InlineCompanionDrawer
            chat={activeDrawerChat}
            proposals={store.proposals}
            companionName={companionName}
            onClose={() => setActiveDrawerChatId(null)}
            onInspectProposal={(p) => setVerdictTarget(p)}
            onQuickAdjudicate={(id, decision) => {
              handleAdjudicate(id, decision);
              if (decision === 'accepted') {
                setPreviewStyleDraft(null);
              }
            }}
            onOpenSourceItem={(itemId) => openSourceInWorkbench(itemId)}
            onPreviewHomeStyle={(style) => {
              setPreviewStyleDraft(style);
              setActiveTab('overview');
            }}
          />

          {/* 底部 @ 引用指令栏 */}
          <div className="cf-glass-bar shrink-0 border-t border-[var(--gsc-border)] px-5 lg:px-7 py-3">
            <MentionInputBar
              value={bottomPrompt}
              onChange={setBottomPrompt}
              mentions={bottomMentions}
              onMentionsChange={setBottomMentions}
              onSubmit={handleBottomSubmit}
              preferredClusterId={cluster.id}
              placeholder={`基于这 ${cluster.selectedSourceIds.length} 份材料在本页提问或生成提案，键入 @ 引用…`}
              ariaLabel="Cluster 上下文指令输入框"
              rightSlot={
                <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums whitespace-nowrap hidden sm:inline">
                  {cluster.selectedSourceIds.length} 份边界
                </span>
              }
              submitSlot={
                <ActionButton
                  type="submit"
                  size="sm"
                  variant="cf-primary"
                  disabled={!bottomPrompt.trim() && bottomMentions.length === 0}
                  aria-label="发送 Cluster 指令"
                >
                  <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                </ActionButton>
              }
            />
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* 右 · 治理、产出与成员权限（桌面 320px）                           */}
        {/* ---------------------------------------------------------------- */}
        <aside className="w-full lg:w-[320px] shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--gsc-border)] bg-[var(--gsc-canvas)] flex flex-col lg:overflow-y-auto p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">治理与产出</h2>
            <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
              {pendingProposals.length > 0
                ? `${pendingProposals.length} 项待裁决`
                : '已全部裁决'}
            </span>
          </div>

          {/* 待裁决提案列表 */}
          <div className="space-y-2.5">
            {pendingProposals.map((p) => {
              const isFading = fadingAcceptedId === p.id;
              return (
                <div
                  key={p.id}
                  className={`cf-card border-[var(--gsc-tau)]/55 p-3.5 space-y-2 transition-all duration-150 ${
                    isFading ? 'opacity-30 scale-[0.98]' : 'opacity-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setVerdictTarget(p)}
                    className="w-full text-left cursor-pointer group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-[var(--gsc-ink-primary)] truncate group-hover:underline">
                        {p.type === 'definition' ? 'Cluster 定义草案' : `${p.typeLabel}建议`}
                      </span>
                      <PendingMarker label={isFading ? '已采纳' : '待确认'} />
                    </div>
                    <p className="mt-1 text-[12px] text-[var(--gsc-ink-secondary)] line-clamp-2">
                      {p.title}
                    </p>
                  </button>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setVerdictTarget(p)}
                      className="text-[11px] text-[var(--cf-blue)] hover:underline cursor-pointer"
                    >
                      查看影响范围
                    </button>
                    <div className="flex items-center gap-1.5">
                      <ActionButton
                        size="sm"
                        variant="outline"
                        onClick={() => handleAdjudicate(p.id, 'rejected')}
                      >
                        不用
                      </ActionButton>
                      <ActionButton
                        size="sm"
                        variant="tau"
                        onClick={() => handleAdjudicate(p.id, 'accepted')}
                      >
                        采用
                      </ActionButton>
                    </div>
                  </div>
                </div>
              );
            })}

            {acceptedProposals.slice(0, 2).map((p) => (
              <div
                key={p.id}
                className="cf-panel p-3 opacity-85"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-[var(--gsc-ink-secondary)] truncate">
                    {p.title}
                  </span>
                  <span className="text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                    已采纳
                  </span>
                </div>
              </div>
            ))}

            {/* 导出与交接 */}
            <div className="cf-card p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--gsc-ink-primary)]">
                  导出与交接
                </span>
                <span className="text-[11px] text-[var(--gsc-ink-muted)]">实时同步</span>
              </div>
              <p className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                含 Cluster 定义、{answeredCount} 条已答问题及 {clusterObjects.length} 项结构化对象
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <ActionButton size="sm" variant="outline" onClick={handleCopyHandoff}>
                  {copiedHandoff ? (
                    <>
                      <Check className="h-3 w-3" strokeWidth={1.5} />
                      <span>已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" strokeWidth={1.5} />
                      <span>复制摘要</span>
                    </>
                  )}
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => setPassportOpen(true)}
                >
                  <IdCard className="h-3 w-3 text-[var(--cf-orange)]" strokeWidth={1.6} />
                  <span>携带卡</span>
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => navigate('/sync')}
                >
                  完整导出
                </ActionButton>
              </div>
            </div>
          </div>

          {/* 成员与权限编辑 */}
          <div
            ref={membersSectionRef}
            className="pt-4 border-t border-[var(--gsc-border)] space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-medium">
                <Users className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)]" strokeWidth={1.5} />
                <span>成员与权限</span>
              </span>
              <div className="flex items-center gap-1">
                {availableUsersToAdd.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddMember((v) => !v);
                      if (!newMemberId && availableUsersToAdd[0]) {
                        setNewMemberId(availableUsersToAdd[0].id);
                      }
                    }}
                    className="p-1.5 rounded-[6px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
                    title="添加协作者"
                    aria-label="添加协作者"
                  >
                    <UserPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                )}
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => gscActions.toggleClusterShare(cluster.id)}
                >
                  {cluster.sharedPublic ? '团队共享' : '仅自己'}
                </ActionButton>
              </div>
            </div>

            {showAddMember && availableUsersToAdd.length > 0 && (
              <div className="cf-card p-2.5 space-y-2">
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="选择成员"
                    value={newMemberId || availableUsersToAdd[0]?.id}
                    onChange={(e) => setNewMemberId(e.target.value)}
                    className="cf-input-well flex-1 h-8 px-2 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)]"
                  >
                    {availableUsersToAdd.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="选择角色"
                    value={newMemberRole}
                    onChange={(e) =>
                      setNewMemberRole(e.target.value as 'editor' | 'viewer')
                    }
                    className="cf-input-well h-8 px-2 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)]"
                  >
                    <option value="editor">协作者</option>
                    <option value="viewer">只读</option>
                  </select>
                </div>
                <div className="flex justify-end gap-1.5">
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowAddMember(false)}
                  >
                    取消
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="cf-primary"
                    onClick={() => {
                      const targetId = newMemberId || availableUsersToAdd[0]?.id;
                      if (targetId) {
                        gscActions.addClusterMember(cluster.id, targetId, newMemberRole);
                      }
                      setShowAddMember(false);
                    }}
                  >
                    加入 Cluster
                  </ActionButton>
                </div>
              </div>
            )}

            <ul className="space-y-1.5">
              {cluster.members.map((m, idx) => {
                const u = store.users.find((user) => user.id === m.userId);
                const isOwner = m.role === 'owner';
                return (
                  <li
                    key={`${m.userId}-${idx}`}
                    className="flex items-center justify-between gap-2 text-[12px] py-1"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-medium text-white"
                        style={{ backgroundColor: u?.color ?? '#6B7280' }}
                      >
                        {u?.initial ?? m.userId.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="truncate text-[var(--gsc-ink-primary)]">
                        {u?.name ?? m.userId}
                      </span>
                    </div>

                    {isOwner ? (
                      <span className="text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                        所有者
                      </span>
                    ) : (
                      <div className="flex items-center gap-1 shrink-0">
                        <select
                          aria-label={`${u?.name ?? m.userId} 角色权限`}
                          value={m.role}
                          onChange={(e) =>
                            gscActions.updateClusterMemberRole(
                              cluster.id,
                              m.userId,
                              e.target.value as 'editor' | 'viewer'
                            )
                          }
                          className="cf-input-well h-6 px-1.5 rounded-[6px] bg-[var(--gsc-surface)] border border-[var(--gsc-border)] text-[11px] text-[var(--gsc-ink-secondary)] cursor-pointer focus:outline-none focus:border-[var(--cf-orange)]"
                        >
                          <option value="editor">协作者</option>
                          <option value="viewer">只读</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            gscActions.removeClusterMember(cluster.id, m.userId)
                          }
                          className="p-1 rounded-[6px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                          title="移出成员"
                          aria-label={`移出 ${u?.name ?? m.userId}`}
                        >
                          <X className="h-3 w-3" strokeWidth={1.5} />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            <p className="text-[11px] text-[var(--gsc-ink-muted)] leading-relaxed">
              {cluster.sharedPublic
                ? '只读成员可查看已采纳结论与导出物，不可裁决机器提案。'
                : `当前设为私有，仅所有者 ${ownerName} 可见完整材料与提案。`}
            </p>
          </div>

          {/* 痕迹回放 */}
          <div className="pt-4 border-t border-[var(--gsc-border)] space-y-3">
            <button
              type="button"
              onClick={() => setShowTraces((v) => !v)}
              className="flex w-full items-center justify-between text-[13px] font-medium text-[var(--gsc-ink-primary)] cursor-pointer"
            >
              <span>痕迹回放</span>
              {showTraces ? (
                <ChevronDown className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)]" strokeWidth={1.5} />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)]" strokeWidth={1.5} />
              )}
            </button>

            {showTraces && (
              <ul className="space-y-2.5">
                {clusterEvents.slice(0, 6).map((evt) => (
                  <li key={evt.id} className="text-[12px] space-y-0.5">
                    <p className="text-[var(--gsc-ink-secondary)] leading-snug">
                      {evt.narrative}
                    </p>
                    <div className="text-[11px] text-[var(--gsc-ink-muted)] tabular-nums">
                      {evt.actorName} · {formatRelativeTime(evt.createdAt)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      <VerdictModal
        proposal={verdictTarget}
        onClose={() => setVerdictTarget(null)}
        onAdjudicate={handleAdjudicate}
      />

      <ContextPassportModal
        open={passportOpen}
        onClose={() => setPassportOpen(false)}
        initialClusterId={cluster.id}
      />
    </div>
  );
};
