import React, { useMemo, useState } from 'react';
import { MessageSquarePlus, Search, X } from 'lucide-react';
import { ActionButton, EmptyState } from '../components/ui/Primitives';
import { TypeIcon, getKindLabel } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { AxisType, ChatMentionRef } from '../types/gsc';
import { formatRelativeTime } from '../utils/time';

interface ContextsPageProps {
  initialQuery?: string;
  embedded?: boolean;
}

function renderHighlighted(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-[var(--cf-orange-soft)] text-[var(--gsc-ink-primary)] rounded-[2px] px-0.5">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export const ContextsPage: React.FC<ContextsPageProps> = ({
  initialQuery = '',
  embedded = false,
}) => {
  const store = useGscStore();
  const [queryText, setQueryText] = useState(initialQuery);
  const [axisFilter, setAxisFilter] = useState<'all' | AxisType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'raw' | 'object'>('all');
  const [clusterFilter, setClusterFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);

  const matched = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return store.items.filter((item) => {
      if (item.storageMode === 'ephemeral_pending_purge') return false;
      if (axisFilter !== 'all' && item.axis !== axisFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (clusterFilter !== 'all' && !item.clusterIds.includes(clusterFilter)) return false;
      if (q) {
        const hay = `${item.title} ${item.summary} ${item.content} ${item.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [store.items, queryText, axisFilter, categoryFilter, clusterFilter]);

  const activeItem = matched.find((i) => i.id === selectedId) ?? matched[0];

  const handleResetFilters = () => {
    setQueryText('');
    setAxisFilter('all');
    setCategoryFilter('all');
    setClusterFilter('all');
  };

  const handleStartChatFromResults = () => {
    if (matched.length === 0) return;
    const topItems = matched.slice(0, 5);
    const mentions: ChatMentionRef[] = topItems.map((item) => ({
      id: item.id,
      kind: item.category === 'raw' ? 'raw' : 'object',
      itemKind: item.kind,
      label: item.title,
      subLabel: `${getKindLabel(item.kind)}${item.axis ? ` · ${item.axis}轴` : ''}`,
      clusterId: item.clusterIds[0],
    }));
    const chatId = gscActions.startChatFromPrompt(
      queryText.trim()
        ? `围绕“${queryText.trim()}”检索出的 ${topItems.length} 条上下文，梳理核心结论与分歧点`
        : `围绕当前筛选出的 ${topItems.length} 条上下文材料，梳理关联结论与待补齐缺口`,
      clusterFilter !== 'all' ? clusterFilter : undefined,
      mentions
    );
    navigate(`/chat/${chatId}`);
  };

  const handleCiteSingleItem = () => {
    if (!activeItem) return;
    const chatId = gscActions.startChatFromPrompt(
      `基于「${activeItem.title}」延伸提炼结构化对象或关联 Cluster`,
      activeItem.clusterIds[0],
      [
        {
          id: activeItem.id,
          kind: activeItem.category === 'raw' ? 'raw' : 'object',
          itemKind: activeItem.kind,
          label: activeItem.title,
          subLabel: `${getKindLabel(activeItem.kind)}${activeItem.axis ? ` · ${activeItem.axis}轴` : ''}`,
          clusterId: activeItem.clusterIds[0],
        },
      ]
    );
    navigate(`/chat/${chatId}`);
  };

  return (
    <div className={`${embedded ? '' : 'gsc-page-enter '}space-y-5 max-w-[1200px]`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          {!embedded && (
            <h1 className="text-[28px] font-semibold tracking-tight">上下文集合</h1>
          )}
          <p className={`${embedded ? '' : 'mt-1 '}text-[13px] text-[var(--gsc-ink-muted)] tabular-nums`}>
            命中 {matched.length} 条上下文材料与对象 · 支持多维联合过滤并一键带入对话
          </p>
        </div>

        {matched.length > 0 && (
          <ActionButton variant="cf-primary" size="sm" onClick={handleStartChatFromResults}>
            <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>基于当前结果起会话（前 {Math.min(5, matched.length)} 项）</span>
          </ActionButton>
        )}
      </div>

      <div className="cf-card px-4 py-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <span className="text-[12px] text-[var(--gsc-ink-muted)]">四轴：</span>
            <div
              className="inline-flex items-center gap-0.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5"
              style={{ boxShadow: 'var(--gsc-well-inset)' }}
            >
              {(['all', '信息', '轨迹', '方向', '立场'] as const).map((ax) => (
                <button
                  key={ax}
                  type="button"
                  onClick={() => setAxisFilter(ax)}
                  className={`px-2.5 h-6 rounded-[4px] border text-[12px] transition-all duration-75 cursor-pointer ${
                    axisFilter === ax
                      ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                      : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {ax === 'all' ? '全部四轴' : ax}
                </button>
              ))}
            </div>

            <span className="text-[var(--gsc-border)] px-1" aria-hidden="true">|</span>

            <span className="text-[12px] text-[var(--gsc-ink-muted)]">类别：</span>
            <div
              className="inline-flex items-center gap-0.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5"
              style={{ boxShadow: 'var(--gsc-well-inset)' }}
            >
              {(
                [
                  { id: 'all', label: '全部' },
                  { id: 'raw', label: '原始材料' },
                  { id: 'object', label: '结构化对象' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-2.5 h-6 rounded-[4px] border text-[12px] transition-all duration-75 cursor-pointer ${
                    categoryFilter === cat.id
                      ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                      : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="按所属 Cluster 筛选"
              value={clusterFilter}
              onChange={(e) => setClusterFilter(e.target.value)}
              className="cf-input-well h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
            >
              <option value="all">全部 Cluster 范围</option>
              {store.clusters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search
                className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] absolute left-2.5 top-2.5 pointer-events-none"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="输入关键词收窄上下文…"
                className="cf-input-well h-8 w-52 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] pl-8 pr-7 text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
              />
              {queryText && (
                <button
                  type="button"
                  onClick={() => setQueryText('')}
                  className="absolute right-2 top-2 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  aria-label="清空关键词"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {matched.length === 0 ? (
        <EmptyState
          description={`没有符合“${queryText || axisFilter}”的上下文条目。`}
          actionLabel="清空条件查看全部"
          onAction={handleResetFilters}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6">
          <ul className="divide-y divide-[var(--gsc-border)]">
            {matched.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`flex w-full min-h-[44px] items-center justify-between gap-3 px-3 py-2 text-left rounded-[6px] border transition-all duration-75 cursor-pointer ${
                    activeItem?.id === item.id
                      ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] shadow-[var(--shadow-card)]'
                      : 'border-transparent hover:bg-[var(--gsc-surface)]/75'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <TypeIcon kind={item.kind} className="text-[var(--gsc-ink-muted)]" />
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium truncate">
                        {renderHighlighted(item.title, queryText)}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
                        {getKindLabel(item.kind)} · {item.axis ?? '未标轴'} · {item.sourceName}
                      </div>
                    </div>
                  </div>
                  <span className="text-[12px] text-[var(--gsc-ink-muted)] shrink-0 tabular-nums">
                    {formatRelativeTime(item.lastTouchedAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {activeItem && (
            <aside className="cf-card p-5 h-fit lg:sticky lg:top-6 space-y-4">
              <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                {getKindLabel(activeItem.kind)} · {activeItem.domain}
                {activeItem.axis ? ` · ${activeItem.axis}轴` : ''}
              </div>
              <h2 className="text-[16px] font-semibold">
                {renderHighlighted(activeItem.title, queryText)}
              </h2>
              <p className="text-[13px] text-[var(--gsc-ink-secondary)] whitespace-pre-line leading-relaxed">
                {renderHighlighted(activeItem.content, queryText)}
              </p>
              <div className="pt-3 border-t border-[var(--gsc-border)] flex flex-wrap gap-2">
                <ActionButton
                  size="sm"
                  variant="cf-primary"
                  onClick={() =>
                    navigate(
                      activeItem.category === 'raw'
                        ? `/raw/${activeItem.id}`
                        : `/knowledge/objects/${activeItem.id}`
                    )
                  }
                >
                  打开完整条目
                </ActionButton>
                <ActionButton size="sm" variant="outline" onClick={handleCiteSingleItem}>
                  <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>引用此条目起对话</span>
                </ActionButton>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
};
