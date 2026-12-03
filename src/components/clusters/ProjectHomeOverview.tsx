import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  FileText,
  Palette,
  Pencil,
  Plus,
  Sparkles,
} from 'lucide-react';
import { gscActions } from '../../store/store';
import type {
  Cluster,
  Item,
  ProjectHomeSectionId,
  ProjectHomeStyle,
  Proposal,
  TraceEvent,
} from '../../types/gsc';
import { ACCENT_META, PRESET_META } from '../../utils/projectHomeStyle';
import { formatRelativeTime } from '../../utils/time';
import { CoverageMeter } from '../brand/CloudflareArt';
import { ActionButton, EmptyState, PendingMarker } from '../ui/Primitives';

interface ProjectHomeOverviewProps {
  cluster: Cluster;
  allItems: Item[];
  clusterItems: Item[];
  clusterObjects: Item[];
  pendingProposals: Proposal[];
  draftItems: Item[];
  clusterEvents: TraceEvent[];
  homeStyle: ProjectHomeStyle;
  isPreviewingStyle: boolean;
  isDark: boolean;
  companionName: string;
  onApplyPreviewStyle: () => void;
  onCancelPreviewStyle: () => void;
  onOpenStyleDrawer: () => void;
  onAdjudicate: (proposalId: string, decision: 'accepted' | 'rejected') => void;
  onInspectProposal: (proposal: Proposal) => void;
  onOpenQuestion: (cqId: string) => void;
  onOpenObject: (objId: string) => void;
  onOpenSource: (itemId: string) => void;
  onOpenAddMaterial: () => void;
  onOpenCreateQuestion: () => void;
  onOpenCreateObject: () => void;
  onDraftQuestionWithCompanion: (prompt: string, supportingIds: string[]) => void;
  onFilterDrafts: () => void;
}

export const ProjectHomeOverview: React.FC<ProjectHomeOverviewProps> = ({
  cluster,
  allItems,
  clusterItems,
  clusterObjects,
  pendingProposals,
  draftItems,
  clusterEvents,
  homeStyle,
  isPreviewingStyle,
  isDark,
  companionName,
  onApplyPreviewStyle,
  onCancelPreviewStyle,
  onOpenStyleDrawer,
  onAdjudicate,
  onInspectProposal,
  onOpenQuestion,
  onOpenObject,
  onOpenSource,
  onOpenAddMaterial,
  onOpenCreateQuestion,
  onOpenCreateObject,
  onDraftQuestionWithCompanion,
  onFilterDrafts,
}) => {
  const [editingDef, setEditingDef] = useState(false);
  const [defDraft, setDefDraft] = useState(cluster.definition);
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(homeStyle.heroNote ?? '');

  useEffect(() => {
    setEditingDef(false);
    setDefDraft(cluster.definition);
  }, [cluster.id, cluster.definition]);

  useEffect(() => {
    setEditingNote(false);
    setNoteDraft(homeStyle.heroNote ?? '');
  }, [cluster.id, homeStyle.heroNote]);

  const accent = ACCENT_META[homeStyle.accent];
  const accentColor = isDark ? accent.darkColor : accent.lightColor;
  const accentSoft = isDark ? accent.darkSoft : accent.lightSoft;
  const presetInfo = PRESET_META[homeStyle.preset];

  const isCompact = homeStyle.density === 'compact';
  const isEditorial = homeStyle.preset === 'editorial';
  const isBlueprint = homeStyle.preset === 'blueprint';
  const isExecutive = homeStyle.preset === 'executive';

  const sectionGap = isCompact ? 'space-y-4' : 'space-y-7';
  const cardPad = isCompact ? 'p-4' : 'p-5';
  const cardRadius = isBlueprint ? 'rounded-[6px]' : 'rounded-[8px]';

  const decisions = clusterObjects.filter((o) => o.kind === 'decision');
  const conceptsAndHypotheses = clusterObjects.filter((o) => o.kind !== 'decision');
  const answeredQuestions = cluster.questions.filter(
    (q) => q.supportingItemIds.length > 0
  );
  const openQuestions = cluster.questions.filter(
    (q) => q.supportingItemIds.length === 0
  );

  const blueprintGridBg = isBlueprint
    ? {
        backgroundImage: isDark
          ? 'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)'
          : 'linear-gradient(to right, rgba(0,0,0,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.035) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }
    : undefined;

  const editorialTintBg = isEditorial
    ? { backgroundColor: isDark ? cluster.darkTintHex : cluster.tintHex }
    : undefined;

  const renderSectionHeader = (
    indexNum: number,
    title: string,
    subtitle?: string,
    rightAction?: React.ReactNode
  ) => (
    <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[var(--gsc-border)]">
      <div className="flex items-baseline gap-2.5 min-w-0">
        {isBlueprint && (
          <span
            className="text-[11px] font-mono-tabular font-semibold shrink-0"
            style={{ color: accentColor }}
          >
            0{indexNum}.
          </span>
        )}
        <h2
          className={`font-semibold text-[var(--gsc-ink-primary)] ${
            isEditorial ? 'text-[17px]' : 'text-[15px]'
          }`}
          style={
            isEditorial
              ? { fontFamily: '"Source Serif 4", "Noto Serif SC", Georgia, serif' }
              : undefined
          }
        >
          {title}
        </h2>
        {subtitle && (
          <span className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
            {subtitle}
          </span>
        )}
      </div>
      {rightAction}
    </div>
  );

  const renderBriefSection = (idx: number) => (
    <section
      key="brief"
      className={`${cardRadius} border border-[var(--gsc-border)] shadow-[var(--shadow-card)] ${cardPad} space-y-4`}
      style={{
        ...(blueprintGridBg ?? {}),
        ...(editorialTintBg ?? {}),
        ...(homeStyle.preset === 'workspace' || isExecutive
          ? { backgroundColor: 'var(--gsc-surface)' }
          : {}),
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[11px] text-[var(--gsc-ink-muted)]">
            {isBlueprint && (
              <span className="font-mono-tabular font-semibold" style={{ color: accentColor }}>
                0{idx}.
              </span>
            )}
            <span>Cluster 定位与目标范围</span>
            <span aria-hidden="true">·</span>
            <span>风格：{presetInfo.label}</span>
            {homeStyle.styledBy && (
              <>
                <span aria-hidden="true">·</span>
                <span>由 {homeStyle.styledBy} 编排</span>
              </>
            )}
          </div>

          {editingDef ? (
            <div className="space-y-2 pt-1">
              <textarea
                rows={2}
                value={defDraft}
                onChange={(e) => setDefDraft(e.target.value)}
                className="cf-input-well w-full p-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[14px] border border-[var(--gsc-border)] focus:outline-none resize-none"
                autoFocus
              />
              <div className="flex gap-2">
                <ActionButton
                  size="sm"
                  variant="cf-primary"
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
            <div className="group flex items-start gap-2 pt-0.5">
              <p
                onClick={() => {
                  setDefDraft(cluster.definition);
                  setEditingDef(true);
                }}
                title="点击可直接修订 Cluster 定义"
                className={`text-[var(--gsc-ink-primary)] leading-relaxed cursor-text ${
                  isEditorial ? 'text-[16px]' : 'text-[15px]'
                }`}
                style={
                  isEditorial
                    ? { fontFamily: '"Source Serif 4", "Noto Serif SC", Georgia, serif' }
                    : undefined
                }
              >
                {cluster.definition}
              </p>
              <button
                type="button"
                onClick={() => {
                  setDefDraft(cluster.definition);
                  setEditingDef(true);
                }}
                className="mt-1 p-1 rounded-[6px] text-[var(--gsc-ink-muted)] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-[var(--gsc-ink-primary)] cursor-pointer shrink-0"
                aria-label="编辑 Cluster 定义"
              >
                <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenStyleDrawer}
          className="inline-flex items-center gap-1.5 text-[12px] hover:underline cursor-pointer shrink-0"
          style={{ color: accentColor }}
        >
          <Palette className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>调整主页风格</span>
        </button>
      </div>

      {/* 伴灵导读 / 阶段摘要 */}
      <div
        className={`${cardRadius} px-3.5 py-2.5 border border-[var(--gsc-border)]`}
        style={{ backgroundColor: accentSoft }}
      >
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-[11px] font-medium" style={{ color: accentColor }}>
            {companionName} 阶段导读
          </span>
          {!editingNote && (
            <button
              type="button"
              onClick={() => {
                setNoteDraft(homeStyle.heroNote ?? '');
                setEditingNote(true);
              }}
              className="text-[11px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            >
              修订导读
            </button>
          )}
        </div>

        {editingNote ? (
          <div className="space-y-2">
            <textarea
              rows={2}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="用一句话说明目前做到哪一步、进页优先看什么…"
              className="cf-input-well w-full p-2 rounded-[6px] bg-[var(--gsc-surface)] text-[12px] border border-[var(--gsc-border)] focus:outline-none resize-none"
              autoFocus
            />
            <div className="flex gap-2">
              <ActionButton
                size="sm"
                variant="cf-primary"
                onClick={() => {
                  gscActions.updateClusterHomeStyle(cluster.id, {
                    ...homeStyle,
                    heroNote: noteDraft.trim(),
                  });
                  setEditingNote(false);
                }}
              >
                保存导读
              </ActionButton>
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={() => setEditingNote(false)}
              >
                取消
              </ActionButton>
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-[var(--gsc-ink-primary)] leading-relaxed">
            {homeStyle.heroNote ||
              `当前收录 ${clusterItems.length} 份来源材料与 ${clusterObjects.length} 项结构化对象，可从下方行动清单继续推进。`}
          </p>
        )}
      </div>

      {/* 实证覆盖度可视化条 */}
      {cluster.questions.length > 0 && (
        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-center justify-between text-[11px] text-[var(--gsc-ink-muted)] tabular-nums">
            <span>能力问题实证覆盖率</span>
            <span>
              {answeredQuestions.length} / {cluster.questions.length} 已实证
            </span>
          </div>
          <CoverageMeter
            value={answeredQuestions.length}
            max={cluster.questions.length}
            accent={homeStyle.accent === 'indigo' ? 'blue' : homeStyle.accent === 'tau' ? 'tau' : homeStyle.accent === 'teal' ? 'emerald' : 'orange'}
          />
        </div>
      )}

      {/* 决策简报风格：附带高对比实数速览格 */}
      {isExecutive && (
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {[
            { label: '已选上下文边界', value: `${cluster.selectedSourceIds.length} / ${clusterItems.length}` },
            { label: '已拍板决策', value: `${decisions.length} 项` },
            { label: '待解决关键问题', value: `${openQuestions.length} 个` },
            { label: '待人裁决提案', value: `${pendingProposals.length} 条` },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] shadow-[var(--gsc-rim-top)] px-3 py-2"
            >
              <dt className="text-[11px] text-[var(--gsc-ink-muted)]">{stat.label}</dt>
              <dd className="text-[15px] font-semibold text-[var(--gsc-ink-primary)] tabular-nums mt-0.5">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {clusterItems.length === 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <ActionButton size="sm" variant="cf-primary" onClick={onOpenAddMaterial}>
            <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>导入第一份材料</span>
          </ActionButton>
          <ActionButton size="sm" variant="outline" onClick={onOpenCreateQuestion}>
            <span>先拆一条能力问题</span>
          </ActionButton>
        </div>
      )}
    </section>
  );

  const renderActionsSection = (idx: number) => {
    const totalPendingActions =
      pendingProposals.length + openQuestions.length + draftItems.length;

    return (
      <section key="actions" className="space-y-3">
        {renderSectionHeader(
          idx,
          '待你处理与当前卡点',
          totalPendingActions > 0
            ? `共 ${totalPendingActions} 项需要推进`
            : '当前已全部对齐',
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenCreateQuestion}
              className="text-[12px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            >
              + 补充问题
            </button>
          </div>
        )}

        {totalPendingActions === 0 ? (
          <div
            className={`${cardRadius} bg-[var(--gsc-surface)] border border-[var(--gsc-border)] shadow-[var(--shadow-card)] px-4 py-3 text-[13px] text-[var(--gsc-ink-secondary)] flex flex-wrap items-center justify-between gap-3`}
          >
            <span>目前没有阻塞卡点或待裁决提案，可以继续沉淀结构化决策或生成携带卡交接。</span>
            <ActionButton size="sm" variant="outline" onClick={onOpenCreateObject}>
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>沉淀新决策</span>
            </ActionButton>
          </div>
        ) : (
          <div className="space-y-2.5">
            {/* 1. 待裁决机器提案 */}
            {pendingProposals.map((p) => (
              <div
                key={p.id}
                className={`${cardRadius} bg-[var(--gsc-surface)] border border-[var(--gsc-tau)]/55 shadow-[var(--shadow-card)] ${
                  isCompact ? 'p-3' : 'p-4'
                } flex flex-wrap items-start justify-between gap-3`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <PendingMarker label="待你拍板" />
                    <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                      {p.typeLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectProposal(p)}
                    className="text-left text-[14px] font-medium text-[var(--gsc-ink-primary)] hover:underline cursor-pointer"
                  >
                    {p.title}
                  </button>
                  <p className="text-[12px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                    {p.reason}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <ActionButton
                    size="sm"
                    variant="tau"
                    onClick={() => onAdjudicate(p.id, 'accepted')}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>采用</span>
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="outline"
                    onClick={() => onAdjudicate(p.id, 'rejected')}
                  >
                    <span>不用</span>
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="outline"
                    onClick={() => onInspectProposal(p)}
                  >
                    <span>详情</span>
                  </ActionButton>
                </div>
              </div>
            ))}

            {/* 2. 未答能力问题（卡点） */}
            {openQuestions.map((q) => (
              <div
                key={q.id}
                className={`${cardRadius} bg-[var(--gsc-surface)] border border-[var(--gsc-border)] shadow-[var(--shadow-card)] ${
                  isCompact ? 'p-3' : 'p-4'
                } flex flex-wrap items-center justify-between gap-3`}
              >
                <div className="space-y-0.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[11px] text-[var(--gsc-ink-muted)]">
                    <span>未答卡点</span>
                    <span aria-hidden="true">·</span>
                    <span>{q.axis}维度</span>
                  </div>
                  <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                    {q.prompt}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <ActionButton
                    size="sm"
                    variant="outline"
                    onClick={() => onOpenQuestion(q.id)}
                  >
                    <span>挂载材料</span>
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      onDraftQuestionWithCompanion(q.prompt, q.supportingItemIds)
                    }
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[var(--gsc-tau)]" strokeWidth={1.5} />
                    <span>让{companionName}起草</span>
                  </ActionButton>
                </div>
              </div>
            ))}

            {/* 3. 待整理随手草稿 */}
            {draftItems.length > 0 && (
              <div
                className={`${cardRadius} bg-[var(--gsc-surface)] border border-[var(--gsc-border)] shadow-[var(--shadow-card)] px-4 py-3 flex flex-wrap items-center justify-between gap-3`}
              >
                <div className="text-[13px] text-[var(--gsc-ink-secondary)]">
                  有 <span className="font-semibold text-[var(--gsc-ink-primary)] tabular-nums">{draftItems.length}</span> 份随手投喂的草稿尚未转为正式材料
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <ActionButton
                    size="sm"
                    variant="outline"
                    onClick={onFilterDrafts}
                  >
                    <span>在左栏查看</span>
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="cf-primary"
                    onClick={() => gscActions.confirmClusterDrafts(cluster.id)}
                  >
                    <span>全部转正</span>
                  </ActionButton>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    );
  };

  const renderConsensusSection = (idx: number) => {
    const hasContent =
      decisions.length > 0 ||
      answeredQuestions.length > 0 ||
      conceptsAndHypotheses.length > 0;

    return (
      <section key="consensus" className="space-y-3">
        {renderSectionHeader(
          idx,
          '已拍板共识与核心结论',
          `${decisions.length} 项决策 · ${answeredQuestions.length} 条实证结论`,
          <div className="flex items-center gap-3 text-[12px]">
            <button
              type="button"
              onClick={onOpenCreateObject}
              className="text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            >
              + 新建决策/概念
            </button>
          </div>
        )}

        {!hasContent ? (
          <EmptyState
            description="目前还没有已确认的决策或有实证支撑的结论。挂载支撑材料到能力问题，或直接在 Cluster 内新建结构化决策。"
            actionLabel="沉淀第一条决策"
            onAction={onOpenCreateObject}
          />
        ) : (
          <div className="space-y-3">
            {/* 1. 核心决策（完整展示不截断） */}
            {decisions.map((dec) => {
              const evIds = [
                ...(dec.evidenceItemIds ?? []),
                ...(dec.relations?.map((r) => r.targetId) ?? []),
              ].filter((v, i, arr) => arr.indexOf(v) === i);
              return (
                <article
                  key={dec.id}
                  className={`${cardRadius} bg-[var(--gsc-surface)] border border-[var(--gsc-border)] shadow-[var(--shadow-card)] ${cardPad} space-y-2`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[11px] text-[var(--gsc-ink-muted)]">
                      <span className="font-semibold" style={{ color: accentColor }}>
                        已拍板决策
                      </span>
                      {dec.axis && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{dec.axis}轴</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{dec.sourceName}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenObject(dec.id)}
                      className="inline-flex items-center gap-1 text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      <span>查看对象</span>
                      <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
                    </button>
                  </div>

                  <h3
                    className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]"
                    style={
                      isEditorial
                        ? { fontFamily: '"Source Serif 4", "Noto Serif SC", Georgia, serif' }
                        : undefined
                    }
                  >
                    {dec.title}
                  </h3>
                  <p className="text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                    {dec.summary}
                  </p>

                  {evIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[11px] text-[var(--gsc-ink-muted)]">依据出处：</span>
                      {evIds.map((eid) => {
                        const mat = allItems.find((i) => i.id === eid);
                        if (!mat) return null;
                        const inCluster = cluster.itemIds.includes(mat.id);
                        return (
                          <button
                            key={eid}
                            type="button"
                            onClick={() =>
                              inCluster ? onOpenSource(mat.id) : onOpenObject(mat.id)
                            }
                            className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] px-2 py-0.5 text-[11px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                          >
                            <FileText className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                            <span>{mat.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}

            {/* 2. 已答能力问题结论（完整展示不截断） */}
            {answeredQuestions.map((q) => (
              <article
                key={q.id}
                className={`${cardRadius} bg-[var(--gsc-surface)] border border-[var(--gsc-border)] shadow-[var(--shadow-card)] ${cardPad} space-y-2`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[11px] text-[var(--gsc-ink-muted)]">
                    <span className="font-medium text-[var(--gsc-ink-primary)]">
                      {q.axis}结论
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {q.supportingItemIds.length} 份实证支撑
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenQuestion(q.id)}
                    className="inline-flex items-center gap-1 text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  >
                    <span>去修订</span>
                    <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                </div>

                <h3 className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                  {q.prompt}
                </h3>

                <p className="text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                  {q.answerSummary || '已挂载支撑材料，可点击右侧「去修订」补充一句话结论摘要。'}
                </p>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[11px] text-[var(--gsc-ink-muted)]">支撑材料：</span>
                  {q.supportingItemIds.map((sid) => {
                    const mat = allItems.find((i) => i.id === sid);
                    if (!mat) return null;
                    return (
                      <button
                        key={sid}
                        type="button"
                        onClick={() => onOpenSource(sid)}
                        className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] px-2 py-0.5 text-[11px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                      >
                        <FileText className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                        <span>{mat.title}</span>
                      </button>
                    );
                  })}
                </div>
              </article>
            ))}

            {/* 3. 核心概念与假设索引 */}
            {conceptsAndHypotheses.length > 0 && (
              <div className="pt-1 space-y-2">
                <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                  关联概念与待验证假设（{conceptsAndHypotheses.length}）
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {conceptsAndHypotheses.map((obj) => (
                    <button
                      key={obj.id}
                      type="button"
                      onClick={() => onOpenObject(obj.id)}
                      className={`${cardRadius} cf-card-interactive p-3 text-left cursor-pointer space-y-1`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--gsc-ink-muted)]">
                        <span>{obj.sourceType}</span>
                        {obj.axis && <span>{obj.axis}轴</span>}
                      </div>
                      <div className="text-[13px] font-medium text-[var(--gsc-ink-primary)]">
                        {obj.title}
                      </div>
                      <p className="text-[12px] text-[var(--gsc-ink-secondary)] line-clamp-2 leading-relaxed">
                        {obj.summary}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    );
  };

  const renderPulseSection = (idx: number) => (
    <section key="pulse" className="space-y-3">
      {renderSectionHeader(
        idx,
        '最近 Cluster 脉搏',
        clusterEvents.length > 0 ? '接上上次离开时的上下文' : '暂无操作动态'
      )}
      {clusterEvents.length === 0 ? (
        <p className="text-[12px] text-[var(--gsc-ink-muted)]">
          暂无轨迹记录。你在工作台里的导入、修订、起草与裁决都会记录在这里。
        </p>
      ) : (
        <ul className="divide-y divide-[var(--gsc-border)]">
          {clusterEvents.slice(0, 4).map((evt) => (
            <li
              key={evt.id}
              className="py-2.5 flex flex-wrap items-baseline justify-between gap-2 text-[13px]"
            >
              <span className="text-[var(--gsc-ink-primary)]">{evt.narrative}</span>
              <span className="text-[11px] text-[var(--gsc-ink-muted)] tabular-nums shrink-0">
                {evt.actorName} · {formatRelativeTime(evt.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  const sectionMap: Record<ProjectHomeSectionId, (idx: number) => React.ReactNode> = {
    brief: renderBriefSection,
    actions: renderActionsSection,
    consensus: renderConsensusSection,
    pulse: renderPulseSection,
  };

  return (
    <div className={sectionGap}>
      {/* 实时预览提示条 */}
      {isPreviewingStyle && (
        <div
          className={`${cardRadius} border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3`}
          style={{
            backgroundColor: accentSoft,
            borderColor: accentColor,
          }}
        >
          <div className="text-[12px] text-[var(--gsc-ink-primary)]">
            正在实时预览「<span className="font-semibold">{presetInfo.label}</span>」主页风格，尚未写入保存。
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ActionButton size="sm" variant="ghost" onClick={onCancelPreviewStyle}>
              取消预览
            </ActionButton>
            <ActionButton size="sm" variant="cf-primary" onClick={onApplyPreviewStyle}>
              <Check className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>应用到此 Cluster</span>
            </ActionButton>
          </div>
        </div>
      )}

      {homeStyle.sectionOrder.map((secId, index) => sectionMap[secId](index + 1))}
    </div>
  );
};
