import React, { useMemo, useState } from 'react';
import { FolderPlus, MessageSquarePlus, Pencil, Search } from 'lucide-react';
import { EmptyState, ActionButton } from '../components/ui/Primitives';
import { TypeIcon, getKindLabel } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { Item, RawItemKind } from '../types/gsc';
import { DEMO_BASE_NOW_MS, formatRelativeTime } from '../utils/time';

interface RawPageProps {
  selectedId?: string;
}

export const RawPage: React.FC<RawPageProps> = ({ selectedId }) => {
  const store = useGscStore();
  const [kindFilter, setKindFilter] = useState<'all' | RawItemKind>('all');
  const [domainFilter, setDomainFilter] = useState<string>('all');
  const [timeFilter, setTimeFilter] = useState<'all' | '24h' | '7d'>('all');
  const [searchText, setSearchText] = useState('');
  const [onlyUngrouped, setOnlyUngrouped] = useState(false);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [groupingId, setGroupingId] = useState<string | null>(null);

  const rawItems = useMemo(
    () =>
      store.items
        .filter((i) => i.category === 'raw')
        .sort((a, b) => b.lastTouchedAt.localeCompare(a.lastTouchedAt)),
    [store.items]
  );

  const domains = useMemo(
    () => Array.from(new Set(rawItems.map((i) => i.domain))),
    [rawItems]
  );

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return rawItems.filter((item) => {
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (domainFilter !== 'all' && item.domain !== domainFilter) return false;
      if (onlyUngrouped && item.clusterIds.length > 0) return false;
      if (timeFilter === '24h') {
        const diffH = (DEMO_BASE_NOW_MS - new Date(item.lastTouchedAt).getTime()) / 3600000;
        if (diffH > 24) return false;
      } else if (timeFilter === '7d') {
        const diffD = (DEMO_BASE_NOW_MS - new Date(item.lastTouchedAt).getTime()) / 86400000;
        if (diffD > 7) return false;
      }
      if (q) {
        const hay = `${item.title} ${item.summary} ${item.content} ${item.sourceName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rawItems, kindFilter, domainFilter, timeFilter, searchText, onlyUngrouped]);

  const activeItem: Item | undefined =
    filtered.find((i) => i.id === selectedId) ??
    rawItems.find((i) => i.id === selectedId) ??
    filtered[0];

  if (rawItems.length === 0) {
    return (
      <div className="gsc-page-enter max-w-[960px]">
        <h1 className="text-[28px] font-semibold tracking-tight mb-6">原始信息</h1>
        <EmptyState
          description="工作台里还没有原始文档、对话或文件。"
          actionLabel="去同步来源"
          onAction={() => navigate('/sync')}
          secondaryLabel="新建项目并导入"
          onSecondaryAction={() => navigate('/clusters')}
        />
      </div>
    );
  }

  return (
    <div className="gsc-page-enter grid grid-cols-1 lg:grid-cols-[210px_1fr_360px] gap-6 min-h-[calc(100vh-112px)]">
      <aside className="space-y-5">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">原始信息</h1>
          <p className="mt-1 text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
            共 {rawItems.length} 份材料 · 当前显示 {filtered.length} 份
          </p>
        </div>

        <div className="relative">
          <Search
            className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--gsc-ink-muted)]"
            strokeWidth={1.5}
          />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="搜索标题或正文…"
            className="cf-input-well w-full h-8 pl-8 pr-2.5 rounded-[6px] bg-[var(--gsc-surface)] border border-[var(--gsc-border)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
          />
        </div>

        <label className="flex items-center gap-2 px-1 text-[12px] text-[var(--gsc-ink-secondary)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlyUngrouped}
            onChange={(e) => setOnlyUngrouped(e.target.checked)}
            className="h-3.5 w-3.5 accent-[var(--cf-orange)]"
          />
          <span>仅看尚未归组材料</span>
        </label>

        <div className="space-y-2">
          <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">类型</div>
          <div className="flex flex-col gap-1">
            {[
              { id: 'all', label: '全部类型' },
              { id: 'document', label: '文档' },
              { id: 'conversation', label: '对话' },
              { id: 'file', label: '文件' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setKindFilter(opt.id as 'all' | RawItemKind)}
                className={`text-left px-2.5 h-8 rounded-[6px] border text-[13px] transition-all duration-75 cursor-pointer ${
                  kindFilter === opt.id
                    ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                    : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/70'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">域</div>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => setDomainFilter('all')}
              className={`text-left px-2.5 h-8 rounded-[6px] border text-[13px] transition-all duration-75 cursor-pointer ${
                domainFilter === 'all'
                  ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                  : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/70'
              }`}
            >
              全部领域
            </button>
            {domains.map((dom) => (
              <button
                key={dom}
                type="button"
                onClick={() => setDomainFilter(dom)}
                className={`text-left px-2.5 h-8 rounded-[6px] border text-[13px] truncate transition-all duration-75 cursor-pointer ${
                  domainFilter === dom
                    ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                    : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/70'
                }`}
              >
                {dom}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">时间</div>
          <div className="flex flex-col gap-1">
            {[
              { id: 'all', label: '全部时间' },
              { id: '24h', label: '24 小时内' },
              { id: '7d', label: '最近 7 天' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTimeFilter(opt.id as 'all' | '24h' | '7d')}
                className={`text-left px-2.5 h-8 rounded-[6px] border text-[13px] transition-all duration-75 cursor-pointer ${
                  timeFilter === opt.id
                    ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                    : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/70'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </aside>

      <section className="min-w-0">
        {filtered.length === 0 ? (
          <EmptyState
            description="当前筛选条件下没有匹配的原始材料。"
            actionLabel="重置筛选"
            onAction={() => {
              setKindFilter('all');
              setDomainFilter('all');
              setTimeFilter('all');
              setSearchText('');
              setOnlyUngrouped(false);
            }}
          />
        ) : (
          <ul className="divide-y divide-[var(--gsc-border)]">
            {filtered.map((item) => {
              const isSelected = activeItem?.id === item.id;
              return (
                <li key={item.id} className="group relative">
                  {renamingId === item.id ? (
                    <div className="flex h-[44px] items-center gap-2 px-3 bg-[var(--gsc-surface)]">
                        <input
                          type="text"
                          value={renameText}
                          onChange={(e) => setRenameText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              gscActions.renameItem(item.id, renameText);
                              setRenamingId(null);
                            } else if (e.key === 'Escape') {
                              setRenamingId(null);
                            }
                          }}
                          autoFocus
                          className="cf-input-well flex-1 bg-[var(--gsc-surface-muted)] px-2 py-1 text-[13px] rounded-[6px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)]"
                        />
                        <ActionButton
                          size="sm"
                          variant="cf-primary"
                          onClick={() => {
                            gscActions.renameItem(item.id, renameText);
                            setRenamingId(null);
                          }}
                        >
                          保存
                        </ActionButton>
                      </div>
                    ) : (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => navigate(`/raw/${item.id}`)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            navigate(`/raw/${item.id}`);
                          }
                        }}
                        className={`flex min-h-[44px] items-center justify-between gap-3 px-3 py-1.5 rounded-[6px] border transition-all duration-75 cursor-pointer ${
                          isSelected
                            ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] shadow-[var(--shadow-card)]'
                            : 'border-transparent hover:bg-[var(--gsc-surface)]/75'
                        }`}
                      >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <TypeIcon
                          kind={item.kind}
                          className="text-[var(--gsc-ink-muted)]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)] line-clamp-2 leading-snug">
                            {item.title}
                          </div>
                          <div className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
                            {getKindLabel(item.kind)} · {item.sourceName} ·{' '}
                            <span className="tabular-nums">
                              {formatRelativeTime(item.lastTouchedAt)}
                            </span>
                            {item.clusterIds.length === 0 && ' · 未归组'}
                          </div>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setGroupingId(groupingId === item.id ? null : item.id)
                          }
                          className="inline-flex items-center gap-1 rounded-[6px] px-2 h-7 text-[12px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                          title="加进项目"
                        >
                          <FolderPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>加进项目</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(item.id);
                            setRenameText(item.title);
                          }}
                          className="inline-flex items-center gap-1 rounded-[6px] px-2 h-7 text-[12px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                          title="重命名"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>重命名</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {groupingId === item.id && (
                    <div
                      className="cf-card mt-1 mb-2 ml-8 p-3 space-y-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        选择要归入的项目：
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {store.clusters.map((c) => {
                          const alreadyIn = c.itemIds.includes(item.id);
                          return (
                            <ActionButton
                              key={c.id}
                              size="sm"
                              variant={alreadyIn ? 'ghost' : 'outline'}
                              disabled={alreadyIn}
                              onClick={() => {
                                gscActions.addMaterialToCluster(c.id, {
                                  existingItemId: item.id,
                                });
                                setGroupingId(null);
                              }}
                            >
                              {alreadyIn ? `已在 ${c.name}` : `收入 ${c.name}`}
                            </ActionButton>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <aside className="cf-card p-5 h-fit lg:sticky lg:top-6">
        {activeItem ? (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                <TypeIcon kind={activeItem.kind} size={14} />
                <span>{getKindLabel(activeItem.kind)}</span>
                <span aria-hidden="true">·</span>
                <span>{activeItem.domain}</span>
                {activeItem.axis && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{activeItem.axis}轴</span>
                  </>
                )}
              </div>
              <h2 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)] text-balance">
                {activeItem.title}
              </h2>
            </div>

            <div className="text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed whitespace-pre-line">
              {activeItem.content}
            </div>

            {activeItem.tags.length > 0 && (
              <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                标签：{activeItem.tags.join(' · ')}
              </div>
            )}

            <div className="pt-4 border-t border-[var(--gsc-border)] space-y-2 text-[12px]">
              <div className="flex justify-between text-[var(--gsc-ink-muted)]">
                <span>来源</span>
                <span className="text-[var(--gsc-ink-primary)]">{activeItem.sourceName}</span>
              </div>
              <div className="flex justify-between text-[var(--gsc-ink-muted)]">
                <span>最后更新</span>
                <span className="text-[var(--gsc-ink-primary)] tabular-nums">
                  {formatRelativeTime(activeItem.lastTouchedAt)}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--gsc-border)] space-y-2">
              <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">在项目中</div>
              {activeItem.clusterIds.length === 0 ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] text-[var(--gsc-ink-secondary)]">
                    尚未归入任何项目
                  </span>
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate('/lightup')}
                  >
                    手动点亮归类
                  </ActionButton>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {activeItem.clusterIds.map((cid) => {
                    const c = store.clusters.find((cl) => cl.id === cid);
                    if (!c) return null;
                    return (
                      <ActionButton
                        key={cid}
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/clusters/${cid}`)}
                      >
                        {c.name}
                      </ActionButton>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[var(--gsc-border)]">
              <ActionButton
                size="sm"
                variant="cf-primary"
                onClick={() => {
                  const chatId = gscActions.startChatFromPrompt(
                    `围绕「${activeItem.title}」梳理关键依据`,
                    activeItem.clusterIds[0],
                    [
                      {
                        id: activeItem.id,
                        label: activeItem.title,
                        kind: 'raw',
                        itemKind: activeItem.kind,
                        clusterId: activeItem.clusterIds[0],
                      },
                    ]
                  );
                  navigate(`/chat/${chatId}`);
                }}
              >
                <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>带着此材料起对话</span>
              </ActionButton>
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-[var(--gsc-ink-muted)]">
            选择左侧任一条目查看正文与归属项目。
          </p>
        )}
      </aside>
    </div>
  );
};
