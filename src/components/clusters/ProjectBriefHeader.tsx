import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  IdCard,
  Pencil,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { navigate } from '../../router';
import { gscActions } from '../../store/store';
import type { Cluster, Item, Proposal, User } from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';
import { ActionButton, MemberDots } from '../ui/Primitives';
import { ClusterSymbol } from '../ui/TypeIcon';

interface ConsensusPoint {
  id: string;
  label: string;
  text: string;
  target: 'object' | 'question';
}

interface ProjectBriefHeaderProps {
  cluster: Cluster;
  allClusters: Cluster[];
  users: User[];
  clusterItems: Item[];
  clusterObjects: Item[];
  pendingProposals: Proposal[];
  draftCount: number;
  isDark: boolean;
  recomputing: boolean;
  onRecompute: () => void;
  onOpenPassport: () => void;
  onFilterDrafts: () => void;
  onJumpToQuestion: (cqId: string) => void;
  onJumpToObject: (objId: string) => void;
  onScrollToMembers: () => void;
}

export const ProjectBriefHeader: React.FC<ProjectBriefHeaderProps> = ({
  cluster,
  allClusters,
  users,
  clusterItems,
  clusterObjects,
  pendingProposals,
  draftCount,
  isDark,
  recomputing,
  onRecompute,
  onOpenPassport,
  onFilterDrafts,
  onJumpToQuestion,
  onJumpToObject,
  onScrollToMembers,
}) => {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [editingDef, setEditingDef] = useState(false);
  const [defDraft, setDefDraft] = useState(cluster.definition);
  const switcherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setEditingDef(false);
    setDefDraft(cluster.definition);
    setSwitcherOpen(false);
  }, [cluster.id, cluster.definition]);

  useEffect(() => {
    if (!switcherOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [switcherOpen]);

  const coverTint = isDark ? cluster.darkTintHex : cluster.tintHex;
  const answeredQuestions = cluster.questions.filter((q) => q.supportingItemIds.length > 0);
  const decisions = clusterObjects.filter((o) => o.kind === 'decision');

  const consensusPoints: ConsensusPoint[] = [
    ...decisions.slice(0, 2).map((d) => ({
      id: d.id,
      label: '决策',
      text: `${d.title}：${d.summary}`,
      target: 'object' as const,
    })),
    ...answeredQuestions
      .filter((q) => Boolean(q.answerSummary?.trim()))
      .slice(0, 3)
      .map((q) => ({
        id: q.id,
        label: q.axis,
        text: q.answerSummary!.trim(),
        target: 'question' as const,
      })),
  ].slice(0, 3);

  const ownerMember =
    cluster.members.find((m) => m.role === 'owner') ?? cluster.members[0];
  const ownerName =
    users.find((u) => u.id === ownerMember?.userId)?.name ?? 'Ceaser';

  return (
    <section
      aria-label="项目识别简报"
      className="shrink-0 border-b border-[var(--gsc-border)] transition-colors"
      style={{ backgroundColor: coverTint }}
    >
      <div className="px-5 lg:px-7 py-3.5 space-y-3">
        {/* 顶行：项目标识 + 切换器 + 高频行动组 */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-[var(--gsc-ink-primary)] shrink-0">
              <ClusterSymbol symbol={cluster.symbol} size={22} />
            </span>

            <div className="relative min-w-0" ref={switcherRef}>
              <button
                type="button"
                onClick={() => setSwitcherOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 text-left group cursor-pointer max-w-full"
                aria-expanded={switcherOpen}
                title="切换其他项目"
              >
                <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-[var(--gsc-ink-primary)] truncate">
                  {cluster.name}
                </h1>
                <ChevronDown
                  className="h-4 w-4 text-[var(--gsc-ink-muted)] group-hover:text-[var(--gsc-ink-primary)] shrink-0"
                  strokeWidth={1.5}
                />
              </button>

              {switcherOpen && (
                <div className="absolute left-0 top-full mt-1.5 z-40 w-[260px] rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] py-1.5 shadow-sm">
                  <div className="px-3 py-1 text-[11px] font-medium text-[var(--gsc-ink-muted)]">
                    切换项目工作台
                  </div>
                  <div className="max-h-60 overflow-y-auto">
                    {allClusters.map((c) => {
                      const active = c.id === cluster.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSwitcherOpen(false);
                            navigate(`/clusters/${c.id}`);
                          }}
                          className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] cursor-pointer ${
                            active
                              ? 'bg-[var(--gsc-surface)] font-medium text-[var(--gsc-ink-primary)]'
                              : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/70 hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <ClusterSymbol symbol={c.symbol} size={15} />
                            <span className="truncate">{c.name}</span>
                          </span>
                          {active && (
                            <Check className="h-3.5 w-3.5 text-[var(--gsc-tau)] shrink-0" strokeWidth={1.6} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 紧凑模式时仍展示核心元数据 */}
            {collapsed && (
              <span className="hidden md:inline text-[12px] text-[var(--gsc-ink-muted)] truncate max-w-[420px]">
                — {cluster.definition}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <ActionButton
              size="sm"
              variant="secondary"
              onClick={onOpenPassport}
            >
              <IdCard className="h-3.5 w-3.5 text-[var(--gsc-tau)]" strokeWidth={1.6} />
              <span>携带卡</span>
            </ActionButton>
            <ActionButton
              size="sm"
              variant="secondary"
              onClick={() => gscActions.draftClusterDefinition(cluster.id)}
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--gsc-tau)]" strokeWidth={1.5} />
              <span>用材料起草</span>
            </ActionButton>
            <ActionButton
              size="sm"
              variant={cluster.needsRecompute ? 'tau' : 'ghost'}
              disabled={recomputing}
              onClick={onRecompute}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${recomputing ? 'animate-spin' : ''}`}
                strokeWidth={1.5}
              />
              <span>{recomputing ? '重算中…' : cluster.needsRecompute ? '需重算' : '重算'}</span>
            </ActionButton>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className="inline-flex items-center gap-1 rounded-[8px] px-2 h-8 text-[12px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-canvas)]/70 hover:text-[var(--gsc-ink-primary)] cursor-pointer whitespace-nowrap shrink-0"
              aria-label={collapsed ? '展开项目简报' : '收起项目简报'}
            >
              {collapsed ? (
                <>
                  <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>展开简报</span>
                </>
              ) : (
                <>
                  <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>收起</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 展开态：左侧定位与元数据 · 右侧 30 秒已拍板共识速览 */}
        {!collapsed && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-start pt-0.5">
            {/* 左区（7列）：一句话定位 + 无胶囊元数据 */}
            <div className="lg:col-span-7 space-y-2.5 min-w-0">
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
                      取消
                    </ActionButton>
                  </div>
                </div>
              ) : (
                <div className="group flex items-start gap-2">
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
                  <button
                    type="button"
                    onClick={() => {
                      setDefDraft(cluster.definition);
                      setEditingDef(true);
                    }}
                    className="mt-0.5 p-1 rounded-[6px] text-[var(--gsc-ink-muted)] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-[var(--gsc-ink-primary)] cursor-pointer shrink-0"
                    aria-label="编辑项目定义"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              )}

              {/* 纯文本中点分隔元数据（无胶囊、等宽数字） */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                <button
                  type="button"
                  onClick={onScrollToMembers}
                  className="inline-flex items-center gap-1.5 text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                >
                  <MemberDots members={cluster.members} users={users} />
                  <span>
                    {ownerName} · {cluster.members.length} 人（{cluster.sharedPublic ? '团队共享' : '仅自己'}）
                  </span>
                </button>
                <span aria-hidden="true">·</span>
                <span>
                  材料 {clusterItems.length}（已选 {cluster.selectedSourceIds.length}）
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  问题 {answeredQuestions.length}/{cluster.questions.length}
                </span>
                <span aria-hidden="true">·</span>
                <span>对象 {clusterObjects.length}</span>
                {pendingProposals.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-[var(--gsc-tau)]">
                      {pendingProposals.length} 项待裁决
                    </span>
                  </>
                )}
                {draftCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={onFilterDrafts}
                      className="font-medium text-[var(--gsc-tau)] hover:underline cursor-pointer"
                    >
                      {draftCount} 份草稿待整理
                    </button>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>更新于 {formatRelativeTime(cluster.lastTouchedAt)}</span>
              </div>
            </div>

            {/* 右区（5列）：30 秒已拍板共识速览 */}
            <div className="lg:col-span-5 rounded-[10px] bg-[var(--gsc-canvas)]/80 border border-[var(--gsc-border)] px-3.5 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-[var(--gsc-ink-primary)]">
                  已拍板共识速览
                </span>
                <span className="text-[11px] text-[var(--gsc-ink-muted)] tabular-nums">
                  {consensusPoints.length > 0 ? '点击直达依据' : '等待首次沉淀'}
                </span>
              </div>

              {consensusPoints.length === 0 ? (
                <p className="text-[12px] text-[var(--gsc-ink-muted)] leading-relaxed">
                  尚未形成已确认结论。可先在左栏导入材料，点击「用材料起草」或在中栏新建能力问题。
                </p>
              ) : (
                <ul className="space-y-1">
                  {consensusPoints.map((pt) => (
                    <li key={pt.id}>
                      <button
                        type="button"
                        onClick={() =>
                          pt.target === 'object'
                            ? onJumpToObject(pt.id)
                            : onJumpToQuestion(pt.id)
                        }
                        className="flex w-full items-baseline gap-2 text-left text-[12px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer group"
                      >
                        <span className="text-[11px] font-medium text-[var(--gsc-ink-muted)] shrink-0 w-7">
                          {pt.label}
                        </span>
                        <span className="line-clamp-1 group-hover:underline">
                          {pt.text}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
