import React, { useMemo, useRef, useState } from 'react';
import { GammaSpirit, TauSpirit } from '../components/brand/BrandAssets';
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
    return { code: 'L1', label: 'L1 聚落', desc: '碎片按所属项目成组聚合' };
  }
  if (zoom < 1.4) {
    return { code: 'L2', label: 'L2 条目', desc: '单条可拖动画像断言' };
  }
  return { code: 'L3', label: 'L3 证据', desc: '向下穿透至原始支撑材料' };
}

export const UserCanvasPage: React.FC = () => {
  const store = useGscStore();
  const [zoom, setZoom] = useState(1.15); // 默认 L2 条目层，清晰可读且可上下缩放
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const dragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const canvasRef = useRef<HTMLDivElement>(null);

  const level = getZoomLevelInfo(zoom);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    setZoom((z) => Math.min(1.8, Math.max(0.45, Number((z + delta).toFixed(2)))));
  };

  const handlePointerDownCard = (e: React.PointerEvent, id: string, x: number, y: number) => {
    e.stopPropagation();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    setDraggingId(id);
    dragOffset.current = {
      dx: e.clientX - rect.left - x,
      dy: e.clientY - rect.top - y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMoveCard = (e: React.PointerEvent, id: string) => {
    if (draggingId !== id) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nextX = Math.max(24, Math.min(820, e.clientX - rect.left - dragOffset.current.dx));
    const nextY = Math.max(24, Math.min(480, e.clientY - rect.top - dragOffset.current.dy));
    gscActions.updateCanvasFragmentPosition(id, Math.round(nextX), Math.round(nextY));
  };

  const handlePointerUpCard = () => {
    setDraggingId(null);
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
      {/* 顶部层级面包屑与操作提示 */}
      <div className="shrink-0 flex items-center justify-between gap-4 border-b border-[var(--gsc-border)] px-6 py-3">
        <div className="flex items-center gap-3">
          <h1 className="text-[16px] font-semibold">用户画像画布</h1>
          <span className="text-[var(--gsc-ink-muted)]" aria-hidden="true">/</span>
          <span className="text-[13px] font-medium text-[var(--gsc-tau)]">
            {level.label}
          </span>
          <span className="text-[12px] text-[var(--gsc-ink-muted)] hidden sm:inline">
            {level.desc}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
          <span>滚轮缩放四级视图 · 卡片可拖拽定位</span>
        </div>
      </div>

      {/* 同一画布，交叉淡入不跳变 */}
      <div
        ref={canvasRef}
        onWheel={handleWheel}
        className="relative flex-1 overflow-hidden bg-[var(--gsc-surface)]/40 select-none"
        style={{
          backgroundImage:
            'radial-gradient(var(--gsc-border) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        {/* L0 肖像层：覆盖率形状 */}
        <div
          className="absolute inset-0 flex items-center justify-center transition-opacity duration-250 pointer-events-none"
          style={{ opacity: level.code === 'L0' ? 1 : 0 }}
        >
          <div className="flex flex-col items-center gap-6 pointer-events-auto">
            <div className="flex items-center gap-6">
              <TauSpirit size={64} />
              <GammaSpirit size={56} />
            </div>
            <svg width="360" height="220" viewBox="0 0 360 220" aria-label="画像覆盖率轮廓">
              <polygon
                points="180,24 316,110 180,196 44,110"
                fill="var(--gsc-tau-soft)"
                stroke="var(--gsc-tau)"
                strokeWidth="1.5"
              />
              <polygon
                points="180,58 265,110 180,165 95,110"
                fill="none"
                stroke="var(--gsc-border)"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text x="180" y="16" textAnchor="middle" fill="var(--gsc-ink-primary)" fontSize="12">
                信息 · 82%
              </text>
              <text x="332" y="114" textAnchor="start" fill="var(--gsc-ink-primary)" fontSize="12">
                轨迹 · 68%
              </text>
              <text x="180" y="214" textAnchor="middle" fill="var(--gsc-ink-primary)" fontSize="12">
                立场 · 74%
              </text>
              <text x="28" y="114" textAnchor="end" fill="var(--gsc-ink-primary)" fontSize="12">
                方向 · 90%
              </text>
            </svg>
            <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
              向下滚动放大至 L1 聚落与 L2 单条断言
            </p>
          </div>
        </div>

        {/* L1 聚落层：碎片成组 */}
        <div
          className={`absolute inset-0 p-10 flex flex-wrap items-start content-start gap-6 transition-opacity duration-250 ${
            level.code === 'L1' ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          {groupedL1.map(([clusterLabel, frags]) => (
            <div
              key={clusterLabel}
              className="w-[300px] rounded-[12px] bg-[var(--gsc-canvas)] p-4 border border-[var(--gsc-border)] space-y-2.5"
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

        {/* L2 条目 & L3 证据层：可拖动漂浮卡片 + 虚线占位卡 */}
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
                  transform: `translate3d(${frag.x}px, ${frag.y}px, 0)`,
                }}
                className={`absolute top-0 left-0 w-[260px] rounded-[12px] p-4 transition-shadow cursor-grab active:cursor-grabbing ${
                  frag.isPlaceholder
                    ? 'border border-dashed border-[var(--gsc-border)] bg-[var(--gsc-canvas)]/75'
                    : 'bg-[var(--gsc-canvas)] border border-[var(--gsc-border)]'
                }`}
              >
                <div className="text-[11px] text-[var(--gsc-ink-muted)] truncate">
                  {frag.clusterLabel}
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
                      variant="secondary"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate('/clusters/cluster_003');
                      }}
                    >
                      去补充一条材料
                    </ActionButton>
                  </div>
                )}

                {/* L3 交叉淡入显示原始证据 */}
                {!frag.isPlaceholder && evidence && (
                  <div
                    className={`mt-3 pt-2.5 border-t border-[var(--gsc-border)] space-y-1.5 transition-opacity duration-200 ${
                      level.code === 'L3' ? 'opacity-100' : 'opacity-0 hidden'
                    }`}
                  >
                    <div className="text-[11px] text-[var(--gsc-tau)] font-medium">
                      L3 原始材料：{evidence.title}
                    </div>
                    <p className="text-[11px] text-[var(--gsc-ink-secondary)] line-clamp-3">
                      {evidence.summary}
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/raw/${evidence.id}`);
                      }}
                      className="text-[11px] text-[var(--gsc-ink-primary)] underline cursor-pointer"
                    >
                      查看原始材料
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 右下角常驻 Minimap + 缩放条 */}
        <div
          className="absolute right-5 bottom-5 rounded-[12px] bg-[var(--gsc-canvas)] border border-[var(--gsc-border)] p-3 w-[220px] space-y-2.5"
          style={{ boxShadow: 'var(--shadow-overlay)' }}
        >
          <div className="relative h-20 w-full rounded-[8px] bg-[var(--gsc-surface)] overflow-hidden">
            {store.canvasFragments.map((f) => (
              <span
                key={f.id}
                className="absolute h-2 w-3 rounded-[2px]"
                style={{
                  left: `${Math.min(90, Math.round((f.x / 960) * 100))}%`,
                  top: `${Math.min(85, Math.round((f.y / 560) * 100))}%`,
                  backgroundColor: f.isPlaceholder ? 'var(--gsc-border)' : 'var(--gsc-tau)',
                }}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex gap-1">
              {[
                { label: 'L0', z: 0.55 },
                { label: 'L1', z: 0.85 },
                { label: 'L2', z: 1.15 },
                { label: 'L3', z: 1.55 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setZoom(preset.z)}
                  className={`px-1.5 py-0.5 rounded-[4px] cursor-pointer ${
                    level.code === preset.label
                      ? 'bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] font-medium'
                      : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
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
            className="w-full accent-[var(--gsc-tau)] cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
};
