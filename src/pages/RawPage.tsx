import React, { useMemo, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  FolderPlus,
  MessageSquarePlus,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Search,
} from 'lucide-react';
import { EmptyState, ActionButton } from '../components/ui/Primitives';
import { MaterialFormatLogo } from '../components/ui/MaterialFormatLogo';
import { TypeIcon, getKindLabel } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { Item, RawItemKind } from '../types/gsc';
import { formatBytes } from '../utils/materialPipeline';
import { DEMO_BASE_NOW_MS, formatRelativeTime } from '../utils/time';

interface RawPageProps {
  selectedId?: string;
}

export const RawPage: React.FC<RawPageProps> = ({ selectedId }) => {
  const store = useGscStore();
  const [kindFilter, setKindFilter] = useState<'all' | RawItemKind | 'cloud_visual'>('all');
  const [domainFilter, setDomainFilter] = useState<string>('all');
  const [timeFilter, setTimeFilter] = useState<'all' | '24h' | '7d'>('all');
  const [searchText, setSearchText] = useState('');
  const [onlyUngrouped, setOnlyUngrouped] = useState(false);
  const [previewSurfaceDark, setPreviewSurfaceDark] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [groupingId, setGroupingId] = useState<string | null>(null);
  const [rightCollapsed, setRightCollapsed] = useState(false);

  const rawItems = useMemo(
    () =>
      store.items
        .filter(
          (i) => i.category === 'raw' && i.storageMode !== 'ephemeral_pending_purge'
        )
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
      if (kindFilter === 'cloud_visual') {
        if (item.storageMode !== 'cloud_visual') return false;
      } else if (kindFilter !== 'all' && item.kind !== kindFilter) {
        return false;
      }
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
          secondaryLabel="新建 Cluster 并导入"
          onSecondaryAction={() => navigate('/clusters')}
        />
      </div>
    );
  }

  return (
    <div
      className={`gsc-page-enter grid grid-cols-1 gap-6 min-h-[calc(100vh-112px)] transition-[grid-template-columns] duration-[380ms] [transition-timing-function:var(--ease-glide-lag)] ${
        rightCollapsed
          ? 'lg:grid-cols-[210px_1fr_44px]'
          : 'lg:grid-cols-[210px_1fr_360px]'
      }`}
    >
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
              { id: 'cloud_visual', label: '云端视觉资产' },
              { id: 'document', label: '文档' },
              { id: 'conversation', label: '对话' },
              { id: 'file', label: '文件' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setKindFilter(opt.id as 'all' | RawItemKind | 'cloud_visual')
                }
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
                        {item.cloudAsset?.previewDataUrl ? (
                          <div
                            className="h-9 w-9 shrink-0 rounded-[6px] border border-[var(--gsc-border)] flex items-center justify-center overflow-hidden p-1"
                            style={{
                              backgroundImage:
                                'repeating-conic-gradient(var(--gsc-surface-muted) 0% 25%, transparent 0% 50%)',
                              backgroundSize: '8px 8px',
                            }}
                          >
                            <img
                              src={item.cloudAsset.previewDataUrl}
                              alt={item.title}
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                        ) : (
                          <MaterialFormatLogo item={item} size={26} />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)] line-clamp-2 leading-snug">
                            {item.title}
                          </div>
                          <div className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
                            {item.storageMode === 'cloud_visual' ? '云端视觉原件' : getKindLabel(item.kind)} ·{' '}
                            {item.cloudAsset ? (
                              <span className="font-mono-tabular">
                                {formatBytes(item.cloudAsset.fileSizeBytes)}
                              </span>
                            ) : (
                              item.sourceName
                            )}{' '}
                            ·{' '}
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
                          title="加进 Cluster"
                        >
                          <FolderPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>加进 Cluster</span>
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
                        选择要归入的 Cluster：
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

      {rightCollapsed ? (
        <aside className="cf-card hidden lg:flex flex-col items-center py-3 gap-3 h-fit lg:sticky lg:top-6">
          <button
            type="button"
            onClick={() => setRightCollapsed(false)}
            className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--cf-orange)] transition-colors cursor-pointer"
            title="展开右侧详情"
            aria-label="展开右侧详情"
          >
            <PanelRightOpen className="h-4 w-4" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            onClick={() => setRightCollapsed(false)}
            className="text-[11px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] [writing-mode:vertical-rl] tracking-widest py-1 cursor-pointer"
          >
            材料详情
          </button>
        </aside>
      ) : (
      <aside className="cf-card p-5 h-fit lg:sticky lg:top-6">
        {activeItem ? (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)] min-w-0">
                  {activeItem.storageMode === 'cloud_visual' ? (
                    <Cloud className="h-3.5 w-3.5 text-[var(--cf-blue)] shrink-0" strokeWidth={1.6} />
                  ) : (
                    <TypeIcon kind={activeItem.kind} size={14} />
                  )}
                  <span className="truncate">
                    {activeItem.storageMode === 'cloud_visual'
                      ? '云端视觉资产'
                      : getKindLabel(activeItem.kind)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{activeItem.domain}</span>
                  {activeItem.axis && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="shrink-0">{activeItem.axis}轴</span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setRightCollapsed(true)}
                  className="hidden lg:inline-flex cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer shrink-0"
                  title="收起右侧详情"
                  aria-label="收起右侧详情"
                >
                  <PanelRightClose className="h-4 w-4" strokeWidth={1.7} />
                </button>
              </div>
              <h2 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)] text-balance">
                {activeItem.title}
              </h2>
            </div>

            {activeItem.cloudAsset && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[11.5px] text-[var(--gsc-ink-muted)]">
                  <span>视觉高保真预览</span>
                  <button
                    type="button"
                    onClick={() => setPreviewSurfaceDark((v) => !v)}
                    className="rounded-[4px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2 py-0.5 text-[11px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  >
                    {previewSurfaceDark ? '切换浅色底板' : '切换深色底板'}
                  </button>
                </div>

                {activeItem.cloudAsset.previewDataUrl && (
                  <div
                    className={`flex min-h-[168px] max-h-[240px] items-center justify-center rounded-[8px] border border-[var(--gsc-border)] p-4 overflow-hidden ${
                      previewSurfaceDark ? 'bg-[#09090B]' : 'bg-[#F8FAFC]'
                    }`}
                    style={{
                      backgroundImage: previewSurfaceDark
                        ? 'radial-gradient(rgba(244,244,245,0.08) 1px, transparent 1px)'
                        : 'radial-gradient(rgba(15,23,42,0.08) 1px, transparent 1px)',
                      backgroundSize: '14px 14px',
                    }}
                  >
                    <img
                      src={activeItem.cloudAsset.previewDataUrl}
                      alt={activeItem.title}
                      className="max-h-[200px] max-w-full object-contain"
                    />
                  </div>
                )}

                <div className="cf-panel p-2.5 flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-secondary)] truncate">
                    {activeItem.cloudAsset.uri}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(activeItem.cloudAsset!.uri).catch(() => {});
                      setCopiedUri(true);
                      window.setTimeout(() => setCopiedUri(false), 1600);
                    }}
                    className="inline-flex items-center gap-1 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2 h-6 text-[11px] text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)] shrink-0 cursor-pointer"
                  >
                    {copiedUri ? (
                      <Check className="h-3 w-3 text-[var(--cf-orange)]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedUri ? '已复制' : '复制地址'}</span>
                  </button>
                </div>
              </div>
            )}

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
              {activeItem.cloudAsset && (
                <div className="flex justify-between text-[var(--gsc-ink-muted)]">
                  <span>规格与体积</span>
                  <span className="font-mono-tabular text-[var(--gsc-ink-primary)]">
                    {activeItem.cloudAsset.width && activeItem.cloudAsset.height
                      ? `${activeItem.cloudAsset.width}×${activeItem.cloudAsset.height} · `
                      : ''}
                    {formatBytes(activeItem.cloudAsset.fileSizeBytes)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[var(--gsc-ink-muted)]">
                <span>最后更新</span>
                <span className="text-[var(--gsc-ink-primary)] tabular-nums">
                  {formatRelativeTime(activeItem.lastTouchedAt)}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--gsc-border)] space-y-2">
              <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">所属 Cluster</div>
              {activeItem.clusterIds.length === 0 ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] text-[var(--gsc-ink-secondary)]">
                    尚未归入任何 Cluster
                  </span>
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate('/knowledge/lightup')}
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
          <div className="flex items-start justify-between gap-2">
            <p className="text-[13px] text-[var(--gsc-ink-muted)]">
              选择左侧任一条目查看正文与归属 Cluster。
            </p>
            <button
              type="button"
              onClick={() => setRightCollapsed(true)}
              className="hidden lg:inline-flex cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer shrink-0"
              title="收起右侧详情"
              aria-label="收起右侧详情"
            >
              <PanelRightClose className="h-4 w-4" strokeWidth={1.7} />
            </button>
          </div>
        )}
      </aside>
      )}
    </div>
  );
};
