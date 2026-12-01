import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  IdCard,
  Link2,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { MentionInputBar } from '../components/chat/MentionInputBar';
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
import type { ChatMentionRef, Item, Proposal } from '../types/gsc';
import { formatRelativeTime } from '../utils/time';

interface ClusterDetailPageProps {
  clusterId?: string;
}

export const ClusterDetailPage: React.FC<ClusterDetailPageProps> = ({ clusterId }) => {
  const store = useGscStore();
  const cluster =
    store.clusters.find((c) => c.id === clusterId) ?? store.clusters[0];

  const [leftCollapsed, setLeftCollapsed] = useState(() =>
    typeof window !== 'undefined' &&
    store.settings.rememberLeftCollapsed &&
    window.innerWidth < 1280
  );
  const [sourceSearch, setSourceSearch] = useState('');
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [newMatTitle, setNewMatTitle] = useState('');
  const [newMatContent, setNewMatContent] = useState('');
  const [dragOverLeft, setDragOverLeft] = useState(false);
  const [previewItem, setPreviewItem] = useState<Item | null>(null);

  const [editingDef, setEditingDef] = useState(false);
  const [defDraft, setDefDraft] = useState('');
  const [showMembers, setShowMembers] = useState(false);
  const [recomputing, setRecomputing] = useState(false);

  const [expandedCqId, setExpandedCqId] = useState<string | null>(null);
  const [editingCqId, setEditingCqId] = useState<string | null>(null);
  const [cqSummaryDraft, setCqSummaryDraft] = useState('');

  const [bottomPrompt, setBottomPrompt] = useState('');
  const [bottomMentions, setBottomMentions] = useState<ChatMentionRef[]>([]);

  const [verdictTarget, setVerdictTarget] = useState<Proposal | null>(null);
  const [fadingAcceptedId, setFadingAcceptedId] = useState<string | null>(null);
  const [showTraces, setShowTraces] = useState(true);
  const [copiedHandoff, setCopiedHandoff] = useState(false);
  const [passportOpen, setPassportOpen] = useState(false);

  useEffect(() => {
    setPreviewItem(null);
    setEditingCqId(null);
  }, [cluster?.id]);

  if (!cluster) {
    return (
      <div className="p-6">
        <EmptyState
          description="找不到该项目，或项目列表已被清空。"
          actionLabel="返回项目列表"
          onAction={() => navigate('/clusters')}
        />
      </div>
    );
  }

  const clusterItems: Item[] = useMemo(
    () =>
      cluster.itemIds
        .map((id) => store.items.find((i) => i.id === id))
        .filter((i): i is Item => Boolean(i)),
    [cluster.itemIds, store.items]
  );

  const filteredSources = useMemo(() => {
    const q = sourceSearch.trim().toLowerCase();
    if (!q) return clusterItems;
    return clusterItems.filter(
      (i) => i.title.toLowerCase().includes(q) || i.sourceType.includes(q)
    );
  }, [clusterItems, sourceSearch]);

  const unattachedGlobalItems = useMemo(
    () => store.items.filter((i) => i.category === 'raw' && !cluster.itemIds.includes(i.id)),
    [store.items, cluster.itemIds]
  );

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

  const answeredCount = cluster.questions.filter(
    (q) => q.supportingItemIds.length > 0
  ).length;
  const totalQuestions = cluster.questions.length;

  const isDark = store.settings.theme === 'dark';
  const coverTint = isDark ? cluster.darkTintHex : cluster.tintHex;

  const ownerMember =
    cluster.members.find((m) => m.role === 'owner') ?? cluster.members[0];
  const ownerName =
    store.users.find((u) => u.id === ownerMember?.userId)?.name ?? 'Ceaser';

  const handleRecompute = () => {
    setRecomputing(true);
    window.setTimeout(() => {
      gscActions.recomputeCluster(cluster.id);
      setRecomputing(false);
    }, 550);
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

  const handleBottomSubmit = () => {
    if (!bottomPrompt.trim() && bottomMentions.length === 0) return;
    const chatId = gscActions.startChatFromPrompt(bottomPrompt, cluster.id, bottomMentions);
    setBottomPrompt('');
    setBottomMentions([]);
    navigate(`/chat/${chatId}`);
  };

  const handleAdjudicate = (id: string, decision: 'accepted' | 'rejected') => {
    if (decision === 'accepted') {
      setFadingAcceptedId(id);
      window.setTimeout(() => {
        gscActions.adjudicateProposal(id, decision);
        setFadingAcceptedId(null);
      }, 220);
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
    ].join('\n');
    try {
      await navigator.clipboard.writeText(lines);
      setCopiedHandoff(true);
      window.setTimeout(() => setCopiedHandoff(false), 1800);
    } catch {
      navigate('/sync');
    }
  };

  const allSelected =
    clusterItems.length > 0 && cluster.selectedSourceIds.length === clusterItems.length;

  return (
    <div className="gsc-page-enter flex flex-col lg:flex-row h-[calc(100vh-52px)] w-full overflow-y-auto lg:overflow-hidden">
      {/* ================================================================== */}
      {/* 左 · 来源（桌面 296px，可折叠至 28px 竖条；窄屏流式展示） */}
      {/* ================================================================== */}
      {leftCollapsed ? (
        <button
          type="button"
          onClick={() => setLeftCollapsed(false)}
          className="flex w-full lg:w-7 shrink-0 flex-row lg:flex-col items-center justify-between border-b lg:border-b-0 lg:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/50 px-4 py-2 lg:px-0 lg:py-4 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface)] transition-colors cursor-pointer"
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
          className={`flex w-full lg:w-[296px] shrink-0 flex-col border-b lg:border-b-0 lg:border-r border-[var(--gsc-border)] bg-[var(--gsc-canvas)] transition-colors max-h-[340px] lg:max-h-none ${
            dragOverLeft ? 'bg-[var(--gsc-tau-soft)]' : ''
          }`}
        >
          <div className="p-4 space-y-3 border-b border-[var(--gsc-border)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-semibold">来源</span>
                <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                  {clusterItems.length} 份材料
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowAddMenu((v) => !v)}
                  className="rounded-[8px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  title="导入或关联材料"
                  aria-label="导入或关联材料"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() => setLeftCollapsed(true)}
                  className="rounded-[8px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  title="折叠左栏"
                  aria-label="折叠左栏"
                >
                  <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>

            {showAddMenu && (
              <div className="rounded-[12px] bg-[var(--gsc-surface)] p-3 space-y-2.5">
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
                  className="w-full h-8 px-2.5 rounded-[8px] bg-[var(--gsc-canvas)] text-[12px] border border-[var(--gsc-border)]"
                />
                <textarea
                  rows={2}
                  value={newMatContent}
                  onChange={(e) => setNewMatContent(e.target.value)}
                  placeholder="可选：粘贴正文摘要或关键原话…"
                  className="w-full p-2 rounded-[8px] bg-[var(--gsc-canvas)] text-[12px] border border-[var(--gsc-border)] resize-none"
                />
                <div className="flex justify-end">
                  <ActionButton
                    size="sm"
                    variant="primary"
                    disabled={!newMatTitle.trim()}
                    onClick={handleAddNewMaterial}
                  >
                    导入并勾选
                  </ActionButton>
                </div>
                {unattachedGlobalItems.length > 0 && (
                  <div className="pt-1 border-t border-[var(--gsc-border)] space-y-1">
                    <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                      从原始库关联：
                    </div>
                    <div className="max-h-28 overflow-y-auto space-y-1">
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
                          className="block w-full text-left truncate rounded-[8px] px-2 py-1 text-[12px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-canvas)] cursor-pointer"
                        >
                          + {it.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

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
                  placeholder="搜索材料…"
                  className="w-full h-8 pl-8 pr-2.5 rounded-[8px] bg-[var(--gsc-surface)] text-[12px]"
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
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
            {filteredSources.length === 0 ? (
              <div className="p-3">
                <EmptyState
                  description={
                    clusterItems.length === 0
                      ? '这个项目还没有材料。'
                      : '没有匹配的来源材料。'
                  }
                  actionLabel={clusterItems.length === 0 ? '导入第一份材料' : '清空搜索'}
                  onAction={() =>
                    clusterItems.length === 0
                      ? setShowAddMenu(true)
                      : setSourceSearch('')
                  }
                />
              </div>
            ) : (
              filteredSources.map((item) => {
                const checked = cluster.selectedSourceIds.includes(item.id);
                const sharedAcross = item.clusterIds.length > 1;
                const isPreviewing = previewItem?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`group flex min-h-[44px] items-start gap-2 rounded-[8px] px-2.5 py-2 transition-colors ${
                      isPreviewing
                        ? 'bg-[var(--gsc-tau-soft)]/50'
                        : checked
                        ? 'bg-[var(--gsc-surface)]/85'
                        : 'hover:bg-[var(--gsc-surface)]/45'
                    }`}
                  >
                    <label className="flex items-start gap-2.5 flex-1 min-w-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => gscActions.toggleClusterSource(cluster.id, item.id)}
                        className="mt-1 h-3.5 w-3.5 accent-[var(--gsc-tau)] cursor-pointer shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-medium text-[var(--gsc-ink-primary)] line-clamp-1">
                          {item.title}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-[var(--gsc-ink-muted)] mt-0.5">
                          <TypeIcon kind={item.kind} size={12} />
                          <span>{item.sourceType}</span>
                          <span aria-hidden="true">·</span>
                          <span>{sharedAcross ? '跨项目共享' : '本项目材料'}</span>
                        </div>
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => setPreviewItem(isPreviewing ? null : item)}
                      className={`p-1 rounded-[6px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-canvas)] transition-opacity cursor-pointer shrink-0 ${
                        isPreviewing
                          ? 'opacity-100 text-[var(--gsc-tau)]'
                          : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
                      }`}
                      title="预览材料正文"
                      aria-label={`预览 ${item.title}`}
                    >
                      <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-[var(--gsc-border)] text-[11px] text-[var(--gsc-ink-muted)] flex items-center justify-between">
            <span>勾选即上下文边界</span>
            <span className="tabular-nums">
              已选 {cluster.selectedSourceIds.length} 份
            </span>
          </div>
        </aside>
      )}

      {/* ================================================================== */}
      {/* 中 · 理解（自适应阅读焦点） */}
      {/* ================================================================== */}
      <section className="flex flex-1 min-w-0 lg:min-w-[520px] flex-col bg-[var(--gsc-canvas)]">
        {(cluster.needsRecompute || recomputing) && (
          <div className="flex items-center justify-between bg-[var(--gsc-tau-soft)] px-6 py-2 text-[12px]">
            <span className="text-[var(--gsc-ink-primary)]">
              {recomputing
                ? '正在依据已勾选的来源重算能力问题与覆盖率…'
                : '上下文已变更，结论可能需要重算'}
            </span>
            {!recomputing && (
              <ActionButton size="sm" variant="tau" onClick={handleRecompute}>
                <RefreshCw className="h-3 w-3" strokeWidth={1.5} />
                <span>重算</span>
              </ActionButton>
            )}
          </div>
        )}

        {/* 左栏材料快速预览条 */}
        {previewItem && (
          <div className="shrink-0 flex items-start justify-between gap-4 bg-[var(--gsc-surface)] px-6 py-3 border-b border-[var(--gsc-border)]">
            <div className="space-y-1 min-w-0">
              <div className="text-[12px] font-medium text-[var(--gsc-ink-primary)]">
                来源预览 · {previewItem.title}
              </div>
              <p className="text-[12px] text-[var(--gsc-ink-secondary)] line-clamp-3 leading-relaxed">
                {previewItem.content}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => navigate(`/raw/${previewItem.id}`)}
              >
                看全文
              </ActionButton>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                aria-label="关闭材料预览"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 lg:px-7 py-6 space-y-6">
          <div
            className="rounded-[12px] p-5 space-y-4"
            style={{ backgroundColor: coverTint }}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-[var(--gsc-ink-primary)] shrink-0">
                  <ClusterSymbol symbol={cluster.symbol} size={24} />
                </span>
                <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight truncate">
                  {cluster.name}
                </h1>
              </div>

              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => gscActions.draftClusterDefinition(cluster.id)}
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--gsc-tau)]" strokeWidth={1.5} />
                <span>用材料起草</span>
              </ActionButton>
            </div>

            {editingDef ? (
              <div className="space-y-2">
                <textarea
                  rows={2}
                  value={defDraft}
                  onChange={(e) => setDefDraft(e.target.value)}
                  className="w-full p-2.5 rounded-[8px] bg-[var(--gsc-canvas)] text-[14px] border border-[var(--gsc-border)] resize-none"
                  autoFocus
                />
                <div className="flex gap-2">
                  <ActionButton
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      gscActions.updateClusterDefinition(cluster.id, defDraft);
                      setEditingDef(false);
                    }}
                  >
                    保存定义
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    onClick={() => setEditingDef(false)}
                  >
                    放弃修改
                  </ActionButton>
                </div>
              </div>
            ) : (
              <p
                onClick={() => {
                  setDefDraft(cluster.definition);
                  setEditingDef(true);
                }}
                title="点击可直接修订项目一句话定义"
                className="text-[14px] text-[var(--gsc-ink-secondary)] leading-relaxed cursor-text hover:text-[var(--gsc-ink-primary)] transition-colors"
              >
                {cluster.definition}
              </p>
            )}

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setShowMembers((v) => !v)}
                className="inline-flex items-center gap-2.5 text-[12px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              >
                <MemberDots members={cluster.members} users={store.users} />
                <span>
                  所有者 {ownerName} · 共 {cluster.members.length} 人
                </span>
                {showMembers ? (
                  <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
              </button>

              <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                {cluster.sharedPublic ? '团队共享中' : '仅自己可见'}
              </span>
            </div>

            {showMembers && (
              <div className="rounded-[8px] bg-[var(--gsc-canvas)] p-3 space-y-2 border border-[var(--gsc-border)]">
                <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                  项目成员与权限
                </div>
                <ul className="space-y-1.5 text-[13px]">
                  {cluster.members.map((m, i) => {
                    const u = store.users.find((user) => user.id === m.userId);
                    const roleText =
                      m.role === 'owner' ? '所有者' : m.role === 'editor' ? '协作者' : '只读';
                    return (
                      <li key={`${m.userId}-${i}`} className="flex justify-between">
                        <span>{u?.name ?? m.userId}</span>
                        <span className="text-[12px] text-[var(--gsc-ink-muted)]">{roleText}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold">能力问题</h2>
              <div className="text-[13px] font-medium text-[var(--gsc-ink-secondary)] tabular-nums">
                {totalQuestions > 0 ? (
                  <>
                    已答 <AnimatedNumber value={answeredCount} /> / {totalQuestions}
                  </>
                ) : (
                  '未生成能力问题'
                )}
              </div>
            </div>

            {totalQuestions === 0 ? (
              <EmptyState
                description={`这个项目还没有拆解能力问题。你可以点击上方「用材料起草」由 ${store.settings.companionName || 'Tau'} 生成草案，待你裁决后生效。`}
                actionLabel="用材料起草"
                onAction={() => gscActions.draftClusterDefinition(cluster.id)}
              />
            ) : (
              <div className="divide-y divide-[var(--gsc-border)]">
                {cluster.questions.map((q) => {
                  const supCount = q.supportingItemIds.length;
                  const isOpen = expandedCqId === q.id;
                  const isEditingSummary = editingCqId === q.id;
                  const availableToAttach = clusterItems.filter(
                    (it) => !q.supportingItemIds.includes(it.id)
                  );

                  return (
                    <div key={q.id} className="py-3">
                      <button
                        type="button"
                        onClick={() => setExpandedCqId(isOpen ? null : q.id)}
                        className="flex w-full items-center justify-between gap-4 text-left py-1 cursor-pointer group"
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
                              ? 'text-[var(--gsc-ink-primary)]'
                              : 'text-[var(--gsc-tau)]'
                          }`}
                        >
                          {supCount > 0 ? `已答 ${supCount}` : '未答'}
                        </span>
                      </button>

                      {q.answerSummary && supCount > 0 && !isEditingSummary && (
                        <p className="mt-1 pl-11 text-[13px] text-[var(--gsc-ink-secondary)]">
                          {q.answerSummary}
                        </p>
                      )}

                      {isOpen && (
                        <div className="mt-3 ml-0 sm:ml-11 rounded-[12px] bg-[var(--gsc-surface)] p-4 space-y-3">
                          <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                            维度说明：{q.axis === '信息' ? '核心事实与约束边界' : q.axis === '轨迹' ? '历史尝试与踩坑依据' : q.axis === '方向' ? '阶段目标与优先级' : '判断准则与取舍底线'}
                          </div>
                          {/* 行内修订答案摘要 */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                                结论摘要
                              </span>
                              {!isEditingSummary && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCqId(q.id);
                                    setCqSummaryDraft(q.answerSummary ?? '');
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                                >
                                  <Pencil className="h-3 w-3" strokeWidth={1.5} />
                                  <span>修订摘要</span>
                                </button>
                              )}
                            </div>

                            {isEditingSummary ? (
                              <div className="space-y-2">
                                <textarea
                                  rows={2}
                                  value={cqSummaryDraft}
                                  onChange={(e) => setCqSummaryDraft(e.target.value)}
                                  placeholder="用一两句话概括该能力问题当前的结论依据…"
                                  className="w-full p-2 rounded-[8px] bg-[var(--gsc-canvas)] text-[12px] border border-[var(--gsc-border)] resize-none"
                                  autoFocus
                                />
                                <div className="flex gap-2">
                                  <ActionButton
                                    size="sm"
                                    variant="primary"
                                    onClick={() => {
                                      gscActions.updateQuestionSummary(
                                        cluster.id,
                                        q.id,
                                        cqSummaryDraft
                                      );
                                      setEditingCqId(null);
                                    }}
                                  >
                                    保存摘要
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
                                {q.answerSummary || '尚未填写结论摘要，点击右侧「修订摘要」补充。'}
                              </p>
                            )}
                          </div>

                          <div className="space-y-1.5 pt-2 border-t border-[var(--gsc-border)]">
                            <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                              已挂载的支撑材料（{supCount}）
                            </div>
                            {supCount === 0 ? (
                              <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                                尚未挂载支撑材料，从下方选取一份即可使这条能力问题变为已答。
                              </p>
                            ) : (
                              <ul className="space-y-1">
                                {q.supportingItemIds.map((sid) => {
                                  const mat = store.items.find((i) => i.id === sid);
                                  return (
                                    <li
                                      key={sid}
                                      className="flex items-center justify-between gap-2 text-[13px] bg-[var(--gsc-canvas)] px-3 py-1.5 rounded-[8px]"
                                    >
                                      <span className="truncate">{mat?.title ?? sid}</span>
                                      <ActionButton
                                        size="sm"
                                        variant="ghost"
                                        onClick={() =>
                                          gscActions.detachEvidenceFromCQ(cluster.id, q.id, sid)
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
                                挂上项目内材料：
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {availableToAttach.slice(0, 6).map((mat) => (
                                  <ActionButton
                                    key={mat.id}
                                    size="sm"
                                    variant="secondary"
                                    onClick={() =>
                                      gscActions.attachEvidenceToCQ(cluster.id, q.id, mat.id)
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
        </div>

        <div className="shrink-0 border-t border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-5 lg:px-7 py-3.5">
          <MentionInputBar
            value={bottomPrompt}
            onChange={setBottomPrompt}
            mentions={bottomMentions}
            onMentionsChange={setBottomMentions}
            onSubmit={handleBottomSubmit}
            preferredClusterId={cluster.id}
            placeholder={`基于这 ${cluster.selectedSourceIds.length} 份材料做点什么，键入 @ 引用或召唤伴灵…`}
            ariaLabel="项目上下文指令输入框"
            rightSlot={
              <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums whitespace-nowrap hidden sm:inline">
                {cluster.selectedSourceIds.length} 份来源
              </span>
            }
            submitSlot={
              <ActionButton
                type="submit"
                size="sm"
                variant="primary"
                disabled={!bottomPrompt.trim() && bottomMentions.length === 0}
                aria-label="发送项目指令"
              >
                <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} />
              </ActionButton>
            }
          />
        </div>
      </section>

      {/* ================================================================== */}
      {/* 右 · 产出（桌面 320px，窄屏全宽展开） */}
      {/* ================================================================== */}
      <aside className="w-full lg:w-[320px] shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--gsc-border)] bg-[var(--gsc-canvas)] flex flex-col lg:overflow-y-auto p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold">产出</h2>
          <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
            {pendingProposals.length > 0 ? `${pendingProposals.length} 项待裁决` : '已全部裁决'}
          </span>
        </div>

        <div className="space-y-2.5">
          {pendingProposals.map((p) => {
            const isFading = fadingAcceptedId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setVerdictTarget(p)}
                className={`w-full rounded-[12px] bg-[var(--gsc-surface)] p-3.5 text-left transition-all duration-200 hover:bg-[var(--gsc-border)]/35 cursor-pointer ${
                  isFading ? 'opacity-30 scale-[0.98]' : 'opacity-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-[var(--gsc-ink-primary)] truncate">
                    {p.type === 'definition' ? '项目定义草案' : `${p.typeLabel}建议`}
                  </span>
                  <PendingMarker label={isFading ? '已采纳' : '待确认'} />
                </div>
                <p className="mt-1 text-[12px] text-[var(--gsc-ink-secondary)] line-clamp-2">
                  {p.title}
                </p>
                <div className="mt-2 text-[11px] text-[var(--gsc-ink-muted)]">
                  点击查看 · 就地裁决
                </div>
              </button>
            );
          })}

          {acceptedProposals.slice(0, 2).map((p) => (
            <div
              key={p.id}
              className="rounded-[12px] bg-[var(--gsc-surface)]/55 p-3.5 opacity-75"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--gsc-ink-secondary)] truncate">
                  {p.title}
                </span>
                <span className="text-[11px] text-[var(--gsc-ink-muted)] shrink-0">已采纳</span>
              </div>
            </div>
          ))}

          <div className="rounded-[12px] bg-[var(--gsc-surface)] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[var(--gsc-ink-primary)]">
                导出 · 交接文档
              </span>
              <span className="text-[11px] text-[var(--gsc-ink-muted)]">可导出</span>
            </div>
            <p className="text-[12px] text-[var(--gsc-ink-muted)]">
              包含已采纳定义与 {answeredCount} 条已答能力问题证据链
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <ActionButton size="sm" variant="secondary" onClick={handleCopyHandoff}>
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
                variant="secondary"
                onClick={() => setPassportOpen(true)}
              >
                <IdCard className="h-3 w-3 text-[var(--gsc-tau)]" strokeWidth={1.6} />
                <span>生成携带卡</span>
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

        <div className="pt-4 border-t border-[var(--gsc-border)] space-y-3">
          <button
            type="button"
            onClick={() => setShowTraces((v) => !v)}
            className="flex w-full items-center justify-between text-[13px] font-medium text-[var(--gsc-ink-primary)] cursor-pointer"
          >
            <span>痕迹回放：谁在什么时候改了什么</span>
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
                  <p className="text-[var(--gsc-ink-secondary)] leading-snug">{evt.narrative}</p>
                  <div className="text-[11px] text-[var(--gsc-ink-muted)] tabular-nums">
                    {evt.actorName} · {formatRelativeTime(evt.createdAt)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="pt-4 border-t border-[var(--gsc-border)] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-medium">
              <Users className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)]" strokeWidth={1.5} />
              <span>共享与权限</span>
            </span>
            <ActionButton
              size="sm"
              variant="ghost"
              onClick={() => gscActions.toggleClusterShare(cluster.id)}
            >
              {cluster.sharedPublic ? '改为私有' : '开启共享'}
            </ActionButton>
          </div>
          <p className="text-[12px] text-[var(--gsc-ink-muted)]">
            {cluster.sharedPublic
              ? '只读成员可查看已采纳结论，不可裁决机器提案。'
              : `仅所有者 ${ownerName} 可访问本项目来源与提案。`}
          </p>
        </div>
      </aside>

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
