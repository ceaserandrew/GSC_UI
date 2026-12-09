import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  GitBranch,
  History,
  MessageSquarePlus,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { gscActions } from '../../store/store';
import type {
  PlanDiffEntry,
  PlanNode,
  PlanPatchOp,
  PlanStageKind,
  PlanStageStatus,
  TaskCheckpoint,
} from '../../types/gsc';
import {
  computePlanDiffPreview,
  parseNaturalLanguagePatch,
} from '../../utils/planGraph';
import { formatRelativeTime } from '../../utils/time';
import { ActionButton } from '../ui/Primitives';
import { IrreversibleGuardModal } from './IrreversibleGuardModal';

interface PlanGraphCardProps {
  chatId: string;
  blockId: string;
  planTitle?: string;
  planVersion?: number;
  authorizedAt?: string;
  authorizedBy?: string;
  nodes: PlanNode[];
  checkpoints?: TaskCheckpoint[];
  defaultExpanded?: boolean;
  externalFocusTrigger?: number;
}

const KIND_LABEL: Record<PlanStageKind, string> = {
  collect: '采集检索',
  synthesize: '对比融合',
  compose: '组装草稿',
  confirm: '写前确认',
};

const STATUS_LABEL: Record<PlanStageStatus, string> = {
  pending: '待执行',
  running: '执行中',
  awaiting_user: '待你审阅/确认',
  done: '已完成',
  failed: '已回退/中断',
};

const QUICK_STAGE_PRESETS = [
  '这里不该直接融合，先按主题分类',
  '补充前置假设核对步骤',
  '上移优先级提前核验',
  '删除此阶段',
];

export const PlanGraphCard: React.FC<PlanGraphCardProps> = ({
  chatId,
  blockId,
  planTitle,
  planVersion = 1,
  authorizedAt,
  authorizedBy,
  nodes,
  checkpoints = [],
  defaultExpanded = false,
  externalFocusTrigger = 0,
}) => {
  // Default collapsed to phases (§5.1); expanded when user clicks or triggers "先审阅"
  const [cardExpanded, setCardExpanded] = useState(defaultExpanded);
  const [expandedStages, setExpandedStages] = useState<Record<string, boolean>>({});
  const [activeCommentStageId, setActiveCommentStageId] = useState<string | null>(null);
  const [stageCommentText, setStageCommentText] = useState('');
  const [stagePreviewDiff, setStagePreviewDiff] = useState<{
    stageId: string;
    ops: PlanPatchOp[];
    diffs: PlanDiffEntry[];
    comment: string;
  } | null>(null);

  const [cardPatchText, setCardPatchText] = useState('');
  const [cardPreviewDiff, setCardPreviewDiff] = useState<{
    ops: PlanPatchOp[];
    diffs: PlanDiffEntry[];
    comment: string;
  } | null>(null);

  const [showCheckpoints, setShowCheckpoints] = useState(false);
  const [guardStage, setGuardStage] = useState<PlanNode | null>(null);
  const [rollbackTarget, setRollbackTarget] = useState<TaskCheckpoint | null>(null);

  // When Check-in "先审阅" fires, open card & reveal first awaiting_user or pending stage without altering any data
  React.useEffect(() => {
    if (externalFocusTrigger > 0) {
      setCardExpanded(true);
      const focusNode =
        nodes.find((n) => n.status === 'awaiting_user' || n.status === 'running') ??
        nodes[0];
      if (focusNode) {
        setExpandedStages((prev) => ({ ...prev, [focusNode.id]: true }));
      }
    }
  }, [externalFocusTrigger, nodes]);

  const phaseGroups = useMemo(() => {
    const map = new Map<string, PlanNode[]>();
    nodes.forEach((n) => {
      const arr = map.get(n.phase) ?? [];
      arr.push(n);
      map.set(n.phase, arr);
    });
    return Array.from(map.entries());
  }, [nodes]);

  const completedCount = nodes.filter((n) => n.status === 'done').length;

  const toggleStage = (stageId: string) => {
    setExpandedStages((prev) => ({ ...prev, [stageId]: !prev[stageId] }));
  };

  const openStageComment = (stageId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedStages((prev) => ({ ...prev, [stageId]: true }));
    if (activeCommentStageId === stageId) {
      setActiveCommentStageId(null);
      setStagePreviewDiff(null);
      setStageCommentText('');
      return;
    }
    setActiveCommentStageId(stageId);
    setStageCommentText('');
    setStagePreviewDiff(null);
  };

  const handleStageCommentChange = (stageId: string, val: string) => {
    setStageCommentText(val);
    if (!val.trim()) {
      setStagePreviewDiff(null);
      return;
    }
    const ops = parseNaturalLanguagePatch(val, nodes, stageId);
    const diffs = computePlanDiffPreview(nodes, ops);
    setStagePreviewDiff({ stageId, ops, diffs, comment: val.trim() });
  };

  const commitStagePatch = () => {
    if (!stagePreviewDiff) return;
    gscActions.applyPlanPatch(
      chatId,
      blockId,
      stagePreviewDiff.ops,
      stagePreviewDiff.comment,
      stagePreviewDiff.stageId
    );
    setActiveCommentStageId(null);
    setStageCommentText('');
    setStagePreviewDiff(null);
  };

  const handleCardPatchChange = (val: string) => {
    setCardPatchText(val);
    if (!val.trim()) {
      setCardPreviewDiff(null);
      return;
    }
    const ops = parseNaturalLanguagePatch(val, nodes);
    const diffs = computePlanDiffPreview(nodes, ops);
    setCardPreviewDiff({ ops, diffs, comment: val.trim() });
  };

  const commitCardPatch = () => {
    if (!cardPreviewDiff) return;
    gscActions.applyPlanPatch(chatId, blockId, cardPreviewDiff.ops, cardPreviewDiff.comment);
    setCardPatchText('');
    setCardPreviewDiff(null);
  };

  const renderDiffBlock = (diffs: PlanDiffEntry[]) => (
    <div className="rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-3 space-y-2 text-[12px]">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]">
        <span>计划变更 Diff 预览（确认后生效）</span>
        {diffs.some((d) => d.requiresProposal) && (
          <span className="text-[var(--gsc-tau)]">含已确认阶段变更 · 将生成待裁决提案</span>
        )}
      </div>
      <div className="space-y-2">
        {diffs.map((d) => (
          <div key={d.opId} className="space-y-1">
            <div className="flex items-center gap-1.5 font-medium text-[var(--gsc-ink-primary)]">
              <span
                className={`font-mono-tabular font-semibold ${
                  d.op === 'add_stage'
                    ? 'text-[var(--gsc-emerald)]'
                    : d.op === 'remove_stage'
                    ? 'text-[var(--gsc-crimson)]'
                    : 'text-[var(--cf-orange)]'
                }`}
              >
                {d.op === 'add_stage' ? '+' : d.op === 'remove_stage' ? '−' : '~'}
              </span>
              <span>{d.stageName}</span>
              <span className="text-[11px] text-[var(--gsc-ink-muted)]">· {d.phase}</span>
            </div>
            <div className="pl-4 space-y-1">
              {d.fieldChanges.map((fc, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
                  <span className="text-[var(--gsc-ink-muted)]">{fc.field}：</span>
                  {fc.before && (
                    <span className="rounded-[4px] bg-[var(--gsc-crimson-soft)] px-1.5 py-0.5 text-[var(--gsc-crimson)] line-through">
                      - {fc.before}
                    </span>
                  )}
                  {fc.after && (
                    <span className="rounded-[4px] bg-[var(--gsc-emerald-soft)] px-1.5 py-0.5 text-[var(--gsc-emerald)] font-medium">
                      + {fc.after}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-2.5">
      {/* Top accordion toggle bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setCardExpanded((v) => !v)}
          aria-expanded={cardExpanded}
          className="inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1 text-[12px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer min-w-0"
        >
          <ChevronRight
            className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              cardExpanded ? 'rotate-90' : 'rotate-0'
            }`}
            strokeWidth={1.7}
          />
          <span className="truncate font-medium text-[var(--gsc-ink-primary)]">
            {planTitle || '分层执行计划'}
          </span>
          <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)] shrink-0">
            · v{planVersion} · {phaseGroups.length} 阶段组 · {completedCount}/{nodes.length} 已完成
          </span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {checkpoints.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCardExpanded(true);
                setShowCheckpoints((v) => !v);
              }}
              className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[11.5px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer whitespace-nowrap"
            >
              <History className="h-3 w-3" />
              <span className="font-mono-tabular">{checkpoints.length} 检查点</span>
            </button>
          )}

          {!authorizedAt ? (
            <ActionButton
              size="sm"
              variant="cf-primary"
              onClick={() => gscActions.authorizePlanExecution(chatId, blockId)}
            >
              <ShieldCheck className="h-3 w-3" />
              <span>授权执行</span>
            </ActionButton>
          ) : (
            <span className="text-[11px] font-mono-tabular text-[var(--gsc-emerald)] whitespace-nowrap">
              ✓ {authorizedBy ?? 'Ceaser'} 已授权
            </span>
          )}
        </div>
      </div>

      {/* Collapsed Phase Overview Strip (always accessible in 1 glance) */}
      {!cardExpanded && (
        <div
          onClick={() => setCardExpanded(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setCardExpanded(true);
            }
          }}
          className="cf-panel px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:border-[var(--gsc-border-strong)] transition-colors"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--gsc-ink-secondary)]">
            {phaseGroups.map(([phaseName, phaseNodes], pIdx) => {
              const doneInPhase = phaseNodes.filter((n) => n.status === 'done').length;
              return (
                <span key={phaseName} className="inline-flex items-center gap-1.5">
                  {pIdx > 0 && (
                    <span className="text-[var(--gsc-ink-muted)]" aria-hidden="true">
                      →
                    </span>
                  )}
                  <span className="font-medium text-[var(--gsc-ink-primary)]">{phaseName}</span>
                  <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                    ({doneInPhase}/{phaseNodes.length})
                  </span>
                </span>
              );
            })}
          </div>
          <span className="text-[11.5px] text-[var(--cf-blue)] font-medium whitespace-nowrap">
            展开节点审阅与批注 →
          </span>
        </div>
      )}

      {/* Expanded Hierarchical Plan Graph */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          cardExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        }`}
        aria-hidden={!cardExpanded}
      >
        <div className="overflow-hidden min-h-0">
          <div className="cf-panel p-3.5 space-y-3.5">
            {/* Progress segmented strip */}
            <div className="flex gap-1">
              {nodes.map((n) => (
                <div
                  key={n.id}
                  className="h-1 flex-1 rounded-[2px] transition-colors"
                  style={{
                    backgroundColor:
                      n.status === 'done'
                        ? 'var(--gsc-emerald)'
                        : n.status === 'awaiting_user'
                        ? 'var(--gsc-tau)'
                        : n.status === 'running'
                        ? 'var(--cf-orange)'
                        : n.status === 'failed'
                        ? 'var(--gsc-crimson)'
                        : 'var(--gsc-border)',
                  }}
                />
              ))}
            </div>

            {/* V3.3 Checkpoint Timeline Drawer */}
            {showCheckpoints && checkpoints.length > 0 && (
              <div className="rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-3 space-y-2">
                <div className="flex items-center justify-between text-[11.5px] font-semibold text-[var(--gsc-ink-primary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <GitBranch className="h-3.5 w-3.5 text-[var(--cf-blue)]" />
                    阶段检查点与恢复快照（Task-State VM）
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCheckpoints(false)}
                    className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer text-[11px]"
                  >
                    收起
                  </button>
                </div>
                <div className="divide-y divide-[var(--gsc-border-subtle)] max-h-44 overflow-y-auto">
                  {checkpoints.slice().reverse().map((cp) => (
                    <div
                      key={cp.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-[11.5px]"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <code className="font-mono-tabular text-[11px] text-[var(--cf-blue)]">
                            #{cp.stateHash}
                          </code>
                          <span className="font-medium text-[var(--gsc-ink-primary)] truncate">
                            {cp.stageName}
                          </span>
                          <span className="text-[var(--gsc-ink-muted)]">· {cp.label}</span>
                        </div>
                        <div className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                          {formatRelativeTime(cp.createdAt)} ·{' '}
                          {cp.reversible ? '可逆检查点' : '不可逆动作前快照'}
                        </div>
                      </div>

                      <ActionButton
                        size="sm"
                        variant="outline"
                        onClick={() => setRollbackTarget(cp)}
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>回滚至此</span>
                      </ActionButton>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Phase -> Stage 2-Level Hierarchy (depth <= 2) */}
            <div className="space-y-3">
              {phaseGroups.map(([phaseName, phaseNodes]) => (
                <div key={phaseName} className="space-y-1.5">
                  <div className="flex items-center justify-between px-1 text-[11.5px] font-semibold text-[var(--gsc-ink-secondary)]">
                    <span>{phaseName}</span>
                    <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                      {phaseNodes.filter((n) => n.status === 'done').length}/{phaseNodes.length}
                    </span>
                  </div>

                  <div className="divide-y divide-[var(--gsc-border-subtle)] rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] overflow-hidden">
                    {phaseNodes.map((node, sIdx) => {
                      const isStageOpen = Boolean(expandedStages[node.id]);
                      const isCommenting = activeCommentStageId === node.id;
                      const commentCount = node.comments?.length ?? 0;

                      return (
                        <div key={node.id} className="transition-colors">
                          {/* Stage Summary Row (Click 1: expand assumption/acceptance/steps) */}
                          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 hover:bg-[var(--gsc-surface-muted)]/45">
                            <button
                              type="button"
                              onClick={() => toggleStage(node.id)}
                              aria-expanded={isStageOpen}
                              className="flex flex-1 items-center gap-2 min-w-0 text-left cursor-pointer"
                            >
                              {isStageOpen ? (
                                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--gsc-ink-muted)]" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--gsc-ink-muted)]" />
                              )}
                              <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                                0{sIdx + 1}
                              </span>
                              <span
                                className={`text-[12.5px] truncate ${
                                  node.status === 'done'
                                    ? 'font-medium text-[var(--gsc-ink-secondary)]'
                                    : node.status === 'awaiting_user'
                                    ? 'font-semibold text-[var(--gsc-tau)]'
                                    : node.status === 'failed'
                                    ? 'line-through text-[var(--gsc-crimson)]'
                                    : 'font-semibold text-[var(--gsc-ink-primary)]'
                                }`}
                              >
                                {node.name}
                              </span>
                              <span className="hidden sm:inline text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                                · {KIND_LABEL[node.kind]}
                              </span>
                              {node.reversible === false && (
                                <span className="text-[11px] font-medium text-[var(--gsc-crimson)] shrink-0">
                                  · 不可逆
                                </span>
                              )}
                              {commentCount > 0 && (
                                <span className="font-mono-tabular text-[11px] text-[var(--cf-blue)] shrink-0">
                                  · {commentCount} 条批注
                                </span>
                              )}
                            </button>

                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`text-[11px] font-medium whitespace-nowrap ${
                                  node.status === 'done'
                                    ? 'text-[var(--gsc-emerald)]'
                                    : node.status === 'awaiting_user'
                                    ? 'text-[var(--gsc-tau)]'
                                    : node.status === 'running'
                                    ? 'text-[var(--cf-orange)]'
                                    : node.status === 'failed'
                                    ? 'text-[var(--gsc-crimson)]'
                                    : 'text-[var(--gsc-ink-muted)]'
                                }`}
                              >
                                {STATUS_LABEL[node.status]}
                              </span>

                              {/* Click 2 (or direct 1-click): In-node comment box trigger */}
                              <button
                                type="button"
                                onClick={(e) => openStageComment(node.id, e)}
                                className={`inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors ${
                                  isCommenting
                                    ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)] text-[var(--cf-orange)]'
                                    : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/70 text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)]'
                                }`}
                              >
                                <MessageSquarePlus className="h-3 w-3" />
                                <span>批注/修改</span>
                              </button>
                            </div>
                          </div>

                          {/* Expanded Stage Details (Assumption + Acceptance + Steps + In-node Comment) */}
                          {isStageOpen && (
                            <div className="border-t border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface-muted)]/30 px-3.5 py-3 space-y-3 text-[12px]">
                              {/* Assumption */}
                              {node.assumption && (
                                <div className="rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 py-2 space-y-0.5">
                                  <div className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
                                    前置假设（可评论或推翻）
                                  </div>
                                  <p className="text-[12.5px] text-[var(--gsc-ink-primary)] leading-relaxed">
                                    {node.assumption}
                                  </p>
                                </div>
                              )}

                              {/* Acceptance Criteria Checkbox */}
                              {node.acceptance && (
                                <label className="flex items-start gap-2 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 py-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(node.acceptanceChecked)}
                                    onChange={() =>
                                      gscActions.toggleStageAcceptance(
                                        chatId,
                                        blockId,
                                        node.id
                                      )
                                    }
                                    className="mt-0.5 h-3.5 w-3.5 accent-[var(--gsc-emerald)] cursor-pointer"
                                  />
                                  <div className="space-y-0.5 min-w-0">
                                    <div className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
                                      验收标准
                                    </div>
                                    <div
                                      className={`text-[12px] ${
                                        node.acceptanceChecked
                                          ? 'line-through text-[var(--gsc-ink-muted)]'
                                          : 'text-[var(--gsc-ink-primary)]'
                                      }`}
                                    >
                                      {node.acceptance}
                                    </div>
                                  </div>
                                </label>
                              )}

                              {/* Plain-text steps (not tree nodes, max 8) */}
                              {node.steps.length > 0 && (
                                <ul className="space-y-1 pl-1">
                                  {node.steps.map((stepText, idx) => (
                                    <li
                                      key={idx}
                                      className="flex items-start gap-2 text-[12px] text-[var(--gsc-ink-secondary)]"
                                    >
                                      <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] mt-0.5">
                                        {idx + 1}.
                                      </span>
                                      <span>{stepText}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}

                              {/* Existing Stage Comments */}
                              {node.comments && node.comments.length > 0 && (
                                <div className="space-y-1 pt-1">
                                  <div className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
                                    节点审阅批注记录
                                  </div>
                                  {node.comments.map((cm) => (
                                    <div
                                      key={cm.id}
                                      className="rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-1.5 text-[11.5px] flex items-center justify-between gap-2"
                                    >
                                      <span className="text-[var(--gsc-ink-primary)]">
                                        <strong className="font-medium mr-1.5">
                                          {cm.authorName}：
                                        </strong>
                                        {cm.body}
                                      </span>
                                      <span className="font-mono-tabular text-[10.5px] text-[var(--gsc-ink-muted)] shrink-0">
                                        {formatRelativeTime(cm.createdAt)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Stage Action Row */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                                <div className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                                  {node.checkpointId
                                    ? `检查点 ${node.checkpointId.slice(-6)}`
                                    : '未生成检查点'}
                                  {node.updatedBy ? ` · 由 ${node.updatedBy} 修订` : ''}
                                </div>

                                <div className="flex items-center gap-2">
                                  {node.status !== 'done' && (
                                    <ActionButton
                                      size="sm"
                                      variant={
                                        node.reversible === false ? 'danger' : 'outline'
                                      }
                                      onClick={() => {
                                        if (node.reversible === false) {
                                          setGuardStage(node);
                                        } else {
                                          gscActions.advancePlanStage(
                                            chatId,
                                            blockId,
                                            node.id
                                          );
                                        }
                                      }}
                                    >
                                      <Play className="h-3 w-3" />
                                      <span>
                                        {node.status === 'pending'
                                          ? '执行此阶段'
                                          : '标记阶段完成'}
                                      </span>
                                    </ActionButton>
                                  )}
                                </div>
                              </div>

                              {/* Inline In-Node Comment Box + Diff Preview (Confirmed Decision 3) */}
                              {isCommenting && (
                                <div className="rounded-[10px] border border-[var(--cf-orange)]/45 bg-[var(--gsc-surface)] p-3 space-y-2.5">
                                  <div className="flex items-center justify-between text-[11.5px] font-medium text-[var(--gsc-ink-primary)]">
                                    <span>针对「{node.name}」提出修改意见或推翻假设</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveCommentStageId(null);
                                        setStagePreviewDiff(null);
                                      }}
                                      className="text-[11px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                                    >
                                      关闭
                                    </button>
                                  </div>

                                  <div className="flex flex-wrap gap-1.5">
                                    {QUICK_STAGE_PRESETS.map((preset) => (
                                      <button
                                        key={preset}
                                        type="button"
                                        onClick={() =>
                                          handleStageCommentChange(node.id, preset)
                                        }
                                        className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2 py-1 text-[11px] text-[var(--gsc-ink-secondary)] hover:border-[var(--cf-orange)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                                      >
                                        {preset}
                                      </button>
                                    ))}
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      autoFocus
                                      value={stageCommentText}
                                      onChange={(e) =>
                                        handleStageCommentChange(node.id, e.target.value)
                                      }
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' && stagePreviewDiff) {
                                          e.preventDefault();
                                          commitStagePatch();
                                        }
                                      }}
                                      placeholder="例如：这里不该先融合，先按主题分类…"
                                      className="cf-input-well h-8 flex-1 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 text-[12px] text-[var(--gsc-ink-primary)]"
                                    />
                                    <ActionButton
                                      size="sm"
                                      variant="cf-primary"
                                      disabled={!stagePreviewDiff}
                                      onClick={commitStagePatch}
                                    >
                                      <Check className="h-3 w-3" />
                                      <span>
                                        {stagePreviewDiff?.diffs.some(
                                          (d) => d.requiresProposal
                                        )
                                          ? '生成修订提案'
                                          : '应用补丁'}
                                      </span>
                                    </ActionButton>
                                  </div>

                                  {stagePreviewDiff &&
                                    stagePreviewDiff.stageId === node.id &&
                                    renderDiffBlock(stagePreviewDiff.diffs)}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Card-level Natural Language PATCH: "还有想添加的？" (§5.3) */}
            <div className="pt-1 space-y-2">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={cardPatchText}
                    onChange={(e) => handleCardPatchChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && cardPreviewDiff) {
                        e.preventDefault();
                        commitCardPatch();
                      }
                    }}
                    placeholder="还有想添加的？输入补充阶段或顺序调整，先预览 Diff 再应用…"
                    className="cf-input-well h-8 w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] pl-3 pr-3 text-[12px] text-[var(--gsc-ink-primary)]"
                  />
                </div>
                <ActionButton
                  size="sm"
                  variant="secondary"
                  disabled={!cardPreviewDiff}
                  onClick={commitCardPatch}
                >
                  <Plus className="h-3 w-3" />
                  <span>应用计划补丁</span>
                </ActionButton>
              </div>

              {cardPreviewDiff && renderDiffBlock(cardPreviewDiff.diffs)}
            </div>
          </div>
        </div>
      </div>

      {/* V3.3 Irreversible Stage Confirmation Modal */}
      <IrreversibleGuardModal
        open={Boolean(guardStage)}
        title="确认执行不可逆阶段"
        targetLabel={guardStage?.name ?? ''}
        impactDescription={
          guardStage?.assumption ||
          '该阶段标注为不可逆（reversible = false），执行后将创建正式写入提案或落库动作。系统已在执行前自动保存检查点快照。'
        }
        onCancel={() => setGuardStage(null)}
        onConfirm={() => {
          if (guardStage) {
            gscActions.advancePlanStage(chatId, blockId, guardStage.id, true);
          }
          setGuardStage(null);
        }}
      />

      {/* Checkpoint Rollback Confirmation Modal */}
      <IrreversibleGuardModal
        open={Boolean(rollbackTarget)}
        title="回滚至历史检查点"
        targetLabel={
          rollbackTarget
            ? `#${rollbackTarget.stateHash} · ${rollbackTarget.stageName}`
            : ''
        }
        impactDescription="回滚将把计划图阶段状态与关联未提交界面表单恢复至该检查点快照，并在消息流中写入一条可追溯撤回记录。"
        confirmButtonLabel="确认回滚至此快照"
        onCancel={() => setRollbackTarget(null)}
        onConfirm={() => {
          if (rollbackTarget) {
            gscActions.rollbackToCheckpoint(chatId, rollbackTarget.id);
          }
          setRollbackTarget(null);
        }}
      />

      {/* Tiny inline helper icon check to avoid unused import warnings if AlertTriangle only used inside child */}
      {nodes.some((n) => n.status === 'failed') && (
        <div className="flex items-center justify-between rounded-[8px] border border-[var(--gsc-crimson)]/35 bg-[var(--gsc-crimson-soft)]/45 px-3 py-2 text-[12px]">
          <span className="inline-flex items-center gap-1.5 text-[var(--gsc-crimson)] font-medium">
            <AlertTriangle className="h-3.5 w-3.5" />
            检测到阶段异常中断，可通过上方检查点快速回滚
          </span>
          {checkpoints.length > 0 && (
            <ActionButton
              size="sm"
              variant="outline"
              onClick={() => setRollbackTarget(checkpoints[checkpoints.length - 1])}
            >
              <RotateCcw className="h-3 w-3" />
              <span>回滚至最近检查点</span>
            </ActionButton>
          )}
        </div>
      )}
    </div>
  );
};
