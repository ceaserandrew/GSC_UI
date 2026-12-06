import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FolderPlus,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightOpen,
  Pencil,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { RawDocumentInspector } from '../components/materials/RawDocumentInspector';
import { MaterialFormatLogo } from '../components/ui/MaterialFormatLogo';
import { ActionButton, EmptyState, emitTactileToast } from '../components/ui/Primitives';
import { getKindLabel } from '../components/ui/TypeIcon';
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

  // 三个子页均可独立收缩
  const [filtersCollapsed, setFiltersCollapsed] = useState(false);
  const [listCollapsed, setListCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const preFocusStateRef = useRef<{ filters: boolean; list: boolean } | null>(null);

  // 左侧筛选项内部折叠态，避免纵向拥挤
  const [kindGroupOpen, setKindGroupOpen] = useState(true);
  const [domainGroupOpen, setDomainGroupOpen] = useState(true);
  const [timeGroupOpen, setTimeGroupOpen] = useState(false);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [groupingId, setGroupingId] = useState<string | null>(null);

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

  const activeIndex = activeItem
    ? filtered.findIndex((i) => i.id === activeItem.id)
    : -1;

  const hasActiveFilter =
    kindFilter !== 'all' ||
    domainFilter !== 'all' ||
    timeFilter !== 'all' ||
    onlyUngrouped ||
    searchText.trim().length > 0;

  const resetFilters = () => {
    setKindFilter('all');
    setDomainFilter('all');
    setTimeFilter('all');
    setSearchText('');
    setOnlyUngrouped(false);
  };

  const isFocusMode = filtersCollapsed && listCollapsed && !rightCollapsed;

  const handleToggleFocusMode = () => {
    if (isFocusMode) {
      const prev = preFocusStateRef.current;
      setFiltersCollapsed(prev ? prev.filters : false);
      setListCollapsed(prev ? prev.list : false);
      preFocusStateRef.current = null;
    } else {
      preFocusStateRef.current = {
        filters: filtersCollapsed,
        list: listCollapsed,
      };
      setFiltersCollapsed(true);
      setListCollapsed(true);
      setRightCollapsed(false);
    }
  };

  const stepActiveItem = (delta: -1 | 1) => {
    if (filtered.length === 0) return;
    const baseIdx = activeIndex >= 0 ? activeIndex : 0;
    const nextIdx = (baseIdx + delta + filtered.length) % filtered.length;
    navigate(`/raw/${filtered[nextIdx].id}`);
  };

  if (rawItems.length === 0) {
    return (
      <div className="gsc-page-enter mx-auto max-w-[960px] px-6 py-8">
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

  const allCollapsed = filtersCollapsed && listCollapsed && rightCollapsed;

  return (
    <div className="gsc-page-enter flex h-full w-full flex-col md:flex-row overflow-hidden bg-[var(--gsc-canvas)]">
      {/* 子页 1：筛选与分类面板（可独立收缩为 44px 窄轨） */}
      {filtersCollapsed ? (
        <aside
          aria-label="筛选面板已收起"
          className="flex md:w-[44px] shrink-0 items-center justify-between md:justify-start md:flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-3 py-2 md:px-0 md:py-3 gap-3"
        >
          <button
            type="button"
            onClick={() => setFiltersCollapsed(false)}
            className="cf-keycap relative rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--cf-orange)] transition-colors cursor-pointer"
            title="展开筛选视图"
            aria-label="展开筛选视图"
          >
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.7} />
            {hasActiveFilter && (
              <span
                aria-hidden="true"
                className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-[var(--cf-orange)]"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => setFiltersCollapsed(false)}
            className="text-[11px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] md:[writing-mode:vertical-rl] tracking-widest py-1 cursor-pointer"
          >
            筛选视图
          </button>
        </aside>
      ) : (
        <aside
          aria-label="筛选与分类"
          className="flex w-full md:w-[204px] xl:w-[222px] shrink-0 flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/65 overflow-hidden max-h-[260px] md:max-h-none"
        >
          {/* 顶部栏 */}
          <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--gsc-border-subtle)] px-4">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[13px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                筛选视图
              </span>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--cf-blue)] hover:underline shrink-0 cursor-pointer"
                  title="重置筛选条件"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  <span>重置</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setFiltersCollapsed(true)}
              className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer shrink-0"
              title="收起筛选子页"
              aria-label="收起筛选子页"
            >
              <PanelLeftClose className="h-4 w-4" strokeWidth={1.7} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-4">
            <div className="space-y-2.5">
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
                  className="cf-input-well w-full h-8 pl-8 pr-7 rounded-[7px] bg-[var(--gsc-surface)] border border-[var(--gsc-border)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                />
                {searchText && (
                  <button
                    type="button"
                    onClick={() => setSearchText('')}
                    aria-label="清空搜索"
                    className="absolute right-2 top-2 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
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
            </div>

            {/* 筛选分组：类型 */}
            <div className="space-y-1.5 pt-1 border-t border-[var(--gsc-border-subtle)]">
              <button
                type="button"
                onClick={() => setKindGroupOpen((v) => !v)}
                className="flex w-full items-center justify-between px-1 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              >
                <span>类型</span>
                {kindGroupOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
              {kindGroupOpen && (
                <div className="flex flex-col gap-0.5">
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
                      className={`text-left px-2.5 h-8 rounded-[7px] border text-[12.5px] transition-all duration-100 cursor-pointer ${
                        kindFilter === opt.id
                          ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)]/75 font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                          : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/75 hover:text-[var(--gsc-ink-primary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 筛选分组：领域 */}
            <div className="space-y-1.5 pt-1 border-t border-[var(--gsc-border-subtle)]">
              <button
                type="button"
                onClick={() => setDomainGroupOpen((v) => !v)}
                className="flex w-full items-center justify-between px-1 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              >
                <span>域 ({domains.length})</span>
                {domainGroupOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
              {domainGroupOpen && (
                <div className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => setDomainFilter('all')}
                    className={`text-left px-2.5 h-8 rounded-[7px] border text-[12.5px] transition-all duration-100 cursor-pointer ${
                      domainFilter === 'all'
                        ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)]/75 font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                        : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/75 hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    全部领域
                  </button>
                  {domains.map((dom) => (
                    <button
                      key={dom}
                      type="button"
                      onClick={() => setDomainFilter(dom)}
                      className={`text-left px-2.5 h-8 rounded-[7px] border text-[12.5px] truncate transition-all duration-100 cursor-pointer ${
                        domainFilter === dom
                          ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)]/75 font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                          : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/75 hover:text-[var(--gsc-ink-primary)]'
                      }`}
                    >
                      {dom}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 筛选分组：时间 */}
            <div className="space-y-1.5 pt-1 border-t border-[var(--gsc-border-subtle)]">
              <button
                type="button"
                onClick={() => setTimeGroupOpen((v) => !v)}
                className="flex w-full items-center justify-between px-1 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              >
                <span>时间范围</span>
                {timeGroupOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
              {timeGroupOpen && (
                <div className="flex flex-col gap-0.5">
                  {[
                    { id: 'all', label: '全部时间' },
                    { id: '24h', label: '24 小时内' },
                    { id: '7d', label: '最近 7 天' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTimeFilter(opt.id as 'all' | '24h' | '7d')}
                      className={`text-left px-2.5 h-8 rounded-[7px] border text-[12.5px] transition-all duration-100 cursor-pointer ${
                        timeFilter === opt.id
                          ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)]/75 font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                          : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/75 hover:text-[var(--gsc-ink-primary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* 子页 2：材料目录列表（可独立收缩为 44px 窄轨并附上下篇快速翻页） */}
      {listCollapsed ? (
        <aside
          aria-label="材料列表已收起"
          className="flex md:w-[44px] shrink-0 items-center justify-between md:justify-start md:flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-3 py-2 md:px-0 md:py-3 gap-2.5"
        >
          <button
            type="button"
            onClick={() => setListCollapsed(false)}
            className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--cf-orange)] transition-colors cursor-pointer"
            title="展开材料目录"
            aria-label="展开材料目录"
          >
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.7} />
          </button>

          {filtered.length > 1 && (
            <div className="flex md:flex-col items-center gap-1 md:border-y md:border-[var(--gsc-border-subtle)] md:py-1.5">
              <button
                type="button"
                onClick={() => stepActiveItem(-1)}
                className="rounded-[5px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                title="上一份材料"
                aria-label="上一份材料"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => stepActiveItem(1)}
                className="rounded-[5px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                title="下一份材料"
                aria-label="下一份材料"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setListCollapsed(false)}
            className="text-[11px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] md:[writing-mode:vertical-rl] tracking-widest py-1 cursor-pointer"
          >
            材料目录 · {filtered.length}
          </button>
        </aside>
      ) : (
        <section
          aria-label="原始材料列表"
          className={`flex flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/35 overflow-hidden ${
            rightCollapsed
              ? 'flex-1 min-w-0'
              : 'h-[280px] md:h-full w-full md:w-[270px] lg:w-[310px] xl:w-[350px] shrink-0'
          }`}
        >
          {/* 列表顶栏 */}
          <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-4">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-[14px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                原始信息
              </h1>
              <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)] shrink-0">
                {filtered.length}/{rawItems.length}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {filtersCollapsed && (
                <button
                  type="button"
                  onClick={() => setFiltersCollapsed(false)}
                  className="inline-flex items-center gap-1 rounded-[6px] px-2 h-7 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                >
                  筛选
                </button>
              )}
              <button
                type="button"
                onClick={() => setListCollapsed(true)}
                className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
                title="收起材料列表子页"
                aria-label="收起材料列表子页"
              >
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.7} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2.5 py-2.5">
            {filtered.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  description="当前筛选条件下没有匹配的原始材料。"
                  actionLabel="重置筛选"
                  onAction={resetFilters}
                />
              </div>
            ) : (
              <ul className="space-y-1">
                {filtered.map((item) => {
                  const isSelected = activeItem?.id === item.id;
                  return (
                    <li key={item.id} className="group relative">
                      {renamingId === item.id ? (
                        <div className="flex min-h-[54px] items-center gap-2 rounded-[9px] border border-[var(--cf-orange)] bg-[var(--gsc-surface)] px-3 py-2">
                          <input
                            type="text"
                            value={renameText}
                            onChange={(e) => setRenameText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                gscActions.renameItem(item.id, renameText);
                                setRenamingId(null);
                                emitTactileToast('已更新材料标题', 'success');
                              } else if (e.key === 'Escape') {
                                setRenamingId(null);
                              }
                            }}
                            autoFocus
                            className="cf-input-well flex-1 bg-[var(--gsc-surface-muted)] px-2.5 py-1 text-[13px] rounded-[6px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)]"
                          />
                          <ActionButton
                            size="sm"
                            variant="cf-primary"
                            onClick={() => {
                              gscActions.renameItem(item.id, renameText);
                              setRenamingId(null);
                              emitTactileToast('已更新材料标题', 'success');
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
                          className={`relative flex items-start gap-3 rounded-[10px] border px-3 py-2.5 transition-all duration-150 cursor-pointer ${
                            isSelected
                              ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border-strong)] shadow-[var(--shadow-card)]'
                              : 'border-transparent hover:bg-[var(--gsc-surface)]/80 hover:border-[var(--gsc-border-subtle)]'
                          }`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {item.cloudAsset?.previewDataUrl ? (
                              <div
                                className="h-8 w-8 rounded-[6px] border border-[var(--gsc-border)] flex items-center justify-center overflow-hidden p-1"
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
                              <MaterialFormatLogo item={item} size={24} />
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="text-[13.5px] font-medium text-[var(--gsc-ink-primary)] line-clamp-2 leading-[1.4]">
                              {item.title}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--gsc-ink-muted)] truncate">
                              <span className="truncate">
                                {item.storageMode === 'cloud_visual'
                                  ? '云端视觉'
                                  : getKindLabel(item.kind)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">
                                {item.cloudAsset
                                  ? formatBytes(item.cloudAsset.fileSizeBytes)
                                  : item.sourceName}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular shrink-0">
                                {formatRelativeTime(item.lastTouchedAt)}
                              </span>
                              {item.clusterIds.length === 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[var(--gsc-amber)] shrink-0">
                                    未归组
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          {/* 悬浮操作胶囊：绝对定位叠层，绝不挤压标题宽度 */}
                          <div
                            className="absolute right-2 top-2 z-10 flex items-center gap-0.5 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/95 backdrop-blur-md p-0.5 shadow-sm opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto transition-opacity duration-150"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setGroupingId(groupingId === item.id ? null : item.id)
                              }
                              className="inline-flex items-center gap-1 rounded-[5px] px-1.5 h-6 text-[11px] font-medium text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                              title="加进 Cluster"
                            >
                              <FolderPlus className="h-3 w-3" strokeWidth={1.6} />
                              <span>归组</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingId(item.id);
                                setRenameText(item.title);
                              }}
                              className="inline-flex items-center justify-center rounded-[5px] w-6 h-6 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                              title="重命名"
                              aria-label="重命名"
                            >
                              <Pencil className="h-3 w-3" strokeWidth={1.6} />
                            </button>
                          </div>
                        </div>
                      )}

                      {groupingId === item.id && (
                        <div
                          className="cf-card mt-1.5 mb-2 mx-1 p-3 space-y-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-between text-[11.5px] text-[var(--gsc-ink-muted)]">
                            <span>选择要归入的 Cluster：</span>
                            <button
                              type="button"
                              onClick={() => setGroupingId(null)}
                              className="hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                            >
                              关闭
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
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
                                    emitTactileToast(`已收入「${c.name}」`, 'success');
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
          </div>
        </section>
      )}

      {/* 子页 3：最右侧文档阅读器（10x 质感编辑阅读器，可独立收缩） */}
      {rightCollapsed ? (
        <aside
          aria-label="文档面板已收起"
          className="flex md:w-[44px] shrink-0 items-center justify-between md:justify-start md:flex-col border-t md:border-t-0 md:border-l border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-3 py-2 md:px-0 md:py-3 gap-3"
        >
          <button
            type="button"
            onClick={() => setRightCollapsed(false)}
            className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--cf-orange)] transition-colors cursor-pointer"
            title="展开文档正文"
            aria-label="展开文档正文"
          >
            <PanelRightOpen className="h-4 w-4" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            onClick={() => setRightCollapsed(false)}
            className="text-[11px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] md:[writing-mode:vertical-rl] tracking-widest py-1 cursor-pointer"
          >
            文档阅读
          </button>
        </aside>
      ) : (
        <section aria-label="文档阅读区" className="flex-1 min-w-0 h-full overflow-hidden">
          <RawDocumentInspector
            item={activeItem}
            isFocusMode={isFocusMode}
            onToggleFocusMode={handleToggleFocusMode}
            onCollapseRight={() => setRightCollapsed(true)}
          />
        </section>
      )}

      {/* 当三个子页全部被用户主动收起时，展示柔和的恢复引导区 */}
      {allCollapsed && (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
          <p className="text-[14px] text-[var(--gsc-ink-secondary)]">
            三个子页均已收起，可随时按需展开任意工作面板。
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ActionButton
              size="sm"
              variant="outline"
              onClick={() => setFiltersCollapsed(false)}
            >
              展开筛选视图
            </ActionButton>
            <ActionButton
              size="sm"
              variant="outline"
              onClick={() => setListCollapsed(false)}
            >
              展开材料目录
            </ActionButton>
            <ActionButton
              size="sm"
              variant="cf-primary"
              onClick={() => setRightCollapsed(false)}
            >
              展开文档阅读
            </ActionButton>
          </div>
        </div>
      )}
    </div>
  );
};
