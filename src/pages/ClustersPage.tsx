import React, { useEffect, useState } from 'react';
import { LayoutGrid, List, Plus, Rows3, X } from 'lucide-react';
import { ActionButton, EmptyState, MemberDots } from '../components/ui/Primitives';
import { ClusterSymbol } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import { formatRelativeTime } from '../utils/time';

type ViewMode = 'wall' | 'grid' | 'table';

function getClusterSemanticTint(id: string, isDark: boolean): string {
  const lightTints = ['#F5F2EE', '#EFF2F5', '#F3F4F0', '#F4F1F5', '#F5F4EE'];
  const darkTints = ['#201E1B', '#1B1F23', '#1D1E1B', '#1F1C21', '#201F1A'];
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) % lightTints.length;
  }
  return isDark ? darkTints[hash] : lightTints[hash];
}

export const ClustersPage: React.FC = () => {
  const store = useGscStore();
  const [viewMode, setViewMode] = useState<ViewMode>('wall');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDef, setNewDef] = useState('');

  useEffect(() => {
    if (!showCreate) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowCreate(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showCreate]);

  const isDark = store.settings.theme === 'dark';

  const getPendingCount = (clusterId: string) =>
    store.proposals.filter(
      (p) => p.status === 'pending' && p.targetClusterId === clusterId
    ).length;

  const getCoverageText = (questions: { supportingItemIds: string[] }[]) => {
    if (questions.length === 0) return '尚无能力问题';
    const answered = questions.filter((q) => q.supportingItemIds.length > 0).length;
    return `已答 ${answered} / ${questions.length}`;
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = gscActions.createCluster(newName, newDef);
    setNewName('');
    setNewDef('');
    setShowCreate(false);
    navigate(`/clusters/${created.id}`);
  };

  return (
    <div className="gsc-page-enter space-y-6 max-w-[1200px]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">项目</h1>
          <p className="mt-1 text-[13px] text-[var(--gsc-ink-muted)]">
            一批材料、待回答的能力问题与可追溯的裁决痕迹。
          </p>
        </div>

        {/* 墙 / 网格 / 表格 三态无刷新切换 */}
        <div className="flex items-center gap-3">
          <div
            className="inline-flex items-center rounded-[8px] bg-[var(--gsc-surface)] p-1"
            role="tablist"
            aria-label="项目视图切换"
          >
            {[
              { id: 'wall', label: '书脊墙', icon: Rows3 },
              { id: 'grid', label: '网格', icon: LayoutGrid },
              { id: 'table', label: '表格', icon: List },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setViewMode(tab.id as ViewMode)}
                  className={`inline-flex items-center gap-1.5 rounded-[8px] px-3 h-7 text-[12px] transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--gsc-canvas)] font-medium text-[var(--gsc-ink-primary)]'
                      : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <ActionButton variant="primary" size="sm" onClick={() => setShowCreate(true)}>
            <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>新建项目</span>
          </ActionButton>
        </div>
      </div>

      {store.clusters.length === 0 ? (
        <EmptyState
          description="工作台里还没有项目，建一个项目开始整理你的材料。"
          actionLabel="新建项目"
          onAction={() => setShowCreate(true)}
        />
      ) : viewMode === 'wall' ? (
        /* 书脊墙（默认）：卡片不描边，用语义底色 + 自绘符号区分 */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {store.clusters.map((cluster) => {
            const pending = getPendingCount(cluster.id);
            const tint = getClusterSemanticTint(cluster.id, isDark);
            return (
              <button
                key={cluster.id}
                type="button"
                onClick={() => navigate(`/clusters/${cluster.id}`)}
                style={{ backgroundColor: tint }}
                className="group relative flex flex-col justify-between rounded-[12px] p-5 min-h-[210px] text-left transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--gsc-ink-primary)]">
                      <ClusterSymbol symbol={cluster.symbol} size={22} />
                    </span>
                    <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                      {cluster.itemIds.length} 份材料
                    </span>
                  </div>
                  <h2 className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
                    {cluster.name}
                  </h2>
                  <p className="text-[13px] text-[var(--gsc-ink-secondary)] line-clamp-2 leading-relaxed">
                    {cluster.definition}
                  </p>
                </div>

                <div className="pt-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <MemberDots members={cluster.members} users={store.users} />
                    <span className="text-[12px] text-[var(--gsc-ink-secondary)] tabular-nums">
                      {getCoverageText(cluster.questions)}
                    </span>
                  </div>

                  {/* 右下角待裁决提案数（0 时显示灰点，不显示 0） */}
                  {pending > 0 ? (
                    <span
                      className="text-[12px] font-medium text-[var(--gsc-tau)] tabular-nums"
                      title={`${pending} 条待裁决建议`}
                    >
                      {pending}
                    </span>
                  ) : (
                    <span
                      className="h-2 w-2 rounded-full bg-[var(--gsc-border)]"
                      title="暂无待裁决建议"
                      aria-label="暂无待裁决建议"
                    />
                  )}
                </div>
              </button>
            );
          })}

          {/* + 新建虚线卡 */}
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="flex flex-col items-center justify-center gap-2 rounded-[12px] border border-dashed border-[var(--gsc-border)] min-h-[210px] p-5 text-[13px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface)]/50 transition-colors cursor-pointer"
          >
            <Plus className="h-5 w-5" strokeWidth={1.5} />
            <span>新建项目</span>
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {store.clusters.map((cluster) => {
            const pending = getPendingCount(cluster.id);
            const tint = getClusterSemanticTint(cluster.id, isDark);
            return (
              <button
                key={cluster.id}
                type="button"
                onClick={() => navigate(`/clusters/${cluster.id}`)}
                style={{ backgroundColor: tint }}
                className="flex items-start justify-between gap-4 rounded-[12px] p-4 text-left transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <ClusterSymbol symbol={cluster.symbol} size={18} />
                    <span className="text-[15px] font-semibold truncate">{cluster.name}</span>
                  </div>
                  <p className="text-[13px] text-[var(--gsc-ink-secondary)] line-clamp-2">
                    {cluster.definition}
                  </p>
                  <div className="pt-2 flex items-center gap-3 text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                    <MemberDots members={cluster.members} users={store.users} />
                    <span>{getCoverageText(cluster.questions)}</span>
                    <span>·</span>
                    <span>{cluster.itemIds.length} 份材料</span>
                  </div>
                </div>
                <div className="shrink-0 pt-1">
                  {pending > 0 ? (
                    <span className="text-[12px] font-medium text-[var(--gsc-tau)] tabular-nums">
                      {pending}
                    </span>
                  ) : (
                    <span className="inline-block h-2 w-2 rounded-full bg-[var(--gsc-border)]" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        /* 表格态 */
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--gsc-border)] text-[12px] text-[var(--gsc-ink-muted)]">
                <th className="py-2.5 font-medium">项目</th>
                <th className="py-2.5 font-medium">成员</th>
                <th className="py-2.5 font-medium">材料</th>
                <th className="py-2.5 font-medium">覆盖率</th>
                <th className="py-2.5 font-medium text-right">待裁决</th>
                <th className="py-2.5 font-medium text-right">最近更新</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--gsc-border)] text-[13px]">
              {store.clusters.map((cluster) => {
                const pending = getPendingCount(cluster.id);
                return (
                  <tr
                    key={cluster.id}
                    onClick={() => navigate(`/clusters/${cluster.id}`)}
                    className="h-[44px] hover:bg-[var(--gsc-surface)]/70 transition-colors cursor-pointer"
                  >
                    <td className="py-2 pr-4 font-medium">
                      <span className="inline-flex items-center gap-2">
                        <ClusterSymbol symbol={cluster.symbol} size={16} />
                        <span>{cluster.name}</span>
                      </span>
                    </td>
                    <td className="py-2 pr-4">
                      <MemberDots members={cluster.members} users={store.users} />
                    </td>
                    <td className="py-2 pr-4 tabular-nums text-[var(--gsc-ink-secondary)]">
                      {cluster.itemIds.length} 份
                    </td>
                    <td className="py-2 pr-4 tabular-nums text-[var(--gsc-ink-secondary)]">
                      {getCoverageText(cluster.questions)}
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums">
                      {pending > 0 ? (
                        <span className="font-medium text-[var(--gsc-tau)]">{pending}</span>
                      ) : (
                        <span className="inline-block h-2 w-2 rounded-full bg-[var(--gsc-border)]" />
                      )}
                    </td>
                    <td className="py-2 text-right tabular-nums text-[var(--gsc-ink-muted)]">
                      {formatRelativeTime(cluster.lastTouchedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* 新建项目弹层 */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 px-4"
          onClick={() => setShowCreate(false)}
          role="dialog"
          aria-modal="true"
          aria-label="新建项目"
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-[12px] bg-[var(--gsc-canvas)] p-6 space-y-4 border border-[var(--gsc-border)]"
            style={{ boxShadow: 'var(--shadow-overlay)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold">新建项目</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-[8px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)]"
                aria-label="关闭"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] text-[var(--gsc-ink-muted)]" htmlFor="new-cluster-name">
                项目名称
              </label>
              <input
                id="new-cluster-name"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="例如：Q4 渠道调研与定价实验"
                autoFocus
                className="w-full h-9 px-3 rounded-[8px] bg-[var(--gsc-surface)] text-[13px]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] text-[var(--gsc-ink-muted)]" htmlFor="new-cluster-def">
                一句话定义（可选）
              </label>
              <textarea
                id="new-cluster-def"
                rows={3}
                value={newDef}
                onChange={(e) => setNewDef(e.target.value)}
                placeholder="这个项目要回答什么问题、输出什么决策？"
                className="w-full p-3 rounded-[8px] bg-[var(--gsc-surface)] text-[13px] resize-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <ActionButton variant="ghost" onClick={() => setShowCreate(false)}>
                暂不创建
              </ActionButton>
              <ActionButton type="submit" variant="primary" disabled={!newName.trim()}>
                创建项目
              </ActionButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
