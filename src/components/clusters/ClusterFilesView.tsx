import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  GitBranch,
  Monitor,
  Plus,
} from 'lucide-react';
import { gscActions } from '../../store/store';
import type { Cluster, Item } from '../../types/gsc';
import {
  projectClusterRepoTree,
  type RepoFileEntry,
} from '../../utils/clusterWorkspaceProjection';
import { formatRelativeTime } from '../../utils/time';
import { MaterialFormatLogo } from '../ui/MaterialFormatLogo';
import { ActionButton, EmptyState } from '../ui/Primitives';

interface ClusterFilesViewProps {
  cluster: Cluster;
  clusterItems: Item[];
  clusterObjects: Item[];
  selectedFileId: string | null;
  onSelectFile: (itemId: string) => void;
  onOpenDeepSource: (itemId: string) => void;
}

export const ClusterFilesView: React.FC<ClusterFilesViewProps> = ({
  cluster,
  clusterItems,
  clusterObjects,
  selectedFileId,
  onSelectFile,
  onOpenDeepSource,
}) => {
  const folderGroups = useMemo(
    () => projectClusterRepoTree(cluster, clusterItems, clusterObjects),
    [cluster, clusterItems, clusterObjects]
  );

  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});

  const allFiles = useMemo(
    () => folderGroups.flatMap((g) => g.files),
    [folderGroups]
  );

  const activeFile: RepoFileEntry | null = useMemo(() => {
    if (selectedFileId) {
      const found = allFiles.find((f) => f.id === selectedFileId);
      if (found) return found;
    }
    return allFiles[0] ?? null;
  }, [selectedFileId, allFiles]);

  const toggleFolder = (folderId: string) => {
    setCollapsedFolders((prev) => ({ ...prev, [folderId]: !prev[folderId] }));
  };

  if (allFiles.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <EmptyState
          description="当前 Cluster 尚未映射任何目录文件。导入本地资料或扩展摘录后，系统会自动按研究、规范、数据与资产建立文件树。"
          actionLabel="导入第一份材料"
          onAction={() => gscActions.openAddMaterialModal(cluster.id)}
        />
      </div>
    );
  }

  const workspaceSlug = cluster.id.replace('cluster_', 'cluster-');

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row overflow-hidden">
      {/* Left Repo Directory Tree Card (inspired by sketch preview) */}
      <div className="flex w-full md:w-[320px] lg:w-[340px] shrink-0 flex-col border-b md:border-b-0 md:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]/55">
        {/* Repo Header Strip */}
        <div className="px-4 py-3 border-b border-[var(--gsc-border-subtle)] space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--gsc-ink-primary)]">
              <Folder className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)]" strokeWidth={2.2} />
              <span>项目文件树</span>
            </div>
            <button
              type="button"
              onClick={() => gscActions.openAddMaterialModal(cluster.id)}
              className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[11px] font-semibold text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
            >
              <Plus className="h-3 w-3" strokeWidth={2.2} />
              <span>添加文件</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--gsc-ink-muted)] font-mono-tabular">
            <span className="flex items-center gap-1.5 min-w-0 truncate">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-emerald)] shrink-0" />
              <Monitor className="h-3 w-3 shrink-0" strokeWidth={2.2} />
              <span className="truncate">gsc://{workspaceSlug}</span>
            </span>
            <span className="flex items-center gap-1.5 shrink-0">
              <GitBranch className="h-3 w-3" strokeWidth={2.2} />
              <span>main</span>
              <span className="text-[var(--cf-orange)] font-bold">
                +{allFiles.length}
              </span>
            </span>
          </div>
        </div>

        {/* Scrollable Folder & File Hierarchy */}
        <div className="gsc-no-scrollbar flex-1 overflow-y-auto p-2.5 space-y-1">
          {folderGroups.map((folder) => {
            const isClosed = Boolean(collapsedFolders[folder.id]);
            return (
              <div key={folder.id} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => toggleFolder(folder.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-[8px] px-2 py-1.5 text-left hover:bg-[var(--gsc-surface-muted)]/70 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {isClosed ? (
                      <ChevronRight className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] shrink-0" strokeWidth={2.2} />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] shrink-0" strokeWidth={2.2} />
                    )}
                    {isClosed ? (
                      <Folder
                        className="h-4 w-4 shrink-0"
                        style={{ color: folder.tintColor }}
                        strokeWidth={2.2}
                      />
                    ) : (
                      <FolderOpen
                        className="h-4 w-4 shrink-0"
                        style={{ color: folder.tintColor }}
                        strokeWidth={2.2}
                      />
                    )}
                    <span className="text-[12.5px] font-bold text-[var(--gsc-ink-primary)] truncate">
                      {folder.name}
                    </span>
                  </span>
                  <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                    {folder.files.length}
                  </span>
                </button>

                {!isClosed && (
                  <ul className="pl-5 space-y-0.5">
                    {folder.files.map((file) => {
                      const isActive = activeFile?.id === file.id;
                      return (
                        <li key={file.id}>
                          <button
                            type="button"
                            onClick={() => onSelectFile(file.id)}
                            className={`flex w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-1.5 text-left cursor-pointer transition-colors ${
                              isActive
                                ? 'bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border-strong)] text-[var(--gsc-ink-primary)]'
                                : 'border border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/50 hover:text-[var(--gsc-ink-primary)]'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <MaterialFormatLogo item={file.item} size={17} />
                              <span className="truncate text-[12px] font-semibold">
                                {file.fileName}
                              </span>
                            </span>
                            <span className="flex items-center gap-1.5 shrink-0">
                              {file.selected && (
                                <span
                                  className="h-1.5 w-1.5 rounded-full bg-[var(--cf-orange)]"
                                  title="已纳入当前推理边界"
                                />
                              )}
                              <span className="text-[10.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                                {file.sizeLabel}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Inline File Preview & Boundary Inspector */}
      <div className="flex-1 min-w-0 overflow-y-auto p-5 lg:p-6">
        {activeFile && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--gsc-border-subtle)]">
              <div className="flex items-start gap-3 min-w-0">
                <MaterialFormatLogo item={activeFile.item} size={34} />
                <div className="min-w-0 space-y-1">
                  <div className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] truncate">
                    {activeFile.folderId}/{activeFile.fileName} · {activeFile.sizeLabel}
                  </div>
                  <h3 className="text-[16px] font-bold text-[var(--gsc-ink-primary)] leading-snug">
                    {activeFile.item.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)] tabular-nums">
                    <span>{activeFile.item.sourceName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeFile.item.domain}</span>
                    <span aria-hidden="true">·</span>
                    <span>更新于 {formatRelativeTime(activeFile.item.lastTouchedAt)}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {activeFile.item.category === 'raw' && (
                  <ActionButton
                    size="sm"
                    variant={activeFile.selected ? 'tau' : 'outline'}
                    onClick={() =>
                      gscActions.toggleClusterSource(cluster.id, activeFile.item.id)
                    }
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                    <span>{activeFile.selected ? '已纳入边界' : '纳入边界'}</span>
                  </ActionButton>
                )}
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => onOpenDeepSource(activeFile.item.id)}
                >
                  <span>在「来源」中深读</span>
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                </ActionButton>
              </div>
            </div>

            {activeFile.item.cloudAsset?.previewDataUrl && (
              <div
                className="rounded-[12px] border border-[var(--gsc-border)] p-4 flex items-center justify-center max-h-[220px] overflow-hidden"
                style={{
                  backgroundImage:
                    'repeating-conic-gradient(var(--gsc-surface-muted) 0% 25%, transparent 0% 50%)',
                  backgroundSize: '14px 14px',
                }}
              >
                <img
                  src={activeFile.item.cloudAsset.previewDataUrl}
                  alt={activeFile.item.title}
                  className="max-h-[190px] object-contain"
                />
              </div>
            )}

            <div className="rounded-[12px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 p-4 space-y-2">
              <div className="text-[11px] font-bold text-[var(--gsc-ink-muted)]">
                结构化摘要
              </div>
              <p className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)] leading-relaxed">
                {activeFile.item.summary}
              </p>
            </div>

            <div className="rounded-[12px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)]/70 p-4 text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed whitespace-pre-wrap">
              {activeFile.item.content}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
