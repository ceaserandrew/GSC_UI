import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightOpen,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { ObjectDocumentInspector } from '../components/objects/ObjectDocumentInspector';
import { ActionButton, EmptyState, PendingMarker } from '../components/ui/Primitives';
import { TypeIcon } from '../components/ui/TypeIcon';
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

  // 三栏独立可收缩状态（对齐 RawPage  workbench 手感）
  const [filtersCollapsed, setFiltersCollapsed] = useState(false);
  const [listCollapsed, setListCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const preFocusStateRef = useRef<{ filters: boolean; list: boolean } | null>(null);

  // 左侧筛选折叠分组
  const [kindGroupOpen, setKindGroupOpen] = useState(true);
  const [axisGroupOpen, setAxisGroupOpen] = useState(true);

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
        const hay = `${item.title} ${item.summary} ${item.content} ${item.domain} ${fieldsText}`.toLowerCase();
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

  const activeIndex = activeObj
    ? filtered.findIndex((i) => i.id === activeObj.id)
    : -1;

  const hasActiveFilter =
    groupFilter !== 'all' ||
    axisFilter !== 'all' ||
    onlyPending ||
    search.trim().length > 0;

  const resetFilters = () => {
    setGroupFilter('all');
    setAxisFilter('all');
    setOnlyPending(false);
    setSearch('');
  };

  const selectObjectById = (id: string) => {
    if (onSelectObject) {
      onSelectObject(id);
    } else {
      navigate(`/knowledge/objects/${id}`);
    }
  };

  const stepActiveObject = (delta: -1 | 1) => {
    if (filtered.length === 0) return;
    const baseIdx = activeIndex >= 0 ? activeIndex : 0;
    const nextIdx = (baseIdx + delta + filtered.length) % filtered.length;
    selectObjectById(filtered[nextIdx].id);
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

  if (objectItems.length === 0) {
    return (
      <div className={embedded ? 'p-8 max-w-[960px] mx-auto' : 'gsc-page-enter p-8 max-w-[960px] mx-auto'}>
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

  const allCollapsed = filtersCollapsed && listCollapsed && rightCollapsed;

  return (
    <div
      className={`${
        embedded ? '' : 'gsc-page-enter '
      }flex h-full w-full flex-col md:flex-row overflow-hidden bg-[var(--gsc-canvas)]`}
    >
      {/* 子页 1：对象筛选面板（可独立收缩为 44px 窄轨） */}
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
          aria-label="对象筛选与维度"
          className="flex w-full md:w-[208px] xl:w-[224px] shrink-0 flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/65 overflow-hidden max-h-[260px] md:max-h-none"
        >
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
                  className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] absolute left-2.5 top-2.5 pointer-events-none"
                  strokeWidth={1.5}
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索标题、正文或字段…"
                  className="cf-input-well w-full h-8 pl-8 pr-7 rounded-[7px] bg-[var(--gsc-surface)] border border-[var(--gsc-border)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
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

              <label className="flex items-center gap-2 px-1 text-[12px] text-[var(--gsc-ink-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyPending}
                  onChange={(e) => setOnlyPending(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--cf-orange)] cursor-pointer"
                />
                <span>仅看含待裁决建议</span>
              </label>
            </div>

            {/* 对象类型筛选 */}
            <div className="space-y-1.5 pt-1 border-t border-[var(--gsc-border-subtle)]">
              <button
                type="button"
                onClick={() => setKindGroupOpen((v) => !v)}
                className="flex w-full items-center justify-between px-1 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              >
                <span>对象类型</span>
                {kindGroupOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
              {kindGroupOpen && (
                <div className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => setGroupFilter('all')}
                    className={`flex w-full items-center justify-between px-2.5 h-8 rounded-[7px] border text-[12.5px] transition-all duration-100 cursor-pointer ${
                      groupFilter === 'all'
                        ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)]/75 font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                        : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/75 hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    <span>全部对象</span>
                    <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)]">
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
                        className={`flex w-full items-center justify-between px-2.5 h-8 rounded-[7px] border text-[12.5px] transition-all duration-100 cursor-pointer ${
                          groupFilter === g.kind
                            ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)]/75 font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                            : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/75 hover:text-[var(--gsc-ink-primary)]'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <TypeIcon kind={g.kind} size={13} />
                          <span>{g.label}</span>
                        </span>
                        <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)]">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 四轴维度筛选 */}
            <div className="space-y-1.5 pt-1 border-t border-[var(--gsc-border-subtle)]">
              <button
                type="button"
                onClick={() => setAxisGroupOpen((v) => !v)}
                className="flex w-full items-center justify-between px-1 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              >
                <span>四轴维度</span>
                {axisGroupOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </button>
              {axisGroupOpen && (
                <div className="flex flex-wrap gap-1 px-0.5">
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
              )}
            </div>
          </div>
        </aside>
      )}

      {/* 子页 2：对象目录列表（可独立收缩为 44px 窄轨并支持上/下快速切换） */}
      {listCollapsed ? (
        <aside
          aria-label="对象列表已收起"
          className="flex md:w-[44px] shrink-0 items-center justify-between md:justify-start md:flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-3 py-2 md:px-0 md:py-3 gap-2.5"
        >
          <button
            type="button"
            onClick={() => setListCollapsed(false)}
            className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--cf-orange)] transition-colors cursor-pointer"
            title="展开对象目录"
            aria-label="展开对象目录"
          >
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.7} />
          </button>

          {filtered.length > 1 && (
            <div className="flex md:flex-col items-center gap-1 md:border-y md:border-[var(--gsc-border-subtle)] md:py-1.5">
              <button
                type="button"
                onClick={() => stepActiveObject(-1)}
                className="rounded-[5px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                title="上一个对象"
                aria-label="上一个对象"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => stepActiveObject(1)}
                className="rounded-[5px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                title="下一个对象"
                aria-label="下一个对象"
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
            对象目录 · {filtered.length}
          </button>
        </aside>
      ) : (
        <section
          aria-label="结构化对象目录"
          className={`flex flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/35 overflow-hidden ${
            rightCollapsed
              ? 'flex-1 min-w-0'
              : 'h-[260px] md:h-full w-full md:w-[270px] lg:w-[310px] xl:w-[340px] shrink-0'
          }`}
        >
          <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-4">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                结构化对象
              </h2>
              <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)] shrink-0">
                {filtered.length}/{objectItems.length}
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
                title="收起对象目录子页"
                aria-label="收起对象目录子页"
              >
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.7} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-4">
            {store.lastVerdict && (
              <div className="cf-card flex items-center justify-between gap-2 px-3 py-2 text-[11.5px]">
                <span className="text-[var(--gsc-ink-secondary)] truncate">
                  已{store.lastVerdict.decision === 'accepted' ? '采用' : '跳过'}「
                  {store.lastVerdict.proposalTitle}」
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => gscActions.undoLastVerdict()}
                    className="inline-flex items-center gap-0.5 font-medium text-[var(--cf-orange)] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>撤回</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => gscActions.dismissLastVerdict()}
                    className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    aria-label="关闭撤回提示"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {filtered.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  description="当前筛选条件下没有匹配的结构化对象。"
                  actionLabel="重置筛选条件"
                  onAction={resetFilters}
                />
              </div>
            ) : (
              GROUPS.filter((g) => groupFilter === 'all' || groupFilter === g.kind).map((g) => {
                const groupRows = filtered.filter((i) => i.kind === g.kind);
                if (groupRows.length === 0) return null;
                return (
                  <div key={g.kind} className="space-y-1">
                    <div className="flex items-center justify-between px-2.5 text-[11px] font-semibold tracking-wider text-[var(--gsc-ink-muted)] uppercase">
                      <span>{g.label}</span>
                      <span className="font-mono-tabular">{groupRows.length}</span>
                    </div>
                    <ul className="space-y-1">
                      {groupRows.map((obj) => {
                        const isSelected = activeObj?.id === obj.id;
                        const objPending = store.proposals.filter(
                          (p) => p.targetItemId === obj.id && p.status === 'pending'
                        ).length;
                        return (
                          <li key={obj.id}>
                            <button
                              type="button"
                              onClick={() => selectObjectById(obj.id)}
                              className={`flex w-full items-start justify-between gap-2.5 px-3 py-2.5 text-left rounded-[10px] border transition-all duration-150 cursor-pointer ${
                                isSelected
                                  ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border-strong)] shadow-[var(--shadow-card)]'
                                  : 'border-transparent hover:bg-[var(--gsc-surface)]/80 hover:border-[var(--gsc-border-subtle)]'
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <TypeIcon
                                  kind={obj.kind}
                                  size={15}
                                  className="mt-0.5 shrink-0 text-[var(--gsc-ink-muted)]"
                                />
                                <div className="min-w-0 space-y-1">
                                  <div className="text-[13.5px] font-medium text-[var(--gsc-ink-primary)] line-clamp-2 leading-[1.4]">
                                    {obj.title}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[var(--gsc-ink-muted)]">
                                    <span>{obj.domain}</span>
                                    {obj.axis && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>{obj.axis}轴</span>
                                      </>
                                    )}
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono-tabular">
                                      {formatRelativeTime(obj.lastTouchedAt)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              {objPending > 0 && (
                                <span className="shrink-0 pt-0.5">
                                  <PendingMarker label={`${objPending}`} />
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* 子页 3：最右侧 10x 编辑级对象文档阅读器（支持专注阅读与独立收起） */}
      {rightCollapsed ? (
        <aside
          aria-label="对象文档面板已收起"
          className="flex md:w-[44px] shrink-0 items-center justify-between md:justify-start md:flex-col border-t md:border-t-0 md:border-l border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-3 py-2 md:px-0 md:py-3 gap-3"
        >
          <button
            type="button"
            onClick={() => setRightCollapsed(false)}
            className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--cf-orange)] transition-colors cursor-pointer"
            title="展开对象文档正文"
            aria-label="展开对象文档正文"
          >
            <PanelRightOpen className="h-4 w-4" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            onClick={() => setRightCollapsed(false)}
            className="text-[11px] font-medium text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] md:[writing-mode:vertical-rl] tracking-widest py-1 cursor-pointer"
          >
            对象文档
          </button>
        </aside>
      ) : (
        <section aria-label="对象文档阅读区" className="flex-1 min-w-0 h-full overflow-hidden">
          <ObjectDocumentInspector
            item={activeObj}
            isFocusMode={isFocusMode}
            onToggleFocusMode={handleToggleFocusMode}
            onCollapseRight={() => setRightCollapsed(true)}
            onSelectObject={selectObjectById}
          />
        </section>
      )}

      {/* 当三个子页全部被收起时，展示快速恢复引导 */}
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
              展开对象目录
            </ActionButton>
            <ActionButton
              size="sm"
              variant="cf-primary"
              onClick={() => setRightCollapsed(false)}
            >
              展开对象文档
            </ActionButton>
          </div>
        </div>
      )}
    </div>
  );
};
