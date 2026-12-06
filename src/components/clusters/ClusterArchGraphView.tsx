import React, { useMemo, useState } from 'react';
import {
  Clock,
  Code2,
  ExternalLink,
  Maximize2,
  Minus,
  MoreHorizontal,
  Plus,
  Terminal,
} from 'lucide-react';
import { navigate } from '../../router';
import type {
  Cluster,
  ExtensionGatewayState,
  Item,
  Proposal,
} from '../../types/gsc';
import {
  projectClusterArchitectureGraph,
  type ArchDeploymentNode,
  type ArchSourceBranch,
} from '../../utils/clusterWorkspaceProjection';
import { formatRelativeTime } from '../../utils/time';

interface ClusterArchGraphViewProps {
  cluster: Cluster;
  clusterItems: Item[];
  clusterObjects: Item[];
  pendingProposals: Proposal[];
  extension: ExtensionGatewayState;
  onFilterByItemIds: (firstItemId: string | undefined) => void;
  onOpenOverviewDoc: () => void;
  onOpenPassport: () => void;
  onOpenGovernance: (tab: 'proposals' | 'members' | 'traces') => void;
}

const CANVAS_WIDTH = 940;
const CANVAS_HEIGHT = 600;

export const ClusterArchGraphView: React.FC<ClusterArchGraphViewProps> = ({
  cluster,
  clusterItems,
  clusterObjects,
  pendingProposals,
  extension,
  onFilterByItemIds,
  onOpenOverviewDoc,
  onOpenPassport,
  onOpenGovernance,
}) => {
  const [zoom, setZoom] = useState(1);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const graph = useMemo(
    () =>
      projectClusterArchitectureGraph(
        cluster,
        clusterItems,
        clusterObjects,
        pendingProposals,
        extension
      ),
    [cluster, clusterItems, clusterObjects, pendingProposals, extension]
  );

  // Deterministic node coordinates for clean symmetrical bezier topology
  const layout = useMemo(() => {
    const rootW = 288;
    const rootH = 138;
    const rootX = (CANVAS_WIDTH - rootW) / 2;
    const rootY = 30;

    const branchCount = Math.max(1, graph.sourceBranches.length);
    const branchW = branchCount >= 4 ? 208 : 236;
    const branchH = 136;
    const branchGap = 20;
    const totalBranchRowW =
      branchCount * branchW + (branchCount - 1) * branchGap;
    const branchStartX = (CANVAS_WIDTH - totalBranchRowW) / 2;
    const branchY = 230;

    const branches = graph.sourceBranches.map((b, i) => ({
      node: b,
      x: branchStartX + i * (branchW + branchGap),
      y: branchY,
      w: branchW,
      h: branchH,
    }));

    const deployCount = graph.deploymentTargets.length;
    const deployW = 208;
    const deployH = 136;
    const deployGap = 20;
    const totalDeployRowW =
      deployCount * deployW + (deployCount - 1) * deployGap;
    const deployStartX = (CANVAS_WIDTH - totalDeployRowW) / 2;
    const deployY = 432;

    const deployments = graph.deploymentTargets.map((d, i) => ({
      node: d,
      x: deployStartX + i * (deployW + deployGap),
      y: deployY,
      w: deployW,
      h: deployH,
    }));

    return {
      root: { x: rootX, y: rootY, w: rootW, h: rootH },
      branches,
      deployments,
    };
  }, [graph]);

  const statusDotColor = (tone: 'emerald' | 'amber' | 'muted' | 'orange') => {
    if (tone === 'emerald') return 'bg-[#22C55E]';
    if (tone === 'amber') return 'bg-[var(--gsc-amber)]';
    if (tone === 'orange') return 'bg-[var(--cf-orange)]';
    return 'bg-[var(--gsc-ink-muted)]';
  };

  const handleDeploymentAction = (dep: ArchDeploymentNode) => {
    if (dep.actionType === 'passport') {
      onOpenPassport();
      return;
    }
    if (dep.actionType === 'extension') {
      navigate('/extension');
      return;
    }
    if (dep.actionType === 'members') {
      onOpenGovernance('members');
      return;
    }
    navigate('/sync');
  };

  const handleBranchAction = (branch: ArchSourceBranch) => {
    onFilterByItemIds(branch.itemIds[0]);
  };

  return (
    <div className="gsc-arch-dot-canvas relative flex h-full min-h-[460px] flex-col overflow-hidden">
      {/* Top-Left Subtle Topology Title + Status Legend */}
      <div className="pointer-events-none absolute left-4 top-4 z-20 flex flex-wrap items-center gap-3 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-3 py-1.5 backdrop-blur-md text-[11px] text-[var(--gsc-ink-secondary)]">
        <span className="font-bold text-[var(--gsc-ink-primary)]">
          来源分布与部署拓扑
        </span>
        <span aria-hidden="true" className="text-[var(--gsc-ink-muted)]">
          ·
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
          <span>已同步 / 运行中</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-amber)]" />
          <span>草稿 / 待处理</span>
        </span>
      </div>

      {/* Top-Right Zoom Controls */}
      <div className="absolute right-4 top-4 z-20 flex items-center gap-1 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 p-1 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.1).toFixed(2))))}
          className="rounded-[6px] p-1 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
          title="缩小"
          aria-label="缩小架构图"
        >
          <Minus className="h-3.5 w-3.5" strokeWidth={2.2} />
        </button>
        <span className="px-1.5 text-[11px] font-mono-tabular text-[var(--gsc-ink-secondary)]">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))}
          className="rounded-[6px] p-1 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
          title="放大"
          aria-label="放大架构图"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
        </button>
        <button
          type="button"
          onClick={() => setZoom(1)}
          className="rounded-[6px] p-1 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
          title="重置视图缩放"
          aria-label="重置缩放"
        >
          <Maximize2 className="h-3.5 w-3.5" strokeWidth={2.2} />
        </button>
      </div>

      {/* Scrollable / Centered Graph Plane */}
      <div className="flex-1 overflow-auto flex items-center justify-center p-6 pt-14">
        <div
          className="relative shrink-0 transition-transform duration-200 ease-out origin-center"
          style={{
            width: `${CANVAS_WIDTH}px`,
            height: `${CANVAS_HEIGHT}px`,
            transform: `scale(${zoom})`,
          }}
        >
          {/* SVG Cubic Bézier Edges */}
          <svg
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
            className="pointer-events-none absolute inset-0 z-0"
            aria-hidden="true"
          >
            {/* Tier 1 (Cluster Root) -> Tier 2 (Source Branches) */}
            {layout.branches.map((b) => {
              const x1 = layout.root.x + layout.root.w / 2;
              const y1 = layout.root.y + layout.root.h;
              const x2 = b.x + b.w / 2;
              const y2 = b.y;
              const midY = (y1 + y2) / 2;
              const isHighlighted =
                hoveredNodeId === graph.root.id || hoveredNodeId === b.node.id;
              return (
                <path
                  key={`edge-root-${b.node.id}`}
                  d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                  fill="none"
                  stroke={
                    isHighlighted
                      ? 'var(--cf-orange)'
                      : 'rgba(148, 163, 184, 0.34)'
                  }
                  strokeWidth={isHighlighted ? 1.8 : 1.25}
                  className="transition-colors duration-200"
                />
              );
            })}

            {/* Tier 2 / Root Trunk -> Tier 3 (Deployment Targets) */}
            {layout.deployments.map((dep, idx) => {
              const sourceAnchor =
                layout.branches[idx % layout.branches.length] ?? null;
              const x1 = sourceAnchor
                ? sourceAnchor.x + sourceAnchor.w / 2
                : layout.root.x + layout.root.w / 2;
              const y1 = sourceAnchor
                ? sourceAnchor.y + sourceAnchor.h
                : layout.root.y + layout.root.h;
              const x2 = dep.x + dep.w / 2;
              const y2 = dep.y;
              const midY = (y1 + y2) / 2;
              const isHighlighted =
                hoveredNodeId === dep.node.id ||
                (sourceAnchor && hoveredNodeId === sourceAnchor.node.id);
              return (
                <path
                  key={`edge-deploy-${dep.node.id}`}
                  d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                  fill="none"
                  stroke={
                    isHighlighted
                      ? 'var(--cf-blue)'
                      : 'rgba(148, 163, 184, 0.28)'
                  }
                  strokeWidth={isHighlighted ? 1.8 : 1.2}
                  strokeDasharray={
                    dep.node.statusTone === 'amber' ? '4 4' : undefined
                  }
                  className="transition-colors duration-200"
                />
              );
            })}
          </svg>

          {/* Tier 1: Root Cluster Core Card */}
          <div
            onMouseEnter={() => setHoveredNodeId(graph.root.id)}
            onMouseLeave={() => setHoveredNodeId(null)}
            style={{
              left: `${layout.root.x}px`,
              top: `${layout.root.y}px`,
              width: `${layout.root.w}px`,
              height: `${layout.root.h}px`,
            }}
            className="gsc-arch-node absolute z-10 flex flex-col justify-between p-3.5"
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-[var(--gsc-ink-muted)]">
                  {graph.root.kicker}
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--gsc-ink-primary)]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${statusDotColor(
                      graph.root.statusTone
                    )}`}
                  />
                  <span>{graph.root.statusLabel}</span>
                </span>
              </div>
              <div className="font-mono-tabular text-[13px] font-bold text-[var(--gsc-ink-primary)] truncate">
                {graph.root.slug}
              </div>
              <p className="text-[11.5px] text-[var(--gsc-ink-secondary)] line-clamp-1">
                {graph.root.title} · 边界 {graph.root.selectedCount}/{graph.root.totalCount}
              </p>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[var(--gsc-ink-muted)] tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span>Objects</span>
                <span className="inline-block h-2 w-2 rounded-[2px] bg-[#22C55E]" />
                <span className="font-mono-tabular text-[var(--gsc-ink-primary)]">
                  {graph.root.objectCount}
                </span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" strokeWidth={2.2} />
                <span>{formatRelativeTime(graph.root.lastTouchedAt)}</span>
              </span>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--gsc-border-subtle)] text-[11px] font-semibold text-[var(--gsc-ink-secondary)]">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenGovernance('traces')}
                  className="inline-flex items-center gap-1 hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                >
                  <Terminal className="h-3 w-3" strokeWidth={2.2} />
                  <span>Logs</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenOverviewDoc}
                  className="inline-flex items-center gap-1 hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                >
                  <Code2 className="h-3 w-3" strokeWidth={2.2} />
                  <span>Overview</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => onOpenGovernance('proposals')}
                className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                title="查看提案与治理"
                aria-label="查看提案与治理"
              >
                <MoreHorizontal className="h-3.5 w-3.5" strokeWidth={2.2} />
              </button>
            </div>
          </div>

          {/* Tier 2: Source Distribution Cards */}
          {layout.branches.length === 0 ? (
            <div
              style={{
                left: `${(CANVAS_WIDTH - 280) / 2}px`,
                top: '230px',
                width: '280px',
              }}
              className="gsc-arch-node absolute z-10 p-4 text-center space-y-1.5"
            >
              <div className="text-[11px] font-semibold text-[var(--gsc-ink-muted)]">
                Source Distribution
              </div>
              <div className="text-[13px] font-bold text-[var(--gsc-ink-primary)]">
                暂无来源分布节点
              </div>
              <p className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                从左侧资料库导入材料后自动映射来源拓扑
              </p>
            </div>
          ) : (
            layout.branches.map(({ node, x, y, w, h }) => (
              <div
                key={node.id}
                onMouseEnter={() => setHoveredNodeId(node.id)}
                onMouseLeave={() => setHoveredNodeId(null)}
                style={{ left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }}
                className="gsc-arch-node absolute z-10 flex flex-col justify-between p-3.5"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-[var(--gsc-ink-muted)] truncate">
                      {node.kicker}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--gsc-ink-primary)] shrink-0">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${statusDotColor(
                          node.statusTone
                        )}`}
                      />
                      <span>{node.statusLabel}</span>
                    </span>
                  </div>
                  <div className="font-mono-tabular text-[12.5px] font-bold text-[var(--gsc-ink-primary)] truncate">
                    {node.slug}
                  </div>
                  <p className="text-[11.5px] text-[var(--gsc-ink-secondary)] line-clamp-1">
                    {node.title}
                  </p>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[var(--gsc-ink-muted)] tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <span>Files</span>
                    <span className="inline-block h-2 w-2 rounded-[2px] bg-[#22C55E]" />
                    <span className="font-mono-tabular text-[var(--gsc-ink-primary)]">
                      {node.selectedCount}/{node.itemCount}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" strokeWidth={2.2} />
                    <span>{formatRelativeTime(node.lastTouchedAt)}</span>
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--gsc-border-subtle)] text-[11px] font-semibold text-[var(--gsc-ink-secondary)]">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleBranchAction(node)}
                      className="inline-flex items-center gap-1 hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      <ExternalLink className="h-3 w-3" strokeWidth={2.2} />
                      <span>查看材料</span>
                    </button>
                  </div>
                  <span className="text-[10.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                    {node.itemCount} 份
                  </span>
                </div>
              </div>
            ))
          )}

          {/* Tier 3: Deployment & Endpoint Cards */}
          {layout.deployments.map(({ node, x, y, w, h }) => (
            <div
              key={node.id}
              onMouseEnter={() => setHoveredNodeId(node.id)}
              onMouseLeave={() => setHoveredNodeId(null)}
              style={{ left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }}
              className="gsc-arch-node absolute z-10 flex flex-col justify-between p-3.5"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-[var(--gsc-ink-muted)] truncate">
                    {node.kicker}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--gsc-ink-primary)] shrink-0">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${statusDotColor(
                        node.statusTone
                      )}`}
                    />
                    <span>{node.statusLabel}</span>
                  </span>
                </div>
                <div className="font-mono-tabular text-[12.5px] font-bold text-[var(--gsc-ink-primary)] truncate">
                  {node.slug}
                </div>
                <p className="text-[11.5px] text-[var(--gsc-ink-secondary)] line-clamp-1">
                  {node.title}
                </p>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[var(--gsc-ink-muted)] tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span>{node.metricLabel}</span>
                  <span
                    className={`inline-block h-2 w-2 rounded-[2px] ${statusDotColor(
                      node.statusTone
                    )}`}
                  />
                  <span className="font-mono-tabular text-[var(--gsc-ink-primary)]">
                    {node.metricValue}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" strokeWidth={2.2} />
                  <span>{formatRelativeTime(node.updatedAt)}</span>
                </span>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[var(--gsc-border-subtle)] text-[11px] font-semibold text-[var(--gsc-ink-secondary)]">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleDeploymentAction(node)}
                    className="inline-flex items-center gap-1 hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  >
                    <Terminal className="h-3 w-3" strokeWidth={2.2} />
                    <span>{node.primaryActionLabel}</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenGovernance('traces')}
                  className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  title="查看运行日志"
                >
                  {node.secondaryActionLabel}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
