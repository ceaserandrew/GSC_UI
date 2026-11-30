import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { ActionButton, EmptyState } from '../components/ui/Primitives';
import { TypeIcon, getKindLabel } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { useGscStore } from '../store/store';
import type { AxisType } from '../types/gsc';
import { formatRelativeTime } from '../utils/time';

interface ContextsPageProps {
  initialQuery?: string;
}

export const ContextsPage: React.FC<ContextsPageProps> = ({ initialQuery = '' }) => {
  const store = useGscStore();
  const [queryText, setQueryText] = useState(initialQuery);
  const [axisFilter, setAxisFilter] = useState<'all' | AxisType>('all');
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);

  const matched = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return store.items.filter((item) => {
      if (axisFilter !== 'all' && item.axis !== axisFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.summary} ${item.content} ${item.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [store.items, queryText, axisFilter]);

  const activeItem = matched.find((i) => i.id === selectedId) ?? matched[0];

  return (
    <div className="gsc-page-enter space-y-5 max-w-[1200px]">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight">上下文集合</h1>
      </div>

      {/* 顶部筛选条件摘要条 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-[var(--gsc-surface)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3 text-[13px]">
          <span className="text-[var(--gsc-ink-muted)]">筛选条件摘要：</span>
          {queryText ? (
            <button
              type="button"
              onClick={() => setQueryText('')}
              className="inline-flex items-center gap-1 rounded-[8px] bg-[var(--gsc-canvas)] px-2.5 py-1 text-[12px] cursor-pointer"
            >
              <span>关键词：{queryText}</span>
              <X className="h-3 w-3 text-[var(--gsc-ink-muted)]" strokeWidth={1.5} />
            </button>
          ) : (
            <span className="text-[12px] text-[var(--gsc-ink-secondary)]">全库语义检索</span>
          )}

          <div className="flex items-center gap-1">
            {(['all', '信息', '轨迹', '方向', '立场'] as const).map((ax) => (
              <button
                key={ax}
                type="button"
                onClick={() => setAxisFilter(ax)}
                className={`px-2.5 h-7 rounded-[8px] text-[12px] cursor-pointer ${
                  axisFilter === ax
                    ? 'bg-[var(--gsc-canvas)] font-medium text-[var(--gsc-ink-primary)]'
                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                }`}
              >
                {ax === 'all' ? '全部四轴' : ax}
              </button>
            ))}
          </div>
        </div>

        <input
          type="text"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="输入关键词收窄上下文…"
          className="h-8 w-56 rounded-[8px] bg-[var(--gsc-canvas)] px-3 text-[12px]"
        />
      </div>

      {matched.length === 0 ? (
        <EmptyState
          description={`没有符合“${queryText || axisFilter}”的上下文条目。`}
          actionLabel="清空条件查看全部"
          onAction={() => {
            setQueryText('');
            setAxisFilter('all');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6">
          <ul className="divide-y divide-[var(--gsc-border)]">
            {matched.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`flex w-full min-h-[44px] items-center justify-between gap-3 px-3 py-2 text-left rounded-[8px] transition-colors cursor-pointer ${
                    activeItem?.id === item.id
                      ? 'bg-[var(--gsc-surface)]'
                      : 'hover:bg-[var(--gsc-surface)]/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <TypeIcon kind={item.kind} className="text-[var(--gsc-ink-muted)]" />
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium truncate">{item.title}</div>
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
            <aside className="rounded-[12px] bg-[var(--gsc-surface)] p-5 h-fit sticky top-20 space-y-4">
              <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                {getKindLabel(activeItem.kind)} · {activeItem.domain}
              </div>
              <h2 className="text-[16px] font-semibold">{activeItem.title}</h2>
              <p className="text-[13px] text-[var(--gsc-ink-secondary)] whitespace-pre-line leading-relaxed">
                {activeItem.content}
              </p>
              <div className="pt-3 border-t border-[var(--gsc-border)] flex gap-2">
                <ActionButton
                  size="sm"
                  variant="primary"
                  onClick={() =>
                    navigate(
                      activeItem.category === 'raw'
                        ? `/raw/${activeItem.id}`
                        : `/objects/${activeItem.id}`
                    )
                  }
                >
                  打开完整条目
                </ActionButton>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
};
