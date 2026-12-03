import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { CfCornerTicks } from '../components/brand/CloudflareArt';
import { ActionButton, EmptyState } from '../components/ui/Primitives';
import { TypeIcon, getKindLabel } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { AxisType } from '../types/gsc';

const AXES: AxisType[] = ['信息', '轨迹', '方向', '立场'];

interface LightupPageProps {
  embedded?: boolean;
}

export const LightupPage: React.FC<LightupPageProps> = ({ embedded = false }) => {
  const store = useGscStore();
  const currentUser = store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];

  const [search, setSearch] = useState('');
  const [unclusteredFirst, setUnclusteredFirst] = useState(true);

  const candidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = store.items
      .filter((i) => i.category === 'raw' && i.storageMode !== 'ephemeral_pending_purge')
      .filter((i) => {
        if (!q) return true;
        return (
          i.title.toLowerCase().includes(q) ||
          i.summary.toLowerCase().includes(q) ||
          i.sourceName.toLowerCase().includes(q)
        );
      });
    return [...list].sort((a, b) => {
      if (unclusteredFirst) {
        const aUn = a.clusterIds.length === 0 ? 0 : 1;
        const bUn = b.clusterIds.length === 0 ? 0 : 1;
        if (aUn !== bUn) return aUn - bUn;
      }
      return b.lastTouchedAt.localeCompare(a.lastTouchedAt);
    });
  }, [store.items, search, unclusteredFirst]);

  const [selectedItemId, setSelectedItemId] = useState<string>(candidates[0]?.id ?? '');
  const selectedItem = candidates.find((i) => i.id === selectedItemId) ?? candidates[0];

  const [customTitle, setCustomTitle] = useState<string>(selectedItem?.title ?? '');
  const [selectedAxis, setSelectedAxis] = useState<AxisType>(selectedItem?.axis ?? '信息');
  const [targetClusterId, setTargetClusterId] = useState<string>(
    store.clusters[0]?.id ?? ''
  );
  const [completedBanner, setCompletedBanner] = useState(false);

  // 内联新建项目
  const [creatingCluster, setCreatingCluster] = useState(false);
  const [newClusterName, setNewClusterName] = useState('');

  const targetCluster = store.clusters.find((c) => c.id === targetClusterId) ?? store.clusters[0];

  if (
    store.items.filter((i) => i.category === 'raw' && i.storageMode !== 'ephemeral_pending_purge')
      .length === 0 ||
    store.clusters.length === 0
  ) {
    return (
      <div className={embedded ? 'max-w-[960px]' : 'gsc-page-enter max-w-[960px]'}>
        {!embedded && (
          <h1 className="text-[28px] font-semibold tracking-tight mb-6">手动点亮</h1>
        )}
        <EmptyState
          description="需要至少一条材料与一个 Cluster 才能执行手动归类。"
          actionLabel="前往 Cluster 列表"
          onAction={() => navigate('/clusters')}
        />
      </div>
    );
  }

  const handleSelectItem = (id: string) => {
    setSelectedItemId(id);
    const found = candidates.find((i) => i.id === id);
    if (found) {
      setCustomTitle(found.title);
      setSelectedAxis(found.axis ?? '信息');
    }
    setCompletedBanner(false);
  };

  const handleCreateInlineCluster = () => {
    const clean = newClusterName.trim();
    if (!clean) return;
    const created = gscActions.createCluster(clean, '', { withTemplateQuestions: true });
    setTargetClusterId(created.id);
    setNewClusterName('');
    setCreatingCluster(false);
    setCompletedBanner(false);
  };

  const handleApply = () => {
    if (!selectedItem || !targetCluster) return;
    gscActions.lightupItem(selectedItem.id, customTitle, targetCluster.id, selectedAxis);
    setCompletedBanner(true);
  };

  const previousClusters = (selectedItem?.clusterIds ?? [])
    .map((cid) => store.clusters.find((c) => c.id === cid)?.name)
    .filter(Boolean) as string[];

  return (
    <div className={`${embedded ? '' : 'gsc-page-enter '}max-w-[1100px] space-y-6`}>
      {!embedded && (
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">手动点亮</h1>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-6">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[13px] font-semibold">
                1 · 选中条目（全部 {candidates.length} 条）
              </div>
              <label className="inline-flex items-center gap-1.5 text-[12px] text-[var(--gsc-ink-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={unclusteredFirst}
                  onChange={(e) => setUnclusteredFirst(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--cf-orange)] cursor-pointer"
                />
                <span>未归组材料优先</span>
              </label>
            </div>

            <div className="relative">
              <Search
                className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] absolute left-3 top-2.5 pointer-events-none"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="筛选待点亮的材料标题或来源…"
                className="cf-input-well w-full h-8 pl-8 pr-7 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-2 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  aria-label="清空材料搜索"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              )}
            </div>

            <div className="cf-card max-h-[260px] overflow-y-auto p-2 space-y-1">
              {candidates.length === 0 ? (
                <div className="py-6 text-center text-[12px] text-[var(--gsc-ink-muted)]">
                  没有匹配的材料，请调整搜索关键词。
                </div>
              ) : (
                candidates.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectItem(item.id)}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-[6px] border px-3 h-10 text-left text-[13px] transition-all duration-75 cursor-pointer ${
                      selectedItem?.id === item.id
                        ? 'bg-[var(--gsc-surface-muted)] border-[var(--cf-orange)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                        : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/70'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <TypeIcon kind={item.kind} size={14} className="shrink-0" />
                      <span className="truncate">{item.title}</span>
                    </span>
                    <span className="shrink-0 text-[11px] tabular-nums text-[var(--gsc-ink-muted)]">
                      {item.clusterIds.length === 0
                        ? '未归组'
                        : `已归 ${item.clusterIds.length} 项`}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-2">
              <label htmlFor="lightup-title" className="block text-[13px] font-semibold">
                2 · 输入名称与标定四轴
              </label>
              <input
                id="lightup-title"
                type="text"
                value={customTitle}
                onChange={(e) => {
                  setCustomTitle(e.target.value);
                  setCompletedBanner(false);
                }}
                className="cf-input-well w-full h-10 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[14px] focus:outline-none focus:border-[var(--cf-orange)]"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[12px] text-[var(--gsc-ink-muted)]">四轴归属：</span>
              <div className="flex flex-wrap gap-1.5">
                {AXES.map((ax) => (
                  <button
                    key={ax}
                    type="button"
                    onClick={() => {
                      setSelectedAxis(ax);
                      setCompletedBanner(false);
                    }}
                    className={`px-3 h-8 rounded-[6px] border text-[12px] cursor-pointer transition-all duration-75 ${
                      selectedAxis === ax
                        ? 'bg-[var(--cf-orange-soft)] border-[var(--cf-orange)] text-[var(--gsc-ink-primary)] font-medium shadow-[var(--shadow-btn-secondary)]'
                        : 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] shadow-[var(--shadow-btn-secondary)] hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    {ax}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-[13px] font-semibold">3 · 确认归类</div>
              <button
                type="button"
                onClick={() => setCreatingCluster((v) => !v)}
                className="inline-flex items-center gap-1 text-[12px] text-[var(--cf-blue)] hover:underline cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>新建 Cluster</span>
              </button>
            </div>

            {creatingCluster && (
              <div className="cf-card flex items-center gap-2 p-2.5">
                <input
                  type="text"
                  value={newClusterName}
                  onChange={(e) => setNewClusterName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCreateInlineCluster();
                    }
                  }}
                  placeholder="输入新 Cluster 名称…"
                  className="cf-input-well flex-1 h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
                />
                <ActionButton
                  size="sm"
                  variant="cf-primary"
                  disabled={!newClusterName.trim()}
                  onClick={handleCreateInlineCluster}
                >
                  创建并选中
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setCreatingCluster(false);
                    setNewClusterName('');
                  }}
                >
                  放弃
                </ActionButton>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {store.clusters.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setTargetClusterId(c.id);
                    setCompletedBanner(false);
                  }}
                  className={`px-3 h-9 rounded-[6px] border text-[13px] cursor-pointer transition-all duration-75 ${
                    targetCluster?.id === c.id
                      ? 'bg-[var(--cf-orange-soft)] border-[var(--cf-orange)] text-[var(--gsc-ink-primary)] font-medium shadow-[var(--shadow-btn-secondary)]'
                      : 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] shadow-[var(--shadow-btn-secondary)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 flex items-center gap-3">
            <ActionButton
              variant="cf-primary"
              disabled={!selectedItem || !targetCluster}
              onClick={handleApply}
            >
              <Check className="h-4 w-4" strokeWidth={1.5} />
              <span>完成点亮归类</span>
            </ActionButton>
            {completedBanner && targetCluster && (
              <ActionButton
                variant="outline"
                onClick={() => navigate(`/clusters/${targetCluster.id}`)}
              >
                打开「{targetCluster.name}」查看
              </ActionButton>
            )}
          </div>
        </div>

        <aside className="cf-card relative p-6 space-y-5 h-fit lg:sticky lg:top-6">
          <CfCornerTicks />
          <div className="text-[12px] text-[var(--gsc-ink-muted)]">
            实时预览 · 归类后将变成
          </div>

          {selectedItem && targetCluster ? (
            <div className="cf-panel p-5 space-y-4">
              <div className="flex items-center justify-between text-[12px] text-[var(--gsc-ink-muted)]">
                <span>目标 Cluster：{targetCluster.name}</span>
                <span>
                  {getKindLabel(selectedItem.kind)} · {selectedAxis}轴
                </span>
              </div>
              <div className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
                {customTitle.trim() || selectedItem.title}
              </div>
              <p className="text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                {selectedItem.summary}
              </p>

              <div className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 py-2 text-[12px] space-y-1 shadow-[var(--shadow-card)]">
                <div className="text-[var(--gsc-ink-muted)]">
                  归属变更前：
                  <span className="text-[var(--gsc-ink-secondary)]">
                    {previousClusters.length > 0 ? previousClusters.join('、') : '未归属任何 Cluster'}
                  </span>
                </div>
                <div className="text-[var(--gsc-ink-primary)] font-medium">
                  归属变更后：
                  {previousClusters.includes(targetCluster.name)
                    ? previousClusters.join('、')
                    : [...previousClusters, targetCluster.name].join('、')}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--gsc-border)] flex items-center justify-between text-[12px] text-[var(--gsc-ink-muted)]">
                <span>操作者：{currentUser?.name ?? 'Ceaser'}（人工确认，无待确认标记）</span>
                <span className="tabular-nums">
                  Cluster 材料将变为{' '}
                  {targetCluster.itemIds.includes(selectedItem.id)
                    ? targetCluster.itemIds.length
                    : targetCluster.itemIds.length + 1}{' '}
                  份
                </span>
              </div>
            </div>
          ) : (
            <div className="text-[13px] text-[var(--gsc-ink-muted)]">
              请先从左侧选择一条待点亮的材料。
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
