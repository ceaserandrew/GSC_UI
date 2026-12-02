import React, { useEffect, useMemo, useState } from 'react';
import { LayoutGrid, List, Plus, Rows3, Search, X } from 'lucide-react';
import { CoverageMeter } from '../components/brand/CloudflareArt';
import { ActionButton, EmptyState, MemberDots } from '../components/ui/Primitives';
import { ClusterSymbol } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { ClusterTemplateId } from '../types/gsc';
import { formatRelativeTime } from '../utils/time';

const CLUSTER_TEMPLATES: Array<{
  id: ClusterTemplateId;
  label: string;
  desc: string;
  defPlaceholder: string;
}> = [
  {
    id: 'research',
    label: '产品调研',
    desc: '梳理访谈原话、踩坑经验与交付底线',
    defPlaceholder: '例如：汇总三轮用户访谈，明确首发版本的价格与功能取舍…',
  },
  {
    id: 'takeover',
    label: '接手项目',
    desc: '快速理清既有产出、被否方案与下一步卡点',
    defPlaceholder: '例如：接手既有模块后，对齐历史决策与两周内关键目标…',
  },
  {
    id: 'handoff',
    label: 'Agent 交接包',
    desc: '约定外部 Agent 输入边界、红线与最终交付物',
    defPlaceholder: '例如：给编程/研究 Agent 准备接手即可执行的约束与背景…',
  },
  {
    id: 'contrast',
    label: '分歧对照',
    desc: '拆解双方共识、核心假设冲突与各自实证',
    defPlaceholder: '例如：对比两份相反结论的备忘录，保留双视角依据…',
  },
  {
    id: 'blank',
    label: '空白项目',
    desc: '暂不预置清单，稍后再手动补充',
    defPlaceholder: '这个项目要回答什么问题、输出什么决策？',
  },
];

type ViewMode = 'wall' | 'grid' | 'table';
type SortMode = 'recent' | 'pending' | 'items';

export const ClustersPage: React.FC = () => {
  const store = useGscStore();
  const [viewMode, setViewMode] = useState<ViewMode>('wall');
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [searchText, setSearchText] = useState('');
  const [onlyPending, setOnlyPending] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDef, setNewDef] = useState('');
  const [templateId, setTemplateId] = useState<ClusterTemplateId>('research');

  useEffect(() => {
    if (!showCreate) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowCreate(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showCreate]);

  const getPendingCount = (clusterId: string) =>
    store.proposals.filter(
      (p) => p.status === 'pending' && p.targetClusterId === clusterId
    ).length;

  const getCoverage = (questions: { supportingItemIds: string[] }[]) => {
    if (questions.length === 0) return { answered: 0, total: 0, pct: 0, label: '尚无能力问题' };
    const answered = questions.filter((q) => q.supportingItemIds.length > 0).length;
    return {
      answered,
      total: questions.length,
      pct: Math.round((answered / questions.length) * 100),
      label: `已答 ${answered} / ${questions.length}`,
    };
  };

  const visibleClusters = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return [...store.clusters]
      .filter((c) => {
        if (onlyPending && getPendingCount(c.id) === 0) return false;
        if (q) {
          return (
            c.name.toLowerCase().includes(q) ||
            c.definition.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortMode === 'pending') {
          return getPendingCount(b.id) - getPendingCount(a.id);
        }
        if (sortMode === 'items') {
          return b.itemIds.length - a.itemIds.length;
        }
        return b.lastTouchedAt.localeCompare(a.lastTouchedAt);
      });
  }, [store.clusters, store.proposals, searchText, onlyPending, sortMode]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = gscActions.createCluster(newName, newDef, {
      withTemplateQuestions: templateId !== 'blank',
      templateId,
    });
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

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex items-center rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5"
            style={{ boxShadow: 'var(--gsc-well-inset)' }}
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
                  className={`inline-flex items-center gap-1.5 rounded-[4px] px-3 h-7 text-[12px] transition-all duration-75 cursor-pointer ${
                    active
                      ? 'bg-[var(--gsc-surface)] border border-[var(--gsc-border)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                      : 'border border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <ActionButton variant="cf-primary" size="sm" onClick={() => setShowCreate(true)}>
            <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>新建项目</span>
          </ActionButton>
        </div>
      </div>

      {store.clusters.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--gsc-ink-muted)]"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="筛选项目名称或定义…"
                className="cf-input-well h-8 w-56 pl-8 pr-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
              />
            </div>

            <button
              type="button"
              onClick={() => setOnlyPending((v) => !v)}
              className={`h-8 px-3 rounded-[6px] border text-[12px] transition-all duration-75 cursor-pointer ${
                onlyPending
                  ? 'bg-[var(--gsc-tau-soft)] border-[var(--gsc-tau)]/45 text-[var(--gsc-tau)] font-medium shadow-[var(--shadow-btn-secondary)]'
                  : 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] shadow-[var(--shadow-btn-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)]'
              }`}
            >
              仅看待裁决项目
            </button>
          </div>

          <div className="flex items-center gap-2 text-[12px]">
            <span className="text-[var(--gsc-ink-muted)]">排序：</span>
            <select
              aria-label="项目排序方式"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="cf-input-well h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[12px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
            >
              <option value="recent">最近更新</option>
              <option value="pending">待裁决数量优先</option>
              <option value="items">材料数量优先</option>
            </select>
          </div>
        </div>
      )}

      {store.clusters.length === 0 ? (
        <EmptyState
          description="工作台里还没有项目，建一个项目开始整理你的材料。"
          actionLabel="新建项目"
          onAction={() => setShowCreate(true)}
        />
      ) : visibleClusters.length === 0 ? (
        <EmptyState
          description="当前筛选条件下没有匹配的项目。"
          actionLabel="重置筛选"
          onAction={() => {
            setSearchText('');
            setOnlyPending(false);
          }}
        />
      ) : viewMode === 'wall' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleClusters.map((cluster) => {
            const pending = getPendingCount(cluster.id);
            const cov = getCoverage(cluster.questions);
            return (
              <button
                key={cluster.id}
                type="button"
                onClick={() => navigate(`/clusters/${cluster.id}`)}
                className="cf-card-interactive group relative flex flex-col justify-between hover:border-[var(--cf-orange)] p-5 min-h-[212px] text-left cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--gsc-ink-primary)] group-hover:text-[var(--cf-orange)] transition-colors duration-75">
                      <ClusterSymbol symbol={cluster.symbol} size={20} />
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

                <div className="pt-4 space-y-2.5">
                  {cov.total > 0 && (
                    <CoverageMeter
                      value={cov.answered}
                      max={cov.total}
                      accent={pending > 0 ? 'tau' : 'orange'}
                    />
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <MemberDots members={cluster.members} users={store.users} />
                      <span className="text-[12px] text-[var(--gsc-ink-secondary)] tabular-nums">
                        {cov.label}
                      </span>
                    </div>

                    {pending > 0 ? (
                      <span
                        className="text-[12px] font-medium text-[var(--gsc-tau)] tabular-nums"
                        title={`${pending} 条待裁决建议`}
                      >
                        {pending} 待确认
                      </span>
                    ) : (
                      <span className="text-[11px] text-[var(--gsc-ink-muted)] tabular-nums">
                        {formatRelativeTime(cluster.lastTouchedAt)}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="flex flex-col items-center justify-center gap-2 rounded-[8px] border border-dashed border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)]/55 min-h-[212px] p-5 text-[13px] text-[var(--gsc-ink-muted)] hover:border-[var(--cf-orange)] hover:text-[var(--cf-orange)] hover:bg-[var(--gsc-surface)] transition-all duration-75 cursor-pointer"
          >
            <Plus className="h-5 w-5" strokeWidth={1.5} />
            <span>新建项目</span>
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleClusters.map((cluster) => {
            const pending = getPendingCount(cluster.id);
            const cov = getCoverage(cluster.questions);
            return (
              <button
                key={cluster.id}
                type="button"
                onClick={() => navigate(`/clusters/${cluster.id}`)}
                className="cf-card-interactive group flex items-start justify-between gap-4 hover:border-[var(--cf-orange)] p-4 text-left cursor-pointer"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="group-hover:text-[var(--cf-orange)] transition-colors duration-75">
                      <ClusterSymbol symbol={cluster.symbol} size={18} />
                    </span>
                    <span className="text-[15px] font-semibold truncate">{cluster.name}</span>
                  </div>
                  <p className="text-[13px] text-[var(--gsc-ink-secondary)] line-clamp-2">
                    {cluster.definition}
                  </p>
                  {cov.total > 0 && (
                    <CoverageMeter
                      value={cov.answered}
                      max={cov.total}
                      accent={pending > 0 ? 'tau' : 'blue'}
                    />
                  )}
                  <div className="pt-1 flex items-center gap-3 text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                    <MemberDots members={cluster.members} users={store.users} />
                    <span>{cov.label}</span>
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
        <div className="cf-card overflow-x-auto overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] text-[var(--gsc-ink-muted)]">
                <th className="py-2.5 pl-4 pr-4 font-medium">项目</th>
                <th className="py-2.5 pr-4 font-medium">成员</th>
                <th className="py-2.5 pr-4 font-medium">材料</th>
                <th className="py-2.5 pr-4 font-medium">覆盖率</th>
                <th className="py-2.5 pr-4 font-medium text-right">待裁决</th>
                <th className="py-2.5 pl-4 pr-4 font-medium text-right">最近更新</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--gsc-border)] text-[13px]">
              {visibleClusters.map((cluster) => {
                const pending = getPendingCount(cluster.id);
                const cov = getCoverage(cluster.questions);
                return (
                  <tr
                    key={cluster.id}
                    onClick={() => navigate(`/clusters/${cluster.id}`)}
                    className="h-[44px] hover:bg-[var(--gsc-surface-muted)]/60 transition-colors duration-75 cursor-pointer"
                  >
                    <td className="py-2 pl-4 pr-4 font-medium">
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
                      {cov.label}
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums">
                      {pending > 0 ? (
                        <span className="font-medium text-[var(--gsc-tau)]">{pending}</span>
                      ) : (
                        <span className="inline-block h-2 w-2 rounded-full bg-[var(--gsc-border)]" />
                      )}
                    </td>
                    <td className="py-2 pl-4 pr-4 text-right tabular-nums text-[var(--gsc-ink-muted)]">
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] px-4"
          onClick={() => setShowCreate(false)}
          role="dialog"
          aria-modal="true"
          aria-label="新建项目"
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="cf-card w-full max-w-[440px] p-6 space-y-4"
            style={{ boxShadow: 'var(--shadow-overlay)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold">新建项目</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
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
                className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
              />
            </div>
            <div className="space-y-1.5">
              <div className="text-[12px] text-[var(--gsc-ink-muted)]">选择你的场景起点</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {CLUSTER_TEMPLATES.map((tpl) => {
                  const active = templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setTemplateId(tpl.id)}
                      className={`rounded-[6px] border px-2.5 py-2 text-left transition-all duration-75 cursor-pointer ${
                        active
                          ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white shadow-[var(--shadow-btn-primary)]'
                          : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)]'
                      }`}
                    >
                      <div className="text-[12px] font-medium">{tpl.label}</div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[var(--gsc-ink-muted)]">
                {CLUSTER_TEMPLATES.find((t) => t.id === templateId)?.desc}
              </p>
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] text-[var(--gsc-ink-muted)]" htmlFor="new-cluster-def">
                一句话目标（可选）
              </label>
              <textarea
                id="new-cluster-def"
                rows={3}
                value={newDef}
                onChange={(e) => setNewDef(e.target.value)}
                placeholder={
                  CLUSTER_TEMPLATES.find((t) => t.id === templateId)?.defPlaceholder
                }
                className="cf-input-well w-full p-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] resize-none focus:outline-none focus:border-[var(--cf-orange)]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <ActionButton variant="outline" onClick={() => setShowCreate(false)}>
                暂不创建
              </ActionButton>
              <ActionButton type="submit" variant="cf-primary" disabled={!newName.trim()}>
                创建项目
              </ActionButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

