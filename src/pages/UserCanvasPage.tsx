import React, { useMemo, useRef, useState } from 'react';
import { Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { GammaSpirit, TauSpirit } from '../components/brand/BrandAssets';
import { CfCornerTicks } from '../components/brand/CloudflareArt';
import { ActionButton } from '../components/ui/Primitives';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';

function getZoomLevelInfo(zoom: number): {
  code: 'L0' | 'L1' | 'L2' | 'L3';
  label: string;
  desc: string;
} {
  if (zoom < 0.72) {
    return { code: 'L0', label: 'L0 肖像', desc: '覆盖率形状与整体认知轮廓' };
  }
  if (zoom < 1.05) {
    return { code: 'L1', label: 'L1 聚落', desc: '碎片按所属 Cluster 成组聚合' };
  }
  if (zoom < 1.4) {
    return { code: 'L2', label: 'L2 条目', desc: '单条可拖动画像断言' };
  }
  return { code: 'L3', label: 'L3 证据', desc: '向下穿透至原始支撑材料' };
}

const ZOOM_PRESETS = [
  { label: 'L0' as const, z: 0.55 },
  { label: 'L1' as const, z: 0.85 },
  { label: 'L2' as const, z: 1.15 },
  { label: 'L3' as const, z: 1.55 },
];

export const UserCanvasPage: React.FC = () => {
  const store = useGscStore();
  const [zoom, setZoom] = useState(1.15);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [panning, setPanning] = useState(false);

  const dragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const panStart = useRef<{ sx: number; sy: number; ox: number; oy: number }>({
    sx: 0,
    sy: 0,
    ox: 0,
    oy: 0,
  });
  const canvasRef = useRef<HTMLDivElement>(null);

  // 新增断言表单状态
  const [addingAssertion, setAddingAssertion] = useState(false);
  const [newClusterLabel, setNewClusterLabel] = useState(store.clusters[0]?.name ?? '自定义画像断言');
  const [newAssertionText, setNewAssertionText] = useState('');
  const [newEvidenceId, setNewEvidenceId] = useState('');

  const level = getZoomLevelInfo(zoom);

  // 动态计算四轴覆盖率（由 items 四轴分布 + 能力问题回答率实时驱动）
  const axisMetrics = useMemo(() => {
    const rawTotal = Math.max(1, store.items.length);
    const totalQuestions = store.clusters.reduce((acc, c) => acc + c.questions.length, 0);
    const answeredQuestions = store.clusters.reduce(
      (acc, c) => acc + c.questions.filter((q) => q.supportingItemIds.length > 0).length,
      0
    );
    const cqBonus = totalQuestions > 0 ? Math.round((answeredQuestions / totalQuestions) * 28) : 0;

    const calcPct = (axis: '信息' | '轨迹' | '方向' | '立场') => {
      const count = store.items.filter((i) => i.axis === axis).length;
      const base = Math.round((count / rawTotal) * 140) + 32 + cqBonus;
      return Math.max(25, Math.min(96, base));
    };

    return {
      info: calcPct('信息'),
      trajectory: calcPct('轨迹'),
      direction: calcPct('方向'),
      stance: calcPct('立场'),
    };
  }, [store.items, store.clusters]);

  // 动态生成 L0 轮廓多边形顶点（中心 180,110，最大半径 X:136, Y:86）
  const polygonPoints = useMemo(() => {
    const cx = 180;
    const cy = 110;
    const topY = Math.round(cy - (axisMetrics.info / 100) * 86);
    const rightX = Math.round(cx + (axisMetrics.trajectory / 100) * 136);
    const bottomY = Math.round(cy + (axisMetrics.stance / 100) * 86);
    const leftX = Math.round(cx - (axisMetrics.direction / 100) * 136);
    return `${cx},${topY} ${rightX},${cy} ${cx},${bottomY} ${leftX},${cy}`;
  }, [axisMetrics]);

  // 动态找出含未回答能力问题的项目作为占位卡跳转目标
  const nextNeedEvidenceClusterId = useMemo(() => {
    const target = store.clusters.find((c) =>
      c.questions.some((q) => q.supportingItemIds.length === 0)
    );
    return target?.id;
  }, [store.clusters]);

  const rawItems = useMemo(
    () =>
      store.items.filter(
        (i) => i.category === 'raw' && i.storageMode !== 'ephemeral_pending_purge'
      ),
    [store.items]
  );

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    setZoom((z) => Math.min(1.8, Math.max(0.45, Number((z + delta).toFixed(2)))));
  };

  const handlePointerDownCanvas = (e: React.PointerEvent) => {
    if (level.code !== 'L2' && level.code !== 'L3') return;
    setPanning(true);
    panStart.current = {
      sx: e.clientX,
      sy: e.clientY,
      ox: panOffset.x,
      oy: panOffset.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMoveCanvas = (e: React.PointerEvent) => {
    if (!panning) return;
    setPanOffset({
      x: Math.round(panStart.current.ox + (e.clientX - panStart.current.sx)),
      y: Math.round(panStart.current.oy + (e.clientY - panStart.current.sy)),
    });
  };

  const handlePointerUpCanvas = () => {
    setPanning(false);
  };

  const handlePointerDownCard = (e: React.PointerEvent, id: string, x: number, y: number) => {
    e.stopPropagation();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    setDraggingId(id);
    dragOffset.current = {
      dx: e.clientX - rect.left - (x + panOffset.x),
      dy: e.clientY - rect.top - (y + panOffset.y),
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMoveCard = (e: React.PointerEvent, id: string) => {
    if (draggingId !== id) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nextX = Math.max(
      24,
      Math.min(1100, e.clientX - rect.left - panOffset.x - dragOffset.current.dx)
    );
    const nextY = Math.max(
      24,
      Math.min(680, e.clientY - rect.top - panOffset.y - dragOffset.current.dy)
    );
    gscActions.updateCanvasFragmentPosition(id, Math.round(nextX), Math.round(nextY));
  };

  const handlePointerUpCard = () => {
    setDraggingId(null);
  };

  const handleResetView = () => {
    setZoom(1.15);
    setPanOffset({ x: 0, y: 0 });
  };

  const handleCreateAssertion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAssertionText.trim()) return;
    gscActions.addCanvasFragment({
      clusterLabel: newClusterLabel,
      assertion: newAssertionText,
      evidenceItemId: newEvidenceId || undefined,
    });
    setNewAssertionText('');
    setNewEvidenceId('');
    setAddingAssertion(false);
    if (zoom < 1.05) {
      setZoom(1.15);
    }
  };

  const groupedL1 = useMemo(() => {
    const map = new Map<string, typeof store.canvasFragments>();
    store.canvasFragments.forEach((f) => {
      const list = map.get(f.clusterLabel) ?? [];
      list.push(f);
      map.set(f.clusterLabel, list);
    });
    return Array.from(map.entries());
  }, [store.canvasFragments]);

  return (
    <div className="gsc-page-enter flex flex-col h-[calc(100vh-52px)] w-full overflow-hidden">
      <div className="cf-glass-bar shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-6 py-3">
        <div className="flex items-center gap-3">
          <h1 className="text-[16px] font-semibold">用户画像画布</h1>
          <span className="text-[var(--gsc-ink-muted)]" aria-hidden="true">/</span>
          <span className="text-[13px] font-medium text-[var(--cf-orange)]">
            {level.label}
          </span>
          <span className="text-[12px] text-[var(--gsc-ink-muted)] hidden md:inline">
            {level.desc}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 顶栏显式 L0-L3 切换 */}
          <div
            className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 text-[12px]"
            style={{ boxShadow: 'var(--gsc-well-inset)' }}
          >
            {ZOOM_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setZoom(preset.z)}
                className={`px-2.5 h-7 rounded-[4px] border cursor-pointer transition-all duration-75 ${
                  level.code === preset.label
                    ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                    : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <ActionButton size="sm" variant="outline" onClick={handleResetView}>
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>视角归位</span>
          </ActionButton>

          <ActionButton
            size="sm"
            variant="cf-primary"
            onClick={() => setAddingAssertion((v) => !v)}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>新增画像断言</span>
          </ActionButton>
        </div>
      </div>

      <div
        ref={canvasRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDownCanvas}
        onPointerMove={handlePointerMoveCanvas}
        onPointerUp={handlePointerUpCanvas}
        className={`relative flex-1 overflow-hidden bg-[var(--gsc-canvas)] cf-dot-grid select-none ${
          level.code === 'L2' || level.code === 'L3'
            ? panning
              ? 'cursor-grabbing'
              : 'cursor-grab'
            : ''
        }`}
        style={{
          backgroundPosition: `${panOffset.x}px ${panOffset.y}px`,
        }}
      >
        {/* 新增画像断言浮层 */}
        {addingAssertion && (
          <form
            onSubmit={handleCreateAssertion}
            onPointerDown={(e) => e.stopPropagation()}
            className="cf-card absolute left-6 top-5 z-30 w-[340px] p-4 space-y-3"
            style={{ boxShadow: 'var(--shadow-overlay)' }}
          >
            <div className="flex items-center justify-between">
              <div className="text-[13px] font-semibold">新增画像断言</div>
              <button
                type="button"
                onClick={() => setAddingAssertion(false)}
                className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                aria-label="关闭新增断言"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-[var(--gsc-ink-muted)]">所属聚落 / Cluster</label>
              <input
                type="text"
                value={newClusterLabel}
                onChange={(e) => setNewClusterLabel(e.target.value)}
                list="canvas-cluster-options"
                className="cf-input-well w-full h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
              />
              <datalist id="canvas-cluster-options">
                {store.clusters.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-[var(--gsc-ink-muted)]">断言内容</label>
              <textarea
                rows={3}
                value={newAssertionText}
                onChange={(e) => setNewAssertionText(e.target.value)}
                placeholder="例如：面对高风险变更时坚持先保留对比快照…"
                className="cf-input-well w-full px-2.5 py-2 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] resize-none focus:outline-none focus:border-[var(--cf-orange)]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] text-[var(--gsc-ink-muted)]">
                支撑材料（可选，用于 L3 穿透）
              </label>
              <select
                value={newEvidenceId}
                onChange={(e) => setNewEvidenceId(e.target.value)}
                className="cf-input-well w-full h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
              >
                <option value="">暂不绑定原始材料</option>
                {rawItems.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={() => setAddingAssertion(false)}
              >
                放弃
              </ActionButton>
              <ActionButton
                type="submit"
                size="sm"
                variant="cf-primary"
                disabled={!newAssertionText.trim()}
              >
                添加到画布
              </ActionButton>
            </div>
          </form>
        )}

        {/* L0 肖像层 */}
        <div
          className="absolute inset-0 flex items-center justify-center transition-opacity duration-250 pointer-events-none"
          style={{ opacity: level.code === 'L0' ? 1 : 0 }}
        >
          <div className="cf-card relative flex flex-col items-center gap-6 pointer-events-auto px-10 py-8">
            <CfCornerTicks />
            <div className="flex items-center gap-6">
              <TauSpirit size={64} />
              <GammaSpirit size={56} />
            </div>
            <svg width="360" height="220" viewBox="0 0 360 220" aria-label="画像覆盖率轮廓">
              <defs>
                <radialGradient id="canvas-radar-halo" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--cf-orange)" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="var(--cf-orange)" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="canvas-radar-fill" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="var(--cf-orange)" stopOpacity="0.30" />
                  <stop offset="100%" stopColor="var(--gsc-tau)" stopOpacity="0.16" />
                </linearGradient>
              </defs>
              <circle cx="180" cy="110" r="88" fill="url(#canvas-radar-halo)" />
              <line x1="180" y1="24" x2="180" y2="196" stroke="var(--gsc-border-strong)" strokeDasharray="3 3" strokeWidth="1" />
              <line x1="44" y1="110" x2="316" y2="110" stroke="var(--gsc-border-strong)" strokeDasharray="3 3" strokeWidth="1" />
              <polygon
                points="180,24 316,110 180,196 44,110"
                fill="none"
                stroke="var(--gsc-border-strong)"
                strokeWidth="1"
              />
              <polygon
                points="180,58 265,110 180,165 95,110"
                fill="none"
                stroke="var(--gsc-border)"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <polygon
                points="180,84 222,110 180,136 138,110"
                fill="none"
                stroke="var(--gsc-border)"
                strokeDasharray="2 3"
                strokeWidth="0.9"
              />
              <polygon
                points={polygonPoints}
                fill="url(#canvas-radar-fill)"
                stroke="var(--cf-orange)"
                strokeWidth="1.75"
              />
              <circle cx="180" cy={Math.round(110 - (axisMetrics.info / 100) * 86)} r="3.5" fill="var(--cf-orange)" stroke="var(--gsc-surface)" strokeWidth="1.5" />
              <circle cx={Math.round(180 + (axisMetrics.trajectory / 100) * 136)} cy="110" r="3.5" fill="var(--cf-orange)" stroke="var(--gsc-surface)" strokeWidth="1.5" />
              <circle cx="180" cy={Math.round(110 + (axisMetrics.stance / 100) * 86)} r="3.5" fill="var(--gsc-tau)" stroke="var(--gsc-surface)" strokeWidth="1.5" />
              <circle cx={Math.round(180 - (axisMetrics.direction / 100) * 136)} cy="110" r="3.5" fill="var(--cf-blue)" stroke="var(--gsc-surface)" strokeWidth="1.5" />
              <text x="180" y="16" textAnchor="middle" fill="var(--gsc-ink-primary)" fontSize="12" className="font-mono-tabular">
                信息 · {axisMetrics.info}%
              </text>
              <text x="322" y="114" textAnchor="start" fill="var(--gsc-ink-primary)" fontSize="12" className="font-mono-tabular">
                轨迹 · {axisMetrics.trajectory}%
              </text>
              <text x="180" y="214" textAnchor="middle" fill="var(--gsc-ink-primary)" fontSize="12" className="font-mono-tabular">
                立场 · {axisMetrics.stance}%
              </text>
              <text x="38" y="114" textAnchor="end" fill="var(--gsc-ink-primary)" fontSize="12" className="font-mono-tabular">
                方向 · {axisMetrics.direction}%
              </text>
            </svg>
            <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
              轮廓随工作台四轴条目与能力问题覆盖率实时演算 · 放大可查看 L1–L3 证据
            </p>
          </div>
        </div>

        {/* L1 聚落层 */}
        <div
          className={`absolute inset-0 p-10 flex flex-wrap items-start content-start gap-6 overflow-y-auto transition-opacity duration-250 ${
            level.code === 'L1' ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          {groupedL1.map(([clusterLabel, frags]) => (
            <div
              key={clusterLabel}
              className="cf-card w-[300px] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between text-[13px] font-semibold">
                <span>{clusterLabel}</span>
                <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                  {frags.length} 条碎片
                </span>
              </div>
              <ul className="space-y-1.5 text-[12px] text-[var(--gsc-ink-secondary)]">
                {frags.map((f) => (
                  <li key={f.id} className="truncate">
                    · {f.assertion}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* L2 条目 & L3 证据层 */}
        <div
          className={`absolute inset-0 transition-opacity duration-250 ${
            level.code === 'L2' || level.code === 'L3'
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none'
          }`}
        >
          {store.canvasFragments.map((frag) => {
            const evidence = frag.evidenceItemId
              ? store.items.find((i) => i.id === frag.evidenceItemId)
              : undefined;

            return (
              <div
                key={frag.id}
                onPointerDown={(e) => handlePointerDownCard(e, frag.id, frag.x, frag.y)}
                onPointerMove={(e) => handlePointerMoveCard(e, frag.id)}
                onPointerUp={handlePointerUpCard}
                style={{
                  transform: `translate3d(${frag.x + panOffset.x}px, ${frag.y + panOffset.y}px, 0)`,
                }}
                className={`group absolute top-0 left-0 w-[260px] p-4 cursor-grab active:cursor-grabbing ${
                  frag.isPlaceholder
                    ? 'rounded-[8px] border border-dashed border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)]/85 backdrop-blur-[4px]'
                    : 'cf-card-interactive hover:border-[var(--cf-orange)]/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] text-[var(--gsc-ink-muted)] truncate">
                    {frag.clusterLabel}
                  </div>
                  {!frag.isPlaceholder && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        gscActions.deleteCanvasFragment(frag.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] transition-opacity cursor-pointer"
                      aria-label="删除此画像断言"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  )}
                </div>

                <p
                  className={`mt-1.5 text-[13px] leading-snug ${
                    frag.isPlaceholder
                      ? 'text-[var(--gsc-ink-muted)]'
                      : 'font-medium text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {frag.assertion}
                </p>

                {frag.isPlaceholder && (
                  <div className="mt-3">
                    <ActionButton
                      size="sm"
                      variant="outline"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(
                          nextNeedEvidenceClusterId
                            ? `/clusters/${nextNeedEvidenceClusterId}`
                            : '/clusters'
                        );
                      }}
                    >
                      去补充一条材料
                    </ActionButton>
                  </div>
                )}

                {!frag.isPlaceholder && evidence && (
                  <div
                    className={`mt-3 pt-2.5 border-t border-[var(--gsc-border)] space-y-1.5 transition-opacity duration-200 ${
                      level.code === 'L3' ? 'opacity-100' : 'opacity-0 hidden'
                    }`}
                  >
                    <div className="text-[11px] text-[var(--cf-blue)] font-medium">
                      L3 原始材料：{evidence.title}
                    </div>
                    <p className="text-[11px] text-[var(--gsc-ink-secondary)] line-clamp-3">
                      {evidence.summary}
                    </p>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/raw/${evidence.id}`);
                      }}
                      className="text-[11px] text-[var(--cf-blue)] hover:underline cursor-pointer"
                    >
                      查看原始材料
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 右下角迷你导航图 */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="cf-card cf-glass-bar absolute right-5 bottom-5 p-3 w-[220px] space-y-2.5"
          style={{ boxShadow: 'var(--shadow-overlay)' }}
        >
          <div
            className="relative h-20 w-full rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] overflow-hidden"
            style={{ boxShadow: 'var(--gsc-well-inset)' }}
          >
            {store.canvasFragments.map((f) => (
              <span
                key={f.id}
                className="absolute h-2 w-3 rounded-[2px]"
                style={{
                  left: `${Math.max(2, Math.min(90, Math.round(((f.x + panOffset.x) / 960) * 100)))}%`,
                  top: `${Math.max(2, Math.min(85, Math.round(((f.y + panOffset.y) / 560) * 100)))}%`,
                  backgroundColor: f.isPlaceholder ? 'var(--gsc-border-strong)' : 'var(--cf-orange)',
                }}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div
              className="flex gap-0.5 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5"
              style={{ boxShadow: 'var(--gsc-well-inset)' }}
            >
              {ZOOM_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setZoom(preset.z)}
                  className={`px-1.5 py-0.5 rounded-[4px] border cursor-pointer transition-all duration-75 ${
                    level.code === preset.label
                      ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                      : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <span className="tabular-nums text-[var(--gsc-ink-muted)]">
              {Math.round(zoom * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.45}
            max={1.8}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            aria-label="画布缩放比例"
            className="w-full accent-[var(--cf-orange)] cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
};
