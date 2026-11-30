import React, { useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import { ActionButton, EmptyState, PendingMarker } from '../components/ui/Primitives';
import { TypeIcon, getKindLabel } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { StructuredItemKind } from '../types/gsc';
import { formatRelativeTime } from '../utils/time';

interface ObjectsPageProps {
  selectedId?: string;
}

const GROUPS: Array<{ kind: StructuredItemKind; label: string }> = [
  { kind: 'concept', label: '概念' },
  { kind: 'decision', label: '决策' },
  { kind: 'hypothesis', label: '假设' },
  { kind: 'cq', label: '能力问题' },
];

export const ObjectsPage: React.FC<ObjectsPageProps> = ({ selectedId }) => {
  const store = useGscStore();
  const [groupFilter, setGroupFilter] = useState<'all' | StructuredItemKind>('all');

  const objectItems = useMemo(
    () =>
      store.items
        .filter((i) => i.category === 'object')
        .sort((a, b) => b.lastTouchedAt.localeCompare(a.lastTouchedAt)),
    [store.items]
  );

  const filtered = useMemo(
    () =>
      groupFilter === 'all'
        ? objectItems
        : objectItems.filter((i) => i.kind === groupFilter),
    [objectItems, groupFilter]
  );

  const activeObj =
    filtered.find((i) => i.id === selectedId) ??
    objectItems.find((i) => i.id === selectedId) ??
    filtered[0];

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

  if (objectItems.length === 0) {
    return (
      <div className="gsc-page-enter max-w-[960px]">
        <h1 className="text-[28px] font-semibold tracking-tight mb-6">结构化对象</h1>
        <EmptyState
          description="尚未提炼概念、决策、假设或能力问题对象。"
          actionLabel="发起对话提炼对象"
          onAction={() => navigate('/chat')}
        />
      </div>
    );
  }

  return (
    <div className="gsc-page-enter grid grid-cols-1 lg:grid-cols-[200px_1fr_420px] gap-6 min-h-[calc(100vh-112px)]">
      {/* 左栏：类型分组 */}
      <aside className="space-y-6">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">结构化对象</h1>
          <p className="mt-1 text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
            共 {objectItems.length} 个对象
          </p>
        </div>

        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setGroupFilter('all')}
            className={`flex w-full items-center justify-between px-2.5 h-8 rounded-[8px] text-[13px] cursor-pointer ${
              groupFilter === 'all'
                ? 'bg-[var(--gsc-surface)] font-medium text-[var(--gsc-ink-primary)]'
                : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/60'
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
                onClick={() => setGroupFilter(g.kind)}
                className={`flex w-full items-center justify-between px-2.5 h-8 rounded-[8px] text-[13px] cursor-pointer ${
                  groupFilter === g.kind
                    ? 'bg-[var(--gsc-surface)] font-medium text-[var(--gsc-ink-primary)]'
                    : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/60'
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
      </aside>

      {/* 中栏：分组列表 */}
      <section className="space-y-6 min-w-0">
        {GROUPS.filter((g) => groupFilter === 'all' || groupFilter === g.kind).map((g) => {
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
                        onClick={() => navigate(`/objects/${obj.id}`)}
                        className={`flex w-full min-h-[44px] items-center justify-between gap-3 px-3 py-2 text-left rounded-[8px] transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[var(--gsc-surface)]'
                            : 'hover:bg-[var(--gsc-surface)]/60'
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
                              {obj.domain} · {formatRelativeTime(obj.lastTouchedAt)}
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
        })}
      </section>

      {/* 右栏：对象详情六段（字段、关系、来源、事件时间线、提案、所属项目） */}
      <aside className="rounded-[12px] bg-[var(--gsc-surface)] p-5 h-fit sticky top-20">
        {activeObj ? (
          <div className="space-y-5">
            <div>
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
              <h2 className="mt-1.5 text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
                {activeObj.title}
              </h2>
              <p className="mt-2 text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                {activeObj.summary}
              </p>
            </div>

            {/* 1. 字段 */}
            <div className="pt-4 border-t border-[var(--gsc-border)] space-y-2">
              <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">1 · 字段</div>
              <dl className="space-y-1.5 text-[13px]">
                {Object.entries(activeObj.fields ?? {}).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4">
                    <dt className="text-[var(--gsc-ink-muted)] shrink-0">{k}</dt>
                    <dd className="text-right text-[var(--gsc-ink-primary)]">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* 2. 关系 */}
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
                          onClick={() =>
                            navigate(
                              target?.category === 'raw'
                                ? `/raw/${rel.targetId}`
                                : `/objects/${rel.targetId}`
                            )
                          }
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

            {/* 3. 来源 */}
            <div className="pt-4 border-t border-[var(--gsc-border)] space-y-1">
              <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">3 · 来源</div>
              <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
                {activeObj.sourceName} · {formatRelativeTime(activeObj.createdAt)}
              </p>
            </div>

            {/* 4. 事件时间线 */}
            <div className="pt-4 border-t border-[var(--gsc-border)] space-y-2">
              <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                4 · 事件时间线
              </div>
              <ul className="space-y-1.5 text-[12px]">
                {relatedEvents.slice(0, 3).map((evt) => (
                  <li key={evt.id} className="flex justify-between gap-2 text-[var(--gsc-ink-secondary)]">
                    <span className="truncate">{evt.narrative}</span>
                    <span className="shrink-0 text-[var(--gsc-ink-muted)] tabular-nums">
                      {formatRelativeTime(evt.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 5. 提案（字段级建议，支持就地裁决） */}
            <div className="pt-4 border-t border-[var(--gsc-border)] space-y-2">
              <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                5 · 字段级提案
              </div>
              {relatedProposals.length > 0 ? (
                <div className="space-y-2">
                  {relatedProposals.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-[8px] bg-[var(--gsc-canvas)] p-3 space-y-2 border border-[var(--gsc-border)]"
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
                          variant="secondary"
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

            {/* 6. 所属项目 */}
            <div className="pt-4 border-t border-[var(--gsc-border)] space-y-2">
              <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                6 · 所属项目
              </div>
              <div className="flex flex-wrap gap-2">
                {activeObj.clusterIds.map((cid) => {
                  const cl = store.clusters.find((c) => c.id === cid);
                  if (!cl) return null;
                  return (
                    <ActionButton
                      key={cid}
                      size="sm"
                      variant="secondary"
                      onClick={() => navigate(`/clusters/${cid}`)}
                    >
                      {cl.name}
                    </ActionButton>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
};
