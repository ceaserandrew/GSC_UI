import React, { useMemo, useState } from 'react';
import { Check, Edit3, MessageSquarePlus, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { ActionButton, EmptyState, PendingMarker } from '../components/ui/Primitives';
import { TypeIcon, getKindLabel } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { AxisType, StructuredItemKind } from '../types/gsc';
import { formatRelativeTime } from '../utils/time';

interface ObjectsPageProps {
  selectedId?: string;
  embedded?: boolean;
  onSelectObject?: (id: string) => void;
}

const GROUPS: Array<{ kind: StructuredItemKind; label: string }> = [
  { kind: 'concept', label: '概念' },
  { kind: 'decision', label: '决策' },
  { kind: 'hypothesis', label: '假设' },
  { kind: 'cq', label: '能力问题' },
];

const AXES: Array<'all' | AxisType> = ['all', '信息', '轨迹', '方向', '立场'];

export const ObjectsPage: React.FC<ObjectsPageProps> = ({
  selectedId,
  embedded = false,
  onSelectObject,
}) => {
  const store = useGscStore();
  const [groupFilter, setGroupFilter] = useState<'all' | StructuredItemKind>('all');
  const [axisFilter, setAxisFilter] = useState<'all' | AxisType>('all');
  const [onlyPending, setOnlyPending] = useState(false);
  const [search, setSearch] = useState('');

  // 字段内联编辑状态
  const [editingFields, setEditingFields] = useState(false);
  const [draftFields, setDraftFields] = useState<Array<{ key: string; value: string }>>([]);
  const [newFieldKey, setNewFieldKey] = useState('');
  const [newFieldVal, setNewFieldVal] = useState('');

  const objectItems = useMemo(
    () =>
      store.items
        .filter((i) => i.category === 'object')
        .sort((a, b) => b.lastTouchedAt.localeCompare(a.lastTouchedAt)),
    [store.items]
  );

  const pendingTargetIds = useMemo(() => {
    const set = new Set<string>();
    store.proposals.forEach((p) => {
      if (p.status === 'pending' && p.targetItemId) {
        set.add(p.targetItemId);
      }
    });
    return set;
  }, [store.proposals]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return objectItems.filter((item) => {
      if (groupFilter !== 'all' && item.kind !== groupFilter) return false;
      if (axisFilter !== 'all' && item.axis !== axisFilter) return false;
      if (onlyPending && !pendingTargetIds.has(item.id)) return false;
      if (q) {
        const fieldsText = Object.entries(item.fields ?? {})
          .map(([k, v]) => `${k} ${v}`)
          .join(' ');
        const hay = `${item.title} ${item.summary} ${item.domain} ${fieldsText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [objectItems, groupFilter, axisFilter, onlyPending, pendingTargetIds, search]);

  const activeObj =
    filtered.find((i) => i.id === selectedId) ??
    filtered[0] ??
    (groupFilter === 'all' && axisFilter === 'all' && !onlyPending && !search.trim()
      ? objectItems.find((i) => i.id === selectedId)
      : undefined);

  const relatedProposals = useMemo(
    () =>
      activeObj
        ? store.proposals.filter(
            (p) => p.targetItemId === activeObj.id && p.status === 'pending'
          )
        : [],
    [store.proposals, activeObj]
  );

  const relatedEvents = useMemo(
    () =>
      activeObj
        ? store.events.filter(
            (e) =>
              e.itemId === activeObj.id ||
              activeObj.clusterIds.includes(e.clusterId ?? '')
          )
        : [],
    [store.events, activeObj]
  );

  const startEditFields = () => {
    if (!activeObj) return;
    const entries = Object.entries(activeObj.fields ?? {}).map(([key, value]) => ({
      key,
      value,
    }));
    setDraftFields(entries);
    setNewFieldKey('');
    setNewFieldVal('');
    setEditingFields(true);
  };

  const handleSaveFields = () => {
    if (!activeObj) return;
    const next: Record<string, string> = {};
    draftFields.forEach((row) => {
      const k = row.key.trim();
      const v = row.value.trim();
      if (k && v) {
        next[k] = v;
      }
    });
    if (newFieldKey.trim() && newFieldVal.trim()) {
      next[newFieldKey.trim()] = newFieldVal.trim();
    }
    gscActions.updateObjectFields(activeObj.id, next);
    setEditingFields(false);
    setNewFieldKey('');
    setNewFieldVal('');
  };

  const handleCiteInChat = () => {
    if (!activeObj) return;
    const chatId = gscActions.startChatFromPrompt(
      `请核查并补充结构化对象「${activeObj.title}」的字段属性与关联依据`,
      activeObj.clusterIds[0],
      [
        {
          id: activeObj.id,
          kind: 'object',
          itemKind: activeObj.kind,
          label: activeObj.title,
          subLabel: `${getKindLabel(activeObj.kind)}${activeObj.axis ? ` · ${activeObj.axis}轴` : ''}`,
          clusterId: activeObj.clusterIds[0],
        },
      ]
    );
    navigate(`/chat/${chatId}`);
  };

  if (objectItems.length === 0) {
    return (
      <div className={embedded ? 'max-w-[960px]' : 'gsc-page-enter max-w-[960px]'}>
        {!embedded && (
          <h1 className="text-[28px] font-semibold tracking-tight mb-6">结构化对象</h1>
        )}
        <EmptyState
          description="尚未提炼概念、决策、假设或能力问题对象。"
          actionLabel="发起对话提炼对象"
          onAction={() => navigate('/chat')}
        />
      </div>
    );
  }

  return (
    <div
      className={`${
        embedded ? '' : 'gsc-page-enter '
      }grid grid-cols-1 lg:grid-cols-[220px_1fr_420px] gap-6 min-h-[calc(100vh-168px)]`}
    >
      <aside className="space-y-5">
        <div>
          {!embedded && (
            <h1 className="text-[28px] font-semibold tracking-tight">结构化对象</h1>
          )}
          <p className={`${embedded ? '' : 'mt-1 '}text-[12px] text-[var(--gsc-ink-muted)] tabular-nums`}>
            共 {objectItems.length} 个对象 · 命中 {filtered.length} 个
          </p>
        </div>

        {/* 检索框 */}
        <div className="relative">
          <Search
            className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] absolute left-2.5 top-2.5 pointer-events-none"
            strokeWidth={1.5}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索对象标题或字段…"
            className="cf-input-well w-full h-8 pl-8 pr-7 rounded-[6px] bg-[var(--gsc-surface)] border border-[var(--gsc-border)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-2 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              aria-label="清空对象检索"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          )}
        </div>

        {/* 类型筛选 */}
        <div className="space-y-1">
          <div className="px-2.5 text-[11px] font-medium text-[var(--gsc-ink-muted)]">对象类型</div>
          <button
            type="button"
            onClick={() => {
              setGroupFilter('all');
              setEditingFields(false);
            }}
            className={`flex w-full items-center justify-between px-2.5 h-8 rounded-[6px] border text-[13px] transition-all duration-75 cursor-pointer ${
              groupFilter === 'all'
                ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/70'
            }`}
          >
            <span>全部对象</span>
            <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
              {objectItems.length}
            </span>
          </button>
          {GROUPS.map((g) => {
            const count = objectItems.filter((i) => i.kind === g.kind).length;
            return (
              <button
                key={g.kind}
                type="button"
                onClick={() => {
                  setGroupFilter(g.kind);
                  setEditingFields(false);
                }}
                className={`flex w-full items-center justify-between px-2.5 h-8 rounded-[6px] border text-[13px] transition-all duration-75 cursor-pointer ${
                  groupFilter === g.kind
                    ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                    : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/70'
                }`}
              >
                <span className="flex items-center gap-2">
                  <TypeIcon kind={g.kind} size={14} />
                  <span>{g.label}</span>
                </span>
                <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* 四轴维度筛选 */}
        <div className="space-y-1.5 pt-2 border-t border-[var(--gsc-border)]">
          <div className="px-2.5 text-[11px] font-medium text-[var(--gsc-ink-muted)]">四轴维度</div>
          <div className="flex flex-wrap gap-1 px-1">
            {AXES.map((ax) => (
              <button
                key={ax}
                type="button"
                onClick={() => setAxisFilter(ax)}
                className={`px-2.5 h-7 rounded-[6px] border text-[12px] cursor-pointer transition-all duration-75 ${
                  axisFilter === ax
                    ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                    : 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] shadow-[var(--shadow-btn-secondary)] hover:text-[var(--gsc-ink-primary)]'
                }`}
              >
                {ax === 'all' ? '全部' : ax}
              </button>
            ))}
          </div>
        </div>

        {/* 仅看待裁决筛选 */}
        <label className="flex items-center gap-2 px-2.5 pt-2 border-t border-[var(--gsc-border)] text-[12px] text-[var(--gsc-ink-secondary)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlyPending}
            onChange={(e) => setOnlyPending(e.target.checked)}
            className="h-3.5 w-3.5 accent-[var(--cf-orange)] cursor-pointer"
          />
          <span>仅看含待裁决建议</span>
        </label>
      </aside>

      <section className="space-y-6 min-w-0">
        {store.lastVerdict && (
          <div className="cf-card flex items-center justify-between gap-3 px-4 py-2.5 text-[12px]">
            <span className="text-[var(--gsc-ink-secondary)]">
              已{store.lastVerdict.decision === 'accepted' ? '采用' : '跳过'}「
              {store.lastVerdict.proposalTitle}」
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => gscActions.undoLastVerdict()}
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                <span>撤回此次裁决</span>
              </ActionButton>
              <button
                type="button"
                onClick={() => gscActions.dismissLastVerdict()}
                className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                aria-label="关闭撤回提示"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        )}

        {filtered.length === 0 ? (
          <EmptyState
            description="当前筛选条件下没有匹配的结构化对象。"
            actionLabel="重置筛选条件"
            onAction={() => {
              setSearch('');
              setGroupFilter('all');
              setAxisFilter('all');
              setOnlyPending(false);
            }}
          />
        ) : (
          GROUPS.filter((g) => groupFilter === 'all' || groupFilter === g.kind).map((g) => {
            const groupRows = filtered.filter((i) => i.kind === g.kind);
            if (groupRows.length === 0) return null;
            return (
              <div key={g.kind} className="space-y-2">
                <h2 className="text-[13px] font-medium text-[var(--gsc-ink-muted)] px-3">
                  {g.label}
                </h2>
                <ul className="divide-y divide-[var(--gsc-border)]">
                  {groupRows.map((obj) => {
                    const isSelected = activeObj?.id === obj.id;
                    const objPending = store.proposals.filter(
                      (p) => p.targetItemId === obj.id && p.status === 'pending'
                    ).length;
                    return (
                      <li key={obj.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFields(false);
                            if (onSelectObject) {
                              onSelectObject(obj.id);
                            } else {
                              navigate(`/knowledge/objects/${obj.id}`);
                            }
                          }}
                          className={`flex w-full min-h-[44px] items-center justify-between gap-3 px-3 py-2 text-left rounded-[8px] border transition-all duration-75 cursor-pointer ${
                            isSelected
                              ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] shadow-[var(--shadow-card)]'
                              : 'border-transparent hover:bg-[var(--gsc-surface)]/75'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <TypeIcon
                              kind={obj.kind}
                              className="text-[var(--gsc-ink-muted)]"
                            />
                            <div className="min-w-0">
                              <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)] truncate">
                                {obj.title}
                              </div>
                              <div className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
                                {obj.domain}
                                {obj.axis ? ` · ${obj.axis}轴` : ''} ·{' '}
                                {formatRelativeTime(obj.lastTouchedAt)}
                              </div>
                            </div>
                          </div>
                          {objPending > 0 && <PendingMarker label={`${objPending} 条建议`} />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })
        )}
      </section>

      <aside className="cf-card p-5 h-fit lg:sticky lg:top-6">
        {activeObj ? (
          <div className="space-y-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                  <TypeIcon kind={activeObj.kind} size={14} />
                  <span>{getKindLabel(activeObj.kind)}</span>
                  {activeObj.axis && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{activeObj.axis}轴</span>
                    </>
                  )}
                </div>
                <ActionButton size="sm" variant="outline" onClick={handleCiteInChat}>
                  <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>在对话中引用</span>
                </ActionButton>
              </div>
              <h2 className="mt-2 text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
                {activeObj.title}
              </h2>
              <p className="mt-2 text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                {activeObj.summary}
              </p>

              {activeObj.storageMode === 'canonical_doc' && activeObj.pipelineMeta && (
                <div className="mt-3 space-y-2">
                  <div className="text-[11.5px] text-[var(--cf-orange)] font-medium">
                    已由「{activeObj.pipelineMeta.pipelineName}」统一口径 · 原件「
                    {activeObj.pipelineMeta.originalFileName}」已销毁
                  </div>
                  <div className="cf-panel p-3 text-[12.5px] leading-relaxed text-[var(--gsc-ink-secondary)] whitespace-pre-line">
                    {activeObj.content}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[var(--gsc-border)] space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">1 · 字段</div>
                {editingFields ? (
                  <div className="flex items-center gap-1.5">
                    <ActionButton size="sm" variant="cf-primary" onClick={handleSaveFields}>
                      保存字段
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingFields(false)}
                    >
                      放弃
                    </ActionButton>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={startEditFields}
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  >
                    <Edit3 className="h-3 w-3" strokeWidth={1.5} />
                    <span>编辑字段</span>
                  </button>
                )}
              </div>

              {editingFields ? (
                <div className="space-y-2">
                  {draftFields.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={row.key}
                        onChange={(e) =>
                          setDraftFields((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                          )
                        }
                        placeholder="字段名"
                        className="cf-input-well w-[105px] h-8 px-2 rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                      />
                      <input
                        type="text"
                        value={row.value}
                        onChange={(e) =>
                          setDraftFields((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                          )
                        }
                        placeholder="字段值"
                        className="cf-input-well flex-1 min-w-0 h-8 px-2 rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraftFields((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                        aria-label="删除字段"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                  ))}
                  <div className="flex items-center gap-1.5 pt-1 border-t border-[var(--gsc-border)]">
                    <input
                      type="text"
                      value={newFieldKey}
                      onChange={(e) => setNewFieldKey(e.target.value)}
                      placeholder="新字段名"
                      className="cf-input-well w-[105px] h-8 px-2 rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                    <input
                      type="text"
                      value={newFieldVal}
                      onChange={(e) => setNewFieldVal(e.target.value)}
                      placeholder="输入字段值…"
                      className="cf-input-well flex-1 min-w-0 h-8 px-2 rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                    <button
                      type="button"
                      disabled={!newFieldKey.trim() || !newFieldVal.trim()}
                      onClick={() => {
                        setDraftFields((prev) => [
                          ...prev,
                          { key: newFieldKey.trim(), value: newFieldVal.trim() },
                        ]);
                        setNewFieldKey('');
                        setNewFieldVal('');
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)] disabled:opacity-40 cursor-pointer"
                      aria-label="追加字段"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              ) : Object.keys(activeObj.fields ?? {}).length > 0 ? (
                <dl className="space-y-1.5 text-[13px]">
                  {Object.entries(activeObj.fields ?? {}).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4">
                      <dt className="text-[var(--gsc-ink-muted)] shrink-0">{k}</dt>
                      <dd className="text-right text-[var(--gsc-ink-primary)]">{v}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                  尚未补充结构化字段，可点击右上角“编辑字段”添加。
                </p>
              )}
            </div>

            <div className="pt-4 border-t border-[var(--gsc-border)] space-y-2">
              <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">2 · 关系</div>
              {activeObj.relations && activeObj.relations.length > 0 ? (
                <ul className="space-y-1.5">
                  {activeObj.relations.map((rel, idx) => {
                    const target = store.items.find((i) => i.id === rel.targetId);
                    return (
                      <li key={idx} className="flex items-center justify-between text-[13px]">
                        <span className="text-[var(--gsc-ink-muted)]">{rel.label}</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (target?.category === 'raw') {
                              navigate(`/raw/${rel.targetId}`);
                            } else if (onSelectObject) {
                              onSelectObject(rel.targetId);
                            } else {
                              navigate(`/knowledge/objects/${rel.targetId}`);
                            }
                          }}
                          className="text-[var(--gsc-ink-primary)] hover:underline truncate max-w-[240px] cursor-pointer"
                        >
                          {target?.title ?? rel.targetId}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-[12px] text-[var(--gsc-ink-muted)]">尚未建立关联材料。</p>
              )}
            </div>

            <div className="pt-4 border-t border-[var(--gsc-border)] space-y-1">
              <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">3 · 来源</div>
              <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
                {activeObj.sourceName} · {formatRelativeTime(activeObj.createdAt)}
              </p>
            </div>

            <div className="pt-4 border-t border-[var(--gsc-border)] space-y-2">
              <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                4 · 事件时间线
              </div>
              {relatedEvents.length > 0 ? (
                <ul className="space-y-1.5 text-[12px]">
                  {relatedEvents.slice(0, 3).map((evt) => (
                    <li
                      key={evt.id}
                      className="flex justify-between gap-2 text-[var(--gsc-ink-secondary)]"
                    >
                      <span className="truncate">{evt.narrative}</span>
                      <span className="shrink-0 text-[var(--gsc-ink-muted)] tabular-nums">
                        {formatRelativeTime(evt.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[12px] text-[var(--gsc-ink-muted)]">尚无关联事件记录。</p>
              )}
            </div>

            <div className="pt-4 border-t border-[var(--gsc-border)] space-y-2">
              <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                5 · 字段级提案
              </div>
              {relatedProposals.length > 0 ? (
                <div className="space-y-2">
                  {relatedProposals.map((p) => (
                    <div
                      key={p.id}
                      className="cf-panel p-3 space-y-2 border-[var(--gsc-tau)]/45"
                    >
                      <div className="flex items-center justify-between">
                        <PendingMarker label={`${p.typeLabel}建议`} />
                        {p.fieldKey && (
                          <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                            字段：{p.fieldKey}
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] font-medium text-[var(--gsc-ink-primary)]">
                        {p.title}
                      </p>
                      <p className="text-[12px] text-[var(--gsc-ink-muted)]">{p.reason}</p>
                      <div className="flex items-center gap-2 pt-1">
                        <ActionButton
                          size="sm"
                          variant="tau"
                          onClick={() => gscActions.adjudicateProposal(p.id, 'accepted')}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>采用</span>
                        </ActionButton>
                        <ActionButton
                          size="sm"
                          variant="outline"
                          onClick={() => gscActions.adjudicateProposal(p.id, 'rejected')}
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>不用</span>
                        </ActionButton>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                  当前对象没有待裁决的字段建议。
                </p>
              )}
            </div>

            <div className="pt-4 border-t border-[var(--gsc-border)] space-y-2">
              <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                6 · 所属 Cluster
              </div>
              {activeObj.clusterIds.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {activeObj.clusterIds.map((cid) => {
                    const cl = store.clusters.find((c) => c.id === cid);
                    if (!cl) return null;
                    return (
                      <ActionButton
                        key={cid}
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/clusters/${cid}`)}
                      >
                        {cl.name}
                      </ActionButton>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[12px] text-[var(--gsc-ink-muted)]">尚未归入任何 Cluster。</p>
              )}
            </div>
          </div>
        ) : (
          <div className="text-[13px] text-[var(--gsc-ink-muted)] py-6 text-center">
            选择左侧任一对象以查看其字段、关系与提案。
          </div>
        )}
      </aside>
    </div>
  );
};
