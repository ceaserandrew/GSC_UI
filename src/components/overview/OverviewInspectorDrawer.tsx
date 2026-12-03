import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Cloud,
  Copy,
  ExternalLink,
  FilePlus2,
  Flame,
  FolderPlus,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type { Cluster, ClusterTemplateId, Item } from '../../types/gsc';
import { formatBytes } from '../../utils/materialPipeline';
import { formatRelativeTime } from '../../utils/time';
import {
  ActionButton,
  emitTactileToast,
  SegmentedControl,
  useInertialScroll,
  useOverlayLifecycle,
} from '../ui/Primitives';
import { ClusterSymbol, TypeIcon } from '../ui/TypeIcon';

export type OverviewInspectorTarget =
  | { kind: 'cluster'; clusterId: string }
  | { kind: 'item'; itemId: string; returnToClusterId?: string }
  | { kind: 'create_project' }
  | null;

interface OverviewInspectorDrawerProps {
  target: OverviewInspectorTarget;
  onChangeTarget: (next: OverviewInspectorTarget) => void;
  onAskTauAboutCluster: (cluster: Cluster) => void;
}

const TEMPLATE_OPTIONS: Array<{ id: ClusterTemplateId; label: string; desc: string }> = [
  { id: 'research', label: '调研与方案沉淀', desc: '自带事实边界、已试方案与决策依据 3 个核心问题' },
  { id: 'takeover', label: '接手既有任务', desc: '梳理现有约束、历史踩坑与近期里程碑' },
  { id: 'handoff', label: '外部 Agent 交接', desc: '锁定输入边界、裁决红线与预期交付物' },
  { id: 'contrast', label: '多视角分歧对照', desc: '拆解共识事实、前置假设与一线实证' },
  { id: 'blank', label: '空白轻量 Cluster', desc: '不预设模板问题，先挂载材料再逐步归纳' },
];

export const OverviewInspectorDrawer: React.FC<OverviewInspectorDrawerProps> = ({
  target,
  onChangeTarget,
  onAskTauAboutCluster,
}) => {
  const store = useGscStore();

  // Cluster inspector local editing state
  const [defDraft, setDefDraft] = useState('');
  const [defSaved, setDefSaved] = useState(false);
  const [editingCqId, setEditingCqId] = useState<string | null>(null);
  const [cqSummaryDraft, setCqSummaryDraft] = useState('');
  const [attachPickerCqId, setAttachPickerCqId] = useState<string | null>(null);

  // Item inspector local state
  const [visualBackdrop, setVisualBackdrop] = useState<'light' | 'dark'>('light');
  const [copiedUri, setCopiedUri] = useState<string | null>(null);

  // Create project local state
  const [newName, setNewName] = useState('');
  const [newDef, setNewDef] = useState('');
  const [newTemplate, setNewTemplate] = useState<ClusterTemplateId>('research');

  const drawerBodyRef = useRef<HTMLDivElement>(null);
  useInertialScroll(drawerBodyRef, { axis: 'y', damping: 5.0 });

  const { mounted, visible } = useOverlayLifecycle(Boolean(target), 320);
  const [cachedTarget, setCachedTarget] =
    useState<OverviewInspectorTarget>(target);

  useEffect(() => {
    if (target) setCachedTarget(target);
  }, [target]);

  const activeTarget = target ?? cachedTarget;
  const drawerContentKey = !activeTarget
    ? 'empty'
    : activeTarget.kind === 'cluster'
    ? `cluster-${activeTarget.clusterId}`
    : activeTarget.kind === 'item'
    ? `item-${activeTarget.itemId}`
    : 'create_project';

  const activeItems = useMemo(
    () => store.items.filter((i) => i.storageMode !== 'ephemeral_pending_purge'),
    [store.items]
  );

  const cluster = useMemo(
    () =>
      activeTarget?.kind === 'cluster'
        ? store.clusters.find((c) => c.id === activeTarget.clusterId)
        : undefined,
    [activeTarget, store.clusters]
  );

  const item = useMemo(
    () =>
      activeTarget?.kind === 'item'
        ? activeItems.find((i) => i.id === activeTarget.itemId)
        : undefined,
    [activeTarget, activeItems]
  );

  useEffect(() => {
    if (cluster) {
      setDefDraft(cluster.definition);
      setDefSaved(false);
      setEditingCqId(null);
      setAttachPickerCqId(null);
    }
  }, [cluster?.id, cluster?.definition]);

  useEffect(() => {
    if (activeTarget?.kind === 'create_project') {
      setNewName('');
      setNewDef('');
      setNewTemplate('research');
    }
  }, [activeTarget]);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onChangeTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, onChangeTarget]);

  if (!mounted || !activeTarget) return null;

  const copyUri = (uri: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(uri);
    }
    setCopiedUri(uri);
    emitTactileToast('云端引用地址已复制到剪贴板', 'success');
    window.setTimeout(() => setCopiedUri(null), 1800);
  };

  const clusterLinkedItems: Item[] = cluster
    ? activeItems.filter((i) => cluster.itemIds.includes(i.id))
    : [];

  const handleSaveDef = () => {
    if (!cluster) return;
    const clean = defDraft.trim();
    if (!clean || clean === cluster.definition) return;
    gscActions.updateClusterDefinition(cluster.id, clean);
    setDefSaved(true);
    emitTactileToast(`已保存「${cluster.name}」口径定义`, 'success');
    window.setTimeout(() => setDefSaved(false), 1800);
  };

  const handleSaveCqSummary = (cqId: string) => {
    if (!cluster) return;
    gscActions.updateQuestionSummary(cluster.id, cqId, cqSummaryDraft);
    setEditingCqId(null);
    emitTactileToast('问题结论摘要已落库更新', 'success');
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim();
    if (!cleanName) return;
    const created = gscActions.createCluster(cleanName, newDef.trim(), {
      templateId: newTemplate,
      withTemplateQuestions: newTemplate !== 'blank',
    });
    emitTactileToast(`已创建 Cluster「${created.name}」`, 'success');
    onChangeTarget({ kind: 'cluster', clusterId: created.id });
  };

  return (
    <div
      className={`fixed inset-0 z-40 flex justify-end bg-black/35 backdrop-blur-[1.5px] transition-opacity duration-[380ms] [transition-timing-function:var(--ease-glide)] ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="工作台右侧详情抽屉"
      onClick={(e) => {
        if (e.target === e.currentTarget) onChangeTarget(null);
      }}
    >
      <aside
        className={`relative flex h-full w-full max-w-[540px] flex-col border-l border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[-14px_0_38px_rgba(15,23,42,0.16)] transition-transform duration-[540ms] [transition-timing-function:var(--ease-glide-lag)] will-change-transform ${
          visible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Drawer Header */}
        <header
          className={`flex items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-5 py-3.5 shrink-0 transition-all duration-[540ms] [transition-timing-function:var(--ease-glide-lag)] ${
            visible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'
          }`}
          style={{ transitionDelay: visible ? '60ms' : '0ms' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {activeTarget.kind === 'item' && activeTarget.returnToClusterId && (
              <button
                type="button"
                onClick={() =>
                  onChangeTarget({ kind: 'cluster', clusterId: activeTarget.returnToClusterId! })
                }
                className="cf-keycap cf-keycap-secondary inline-flex items-center gap-1 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2 py-1 text-[11.5px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="h-3 w-3" strokeWidth={1.7} />
                <span>返回 Cluster</span>
              </button>
            )}

            {activeTarget.kind === 'cluster' && cluster && (
              <>
                <ClusterSymbol symbol={cluster.symbol} size={18} />
                <div className="min-w-0">
                  <h2 className="text-[15px] font-semibold truncate text-[var(--gsc-ink-primary)]">
                    {cluster.name}
                  </h2>
                  <p className="text-[11.5px] text-[var(--gsc-ink-muted)] font-mono-tabular">
                    {clusterLinkedItems.length} 份关联材料 · {cluster.questions.length} 个核心问题
                  </p>
                </div>
              </>
            )}

            {activeTarget.kind === 'item' && item && (
              <>
                <TypeIcon
                  kind={item.kind}
                  size={17}
                  className="text-[var(--cf-orange)] shrink-0"
                />
                <div className="min-w-0">
                  <h2 className="text-[15px] font-semibold truncate text-[var(--gsc-ink-primary)]">
                    {item.title}
                  </h2>
                  <p className="text-[11.5px] text-[var(--gsc-ink-muted)] truncate">
                    {item.storageMode === 'cloud_visual'
                      ? '云端视觉原件'
                      : item.storageMode === 'canonical_doc'
                      ? '标准化文档'
                      : item.category === 'object'
                      ? '结构化结论'
                      : item.isDraft
                      ? '随手记草稿'
                      : '原始材料'}{' '}
                    · {item.axis ?? '信息'} · {formatRelativeTime(item.lastTouchedAt)}
                  </p>
                </div>
              </>
            )}

            {activeTarget.kind === 'create_project' && (
              <>
                <FolderPlus className="h-4 w-4 text-[var(--cf-orange)] shrink-0" strokeWidth={1.7} />
                <h2 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                  新建 Cluster
                </h2>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeTarget.kind === 'cluster' && cluster && (
              <button
                type="button"
                onClick={() => {
                  onChangeTarget(null);
                  navigate(`/clusters/${cluster.id}`);
                }}
                className="cf-keycap cf-keycap-secondary inline-flex items-center gap-1 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 h-7 text-[11.5px] text-[var(--cf-blue)] hover:border-[var(--cf-blue)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>进入完整页</span>
                <ExternalLink className="h-3 w-3" strokeWidth={1.6} />
              </button>
            )}
            {activeTarget.kind === 'item' && item && (
              <button
                type="button"
                onClick={() => {
                  onChangeTarget(null);
                  navigate(item.category === 'raw' ? `/raw/${item.id}` : `/knowledge/objects/${item.id}`);
                }}
                className="cf-keycap cf-keycap-secondary inline-flex items-center gap-1 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 h-7 text-[11.5px] text-[var(--cf-blue)] hover:border-[var(--cf-blue)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>进入完整页</span>
                <ExternalLink className="h-3 w-3" strokeWidth={1.6} />
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeTarget(null)}
              className="rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              aria-label="关闭抽屉"
            >
              <X className="h-4 w-4" strokeWidth={1.7} />
            </button>
          </div>
        </header>

        {/* Drawer Body (with 95ms delayed parallax glide + inertial wheel scroll) */}
        <div
          ref={drawerBodyRef}
          className={`flex-1 overflow-y-auto px-5 py-5 transition-all duration-[560ms] [transition-timing-function:var(--ease-glide-lag)] ${
            visible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-12'
          }`}
          style={{ transitionDelay: visible ? '95ms' : '0ms' }}
        >
          <div key={drawerContentKey} className="gsc-tab-glide space-y-6">
          {/* Mode 1: Cluster Inspector */}
          {activeTarget.kind === 'cluster' && cluster && (
            <>
              {/* 一句话口径定义编辑器 */}
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="drawer-cluster-def"
                    className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]"
                  >
                    Cluster 一句话口径定义
                  </label>
                  {defSaved && (
                    <span className="text-[11.5px] text-[var(--gsc-emerald)]">已保存</span>
                  )}
                </div>
                <textarea
                  id="drawer-cluster-def"
                  rows={3}
                  value={defDraft}
                  onChange={(e) => setDefDraft(e.target.value)}
                  className="w-full rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-3 py-2 text-[13px] text-[var(--gsc-ink-primary)] focus:border-[var(--cf-orange)] focus:outline-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                    修改后将直接同步工作台上下文与 Context Passport
                  </span>
                  <ActionButton
                    size="sm"
                    variant="outline"
                    disabled={!defDraft.trim() || defDraft.trim() === cluster.definition}
                    onClick={handleSaveDef}
                  >
                    <Check className="h-3 w-3" strokeWidth={1.7} />
                    <span>保存口径</span>
                  </ActionButton>
                </div>
              </section>

              {/* 核心问题清单（就地编辑结论 + 挂载实证） */}
              <section className="space-y-3 pt-4 border-t border-[var(--gsc-border)]">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13px] font-semibold text-[var(--gsc-ink-primary)]">
                    核心问题与依据覆盖
                  </h3>
                  <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                    {cluster.questions.filter((q) => q.supportingItemIds.length > 0).length}/
                    {cluster.questions.length} 已回答
                  </span>
                </div>

                {cluster.questions.length === 0 ? (
                  <p className="text-[12.5px] text-[var(--gsc-ink-muted)]">
                    该 Cluster 暂未配置核心问题。
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {cluster.questions.map((cq) => {
                      const hasEvidence = cq.supportingItemIds.length > 0;
                      const isEditing = editingCqId === cq.id;
                      const isPicking = attachPickerCqId === cq.id;
                      const availableToAttach = activeItems.filter(
                        (it) => !cq.supportingItemIds.includes(it.id)
                      );

                      return (
                        <li
                          key={cq.id}
                          className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 p-3 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)] leading-snug">
                              <span className="text-[var(--cf-orange)] mr-1.5">
                                [{cq.axis}]
                              </span>
                              {cq.prompt}
                            </div>
                            <span
                              className={`text-[11px] shrink-0 whitespace-nowrap ${
                                hasEvidence
                                  ? 'text-[var(--gsc-emerald)] font-medium'
                                  : 'text-[var(--gsc-tau)] font-medium'
                              }`}
                            >
                              {hasEvidence
                                ? `${cq.supportingItemIds.length} 份依据`
                                : '缺依据'}
                            </span>
                          </div>

                          {cq.answerSummary && !isEditing && (
                            <p className="text-[12px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                              {cq.answerSummary}
                            </p>
                          )}

                          {isEditing && (
                            <div className="space-y-2 pt-1">
                              <textarea
                                rows={2}
                                value={cqSummaryDraft}
                                onChange={(e) => setCqSummaryDraft(e.target.value)}
                                placeholder="写下该问题的一句话结论摘要…"
                                className="w-full rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-1.5 text-[12px] text-[var(--gsc-ink-primary)] focus:border-[var(--cf-orange)] focus:outline-none"
                              />
                              <div className="flex items-center gap-2">
                                <ActionButton
                                  size="sm"
                                  variant="cf-primary"
                                  onClick={() => handleSaveCqSummary(cq.id)}
                                >
                                  <span>保存结论</span>
                                </ActionButton>
                                <ActionButton
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setEditingCqId(null)}
                                >
                                  <span>取消</span>
                                </ActionButton>
                              </div>
                            </div>
                          )}

                          {/* Supporting evidence items */}
                          {cq.supportingItemIds.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {cq.supportingItemIds.map((eid) => {
                                const ev = activeItems.find((i) => i.id === eid);
                                if (!ev) return null;
                                return (
                                  <span
                                    key={eid}
                                    className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2 py-0.5 text-[11.5px] text-[var(--gsc-ink-secondary)]"
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onChangeTarget({
                                          kind: 'item',
                                          itemId: ev.id,
                                          returnToClusterId: cluster.id,
                                        })
                                      }
                                      className="hover:text-[var(--cf-blue)] truncate max-w-[180px] cursor-pointer"
                                    >
                                      {ev.title}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        gscActions.detachEvidenceFromCQ(
                                          cluster.id,
                                          cq.id,
                                          ev.id
                                        )
                                      }
                                      className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-rose)] cursor-pointer"
                                      aria-label={`移除依据 ${ev.title}`}
                                    >
                                      <X className="h-3 w-3" strokeWidth={1.6} />
                                    </button>
                                  </span>
                                );
                              })}
                            </div>
                          )}

                          {/* Inline attach / edit triggers */}
                          <div className="flex flex-wrap items-center gap-3 pt-1 text-[11.5px]">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCqId(cq.id);
                                setCqSummaryDraft(cq.answerSummary ?? '');
                              }}
                              className="text-[var(--cf-blue)] hover:underline cursor-pointer"
                            >
                              {cq.answerSummary ? '修改结论摘要' : '+ 补写结论摘要'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setAttachPickerCqId(isPicking ? null : cq.id)
                              }
                              className="text-[var(--cf-orange)] hover:underline cursor-pointer"
                            >
                              {isPicking ? '收起材料选择' : '+ 挂载已有资料为依据'}
                            </button>
                          </div>

                          {isPicking && (
                            <div className="pt-1.5 border-t border-[var(--gsc-border)]">
                              {availableToAttach.length === 0 ? (
                                <div className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                                  暂无可追加挂载的资料。
                                </div>
                              ) : (
                                <select
                                  defaultValue=""
                                  onChange={(e) => {
                                    if (!e.target.value) return;
                                    gscActions.attachEvidenceToCQ(
                                      cluster.id,
                                      cq.id,
                                      e.target.value
                                    );
                                    setAttachPickerCqId(null);
                                  }}
                                  className="w-full h-8 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2 text-[12px] text-[var(--gsc-ink-primary)]"
                                >
                                  <option value="">选择一份工作台资料挂载到此问题…</option>
                                  {availableToAttach.slice(0, 20).map((cand) => (
                                    <option key={cand.id} value={cand.id}>
                                      {cand.title}（{cand.domain}）
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* 本项目已挂载资料与云端视觉资产 */}
              <section className="space-y-2.5 pt-4 border-t border-[var(--gsc-border)]">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13px] font-semibold text-[var(--gsc-ink-primary)]">
                    Cluster 内资料与云端视觉资产
                  </h3>
                  <button
                    type="button"
                    onClick={() => gscActions.openAddMaterialModal(cluster.id)}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--cf-orange)] hover:underline cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
                    <span>添加资料</span>
                  </button>
                </div>

                {clusterLinkedItems.length === 0 ? (
                  <p className="text-[12.5px] text-[var(--gsc-ink-muted)]">
                    当前 Cluster 下还没有关联材料，可点击上方「添加资料」上传视觉原件或文档。
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--gsc-border)] rounded-[6px] border border-[var(--gsc-border)]">
                    {clusterLinkedItems.map((it) => (
                      <li
                        key={it.id}
                        className="gsc-row-glide flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-[var(--gsc-surface-muted)]/60"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onChangeTarget({
                              kind: 'item',
                              itemId: it.id,
                              returnToClusterId: cluster.id,
                            })
                          }
                          className="flex items-center gap-2.5 min-w-0 text-left flex-1 cursor-pointer"
                        >
                          {it.cloudAsset?.previewDataUrl ? (
                            <img
                              src={it.cloudAsset.previewDataUrl}
                              alt={it.title}
                              className="h-7 w-7 rounded-[4px] border border-[var(--gsc-border)] object-contain bg-[var(--gsc-surface)] shrink-0"
                            />
                          ) : (
                            <TypeIcon
                              kind={it.kind}
                              size={15}
                              className="text-[var(--gsc-ink-muted)] shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-medium truncate text-[var(--gsc-ink-primary)]">
                              {it.title}
                            </div>
                            <div className="text-[11px] text-[var(--gsc-ink-muted)] truncate">
                              {it.storageMode === 'cloud_visual'
                                ? '云端视觉原件'
                                : it.storageMode === 'canonical_doc'
                                ? '标准化文档'
                                : it.isDraft
                                ? '草稿'
                                : '已确认'}{' '}
                              · {it.axis ?? '信息'}
                            </div>
                          </div>
                        </button>
                        {it.cloudAsset && (
                          <button
                            type="button"
                            onClick={() => copyUri(it.cloudAsset!.uri)}
                            className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2 h-6 text-[11px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {copiedUri === it.cloudAsset.uri ? (
                              <>
                                <Check className="h-3 w-3 text-[var(--gsc-emerald)]" />
                                <span>已复制</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>复制地址</span>
                              </>
                            )}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}

          {/* Mode 2: Item / Cloud Visual / Canonical Doc Inspector */}
          {activeTarget.kind === 'item' && item && (
            <>
              {/* Draft governance banner */}
              {item.isDraft && (
                <div className="rounded-[6px] border border-[var(--cf-orange)]/40 bg-[var(--cf-orange-soft)] p-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] text-[var(--gsc-ink-primary)]">
                    当前条目为随手记草稿，确认后即可正式计入 Cluster 上下文。
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <ActionButton
                      size="sm"
                      variant="cf-primary"
                      onClick={() => {
                        gscActions.confirmDraftItem(item.id);
                        emitTactileToast(`已将「${item.title}」转正入库`, 'success');
                      }}
                    >
                      <Check className="h-3 w-3" strokeWidth={1.7} />
                      <span>转正</span>
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        gscActions.discardDraftItem(item.id);
                        emitTactileToast(`已丢弃草稿「${item.title}」`, 'info');
                        onChangeTarget(
                          activeTarget.returnToClusterId
                            ? { kind: 'cluster', clusterId: activeTarget.returnToClusterId }
                            : null
                        );
                      }}
                    >
                      <Trash2 className="h-3 w-3" strokeWidth={1.6} />
                      <span>丢弃</span>
                    </ActionButton>
                  </div>
                </div>
              )}

              {/* Cloud Visual Asset Stage */}
              {item.cloudAsset && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]">
                      <Cloud className="h-4 w-4 text-[var(--cf-blue)]" strokeWidth={1.7} />
                      <span>云端保留视觉原件</span>
                    </div>
                    <SegmentedControl<'light' | 'dark'>
                      ariaLabel="视觉底图明暗对照"
                      size="xs"
                      value={visualBackdrop}
                      onChange={setVisualBackdrop}
                      options={[
                        { id: 'light', label: '浅底网格' },
                        { id: 'dark', label: '深底对照' },
                      ]}
                    />
                  </div>

                  <div
                    className="flex min-h-[180px] items-center justify-center rounded-[8px] border border-[var(--gsc-border)] p-4"
                    style={
                      visualBackdrop === 'dark'
                        ? {
                            backgroundColor: '#111827',
                            backgroundImage:
                              'radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)',
                            backgroundSize: '16px 16px',
                          }
                        : {
                            backgroundColor: '#f8fafc',
                            backgroundImage:
                              'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
                            backgroundSize: '16px 16px',
                            backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0',
                          }
                    }
                  >
                    {item.cloudAsset.previewDataUrl ? (
                      <img
                        src={item.cloudAsset.previewDataUrl}
                        alt={item.title}
                        className="max-h-[220px] max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                        云端视觉占位图
                      </span>
                    )}
                  </div>

                  <div className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                        云端稳定引用地址
                      </span>
                      <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                        {item.cloudAsset.width && item.cloudAsset.height
                          ? `${item.cloudAsset.width}×${item.cloudAsset.height}px · `
                          : ''}
                        {formatBytes(item.cloudAsset.fileSizeBytes)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <code className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-primary)] truncate">
                        {item.cloudAsset.uri}
                      </code>
                      <ActionButton
                        size="sm"
                        variant="outline"
                        onClick={() => copyUri(item.cloudAsset!.uri)}
                      >
                        {copiedUri === item.cloudAsset.uri ? (
                          <>
                            <Check className="h-3 w-3 text-[var(--gsc-emerald)]" />
                            <span>已复制</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>复制地址</span>
                          </>
                        )}
                      </ActionButton>
                    </div>
                  </div>
                </section>
              )}

              {/* Canonical Pipeline Document Provenance */}
              {item.pipelineMeta && (
                <div className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-3 flex items-start gap-2.5 text-[12px]">
                  <Flame
                    className="h-4 w-4 text-[var(--cf-orange)] shrink-0 mt-0.5"
                    strokeWidth={1.7}
                  />
                  <div className="space-y-0.5">
                    <div className="font-medium text-[var(--gsc-ink-primary)]">
                      已通过「{item.pipelineMeta.pipelineName}」流水线标准化
                    </div>
                    <div className="text-[var(--gsc-ink-muted)]">
                      原始文件「{item.pipelineMeta.originalFileName}」（
                      {formatBytes(item.pipelineMeta.originalSizeBytes)}
                      ）已在您确认定稿后清理销毁。
                    </div>
                  </div>
                </div>
              )}

              {/* Summary & Main Content */}
              <section className="space-y-2">
                <h3 className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]">
                  核心摘要
                </h3>
                <p className="text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                  {item.summary}
                </p>
              </section>

              {item.fields && Object.keys(item.fields).length > 0 && (
                <section className="space-y-2 pt-3 border-t border-[var(--gsc-border)]">
                  <h3 className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]">
                    结构化字段口径
                  </h3>
                  <dl className="divide-y divide-[var(--gsc-border)] rounded-[6px] border border-[var(--gsc-border)]">
                    {Object.entries(item.fields).map(([k, v]) => (
                      <div
                        key={k}
                        className="grid grid-cols-[120px_1fr] gap-3 px-3 py-2 text-[12px]"
                      >
                        <dt className="text-[var(--gsc-ink-muted)] truncate">{k}</dt>
                        <dd className="text-[var(--gsc-ink-primary)]">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              <section className="space-y-2 pt-3 border-t border-[var(--gsc-border)]">
                <h3 className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]">
                  完整内容正文
                </h3>
                <div className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/55 p-3.5 text-[12.5px] text-[var(--gsc-ink-secondary)] whitespace-pre-wrap leading-relaxed max-h-[320px] overflow-y-auto">
                  {item.content}
                </div>
              </section>

              {/* Cluster connections */}
              <section className="space-y-2 pt-3 border-t border-[var(--gsc-border)]">
                <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                  所属 Cluster · 标签：{item.tags.join(' · ') || '暂无标签'}
                </div>
                <div className="flex flex-wrap gap-2">
                  {item.clusterIds.map((cid) => {
                    const cl = store.clusters.find((c) => c.id === cid);
                    if (!cl) return null;
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => onChangeTarget({ kind: 'cluster', clusterId: cid })}
                        className="inline-flex items-center gap-1.5 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 py-1 text-[12px] text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)] cursor-pointer"
                      >
                        <ClusterSymbol symbol={cl.symbol} size={13} />
                        <span>{cl.name}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {/* Mode 3: Quick Create Project in Drawer */}
          {activeTarget.kind === 'create_project' && (
            <form onSubmit={handleCreateProject} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="new-proj-name"
                  className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]"
                >
                  Cluster 名称
                </label>
                <input
                  id="new-proj-name"
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="例如：Q1 门店体验优化、品牌视觉统一…"
                  className="w-full h-9 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-3 text-[13px] text-[var(--gsc-ink-primary)] focus:border-[var(--cf-orange)] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-proj-def"
                  className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]"
                >
                  一句话核心定义
                </label>
                <textarea
                  id="new-proj-def"
                  rows={3}
                  value={newDef}
                  onChange={(e) => setNewDef(e.target.value)}
                  placeholder="概括本 Cluster 要解决的问题、核心约束与交付目标…"
                  className="w-full rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-3 py-2 text-[13px] text-[var(--gsc-ink-primary)] focus:border-[var(--cf-orange)] focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <div className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]">
                  选择初始结构模板
                </div>
                <div className="space-y-1.5">
                  {TEMPLATE_OPTIONS.map((tpl) => (
                    <label
                      key={tpl.id}
                      className={`flex items-start gap-2.5 rounded-[6px] border p-2.5 cursor-pointer transition-colors duration-75 ${
                        newTemplate === tpl.id
                          ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)]'
                          : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 hover:border-[var(--gsc-border-strong)]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="drawer-project-tpl"
                        checked={newTemplate === tpl.id}
                        onChange={() => setNewTemplate(tpl.id)}
                        className="mt-1 accent-[var(--cf-orange)]"
                      />
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                          {tpl.label}
                        </div>
                        <div className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                          {tpl.desc}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <ActionButton
                  type="button"
                  variant="ghost"
                  onClick={() => onChangeTarget(null)}
                >
                  <span>取消</span>
                </ActionButton>
                <ActionButton
                  type="submit"
                  variant="cf-primary"
                  disabled={!newName.trim()}
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
                  <span>创建并在抽屉打开</span>
                </ActionButton>
              </div>
            </form>
          )}
          </div>
        </div>

        {/* Drawer Footer Actions (Project mode) */}
        {activeTarget.kind === 'cluster' && cluster && (
          <footer className="border-t border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/50 px-5 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <ActionButton
              size="sm"
              variant="outline"
              onClick={() => gscActions.openAddMaterialModal(cluster.id)}
            >
              <FilePlus2 className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={1.7} />
              <span>传资料到此 Cluster</span>
            </ActionButton>
            <ActionButton
              size="sm"
              variant="cf-primary"
              onClick={() => {
                onAskTauAboutCluster(cluster);
                onChangeTarget(null);
              }}
            >
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.7} />
              <span>就地问 {store.settings.companionName || 'Tau'}</span>
            </ActionButton>
          </footer>
        )}
      </aside>
    </div>
  );
};
