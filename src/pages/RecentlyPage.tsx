import React from 'react';
import { EmptyState } from '../components/ui/Primitives';
import { ClusterSymbol, TypeIcon, getKindLabel } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { useGscStore } from '../store/store';
import { formatRelativeTime } from '../utils/time';

export const RecentlyPage: React.FC = () => {
  const store = useGscStore();

  const sortedItems = [...store.items].sort((a, b) =>
    b.lastTouchedAt.localeCompare(a.lastTouchedAt)
  );
  const sortedClusters = [...store.clusters].sort((a, b) =>
    b.lastTouchedAt.localeCompare(a.lastTouchedAt)
  );

  if (sortedItems.length === 0 && sortedClusters.length === 0) {
    return (
      <div className="gsc-page-enter max-w-[960px]">
        <h1 className="text-[28px] font-semibold tracking-tight mb-6">最近</h1>
        <EmptyState
          description="最近还没有打开或修改过任何条目与项目。"
          actionLabel="前往开始页"
          onAction={() => navigate('/')}
        />
      </div>
    );
  }

  return (
    <div className="gsc-page-enter max-w-[1120px] space-y-6">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight">最近</h1>
        <p className="mt-1 text-[13px] text-[var(--gsc-ink-muted)]">
          按你最后碰它的时间排序，直达上次中断的地方。
        </p>
      </div>

      {/* 两列瀑布（左侧条目、右侧项目），无筛选器 */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-8">
        <section className="space-y-3">
          <h2 className="text-[15px] font-semibold text-[var(--gsc-ink-secondary)]">
            条目
          </h2>
          <ul className="divide-y divide-[var(--gsc-border)]">
            {sortedItems.slice(0, 14).map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      item.category === 'raw' ? `/raw/${item.id}` : `/objects/${item.id}`
                    )
                  }
                  className="flex w-full min-h-[44px] items-center justify-between gap-4 px-2 py-2 text-left rounded-[8px] hover:bg-[var(--gsc-surface)]/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <TypeIcon kind={item.kind} className="text-[var(--gsc-ink-muted)]" />
                    <span className="text-[14px] font-medium truncate">{item.title}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                    <span>{getKindLabel(item.kind)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeTime(item.lastTouchedAt)}</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-[15px] font-semibold text-[var(--gsc-ink-secondary)]">
            项目
          </h2>
          <div className="space-y-2.5">
            {sortedClusters.map((cluster) => (
              <button
                key={cluster.id}
                type="button"
                onClick={() => navigate(`/clusters/${cluster.id}`)}
                className="flex w-full items-center justify-between gap-3 rounded-[12px] bg-[var(--gsc-surface)] px-4 py-3.5 text-left hover:bg-[var(--gsc-border)]/35 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <ClusterSymbol symbol={cluster.symbol} size={18} />
                  <span className="text-[14px] font-medium truncate">{cluster.name}</span>
                </div>
                <span className="text-[12px] text-[var(--gsc-ink-muted)] shrink-0 tabular-nums">
                  {formatRelativeTime(cluster.lastTouchedAt)}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
