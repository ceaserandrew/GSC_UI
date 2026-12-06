import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Check,
  Clock,
  Edit3,
  ExternalLink,
  History,
  Link2,
  MessageSquarePlus,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type {
  PersonalOrigin,
  PersonalTopicCategory,
  UserCanvasFragment,
} from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';
import { MaterialFormatLogo } from '../ui/MaterialFormatLogo';
import { ActionButton, emitTactileToast, useInertialScroll } from '../ui/Primitives';
import {
  AVAILABLE_AGENTS,
  getCategoryMeta,
  getFragmentEvidenceIds,
  getOriginLabel,
  getRelationLabel,
  getStatusLabel,
  PERSONAL_TOPIC_CATEGORIES,
  resolveFragmentCategory,
  resolveFragmentOrigin,
  resolveFragmentStatus,
} from './personalModelHelpers';

interface PersonalInspectorPanelProps {
  fragment: UserCanvasFragment | null;
  allFragments: UserCanvasFragment[];
  onClose: () => void;
  onSelectFragment: (id: string) => void;
  variant?: 'docked' | 'drawer';
}

export const PersonalInspectorPanel: React.FC<PersonalInspectorPanelProps> = ({
  fragment,
  allFragments,
  onClose,
  onSelectFragment,
  variant = 'docked',
}) => {
  const store = useGscStore();
  const scrollRef = useRef<HTMLDivElement>(null);
  useInertialScroll(scrollRef, { axis: 'y', damping: 5.0 });

  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [assertionDraft, setAssertionDraft] = useState('');
  const [whyDraft, setWhyDraft] = useState('');
  const [categoryDraft, setCategoryDraft] = useState<PersonalTopicCategory>('interests');
  const [originDraft, setOriginDraft] = useState<PersonalOrigin>('explicit');
  const [clusterDraft, setClusterDraft] = useState('');
  const [addingEvidenceId, setAddingEvidenceId] = useState('');

  useEffect(() => {
    if (!fragment) {
      setEditing(false);
      return;
    }
    setEditing(Boolean(fragment.isPlaceholder));
    setTitleDraft(fragment.title ?? fragment.assertion.slice(0, 20));
    setAssertionDraft(fragment.assertion);
    setWhyDraft(fragment.whyUnderstood ?? '');
    setCategoryDraft(resolveFragmentCategory(fragment));
    setOriginDraft(resolveFragmentOrigin(fragment));
    setClusterDraft(fragment.clusterLabel);
    setAddingEvidenceId('');
  }, [fragment]);

  const activeItems = useMemo(
    () => store.items.filter((i) => i.storageMode !== 'ephemeral_pending_purge'),
    [store.items]
  );

  const itemsById = useMemo(
    () => new Map(activeItems.map((it) => [it.id, it])),
    [activeItems]
  );

  const fragmentsById = useMemo(
    () => new Map(allFragments.map((f) => [f.id, f])),
    [allFragments]
  );

  if (!fragment) {
    return (
      <aside className="flex h-full flex-col justify-between border-l border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-5 py-6">
        <div className="space-y-5">
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium tracking-wider uppercase text-[var(--gsc-ink-muted)]">
              Contextual Inspector
            </div>
            <h3 className="text-[15px] font-bold text-[var(--gsc-ink-primary)]">
              点击任意理解节点检验细节
            </h3>
            <p className="text-[12.5px] leading-relaxed text-[var(--gsc-ink-secondary)]">
              这里不会直接对您下结论。选择左侧档案条目或画布中的任意节点，即可查看 GSC 的理解依据、来源出处、演化时间线与 Agent 读取权限。
            </p>
          </div>

          <div className="border-t border-[var(--gsc-border)] pt-4 space-y-3 text-[12px] text-[var(--gsc-ink-secondary)]">
            <div className="font-semibold text-[var(--gsc-ink-primary)]">
              检验维度清单
            </div>
            <ul className="space-y-2 leading-relaxed">
              <li>· 明确区分「用户明确陈述」与「系统基于实证推断」</li>
              <li>· 支持逐条追溯关联的原始文档、对话与 Context</li>
              <li>· 保留过时历史判断，而不是静默覆写覆盖</li>
              <li>· 精确控制哪些 Agent 可以读取对应个人理解</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[var(--gsc-border)] pt-4 text-[11.5px] text-[var(--gsc-ink-muted)] leading-relaxed">
          原则：GSC 只提供有边界、可追溯、可随时修正的理解提案，绝不替你定义自己。
        </div>
      </aside>
    );
  }

  const status = resolveFragmentStatus(fragment);
  const origin = resolveFragmentOrigin(fragment);
  const category = resolveFragmentCategory(fragment);
  const categoryMeta = getCategoryMeta(category);
  const evidenceIds = getFragmentEvidenceIds(fragment);
  const evidenceItems = evidenceIds
    .map((id) => itemsById.get(id))
    .filter((it): it is NonNullable<typeof it> => Boolean(it));

  const outgoingRelations = (fragment.relations ?? []).filter((r) =>
    fragmentsById.has(r.targetId)
  );
  const incomingRelations = allFragments
    .filter(
      (other) =>
        other.id !== fragment.id &&
        (other.relations ?? []).some((r) => r.targetId === fragment.id)
    )
    .map((other) => ({
      source: other,
      rel: (other.relations ?? []).find((r) => r.targetId === fragment.id)!,
    }));

  const agentAccess = fragment.agentAccess ?? [];

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assertionDraft.trim()) return;
    gscActions.updateCanvasFragment(fragment.id, {
      title: titleDraft.trim() || assertionDraft.trim().slice(0, 20),
      assertion: assertionDraft.trim(),
      whyUnderstood: whyDraft.trim() || undefined,
      topicCategory: categoryDraft,
      origin: originDraft,
      clusterLabel: clusterDraft.trim() || '个人理解模型',
      status: status === 'proposed' && fragment.isPlaceholder ? 'confirmed' : status,
      isPlaceholder: false,
    });
    setEditing(false);
    emitTactileToast('已保存节点修订并更新个人模型', 'success');
  };

  const handleConfirm = () => {
    gscActions.setPersonalFragmentStatus(
      fragment.id,
      'confirmed',
      '用户在 Inspector 中确认纳入 Personal Model'
    );
    emitTactileToast('已确认为有效个人理解', 'tau');
  };

  const handleMarkOutdated = () => {
    const next = status === 'outdated' ? 'confirmed' : 'outdated';
    gscActions.setPersonalFragmentStatus(
      fragment.id,
      next,
      next === 'outdated'
        ? '用户标记为历史已过时理解（保留演化脉络）'
        : '用户重新激活为当前有效理解'
    );
    emitTactileToast(
      next === 'outdated' ? '已标为历史过时，时间线已保留' : '已重新激活为有效理解',
      'info'
    );
  };

  const handleReject = () => {
    gscActions.setPersonalFragmentStatus(
      fragment.id,
      'rejected',
      '用户驳回该推断理解，不再提供给 Agent'
    );
    emitTactileToast('已驳回该条候选理解', 'info');
  };

  const handleAttachEvidence = (itemId: string) => {
    if (!itemId) return;
    const nextIds = Array.from(new Set([...evidenceIds, itemId]));
    gscActions.updateCanvasFragment(fragment.id, {
      evidenceItemId: nextIds[0],
      evidenceItemIds: nextIds,
    });
    setAddingEvidenceId('');
    emitTactileToast('已挂接支撑证据来源', 'success');
  };

  const handleDetachEvidence = (itemId: string) => {
    const nextIds = evidenceIds.filter((id) => id !== itemId);
    gscActions.updateCanvasFragment(fragment.id, {
      evidenceItemId: nextIds[0],
      evidenceItemIds: nextIds,
    });
    emitTactileToast('已移除该条证据关联', 'info');
  };

  const handleStartChatWithNode = () => {
    const matchedCluster = store.clusters.find(
      (c) =>
        fragment.clusterLabel.includes(c.name) ||
        c.name.includes(fragment.clusterLabel)
    );
    const mentions = evidenceItems.slice(0, 2).map((item) => ({
      id: item.id,
      label: item.title,
      kind: item.category === 'object' ? ('object' as const) : ('raw' as const),
      itemKind: item.kind,
      clusterId: matchedCluster?.id,
    }));
    const prompt = `基于我的 Personal Model 节点「${
      fragment.title || fragment.assertion.slice(0, 18)
    }」（${fragment.assertion}），核对当前关联上下文并提出下一步建议。`;
    const newId = gscActions.startChatFromPrompt(prompt, matchedCluster?.id, mentions);
    navigate(`/chat/${newId}`);
  };

  const statusToneClass =
    status === 'confirmed'
      ? 'text-[var(--gsc-emerald)]'
      : status === 'proposed'
      ? 'text-[var(--gsc-tau)]'
      : status === 'outdated'
      ? 'text-[var(--gsc-amber)]'
      : 'text-[var(--gsc-ink-muted)]';

  return (
    <aside
      className={`flex h-full flex-col bg-[var(--gsc-surface)] ${
        variant === 'docked' ? 'border-l border-[var(--gsc-border)]' : ''
      }`}
    >
      {/* Inspector Header */}
      <div className="shrink-0 flex items-center justify-between gap-2 border-b border-[var(--gsc-border)] px-5 py-3.5">
        <div className="min-w-0">
          <div className="text-[10.5px] font-medium uppercase tracking-wider text-[var(--gsc-ink-muted)]">
            Node Inspector
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[12px] truncate">
            <span className={`font-semibold ${statusToneClass}`}>
              {getStatusLabel(status)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            title={editing ? '取消编辑' : '编辑理解内容'}
            className="rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
          >
            <Edit3 className="h-3.5 w-3.5" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭检验面板"
            className="rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {/* Candidate Confirmation Callout when Proposed */}
        {status === 'proposed' && !editing && (
          <div className="rounded-[10px] border border-dashed border-[var(--gsc-tau)]/45 bg-[var(--gsc-tau-soft)]/35 p-3.5 space-y-2.5">
            <div className="text-[12px] font-semibold text-[var(--gsc-tau)]">
              候选理解待确认 · 不作为既定事实使用
            </div>
            <p className="text-[12px] leading-relaxed text-[var(--gsc-ink-secondary)]">
              这是 GSC 根据近期轨迹提出的理解假设。你可以直接确认、编辑措辞后纳入，或驳回它。
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <ActionButton size="sm" variant="tau" onClick={handleConfirm}>
                <Check className="h-3.5 w-3.5" />
                <span>确认纳入</span>
              </ActionButton>
              <ActionButton size="sm" variant="outline" onClick={() => setEditing(true)}>
                <span>修正措辞</span>
              </ActionButton>
              <ActionButton size="sm" variant="ghost" onClick={handleReject}>
                <span>驳回</span>
              </ActionButton>
            </div>
          </div>
        )}

        {/* Metadata line (Zero-Pill clean typographic metadata) */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[var(--gsc-ink-muted)]">
          <span className="font-semibold text-[var(--gsc-ink-primary)]">
            {categoryMeta.label}
          </span>
          <span aria-hidden="true">·</span>
          <span>{getOriginLabel(origin)}</span>
          <span aria-hidden="true">·</span>
          <span>{fragment.clusterLabel}</span>
        </div>

        {/* Title & Understanding Content OR Edit Form */}
        {editing ? (
          <form onSubmit={handleSaveEdit} className="space-y-3">
            <div className="space-y-1">
              <label className="block text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]">
                节点标题
              </label>
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                className="cf-input-well w-full h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="block text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]">
                  模型分类
                </label>
                <select
                  value={categoryDraft}
                  onChange={(e) => setCategoryDraft(e.target.value as PersonalTopicCategory)}
                  className="cf-input-well w-full h-8 px-2 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] text-[var(--gsc-ink-primary)] focus:outline-none"
                >
                  {PERSONAL_TOPIC_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]">
                  理解来源性质
                </label>
                <select
                  value={originDraft}
                  onChange={(e) => setOriginDraft(e.target.value as PersonalOrigin)}
                  className="cf-input-well w-full h-8 px-2 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] text-[var(--gsc-ink-primary)] focus:outline-none"
                >
                  <option value="explicit">用户明确陈述</option>
                  <option value="inferred">GSC 实证推断</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]">
                关联 Cluster / 语境
              </label>
              <input
                type="text"
                value={clusterDraft}
                onChange={(e) => setClusterDraft(e.target.value)}
                list="inspector-cluster-list"
                className="cf-input-well w-full h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] text-[var(--gsc-ink-primary)] focus:outline-none"
              />
              <datalist id="inspector-cluster-list">
                {store.clusters.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1">
              <label className="block text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]">
                GSC 的核心理解
              </label>
              <textarea
                rows={3}
                value={assertionDraft}
                onChange={(e) => setAssertionDraft(e.target.value)}
                className="cf-input-well w-full px-2.5 py-2 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] leading-relaxed text-[var(--gsc-ink-primary)] resize-none focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]">
                为什么 GSC 会这样理解（推理依据）
              </label>
              <textarea
                rows={2}
                value={whyDraft}
                onChange={(e) => setWhyDraft(e.target.value)}
                placeholder="说明支撑这条理解的上下文线索…"
                className="cf-input-well w-full px-2.5 py-2 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] leading-relaxed text-[var(--gsc-ink-secondary)] resize-none focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <ActionButton
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setEditing(false)}
              >
                取消
              </ActionButton>
              <ActionButton
                type="submit"
                size="sm"
                variant="cf-primary"
                disabled={!assertionDraft.trim()}
              >
                <Check className="h-3.5 w-3.5" />
                <span>保存修订</span>
              </ActionButton>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-start gap-2">
                {fragment.kind === 'rule' && (
                  <ShieldAlert className="h-4 w-4 text-[var(--cf-orange)] shrink-0 mt-1" />
                )}
                <h2 className="text-[16px] font-bold leading-snug text-[var(--gsc-ink-primary)]">
                  {fragment.title || fragment.assertion.slice(0, 24)}
                </h2>
              </div>
              <p className="text-[13px] leading-relaxed text-[var(--gsc-ink-primary)]">
                {fragment.assertion}
              </p>
            </div>

            {/* Why GSC understands this */}
            <div className="border-t border-[var(--gsc-border)] pt-3.5 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--gsc-ink-muted)]">
                Why GSC understands this
              </div>
              <p className="text-[12.5px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                {fragment.whyUnderstood ||
                  (origin === 'explicit'
                    ? '由你主动写入并经过人工确认，作为后续人机协作的显式基线。'
                    : '由 GSC 结合当前关联 Context 与材料交互轨迹归纳提炼。')}
              </p>
            </div>
          </div>
        )}

        {/* Evidence / Sources */}
        <div className="border-t border-[var(--gsc-border)] pt-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--gsc-ink-muted)]">
              Evidence & Sources ({evidenceItems.length})
            </div>
          </div>

          {evidenceItems.length > 0 ? (
            <div className="space-y-2">
              {evidenceItems.map((item) => (
                <div
                  key={item.id}
                  className="group rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 px-3 py-2.5 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <MaterialFormatLogo item={item} size={20} />
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                          {item.sourceName} · {item.domain}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            item.category === 'object'
                              ? `/knowledge/objects/${item.id}`
                              : `/raw/${item.id}`
                          )
                        }
                        title="跳转原始材料"
                        className="rounded p-1 text-[var(--gsc-ink-muted)] hover:text-[var(--cf-blue)] cursor-pointer"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDetachEvidence(item.id)}
                        title="移除关联"
                        className="rounded p-1 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <Unlink className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-[8px] border border-dashed border-[var(--gsc-border-strong)] px-3 py-2.5 text-[12px] text-[var(--gsc-ink-muted)]">
              暂未挂接底层原始材料，可从下方挑选证据作为实证支撑。
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <select
              value={addingEvidenceId}
              onChange={(e) => {
                setAddingEvidenceId(e.target.value);
                if (e.target.value) handleAttachEvidence(e.target.value);
              }}
              aria-label="关联证据来源"
              className="cf-input-well flex-1 h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[11.5px] text-[var(--gsc-ink-secondary)] focus:outline-none"
            >
              <option value="">+ 关联更多文档 / 对话作为证据…</option>
              {activeItems
                .filter((it) => !evidenceIds.includes(it.id))
                .map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.title}
                  </option>
                ))}
            </select>
          </div>
        </div>

        {/* Semantic Relationships */}
        {(outgoingRelations.length > 0 || incomingRelations.length > 0) && (
          <div className="border-t border-[var(--gsc-border)] pt-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--gsc-ink-muted)]">
              <Link2 className="h-3.5 w-3.5" />
              <span>Relationships</span>
            </div>
            <div className="space-y-1.5">
              {outgoingRelations.map((rel) => {
                const target = fragmentsById.get(rel.targetId);
                if (!target) return null;
                return (
                  <div
                    key={`${fragment.id}->${rel.targetId}`}
                    className="group flex items-center justify-between gap-2 rounded-[7px] border border-[var(--gsc-border)] px-2.5 py-2 hover:bg-[var(--gsc-surface-muted)]/50 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectFragment(target.id)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="text-[10.5px] text-[var(--gsc-ink-muted)]">
                        {getRelationLabel(rel.type)}
                      </div>
                      <div className="flex items-center gap-1 text-[12px] font-medium text-[var(--gsc-ink-primary)] truncate">
                        <ArrowRight className="h-3 w-3 shrink-0 text-[var(--gsc-ink-muted)]" />
                        <span className="truncate">
                          {target.title || target.assertion.slice(0, 22)}
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        gscActions.removePersonalFragmentRelation(fragment.id, target.id)
                      }
                      title="断开此关系"
                      className="opacity-0 group-hover:opacity-100 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] p-1 cursor-pointer transition-opacity"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
              {incomingRelations.map(({ source, rel }) => (
                <button
                  key={`${source.id}->${fragment.id}`}
                  type="button"
                  onClick={() => onSelectFragment(source.id)}
                  className="w-full text-left flex items-center justify-between gap-2 rounded-[7px] border border-[var(--gsc-border)] px-2.5 py-2 hover:bg-[var(--gsc-surface-muted)]/50 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[10.5px] text-[var(--gsc-ink-muted)]">
                      来自 · {getRelationLabel(rel.type)}
                    </div>
                    <div className="text-[12px] font-medium text-[var(--gsc-ink-primary)] truncate">
                      {source.title || source.assertion.slice(0, 22)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Used by Agents */}
        <div className="border-t border-[var(--gsc-border)] pt-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--gsc-ink-muted)]">
              <Bot className="h-3.5 w-3.5" />
              <span>Used by Agents ({agentAccess.length})</span>
            </div>
            <span className="text-[11px] text-[var(--gsc-ink-muted)]">
              {status === 'confirmed' ? '授权生效中' : '仅确认后可读'}
            </span>
          </div>

          <div className="space-y-1.5">
            {AVAILABLE_AGENTS.map((agent) => {
              const enabled = agentAccess.includes(agent.id);
              return (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() =>
                    gscActions.togglePersonalFragmentAgentAccess(fragment.id, agent.id)
                  }
                  className={`w-full flex items-center justify-between gap-2 rounded-[8px] border px-3 py-2 text-left transition-colors cursor-pointer ${
                    enabled
                      ? 'border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)]/60'
                      : 'border-[var(--gsc-border)] opacity-70 hover:opacity-100'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-[var(--gsc-ink-primary)]">
                      {agent.label}
                    </div>
                    <div className="text-[11px] text-[var(--gsc-ink-muted)] truncate">
                      {agent.role}
                    </div>
                  </div>
                  <span
                    className={`h-4 w-4 rounded-[4px] border flex items-center justify-center shrink-0 ${
                      enabled
                        ? 'border-[var(--gsc-emerald)] bg-[var(--gsc-emerald)] text-white'
                        : 'border-[var(--gsc-border-strong)]'
                    }`}
                  >
                    {enabled && <Check className="h-3 w-3" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Model Information & Evolution History */}
        <div className="border-t border-[var(--gsc-border)] pt-4 space-y-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--gsc-ink-muted)]">
            <History className="h-3.5 w-3.5" />
            <span>Model Timeline</span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11.5px]">
            <div className="rounded-[7px] bg-[var(--gsc-surface-muted)]/45 px-2.5 py-2">
              <div className="text-[var(--gsc-ink-muted)]">首次观察</div>
              <div className="mt-0.5 font-mono-tabular text-[var(--gsc-ink-primary)]">
                {fragment.firstObservedAt
                  ? formatRelativeTime(fragment.firstObservedAt)
                  : '初始构建'}
              </div>
            </div>
            <div className="rounded-[7px] bg-[var(--gsc-surface-muted)]/45 px-2.5 py-2">
              <div className="text-[var(--gsc-ink-muted)]">最近验证</div>
              <div className="mt-0.5 font-mono-tabular text-[var(--gsc-ink-primary)]">
                {fragment.updatedAt ? formatRelativeTime(fragment.updatedAt) : '刚刚'}
              </div>
            </div>
          </div>

          {fragment.historyLog && fragment.historyLog.length > 0 && (
            <div className="space-y-2 pt-1 pl-2 border-l border-[var(--gsc-border)]">
              {[...fragment.historyLog].reverse().map((h) => (
                <div key={h.id} className="space-y-0.5 pl-2">
                  <div className="text-[11.5px] text-[var(--gsc-ink-primary)]">
                    {h.event}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                    <Clock className="h-3 w-3" />
                    <span>{formatRelativeTime(h.timestamp)}</span>
                    <span>·</span>
                    <span>{h.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="shrink-0 border-t border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {status !== 'confirmed' ? (
            <ActionButton size="sm" variant="tau" onClick={handleConfirm}>
              <Check className="h-3.5 w-3.5" />
              <span>确认生效</span>
            </ActionButton>
          ) : (
            <ActionButton size="sm" variant="outline" onClick={handleMarkOutdated}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>标为过时</span>
            </ActionButton>
          )}

          <ActionButton size="sm" variant="ghost" onClick={handleStartChatWithNode}>
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>带入对话</span>
          </ActionButton>
        </div>

        <button
          type="button"
          onClick={() => {
            gscActions.deleteCanvasFragment(fragment.id);
            onClose();
            emitTactileToast('已从 Personal Model 移除该节点', 'info');
          }}
          title="永久移除该理解节点"
          className="rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-crimson-soft)] hover:text-[var(--gsc-crimson)] cursor-pointer transition-colors"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </aside>
  );
};
