import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Copy,
  LayoutGrid,
  MessageSquarePlus,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { GammaSpirit, TauSpirit } from '../components/brand/BrandAssets';
import { CfCornerTicks } from '../components/brand/CloudflareArt';
import { VerdictModal } from '../components/proposals/VerdictModal';
import { MaterialFormatLogo } from '../components/ui/MaterialFormatLogo';
import {
  ActionButton,
  AnimatedNumber,
  emitTactileToast,
  PendingMarker,
  SegmentedControl,
  useInertialScroll,
} from '../components/ui/Primitives';
import { UserCreateAssertionModal } from '../components/user/UserCreateAssertionModal';
import { UserEvidenceDrawer } from '../components/user/UserEvidenceDrawer';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type {
  AxisType,
  PortraitFragmentKind,
  Proposal,
  UserCanvasFragment,
} from '../types/gsc';
import { buildContextPassport } from '../utils/passport';

type ProfileViewMode = 'workbench' | 'map';
type AssertionFilterScope = 'all' | 'verified' | 'gaps';
type ProposalSettlementPhase =
  | 'accepted'
  | 'rejected'
  | 'collapsing-accepted'
  | 'collapsing-rejected';

const ZOOM_PRESETS = [
  { label: 'L0 轮廓' as const, code: 'L0' as const, z: 0.55 },
  { label: 'L1 聚落' as const, code: 'L1' as const, z: 0.85 },
  { label: 'L2 卡片' as const, code: 'L2' as const, z: 1.15 },
  { label: 'L3 证据' as const, code: 'L3' as const, z: 1.55 },
];

function getZoomLevelCode(zoom: number): 'L0' | 'L1' | 'L2' | 'L3' {
  if (zoom < 0.72) return 'L0';
  if (zoom < 1.05) return 'L1';
  if (zoom < 1.4) return 'L2';
  return 'L3';
}

function normalizeClusterKey(label: string): string {
  return label.replace(/[「」\s]/g, '').toLowerCase();
}

export const UserCanvasPage: React.FC = () => {
  const store = useGscStore();
  const workbenchScrollRef = useRef<HTMLDivElement>(null);
  useInertialScroll(workbenchScrollRef, { axis: 'y', damping: 4.8 });

  const timersRef = useRef<number[]>([]);
  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  // 视图模式与筛选状态
  const [viewMode, setViewMode] = useState<ProfileViewMode>('workbench');
  const [assertionScope, setAssertionScope] =
    useState<AssertionFilterScope>('all');
  const [clusterFilter, setClusterFilter] = useState<string>('all');
  const [axisFilter, setAxisFilter] = useState<AxisType | 'all'>('all');

  // 抽屉与浮层状态
  const [selectedFragmentId, setSelectedFragmentId] = useState<string | null>(
    null
  );
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createDefaultKind, setCreateDefaultKind] =
    useState<PortraitFragmentKind>('trait');
  const [createDefaultCluster, setCreateDefaultCluster] = useState<
    string | undefined
  >(undefined);
  const [verdictTarget, setVerdictTarget] = useState<Proposal | null>(null);
  const [settledProposals, setSettledProposals] = useState<
    Record<string, ProposalSettlementPhase>
  >({});

  // 空间图谱状态
  const [zoom, setZoom] = useState(1.15);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [panning, setPanning] = useState(false);
  const dragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const pointerDownPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const panStart = useRef<{ sx: number; sy: number; ox: number; oy: number }>({
    sx: 0,
    sy: 0,
    ox: 0,
    oy: 0,
  });
  const canvasRef = useRef<HTMLDivElement>(null);

  const currentUser = useMemo(
    () =>
      store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0],
    [store.users, store.loggedInUserId]
  );

  const activeItems = useMemo(
    () =>
      store.items.filter(
        (i) => i.storageMode !== 'ephemeral_pending_purge'
      ),
    [store.items]
  );

  const itemsById = useMemo(() => {
    const map = new Map(activeItems.map((it) => [it.id, it]));
    return map;
  }, [activeItems]);

  // 当前选中的画像条目（随 store 实时同步）
  const selectedFragment = useMemo(
    () =>
      selectedFragmentId
        ? store.canvasFragments.find((f) => f.id === selectedFragmentId) ?? null
        : null,
    [selectedFragmentId, store.canvasFragments]
  );

  // 分类拆分：协作红线 / 已验证断言 / 认知缺口
  const { rules, traits, gaps } = useMemo(() => {
    const ruleList: UserCanvasFragment[] = [];
    const traitList: UserCanvasFragment[] = [];
    const gapList: UserCanvasFragment[] = [];
    store.canvasFragments.forEach((f) => {
      if (f.isPlaceholder) {
        gapList.push(f);
      } else if (f.kind === 'rule') {
        ruleList.push(f);
      } else {
        traitList.push(f);
      }
    });
    return { rules: ruleList, traits: traitList, gaps: gapList };
  }, [store.canvasFragments]);

  // 待裁决画像建议
  const pendingPortraitProposals = useMemo(
    () =>
      store.proposals.filter(
        (p) => p.type === 'portrait' && p.status === 'pending'
      ),
    [store.proposals]
  );

  const visiblePortraitProposals = useMemo(
    () =>
      store.proposals.filter(
        (p) =>
          p.type === 'portrait' &&
          (p.status === 'pending' || Boolean(settledProposals[p.id]))
      ),
    [store.proposals, settledProposals]
  );

  // 动态计算四轴覆盖率
  const axisMetrics = useMemo(() => {
    const rawTotal = Math.max(1, activeItems.length);
    const totalQuestions = store.clusters.reduce(
      (acc, c) => acc + c.questions.length,
      0
    );
    const answeredQuestions = store.clusters.reduce(
      (acc, c) =>
        acc + c.questions.filter((q) => q.supportingItemIds.length > 0).length,
      0
    );
    const cqBonus =
      totalQuestions > 0
        ? Math.round((answeredQuestions / totalQuestions) * 26)
        : 0;

    const calcPct = (axis: AxisType) => {
      const itemCount = activeItems.filter((i) => i.axis === axis).length;
      const fragCount = store.canvasFragments.filter(
        (f) => !f.isPlaceholder && f.axis === axis
      ).length;
      const base =
        Math.round((itemCount / rawTotal) * 135) +
        fragCount * 6 +
        28 +
        cqBonus;
      return Math.max(24, Math.min(96, base));
    };

    return {
      信息: calcPct('信息'),
      轨迹: calcPct('轨迹'),
      方向: calcPct('方向'),
      立场: calcPct('立场'),
    };
  }, [activeItems, store.clusters, store.canvasFragments]);

  // 左侧雷达多边形坐标（中心 130, 102，半径 X: 96, Y: 72）
  const radarGeometry = useMemo(() => {
    const cx = 130;
    const cy = 102;
    const rx = 92;
    const ry = 70;
    const topY = Math.round(cy - (axisMetrics.信息 / 100) * ry);
    const rightX = Math.round(cx + (axisMetrics.轨迹 / 100) * rx);
    const bottomY = Math.round(cy + (axisMetrics.立场 / 100) * ry);
    const leftX = Math.round(cx - (axisMetrics.方向 / 100) * rx);
    return {
      cx,
      cy,
      points: `${cx},${topY} ${rightX},${cy} ${cx},${bottomY} ${leftX},${cy}`,
      topY,
      rightX,
      bottomY,
      leftX,
    };
  }, [axisMetrics]);

  // Cluster 认知贡献统计
  const clusterStats = useMemo(() => {
    const stats = store.clusters.map((c) => {
      const cKey = normalizeClusterKey(c.name);
      const matchedFrags = store.canvasFragments.filter((f) => {
        if (f.isPlaceholder) return false;
        const fKey = normalizeClusterKey(f.clusterLabel);
        return fKey.includes(cKey) || cKey.includes(fKey);
      });
      const itemCount = c.itemIds.filter((id) => itemsById.has(id)).length;
      const score = matchedFrags.length * 3 + itemCount;
      return {
        cluster: c,
        fragmentCount: matchedFrags.length,
        itemCount,
        score,
      };
    });
    const maxScore = Math.max(1, ...stats.map((s) => s.score));
    return stats
      .sort((a, b) => b.score - a.score)
      .map((s) => ({
        ...s,
        pct: Math.max(12, Math.round((s.score / maxScore) * 100)),
      }));
  }, [store.clusters, store.canvasFragments, itemsById]);

  // 过滤后的断言与缺口列表
  const filteredAssertions = useMemo(() => {
    const baseList =
      assertionScope === 'verified'
        ? traits
        : assertionScope === 'gaps'
        ? gaps
        : [...traits, ...gaps];

    return baseList.filter((f) => {
      if (axisFilter !== 'all' && f.axis !== axisFilter) {
        return false;
      }
      if (clusterFilter !== 'all') {
        const targetKey = normalizeClusterKey(clusterFilter);
        const fragKey = normalizeClusterKey(f.clusterLabel);
        if (!fragKey.includes(targetKey) && !targetKey.includes(fragKey)) {
          return false;
        }
      }
      return true;
    });
  }, [assertionScope, traits, gaps, axisFilter, clusterFilter]);

  const filteredRules = useMemo(() => {
    return rules.filter((r) => {
      if (axisFilter !== 'all' && r.axis !== axisFilter) return false;
      if (clusterFilter !== 'all') {
        const targetKey = normalizeClusterKey(clusterFilter);
        const fragKey = normalizeClusterKey(r.clusterLabel);
        if (!fragKey.includes(targetKey) && !targetKey.includes(fragKey)) {
          return false;
        }
      }
      return true;
    });
  }, [rules, axisFilter, clusterFilter]);

  const nextNeedEvidenceClusterId = useMemo(() => {
    const target = store.clusters.find((c) =>
      c.questions.some((q) => q.supportingItemIds.length === 0)
    );
    return target?.id;
  }, [store.clusters]);

  // 复制个人名片
  const handleCopyPersonalCard = async () => {
    const { content } = buildContextPassport(store, { format: 'prompt' });
    try {
      await navigator.clipboard.writeText(content);
      emitTactileToast('已复制个人名片与协作边界，可粘贴到任意 AI 对话', 'success');
    } catch {
      emitTactileToast('个人名片已就绪，可通过右侧导出模态复制', 'info');
    }
  };

  // 待裁决画像建议：阻尼定格 + 收起
  const handleSettleProposal = (
    prop: Proposal,
    decision: 'accepted' | 'rejected'
  ) => {
    if (settledProposals[prop.id]) return;
    setSettledProposals((prev) => ({ ...prev, [prop.id]: decision }));

    const t1 = window.setTimeout(() => {
      setSettledProposals((prev) => ({
        ...prev,
        [prop.id]:
          decision === 'accepted' ? 'collapsing-accepted' : 'collapsing-rejected',
      }));
    }, 240);

    const t2 = window.setTimeout(() => {
      gscActions.adjudicateProposal(prop.id, decision);
      setSettledProposals((prev) => {
        const next = { ...prev };
        delete next[prop.id];
        return next;
      });
      emitTactileToast(
        decision === 'accepted'
          ? `已采纳并写入「${
              prop.proposedPortrait?.kind === 'rule' ? 'AI 协作红线' : '用户画像'
            }」`
          : `已跳过建议「${prop.title.slice(0, 18)}…」`,
        decision === 'accepted' ? 'tau' : 'info'
      );
    }, 620);

    timersRef.current.push(t1, t2);
  };

  const handleOpenCreate = (
    kind: PortraitFragmentKind = 'trait',
    clusterName?: string
  ) => {
    setCreateDefaultKind(kind);
    setCreateDefaultCluster(clusterName);
    setCreateModalOpen(true);
  };

  const handleCalibrateWithTau = () => {
    const summaryText = `围绕我当前的用户画像（${rules.length} 条协作红线、${traits.length} 条画像断言、${gaps.length} 处认知缺口），帮我审视近期哪些认知判断已经过时，或还有哪类关键证据缺失。`;
    const newId = gscActions.startChatFromPrompt(summaryText);
    navigate(`/chat/${newId}`);
  };

  // 空间图谱交互
  const levelCode = getZoomLevelCode(zoom);

  const groupedL1 = useMemo(() => {
    const map = new Map<string, UserCanvasFragment[]>();
    store.canvasFragments.forEach((f) => {
      const list = map.get(f.clusterLabel) ?? [];
      list.push(f);
      map.set(f.clusterLabel, list);
    });
    return Array.from(map.entries());
  }, [store.canvasFragments]);

  const handleWheel = (e: React.WheelEvent) => {
    if (viewMode !== 'map') return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    setZoom((z) =>
      Math.min(1.8, Math.max(0.45, Number((z + delta).toFixed(2))))
    );
  };

  const handlePointerDownCanvas = (e: React.PointerEvent) => {
    if (levelCode !== 'L2' && levelCode !== 'L3') return;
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

  const handlePointerDownCard = (
    e: React.PointerEvent,
    id: string,
    x: number,
    y: number
  ) => {
    e.stopPropagation();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    setDraggingId(id);
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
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
    gscActions.updateCanvasFragmentPosition(
      id,
      Math.round(nextX),
      Math.round(nextY)
    );
  };

  const handlePointerUpCard = (e: React.PointerEvent, id: string) => {
    const dist = Math.hypot(
      e.clientX - pointerDownPos.current.x,
      e.clientY - pointerDownPos.current.y
    );
    setDraggingId(null);
    if (dist < 5) {
      setSelectedFragmentId(id);
    }
  };

  return (
    <div className="gsc-page-enter flex flex-col h-[calc(100vh-52px)] w-full overflow-hidden">
      {/* 顶栏 */}
      <header className="cf-glass-bar shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-6 py-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <h1 className="text-[16px] font-bold text-[var(--gsc-ink-primary)]">
            用户画像
          </h1>
          <span className="text-[12.5px] text-[var(--gsc-ink-muted)] tabular-nums hidden sm:inline">
            <AnimatedNumber value={rules.length} /> 条协作红线 ·{' '}
            <AnimatedNumber value={traits.length} /> 条已验证断言 ·{' '}
            <AnimatedNumber value={gaps.length} /> 处认知缺口
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl<ProfileViewMode>
            ariaLabel="切换用户画像视图"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { id: 'workbench', label: '结构化档案' },
              { id: 'map', label: '空间图谱' },
            ]}
          />

          <ActionButton
            size="sm"
            variant="outline"
            onClick={handleCopyPersonalCard}
          >
            <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>复制个人名片</span>
          </ActionButton>

          <ActionButton
            size="sm"
            variant="cf-primary"
            onClick={() => handleOpenCreate('trait')}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
            <span>新增断言</span>
          </ActionButton>
        </div>
      </header>

      {/* 视角一：结构化档案工作台（默认） */}
      {viewMode === 'workbench' ? (
        <div
          ref={workbenchScrollRef}
          className="flex-1 overflow-y-auto bg-[var(--gsc-canvas)]"
        >
          <div className="mx-auto max-w-[1360px] px-6 py-6 grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-6 items-start">
            {/* 左侧锚定概览栏 */}
            <aside className="lg:sticky lg:top-6 space-y-4">
              {/* 身份与伴灵校准卡 */}
              <div className="cf-card p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <span
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[15px] font-bold text-white shrink-0"
                    style={{ backgroundColor: currentUser?.color ?? '#F6821F' }}
                  >
                    {currentUser?.initial ?? 'C'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-bold text-[var(--gsc-ink-primary)] truncate">
                        {currentUser?.name ?? 'Ceaser'}
                      </span>
                      <span className="text-[12px] text-[var(--gsc-ink-muted)] whitespace-nowrap">
                        · {currentUser?.roleLabel ?? 'Owner'}
                      </span>
                    </div>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                      {currentUser?.bio || '基于真实实证与人工裁决构建个人长期记忆。'}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--gsc-border)] space-y-2.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <div className="flex items-center gap-2 text-[var(--gsc-ink-secondary)]">
                      <TauSpirit size={22} />
                      <GammaSpirit size={19} />
                      <span>伴灵协同校准</span>
                    </div>
                    <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-tau)]">
                      {pendingPortraitProposals.length > 0
                        ? `${pendingPortraitProposals.length} 条待裁决`
                        : '已同步'}
                    </span>
                  </div>
                  <ActionButton
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={handleCalibrateWithTau}
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>与 {store.settings.companionName || 'Tau'} 校准画像</span>
                  </ActionButton>
                </div>
              </div>

              {/* 四轴认知轮廓雷达卡 */}
              <div className="cf-card relative p-4 space-y-2.5">
                <CfCornerTicks />
                <div className="flex items-center justify-between">
                  <h2 className="text-[13px] font-semibold text-[var(--gsc-ink-primary)]">
                    四轴认知轮廓
                  </h2>
                  {axisFilter !== 'all' ? (
                    <button
                      type="button"
                      onClick={() => setAxisFilter('all')}
                      className="text-[11.5px] font-medium text-[var(--cf-orange)] hover:underline cursor-pointer"
                    >
                      清除 {axisFilter}轴
                    </button>
                  ) : (
                    <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                      点击维度可筛选
                    </span>
                  )}
                </div>

                <div className="flex justify-center">
                  <svg
                    width="260"
                    height="204"
                    viewBox="0 0 260 204"
                    aria-label="四轴认知轮廓雷达图"
                  >
                    <defs>
                      <radialGradient id="profile-radar-halo" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="var(--cf-orange)" stopOpacity="0.20" />
                        <stop offset="100%" stopColor="var(--cf-orange)" stopOpacity="0" />
                      </radialGradient>
                      <linearGradient id="profile-radar-fill" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="var(--cf-orange)" stopOpacity="0.30" />
                        <stop offset="100%" stopColor="var(--gsc-tau)" stopOpacity="0.16" />
                      </linearGradient>
                    </defs>
                    <circle cx="130" cy="102" r="70" fill="url(#profile-radar-halo)" />
                    <line
                      x1="130"
                      y1="32"
                      x2="130"
                      y2="172"
                      stroke="var(--gsc-border-strong)"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                    <line
                      x1="38"
                      y1="102"
                      x2="222"
                      y2="102"
                      stroke="var(--gsc-border-strong)"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                    <polygon
                      points="130,32 222,102 130,172 38,102"
                      fill="none"
                      stroke="var(--gsc-border-strong)"
                      strokeWidth="1"
                    />
                    <polygon
                      points="130,58 188,102 130,146 72,102"
                      fill="none"
                      stroke="var(--gsc-border)"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                    <polygon
                      points={radarGeometry.points}
                      fill="url(#profile-radar-fill)"
                      stroke="var(--cf-orange)"
                      strokeWidth="1.75"
                    />
                    <circle
                      cx={radarGeometry.cx}
                      cy={radarGeometry.topY}
                      r="3.5"
                      fill="var(--cf-orange)"
                      stroke="var(--gsc-surface)"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={radarGeometry.rightX}
                      cy={radarGeometry.cy}
                      r="3.5"
                      fill="var(--cf-orange)"
                      stroke="var(--gsc-surface)"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={radarGeometry.cx}
                      cy={radarGeometry.bottomY}
                      r="3.5"
                      fill="var(--gsc-tau)"
                      stroke="var(--gsc-surface)"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={radarGeometry.leftX}
                      cy={radarGeometry.cy}
                      r="3.5"
                      fill="var(--cf-blue)"
                      stroke="var(--gsc-surface)"
                      strokeWidth="1.5"
                    />
                    <text
                      x="130"
                      y="19"
                      textAnchor="middle"
                      fill="var(--gsc-ink-primary)"
                      fontSize="11.5"
                      className="font-mono-tabular"
                    >
                      信息 {axisMetrics.信息}%
                    </text>
                    <text
                      x="228"
                      y="106"
                      textAnchor="start"
                      fill="var(--gsc-ink-primary)"
                      fontSize="11.5"
                      className="font-mono-tabular"
                    >
                      轨迹 {axisMetrics.轨迹}%
                    </text>
                    <text
                      x="130"
                      y="191"
                      textAnchor="middle"
                      fill="var(--gsc-ink-primary)"
                      fontSize="11.5"
                      className="font-mono-tabular"
                    >
                      立场 {axisMetrics.立场}%
                    </text>
                    <text
                      x="32"
                      y="106"
                      textAnchor="end"
                      fill="var(--gsc-ink-primary)"
                      fontSize="11.5"
                      className="font-mono-tabular"
                    >
                      方向 {axisMetrics.方向}%
                    </text>
                  </svg>
                </div>

                {/* 维度交互点击区 */}
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  {(['信息', '轨迹', '方向', '立场'] as const).map((ax) => {
                    const active = axisFilter === ax;
                    return (
                      <button
                        key={ax}
                        type="button"
                        onClick={() => setAxisFilter(active ? 'all' : ax)}
                        className={`cf-keycap flex items-center justify-between rounded-[6px] border px-2.5 py-1.5 text-[12px] cursor-pointer transition-colors ${
                          active
                            ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)] text-[var(--cf-orange)] font-semibold'
                            : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/55 text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                        }`}
                      >
                        <span>{ax}轴</span>
                        <span className="font-mono-tabular text-[11px]">
                          {axisMetrics[ax]}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cluster 认知贡献分布卡 */}
              <div className="cf-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[13px] font-semibold text-[var(--gsc-ink-primary)]">
                    Cluster 认知分布
                  </h2>
                  {clusterFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setClusterFilter('all')}
                      className="text-[11.5px] font-medium text-[var(--cf-orange)] hover:underline cursor-pointer"
                    >
                      显示全部
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {clusterStats.map(({ cluster, fragmentCount, itemCount, pct }) => {
                    const active =
                      clusterFilter !== 'all' &&
                      normalizeClusterKey(clusterFilter) ===
                        normalizeClusterKey(cluster.name);
                    return (
                      <button
                        key={cluster.id}
                        type="button"
                        onClick={() =>
                          setClusterFilter(active ? 'all' : cluster.name)
                        }
                        className={`w-full text-left rounded-[6px] p-2 border transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)]/60'
                            : 'border-transparent hover:bg-[var(--gsc-surface-muted)]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[12.5px]">
                          <span className="font-medium text-[var(--gsc-ink-primary)] truncate">
                            {cluster.name}
                          </span>
                          <span className="text-[11px] text-[var(--gsc-ink-muted)] tabular-nums shrink-0">
                            {fragmentCount} 断言 · {itemCount} 材料
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full rounded-full bg-[var(--gsc-surface-muted)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: active
                                ? 'var(--cf-orange)'
                                : cluster.tintHex || 'var(--cf-orange)',
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>

            {/* 右侧结构化档案主台 */}
            <main className="space-y-6 min-w-0">
              {/* 板块一：待裁决画像建议 */}
              {visiblePortraitProposals.length > 0 && (
                <section aria-label="待裁决画像建议" className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <TauSpirit size={20} />
                      <h2 className="text-[14px] font-bold text-[var(--gsc-ink-primary)]">
                        待裁决画像建议
                      </h2>
                      <PendingMarker
                        label={`${pendingPortraitProposals.length} 条待确认`}
                      />
                    </div>
                  </div>

                  <div className="cf-card overflow-hidden divide-y divide-[var(--gsc-border)]">
                    {visiblePortraitProposals.map((prop) => {
                      const phase = settledProposals[prop.id];
                      const isCollapsing =
                        phase === 'collapsing-accepted' ||
                        phase === 'collapsing-rejected';
                      const isSettled = Boolean(phase);
                      const isAccepted =
                        phase === 'accepted' || phase === 'collapsing-accepted';
                      const targetKindLabel =
                        prop.proposedPortrait?.kind === 'rule'
                          ? '红线建议'
                          : '断言建议';

                      return (
                        <div
                          key={prop.id}
                          className={`gsc-collapse-wrap ${
                            isCollapsing ? 'is-collapsed' : ''
                          }`}
                        >
                          <div
                            className={`gsc-collapse-inner px-4 py-3.5 transition-colors duration-200 ${
                              isSettled
                                ? isAccepted
                                  ? 'bg-[var(--gsc-tau-soft)]/45'
                                  : 'bg-[var(--gsc-surface-muted)]/60 opacity-65'
                                : 'hover:bg-[var(--gsc-surface-muted)]/45'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[var(--gsc-ink-muted)]">
                                  <span className="font-semibold text-[var(--gsc-tau)]">
                                    {targetKindLabel}
                                  </span>
                                  {prop.proposedPortrait?.clusterLabel && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>{prop.proposedPortrait.clusterLabel}</span>
                                    </>
                                  )}
                                  {prop.proposedPortrait?.axis && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>{prop.proposedPortrait.axis}轴</span>
                                    </>
                                  )}
                                </div>
                                <div className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)] leading-snug">
                                  {prop.title}
                                </div>
                                <p className="text-[12px] text-[var(--gsc-ink-secondary)] line-clamp-1">
                                  {prop.reason}
                                </p>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {isSettled ? (
                                  <span
                                    className={`text-[12px] font-semibold whitespace-nowrap ${
                                      isAccepted
                                        ? 'text-[var(--gsc-tau)]'
                                        : 'text-[var(--gsc-ink-muted)]'
                                    }`}
                                  >
                                    {isAccepted ? '✓ 已写入档案' : '已跳过'}
                                  </span>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => setVerdictTarget(prop)}
                                      className="text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] px-1.5 py-1 cursor-pointer"
                                    >
                                      详情
                                    </button>
                                    <ActionButton
                                      size="sm"
                                      variant="outline"
                                      onClick={() =>
                                        handleSettleProposal(prop, 'rejected')
                                      }
                                    >
                                      <X className="h-3.5 w-3.5" strokeWidth={1.6} />
                                      <span>不用</span>
                                    </ActionButton>
                                    <ActionButton
                                      size="sm"
                                      variant="tau"
                                      onClick={() =>
                                        handleSettleProposal(prop, 'accepted')
                                      }
                                    >
                                      <Check
                                        className="h-3.5 w-3.5"
                                        strokeWidth={1.8}
                                      />
                                      <span>采用</span>
                                    </ActionButton>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 板块二：置顶 AI 协作边界与红线准则 */}
              <section aria-label="AI 协作边界与红线准则" className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ShieldAlert
                      className="h-4 w-4 text-[var(--cf-orange)]"
                      strokeWidth={1.8}
                    />
                    <h2 className="text-[14px] font-bold text-[var(--gsc-ink-primary)]">
                      AI 协作边界与红线准则
                    </h2>
                    <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                      {filteredRules.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenCreate('rule')}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--cf-orange)] hover:underline cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
                    <span>添加红线</span>
                  </button>
                </div>

                {filteredRules.length === 0 ? (
                  <div className="cf-card px-4 py-5 text-[12.5px] text-[var(--gsc-ink-muted)]">
                    当前筛选条件下暂无协作红线，可点击右上角「添加红线」或清除左侧筛选。
                  </div>
                ) : (
                  <div className="cf-card overflow-hidden divide-y divide-[var(--gsc-border)]">
                    {filteredRules.map((rule) => {
                      const evidence = rule.evidenceItemId
                        ? itemsById.get(rule.evidenceItemId)
                        : undefined;
                      return (
                        <div
                          key={rule.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedFragmentId(rule.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedFragmentId(rule.id);
                            }
                          }}
                          className="group flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3.5 hover:bg-[var(--gsc-surface-muted)]/55 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[var(--gsc-ink-muted)]">
                              <span className="font-semibold text-[var(--cf-orange)]">
                                协作红线
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{rule.clusterLabel}</span>
                              {rule.axis && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{rule.axis}轴</span>
                                </>
                              )}
                            </div>
                            <div className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)] leading-snug">
                              {rule.assertion}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {evidence ? (
                              <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--gsc-ink-secondary)] max-w-[200px]">
                                <MaterialFormatLogo item={evidence} size={20} />
                                <span className="truncate">{evidence.title}</span>
                              </span>
                            ) : (
                              <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                                暂未挂依据
                              </span>
                            )}
                            <ChevronRight
                              className="h-4 w-4 text-[var(--gsc-ink-muted)] group-hover:text-[var(--gsc-ink-primary)] transition-transform group-hover:translate-x-0.5"
                              strokeWidth={1.6}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 板块三：已验证画像断言与认知缺口 */}
              <section aria-label="已验证画像断言与缺口" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Sparkles
                      className="h-4 w-4 text-[var(--gsc-tau)]"
                      strokeWidth={1.7}
                    />
                    <h2 className="text-[14px] font-bold text-[var(--gsc-ink-primary)]">
                      已验证画像断言与缺口
                    </h2>

                    {(clusterFilter !== 'all' || axisFilter !== 'all') && (
                      <div className="flex items-center gap-1.5 text-[11.5px]">
                        {clusterFilter !== 'all' && (
                          <button
                            type="button"
                            onClick={() => setClusterFilter('all')}
                            className="inline-flex items-center gap-1 text-[var(--cf-orange)] hover:underline cursor-pointer"
                          >
                            <span>筛选：{clusterFilter}</span>
                            <X className="h-3 w-3" />
                          </button>
                        )}
                        {axisFilter !== 'all' && (
                          <button
                            type="button"
                            onClick={() => setAxisFilter('all')}
                            className="inline-flex items-center gap-1 text-[var(--cf-blue)] hover:underline cursor-pointer"
                          >
                            <span>维度：{axisFilter}轴</span>
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <SegmentedControl<AssertionFilterScope>
                    ariaLabel="筛选画像断言与缺口"
                    size="xs"
                    value={assertionScope}
                    onChange={setAssertionScope}
                    options={[
                      {
                        id: 'all',
                        label: '全部',
                        count: traits.length + gaps.length,
                      },
                      { id: 'verified', label: '已验证', count: traits.length },
                      { id: 'gaps', label: '认知缺口', count: gaps.length },
                    ]}
                  />
                </div>

                {filteredAssertions.length === 0 ? (
                  <div className="cf-card px-4 py-6 flex items-center justify-between gap-3">
                    <span className="text-[12.5px] text-[var(--gsc-ink-muted)]">
                      当前筛选下暂无匹配的画像断言。
                    </span>
                    <ActionButton
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setClusterFilter('all');
                        setAxisFilter('all');
                        setAssertionScope('all');
                      }}
                    >
                      重置筛选
                    </ActionButton>
                  </div>
                ) : (
                  <div className="cf-card overflow-hidden divide-y divide-[var(--gsc-border)]">
                    {filteredAssertions.map((frag) => {
                      const evidence = frag.evidenceItemId
                        ? itemsById.get(frag.evidenceItemId)
                        : undefined;

                      if (frag.isPlaceholder) {
                        return (
                          <div
                            key={frag.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 bg-[var(--gsc-surface-muted)]/35"
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--gsc-ink-muted)]">
                                <span className="font-semibold text-[var(--gsc-amber)]">
                                  认知缺口
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{frag.clusterLabel}</span>
                                {frag.axis && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{frag.axis}轴</span>
                                  </>
                                )}
                              </div>
                              <div className="text-[13px] text-[var(--gsc-ink-secondary)]">
                                {frag.assertion}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <ActionButton
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedFragmentId(frag.id)}
                              >
                                补全断言
                              </ActionButton>
                              <ActionButton
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  navigate(
                                    nextNeedEvidenceClusterId
                                      ? `/clusters/${nextNeedEvidenceClusterId}`
                                      : '/clusters'
                                  )
                                }
                              >
                                去 Cluster 补充
                              </ActionButton>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={frag.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedFragmentId(frag.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedFragmentId(frag.id);
                            }
                          }}
                          className="group flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3.5 hover:bg-[var(--gsc-surface-muted)]/55 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[var(--gsc-ink-muted)]">
                              <span className="font-medium text-[var(--gsc-ink-secondary)]">
                                {frag.clusterLabel}
                              </span>
                              {frag.axis && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{frag.axis}轴</span>
                                </>
                              )}
                            </div>
                            <div className="text-[13.5px] font-medium text-[var(--gsc-ink-primary)] leading-snug">
                              {frag.assertion}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {evidence ? (
                              <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--gsc-ink-secondary)] max-w-[200px]">
                                <MaterialFormatLogo item={evidence} size={20} />
                                <span className="truncate">{evidence.title}</span>
                              </span>
                            ) : (
                              <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                                暂未挂依据
                              </span>
                            )}
                            <ChevronRight
                              className="h-4 w-4 text-[var(--gsc-ink-muted)] group-hover:text-[var(--gsc-ink-primary)] transition-transform group-hover:translate-x-0.5"
                              strokeWidth={1.6}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </main>
          </div>
        </div>
      ) : (
        /* 视角二：空间图谱（L0–L3 缩放画布 + 点击卡片联动右侧检验抽屉） */
        <div
          ref={canvasRef}
          onWheel={handleWheel}
          onPointerDown={handlePointerDownCanvas}
          onPointerMove={handlePointerMoveCanvas}
          onPointerUp={handlePointerUpCanvas}
          className={`relative flex-1 overflow-hidden bg-[var(--gsc-canvas)] cf-dot-grid select-none ${
            levelCode === 'L2' || levelCode === 'L3'
              ? panning
                ? 'cursor-grabbing'
                : 'cursor-grab'
              : ''
          }`}
          style={{
            backgroundPosition: `${panOffset.x}px ${panOffset.y}px`,
          }}
        >
          {/* 图谱工具浮条 */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="cf-card cf-glass-bar absolute left-6 top-5 z-20 flex flex-wrap items-center gap-2 px-3 py-2"
            style={{ boxShadow: 'var(--shadow-overlay)' }}
          >
            <div
              className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 text-[12px]"
              style={{ boxShadow: 'var(--gsc-well-inset)' }}
            >
              {ZOOM_PRESETS.map((preset) => (
                <button
                  key={preset.code}
                  type="button"
                  onClick={() => setZoom(preset.z)}
                  className={`px-2.5 h-6 rounded-[4px] border cursor-pointer transition-all duration-75 ${
                    levelCode === preset.code
                      ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                      : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <ActionButton
              size="sm"
              variant="outline"
              onClick={() => {
                gscActions.arrangeCanvasFragmentsGrid();
                setPanOffset({ x: 0, y: 0 });
                emitTactileToast('已按红线与聚落规则自动整齐排布', 'info');
              }}
            >
              <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>自动对齐</span>
            </ActionButton>

            <ActionButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setZoom(1.15);
                setPanOffset({ x: 0, y: 0 });
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>视角归位</span>
            </ActionButton>
          </div>

          {/* L0 轮廓层 */}
          <div
            className="absolute inset-0 flex items-center justify-center transition-opacity duration-250 pointer-events-none"
            style={{ opacity: levelCode === 'L0' ? 1 : 0 }}
          >
            <div className="cf-card relative flex flex-col items-center gap-5 pointer-events-auto px-10 py-8">
              <CfCornerTicks />
              <div className="flex items-center gap-6">
                <TauSpirit size={56} />
                <GammaSpirit size={50} />
              </div>
              <svg width="340" height="210" viewBox="0 0 260 204" aria-label="画像覆盖率轮廓">
                <polygon
                  points="130,32 222,102 130,172 38,102"
                  fill="none"
                  stroke="var(--gsc-border-strong)"
                  strokeWidth="1"
                />
                <polygon
                  points={radarGeometry.points}
                  fill="var(--cf-orange-soft)"
                  stroke="var(--cf-orange)"
                  strokeWidth="1.75"
                />
                <text x="130" y="19" textAnchor="middle" fill="var(--gsc-ink-primary)" fontSize="11.5" className="font-mono-tabular">
                  信息 · {axisMetrics.信息}%
                </text>
                <text x="228" y="106" textAnchor="start" fill="var(--gsc-ink-primary)" fontSize="11.5" className="font-mono-tabular">
                  轨迹 · {axisMetrics.轨迹}%
                </text>
                <text x="130" y="191" textAnchor="middle" fill="var(--gsc-ink-primary)" fontSize="11.5" className="font-mono-tabular">
                  立场 · {axisMetrics.立场}%
                </text>
                <text x="32" y="106" textAnchor="end" fill="var(--gsc-ink-primary)" fontSize="11.5" className="font-mono-tabular">
                  方向 · {axisMetrics.方向}%
                </text>
              </svg>
              <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
                滚轮放大或切换 L1–L3 查看聚落卡片与底层证据
              </p>
            </div>
          </div>

          {/* L1 聚落层 */}
          <div
            className={`absolute inset-0 pt-20 px-8 pb-8 flex flex-wrap items-start content-start gap-5 overflow-y-auto transition-opacity duration-250 ${
              levelCode === 'L1'
                ? 'opacity-100 pointer-events-auto'
                : 'opacity-0 pointer-events-none'
            }`}
          >
            {groupedL1.map(([clusterLabel, frags]) => (
              <div key={clusterLabel} className="cf-card w-[300px] p-4 space-y-2.5">
                <div className="flex items-center justify-between text-[13px] font-semibold">
                  <span>{clusterLabel}</span>
                  <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                    {frags.length} 条
                  </span>
                </div>
                <ul className="space-y-1.5 text-[12px] text-[var(--gsc-ink-secondary)]">
                  {frags.map((f) => (
                    <li key={f.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedFragmentId(f.id)}
                        className="w-full text-left truncate hover:text-[var(--cf-orange)] cursor-pointer"
                      >
                        · {f.assertion}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* L2 卡片 & L3 证据层 */}
          <div
            className={`absolute inset-0 transition-opacity duration-250 ${
              levelCode === 'L2' || levelCode === 'L3'
                ? 'opacity-100 pointer-events-auto'
                : 'opacity-0 pointer-events-none'
            }`}
          >
            {store.canvasFragments.map((frag) => {
              const evidence = frag.evidenceItemId
                ? itemsById.get(frag.evidenceItemId)
                : undefined;
              const isSelected = selectedFragmentId === frag.id;

              return (
                <div
                  key={frag.id}
                  onPointerDown={(e) =>
                    handlePointerDownCard(e, frag.id, frag.x, frag.y)
                  }
                  onPointerMove={(e) => handlePointerMoveCard(e, frag.id)}
                  onPointerUp={(e) => handlePointerUpCard(e, frag.id)}
                  style={{
                    transform: `translate3d(${frag.x + panOffset.x}px, ${
                      frag.y + panOffset.y
                    }px, 0)`,
                  }}
                  className={`group absolute top-0 left-0 w-[268px] p-4 cursor-grab active:cursor-grabbing transition-shadow ${
                    frag.isPlaceholder
                      ? 'rounded-[8px] border border-dashed border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)]/85 backdrop-blur-[4px]'
                      : 'cf-card-interactive hover:border-[var(--cf-orange)]/70'
                  } ${
                    isSelected
                      ? 'ring-2 ring-[var(--cf-orange)]/45 border-[var(--cf-orange)]'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[11px] text-[var(--gsc-ink-muted)] truncate">
                      {frag.kind === 'rule' && (
                        <span className="font-semibold text-[var(--cf-orange)] mr-1">
                          红线 ·
                        </span>
                      )}
                      {frag.clusterLabel}
                      {frag.axis ? ` · ${frag.axis}轴` : ''}
                    </div>
                    {!frag.isPlaceholder && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          gscActions.deleteCanvasFragment(frag.id);
                          if (selectedFragmentId === frag.id) {
                            setSelectedFragmentId(null);
                          }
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

                  {!frag.isPlaceholder && evidence && (
                    <div
                      className={`mt-3 pt-2.5 border-t border-[var(--gsc-border)] space-y-1.5 ${
                        levelCode === 'L3' ? 'block' : 'hidden'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--cf-blue)] font-medium">
                        <MaterialFormatLogo item={evidence} size={16} />
                        <span className="truncate">{evidence.title}</span>
                      </div>
                      <p className="text-[11px] text-[var(--gsc-ink-secondary)] line-clamp-2">
                        {evidence.summary}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* 右下角迷你导航图 */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="cf-card cf-glass-bar absolute right-5 bottom-5 p-3 w-[210px] space-y-2"
            style={{ boxShadow: 'var(--shadow-overlay)' }}
          >
            <div
              className="relative h-16 w-full rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] overflow-hidden"
              style={{ boxShadow: 'var(--gsc-well-inset)' }}
            >
              {store.canvasFragments.map((f) => (
                <span
                  key={f.id}
                  className="absolute h-2 w-3 rounded-[2px]"
                  style={{
                    left: `${Math.max(
                      2,
                      Math.min(90, Math.round(((f.x + panOffset.x) / 960) * 100))
                    )}%`,
                    top: `${Math.max(
                      2,
                      Math.min(82, Math.round(((f.y + panOffset.y) / 560) * 100))
                    )}%`,
                    backgroundColor: f.isPlaceholder
                      ? 'var(--gsc-border-strong)'
                      : 'var(--cf-orange)',
                  }}
                />
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--gsc-ink-muted)]">
              <span>点击卡片检验依据</span>
              <span className="tabular-nums">{Math.round(zoom * 100)}%</span>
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
      )}

      {/* 右侧阻尼证据检验抽屉 */}
      <UserEvidenceDrawer
        fragment={selectedFragment}
        onClose={() => setSelectedFragmentId(null)}
      />

      {/* 新增断言 / 红线浮层 */}
      <UserCreateAssertionModal
        open={createModalOpen}
        defaultKind={createDefaultKind}
        defaultClusterLabel={createDefaultCluster}
        onClose={() => setCreateModalOpen(false)}
      />

      {/* 机器画像提案裁决浮层 */}
      <VerdictModal
        proposal={verdictTarget}
        onClose={() => setVerdictTarget(null)}
        onAdjudicate={(id, decision) =>
          gscActions.adjudicateProposal(id, decision)
        }
      />
    </div>
  );
};
