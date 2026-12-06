import React, { useState } from 'react';
import {
  Check,
  Eye,
  FolderMinus,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
} from 'lucide-react';
import { gscActions } from '../../store/store';
import type { Cluster, Item } from '../../types/gsc';
import { MaterialFormatLogo } from '../ui/MaterialFormatLogo';
import { ActionButton, EmptyState } from '../ui/Primitives';

export type LeftSourceFilter = 'all' | 'selected' | 'draft' | 'shared';

interface MaterialLibraryPaneProps {
  cluster: Cluster;
  clusterItems: Item[];
  filteredSources: Item[];
  draftCount: number;
  unattachedGlobalItems: Item[];
  sourceFilter: LeftSourceFilter;
  sourceSearch: string;
  collapsed: boolean;
  activeFocusedItemId: string | null;
  onToggleCollapse: (collapsed: boolean) => void;
  onChangeFilter: (filter: LeftSourceFilter) => void;
  onChangeSearch: (q: string) => void;
  onOpenItem: (itemId: string) => void;
}

export const MaterialLibraryPane: React.FC<MaterialLibraryPaneProps> = ({
  cluster,
  clusterItems,
  filteredSources,
  draftCount,
  unattachedGlobalItems,
  sourceFilter,
  sourceSearch,
  collapsed,
  activeFocusedItemId,
  onToggleCollapse,
  onChangeFilter,
  onChangeSearch,
  onOpenItem,
}) => {
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [newMatTitle, setNewMatTitle] = useState('');
  const [newMatContent, setNewMatContent] = useState('');
  const [dragOverLeft, setDragOverLeft] = useState(false);

  const allSelected =
    clusterItems.length > 0 &&
    cluster.selectedSourceIds.length === clusterItems.length;

  const handleDropFiles = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverLeft(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      files.forEach((f) => {
        gscActions.addMaterialToCluster(cluster.id, {
          title: f.name.replace(/\.[^.]+$/, ''),
          kind: 'file',
          content: `从本地拖入文件：${f.name}（${Math.max(1, Math.round(f.size / 1024))} KB）。`,
        });
      });
    } else {
      const droppedText = e.dataTransfer.getData('text/plain');
      if (droppedText) {
        gscActions.addMaterialToCluster(cluster.id, {
          title: droppedText.slice(0, 28),
          kind: 'document',
          content: droppedText,
        });
      }
    }
  };

  const handleAddNewMaterial = () => {
    if (!newMatTitle.trim()) return;
    gscActions.addMaterialToCluster(cluster.id, {
      title: newMatTitle,
      kind: 'document',
      content: newMatContent.trim() || undefined,
    });
    setNewMatTitle('');
    setNewMatContent('');
    setShowAddMenu(false);
  };

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => onToggleCollapse(false)}
        className="flex w-full lg:w-8 shrink-0 flex-row lg:flex-col items-center justify-between rounded-[14px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-4 py-2.5 lg:px-0 lg:py-4 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)] transition-colors cursor-pointer"
        title="展开资料库"
        aria-label="展开资料库"
      >
        <PanelLeftOpen className="h-3.5 w-3.5" strokeWidth={2.2} />
        <span className="text-[11px] font-bold tabular-nums tracking-widest lg:[writing-mode:vertical-rl]">
          资料库 · {clusterItems.length} 份（已选 {cluster.selectedSourceIds.length}）
        </span>
        <span className="h-3" />
      </button>
    );
  }

  return (
    <aside
      onDragOver={(e) => {
        e.preventDefault();
        setDragOverLeft(true);
      }}
      onDragLeave={() => setDragOverLeft(false)}
      onDrop={handleDropFiles}
      className={`flex w-full lg:w-[292px] shrink-0 flex-col rounded-[16px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/65 transition-colors max-h-[380px] lg:max-h-none overflow-hidden ${
        dragOverLeft ? 'border-[var(--gsc-tau)] bg-[var(--gsc-tau-soft)]/30' : ''
      }`}
    >
      {/* Header + Controls */}
      <div className="p-3.5 space-y-2.5 border-b border-[var(--gsc-border-subtle)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="text-[14px] font-bold text-[var(--gsc-ink-primary)]">
              资料库
            </span>
            <span className="text-[12px] font-semibold text-[var(--gsc-ink-muted)] tabular-nums">
              {clusterItems.length} 份
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => gscActions.openAddMaterialModal(cluster.id)}
              className="rounded-[6px] px-2 h-7 text-[11.5px] font-bold text-[var(--cf-orange)] hover:bg-[var(--cf-orange-soft)] transition-colors duration-75 cursor-pointer whitespace-nowrap"
              title="上传文件并智能分流"
            >
              + 导入
            </button>
            <button
              type="button"
              onClick={() => setShowAddMenu((v) => !v)}
              className="rounded-[6px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
              title="快速文本录入或关联已有材料"
              aria-label="快速文本录入或关联已有材料"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
            </button>
            <button
              type="button"
              onClick={() => onToggleCollapse(true)}
              className="rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
              title="折叠资料库"
              aria-label="折叠资料库"
            >
              <PanelLeftClose className="h-3.5 w-3.5" strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {showAddMenu && (
          <div className="cf-card p-3 space-y-2.5">
            <div className="text-[12px] font-bold text-[var(--gsc-ink-primary)]">
              录入或关联材料（支持直接拖入文件）
            </div>
            <input
              type="text"
              value={newMatTitle}
              onChange={(e) => setNewMatTitle(e.target.value)}
              placeholder="输入材料标题…"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newMatTitle.trim()) {
                  handleAddNewMaterial();
                }
              }}
              className="cf-input-well w-full h-8 px-2.5 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)]"
            />
            <textarea
              rows={2}
              value={newMatContent}
              onChange={(e) => setNewMatContent(e.target.value)}
              placeholder="可选：粘贴正文摘要或关键原话…"
              className="cf-input-well w-full p-2 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)] resize-none"
            />
            <div className="flex justify-end gap-1.5">
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={() => setShowAddMenu(false)}
              >
                收起
              </ActionButton>
              <ActionButton
                size="sm"
                variant="cf-primary"
                disabled={!newMatTitle.trim()}
                onClick={handleAddNewMaterial}
              >
                导入并勾选
              </ActionButton>
            </div>
            {unattachedGlobalItems.length > 0 && (
              <div className="pt-1.5 border-t border-[var(--gsc-border)] space-y-1">
                <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                  从全局原始库关联：
                </div>
                <div className="max-h-24 overflow-y-auto space-y-0.5">
                  {unattachedGlobalItems.slice(0, 6).map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => {
                        gscActions.addMaterialToCluster(cluster.id, {
                          existingItemId: it.id,
                        });
                        setShowAddMenu(false);
                      }}
                      className="block w-full text-left truncate rounded-[6px] px-2 py-1 text-[12px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                    >
                      + {it.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4 Segmented Tabs */}
        <div
          className="grid grid-cols-4 gap-0.5 rounded-[8px] bg-[var(--gsc-surface-muted)] p-0.5 border border-[var(--gsc-border)]"
          style={{ boxShadow: 'var(--gsc-well-inset)' }}
          role="tablist"
          aria-label="资料库筛选"
        >
          {(
            [
              { id: 'all', label: '全部' },
              { id: 'selected', label: '已选' },
              {
                id: 'draft',
                label: draftCount > 0 ? `草稿${draftCount}` : '草稿',
              },
              { id: 'shared', label: '跨项目' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={sourceFilter === tab.id}
              onClick={() => onChangeFilter(tab.id)}
              className={`h-7 rounded-[6px] text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all duration-100 ${
                sourceFilter === tab.id
                  ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] border border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)]'
                  : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search + Select All */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search
              className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--gsc-ink-muted)]"
              strokeWidth={2.2}
            />
            <input
              type="text"
              value={sourceSearch}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder="搜索材料…"
              className="cf-input-well w-full h-8 pl-8 pr-2.5 rounded-[8px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
            />
          </div>
          <button
            type="button"
            onClick={() => gscActions.toggleAllClusterSources(cluster.id)}
            className="text-[11.5px] font-semibold text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] whitespace-nowrap cursor-pointer px-1.5"
          >
            {allSelected ? '全不选' : '全选'}
          </button>
        </div>

        {sourceFilter === 'draft' && draftCount > 0 && (
          <div className="flex items-center justify-between pt-0.5 text-[11px]">
            <span className="text-[var(--gsc-ink-muted)]">
              {draftCount} 份随手草稿待清理
            </span>
            <button
              type="button"
              onClick={() => gscActions.confirmClusterDrafts(cluster.id)}
              className="font-bold text-[var(--cf-orange)] hover:underline cursor-pointer"
            >
              全部转正
            </button>
          </div>
        )}
      </div>

      {/* Logo-First Material Rows (Checkbox + Format Logo + Title + Hover Actions) */}
      <div className="gsc-no-scrollbar flex-1 overflow-y-auto p-2 space-y-1">
        {filteredSources.length === 0 ? (
          <div className="p-2">
            <EmptyState
              description={
                clusterItems.length === 0
                  ? '这个 Cluster 还没有材料。'
                  : '当前筛选下没有匹配材料。'
              }
              actionLabel={
                clusterItems.length === 0 ? '导入第一份材料' : '显示全部来源'
              }
              onAction={() => {
                if (clusterItems.length === 0) {
                  setShowAddMenu(true);
                } else {
                  onChangeFilter('all');
                  onChangeSearch('');
                }
              }}
            />
          </div>
        ) : (
          filteredSources.map((item) => {
            const checked = cluster.selectedSourceIds.includes(item.id);
            const isFocused = activeFocusedItemId === item.id;
            const sharedAcross = item.clusterIds.length > 1;
            return (
              <div
                key={item.id}
                className={`group flex h-[44px] items-center gap-2 rounded-[10px] border px-2.5 transition-all duration-100 ${
                  isFocused
                    ? 'bg-[var(--gsc-tau-soft)]/35 border-[var(--gsc-tau)]/55 shadow-[var(--shadow-card)]'
                    : checked
                    ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)]'
                    : 'border-transparent hover:bg-[var(--gsc-surface-muted)]/60'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    gscActions.toggleClusterSource(cluster.id, item.id)
                  }
                  aria-label={`勾选 ${item.title}`}
                  className="h-3.5 w-3.5 accent-[var(--cf-orange)] cursor-pointer shrink-0 rounded"
                />

                <button
                  type="button"
                  onClick={() => onOpenItem(item.id)}
                  title={item.title}
                  className="flex flex-1 items-center gap-2.5 min-w-0 text-left cursor-pointer"
                >
                  {item.cloudAsset?.previewDataUrl ? (
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] border border-[var(--gsc-border)] overflow-hidden p-0.5"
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
                    </span>
                  ) : (
                    <MaterialFormatLogo item={item} size={22} />
                  )}

                  <span className="truncate text-[12.5px] font-semibold text-[var(--gsc-ink-primary)] group-hover:text-[var(--gsc-ink-primary)]">
                    {item.title}
                  </span>

                  {(item.isDraft || sharedAcross) && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                        item.isDraft
                          ? 'bg-[var(--gsc-tau)]'
                          : 'bg-[var(--cf-blue)]'
                      }`}
                      title={item.isDraft ? '草稿' : '跨项目复用材料'}
                    />
                  )}
                </button>

                {/* Hover Quick Actions */}
                <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                  {item.isDraft && (
                    <button
                      type="button"
                      onClick={() => gscActions.confirmDraftItem(item.id)}
                      className="p-1 rounded-[6px] text-[var(--gsc-tau)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                      title="转为正式材料"
                      aria-label={`转正 ${item.title}`}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenItem(item.id)}
                    className="p-1 rounded-[6px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                    title="在工作台打开"
                    aria-label={`打开 ${item.title}`}
                  >
                    <Eye className="h-3.5 w-3.5" strokeWidth={2.2} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      gscActions.removeMaterialFromCluster(cluster.id, item.id)
                    }
                    className="p-1 rounded-[6px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                    title="从当前 Cluster 移出"
                    aria-label={`移出 ${item.title}`}
                  >
                    <FolderMinus className="h-3.5 w-3.5" strokeWidth={2.2} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Boundary Summary */}
      <div className="px-3.5 py-2.5 border-t border-[var(--gsc-border-subtle)] text-[11px] font-semibold text-[var(--gsc-ink-muted)] flex items-center justify-between">
        <span>勾选即推理边界</span>
        <span className="font-mono-tabular tabular-nums">
          {cluster.selectedSourceIds.length}/{clusterItems.length}
        </span>
      </div>
    </aside>
  );
};
