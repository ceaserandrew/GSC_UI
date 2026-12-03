import React, { useMemo, useState } from 'react';
import { MessageSquarePlus, Search } from 'lucide-react';
import { EmptyState } from '../components/ui/Primitives';
import { ClusterSymbol, TypeIcon, getKindLabel } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { ChatMentionRef } from '../types/gsc';
import { formatRelativeTime } from '../utils/time';

type RecentScope = 'all' | 'raw' | 'object' | 'cluster';

export const RecentlyPage: React.FC = () => {
  const store = useGscStore();
  const [scope, setScope] = useState<RecentScope>('all');
  const [searchText, setSearchText] = useState('');

  const q = searchText.trim().toLowerCase();

  const recentItems = useMemo(
    () =>
      [...store.items]
        .filter((i) => {
          if (i.storageMode === 'ephemeral_pending_purge') return false;
          if (scope === 'raw' && i.category !== 'raw') return false;
          if (scope === 'object' && i.category !== 'object') return false;
          if (scope === 'cluster') return false;
          if (q) {
            return (
              i.title.toLowerCase().includes(q) ||
              i.sourceName.toLowerCase().includes(q) ||
              i.domain.toLowerCase().includes(q)
            );
          }
          return true;
        })
        .sort((a, b) => b.lastTouchedAt.localeCompare(a.lastTouchedAt))
        .slice(0, 20),
    [store.items, scope, q]
  );

  const recentClusters = useMemo(
    () =>
      [...store.clusters]
        .filter((c) => {
          if (scope === 'raw' || scope === 'object') return false;
          if (q) {
            return (
              c.name.toLowerCase().includes(q) ||
              c.definition.toLowerCase().includes(q)
            );
          }
          return true;
        })
        .sort((a, b) => b.lastTouchedAt.localeCompare(a.lastTouchedAt)),
    [store.clusters, scope, q]
  );

  const startMentionChat = (mention: ChatMentionRef, clusterId?: string) => {
    const chatId = gscActions.startChatFromPrompt(
      `围绕「${mention.label}」继续梳理`,
      clusterId,
      [mention]
    );
    navigate(`/chat/${chatId}`);
  };

  if (store.items.length === 0 && store.clusters.length === 0) {
    return (
      <div className="gsc-page-enter max-w-[960px]">
        <h1 className="text-[28px] font-semibold tracking-tight mb-6">最近</h1>
        <EmptyState
          description="工作台里还没有近期触碰的 Cluster 或条目。"
          actionLabel="回到开始页"
          onAction={() => navigate('/')}
        />
      </div>
    );
  }

  return (
    <div className="gsc-page-enter max-w-[1100px] space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">最近</h1>
          <p className="mt-1 text-[13px] text-[var(--gsc-ink-muted)]">
            按最后触碰时间排序的近期条目与活跃 Cluster，支持快捷带入对话。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--gsc-ink-muted)]"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="筛选最近记录…"
              className="cf-input-well h-8 w-48 pl-8 pr-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
            />
          </div>

          <div
            className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5"
            style={{ boxShadow: 'var(--gsc-well-inset)' }}
            role="tablist"
            aria-label="最近记录类别筛选"
          >
            {[
              { id: 'all', label: '全部' },
              { id: 'raw', label: '原始材料' },
              { id: 'object', label: '结构化对象' },
              { id: 'cluster', label: 'Cluster' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={scope === tab.id}
                onClick={() => setScope(tab.id as RecentScope)}
                className={`px-2.5 h-7 rounded-[4px] border text-[12px] transition-all duration-75 cursor-pointer ${
                  scope === tab.id
                    ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                    : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {recentItems.length === 0 && recentClusters.length === 0 ? (
        <EmptyState
          description={`没有匹配「${searchText || scope}」的近期记录。`}
          actionLabel="重置筛选"
          onAction={() => {
            setScope('all');
            setSearchText('');
          }}
        />
      ) : (
        <section
          className={`grid gap-8 ${
            scope === 'all' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {scope !== 'cluster' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold">
                  最近触碰的条目
                </h2>
                <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                  {recentItems.length} 条
                </span>
              </div>
              <ul className="cf-card divide-y divide-[var(--gsc-border)] p-1.5">
                {recentItems.map((item) => (
                  <li key={item.id} className="group relative">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        navigate(
                          item.category === 'raw' ? `/raw/${item.id}` : `/knowledge/objects/${item.id}`
                        )
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(
                            item.category === 'raw' ? `/raw/${item.id}` : `/knowledge/objects/${item.id}`
                          );
                        }
                      }}
                      className="flex w-full min-h-[44px] items-center justify-between gap-3 px-2.5 py-2 text-left rounded-[6px] hover:bg-[var(--gsc-surface-muted)]/75 transition-colors duration-75 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <TypeIcon
                          kind={item.kind}
                          size={15}
                          className="text-[var(--gsc-ink-muted)]"
                        />
                        <div className="min-w-0">
                          <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)] truncate">
                            {item.title}
                          </div>
                          <div className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
                            {getKindLabel(item.kind)} · {item.sourceName}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startMentionChat(
                              {
                                id: item.id,
                                label: item.title,
                                kind: item.category === 'raw' ? 'raw' : 'object',
                                itemKind: item.kind,
                                clusterId: item.clusterIds[0],
                              },
                              item.clusterIds[0]
                            );
                          }}
                          className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 inline-flex items-center gap-1 rounded-[6px] bg-[var(--gsc-surface)] px-2 h-7 text-[11px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)] border border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)] transition-all duration-75 cursor-pointer"
                          title="带着此条目发起对话"
                        >
                          <MessageSquarePlus className="h-3 w-3" strokeWidth={1.5} />
                          <span>引用对话</span>
                        </button>
                        <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                          {formatRelativeTime(item.lastTouchedAt)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(scope === 'all' || scope === 'cluster') && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold">最近活跃的 Cluster</h2>
                <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                  {recentClusters.length} 个
                </span>
              </div>
              <ul className="cf-card divide-y divide-[var(--gsc-border)] p-1.5">
                {recentClusters.map((c) => (
                  <li key={c.id} className="group relative">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(`/clusters/${c.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`/clusters/${c.id}`);
                        }
                      }}
                      className="flex w-full min-h-[44px] items-center justify-between gap-3 px-2.5 py-2 text-left rounded-[6px] hover:bg-[var(--gsc-surface-muted)]/75 transition-colors duration-75 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <ClusterSymbol symbol={c.symbol} size={16} />
                        <div className="min-w-0">
                          <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)] truncate">
                            {c.name}
                          </div>
                          <div className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
                            {c.itemIds.length} 份材料 · {c.questions.length} 条能力问题
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startMentionChat(
                              {
                                id: c.id,
                                label: c.name,
                                kind: 'cluster',
                                clusterId: c.id,
                              },
                              c.id
                            );
                          }}
                          className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 inline-flex items-center gap-1 rounded-[6px] bg-[var(--gsc-surface)] px-2 h-7 text-[11px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)] border border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)] transition-all duration-75 cursor-pointer"
                          title="带着此 Cluster 发起对话"
                        >
                          <MessageSquarePlus className="h-3 w-3" strokeWidth={1.5} />
                          <span>引用对话</span>
                        </button>
                        <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                          {formatRelativeTime(c.lastTouchedAt)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
