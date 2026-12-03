import type { GscState } from '../store/store';
import type { AxisType, ChatMentionRef, Cluster, Item, Proposal, SyncSource } from '../types/gsc';
import { DEMO_BASE_NOW_MS } from './time';

export type MaterialTrackFilter = 'all' | 'cloud_visual' | 'canonical_doc' | 'standard_raw';

export interface AxisDistributionRow {
  axis: AxisType;
  label: string;
  description: string;
  count: number;
  pct: number;
}

export interface TrackDistributionRow {
  id: Exclude<MaterialTrackFilter, 'all'> | 'structured_object';
  label: string;
  filterKey?: MaterialTrackFilter;
  count: number;
  pct: number;
}

export interface ClusterReadinessRow {
  cluster: Cluster;
  answeredCount: number;
  totalQuestions: number;
  itemCount: number;
  readinessPct: number;
  unansweredCount: number;
}

export type SignalAction =
  | { kind: 'open_cluster'; clusterId: string }
  | { kind: 'sync_source'; sourceId: string }
  | { kind: 'confirm_all_drafts' }
  | { kind: 'focus_proposals' };

export interface BridgeSignal {
  id: string;
  text: string;
  actionLabel: string;
  action: SignalAction;
}

export interface OverviewAnalytics {
  activeItems: Item[];
  pendingProposals: Proposal[];
  draftItems: Item[];
  confirmedItemsCount: number;
  cloudVisualCount: number;
  canonicalDocCount: number;
  standardRawCount: number;
  structuredObjectCount: number;
  totalQuestions: number;
  answeredQuestions: number;
  connectedSyncCount: number;
  staleSyncSources: SyncSource[];
  latestSyncIso: string;
  sevenDayBars: Array<{ day: string; count: number; isToday: boolean }>;
  maxBarCount: number;
  sevenDayTotal: number;
  todayCount: number;
  axisRows: AxisDistributionRow[];
  trackRows: TrackDistributionRow[];
  clusterReadiness: ClusterReadinessRow[];
  bridgeSignals: BridgeSignal[];
}

const AXIS_META: Array<{ axis: AxisType; label: string; description: string }> = [
  { axis: '信息', label: '事实信息', description: '一手访谈、客观记录与视觉原件' },
  { axis: '轨迹', label: '演进轨迹', description: '过程变更、实验复盘与排期脉络' },
  { axis: '方向', label: '方向规划', description: '目标假设、路线选择与迭代边界' },
  { axis: '立场', label: '观点立场', description: '已拍板原则、取舍红线与分歧结论' },
];

export function computeOverviewAnalytics(state: GscState): OverviewAnalytics {
  const activeItems = state.items.filter(
    (i) => i.storageMode !== 'ephemeral_pending_purge'
  );
  const pendingProposals = state.proposals.filter((p) => p.status === 'pending');
  const draftItems = activeItems.filter((i) => Boolean(i.isDraft));
  const confirmedItemsCount = activeItems.filter((i) => !i.isDraft).length;

  const cloudVisualCount = activeItems.filter(
    (i) => i.storageMode === 'cloud_visual' || Boolean(i.cloudAsset)
  ).length;
  const canonicalDocCount = activeItems.filter(
    (i) => i.storageMode === 'canonical_doc'
  ).length;
  const standardRawCount = activeItems.filter(
    (i) =>
      i.category === 'raw' &&
      i.storageMode !== 'cloud_visual' &&
      !i.cloudAsset
  ).length;
  const structuredObjectCount = activeItems.filter(
    (i) => i.category === 'object' && i.storageMode !== 'canonical_doc'
  ).length;

  const totalQuestions = state.clusters.reduce((acc, c) => acc + c.questions.length, 0);
  const answeredQuestions = state.clusters.reduce(
    (acc, c) => acc + c.questions.filter((q) => q.supportingItemIds.length > 0).length,
    0
  );

  const connectedSyncCount = state.syncSources.filter((s) => s.status === 'connected').length;
  const staleSyncSources = state.syncSources.filter((s) => s.status === 'stale');
  const latestSyncIso =
    state.syncSources.length > 0
      ? [...state.syncSources].sort((a, b) =>
          b.lastSyncedAt.localeCompare(a.lastSyncedAt)
        )[0].lastSyncedAt
      : '';

  // 7-day timeline bars
  const dayMs = 86400000;
  const baseDayStart = new Date(DEMO_BASE_NOW_MS);
  baseDayStart.setUTCHours(0, 0, 0, 0);
  const todayStartMs = baseDayStart.getTime();
  const baselineHistory = state.events.length > 0 ? [3, 5, 4, 6, 5, 7, 0] : [0, 0, 0, 0, 0, 0, 0];

  const sevenDayBars = Array.from({ length: 7 }, (_, idx) => {
    const offsetDays = 6 - idx;
    const winStart = todayStartMs - offsetDays * dayMs;
    const winEnd = winStart + dayMs;
    const d = new Date(winStart);
    const label =
      offsetDays === 0 ? '今天' : `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;

    const realHits = state.events.filter((e) => {
      const ts = new Date(e.createdAt).getTime();
      return ts >= winStart && ts < winEnd;
    }).length;

    return {
      day: label,
      count: baselineHistory[idx] + realHits,
      isToday: offsetDays === 0,
    };
  });

  const maxBarCount = Math.max(8, ...sevenDayBars.map((b) => b.count));
  const sevenDayTotal = sevenDayBars.reduce((acc, b) => acc + b.count, 0);
  const todayCount = sevenDayBars[sevenDayBars.length - 1]?.count ?? 0;

  // 4-dimension distribution
  const maxAxisCount = Math.max(
    1,
    ...AXIS_META.map(
      (meta) => activeItems.filter((i) => (i.axis ?? '信息') === meta.axis).length
    )
  );
  const axisRows: AxisDistributionRow[] = AXIS_META.map((meta) => {
    const count = activeItems.filter((i) => (i.axis ?? '信息') === meta.axis).length;
    return {
      axis: meta.axis,
      label: meta.label,
      description: meta.description,
      count,
      pct: activeItems.length === 0 ? 0 : Math.round((count / maxAxisCount) * 100),
    };
  });

  const totalAssetBase = Math.max(1, activeItems.length);
  const trackRows: TrackDistributionRow[] = [
    {
      id: 'standard_raw',
      label: '原始材料',
      filterKey: 'standard_raw',
      count: standardRawCount,
      pct: activeItems.length === 0 ? 0 : Math.round((standardRawCount / totalAssetBase) * 100),
    },
    {
      id: 'cloud_visual',
      label: '云端视觉',
      filterKey: 'cloud_visual',
      count: cloudVisualCount,
      pct: activeItems.length === 0 ? 0 : Math.round((cloudVisualCount / totalAssetBase) * 100),
    },
    {
      id: 'canonical_doc',
      label: '标准文档',
      filterKey: 'canonical_doc',
      count: canonicalDocCount,
      pct: activeItems.length === 0 ? 0 : Math.round((canonicalDocCount / totalAssetBase) * 100),
    },
    {
      id: 'structured_object',
      label: '结构结论',
      count: structuredObjectCount,
      pct:
        activeItems.length === 0
          ? 0
          : Math.round((structuredObjectCount / totalAssetBase) * 100),
    },
  ];

  // Cluster readiness sorted by unanswered gaps first, then touched time
  const clusterReadiness: ClusterReadinessRow[] = [...state.clusters]
    .map((cluster) => {
      const answeredCount = cluster.questions.filter(
        (q) => q.supportingItemIds.length > 0
      ).length;
      const totalQ = cluster.questions.length;
      const unansweredCount = Math.max(0, totalQ - answeredCount);
      const itemCount = cluster.itemIds.filter((id) =>
        activeItems.some((item) => item.id === id)
      ).length;
      return {
        cluster,
        answeredCount,
        totalQuestions: totalQ,
        itemCount,
        readinessPct: totalQ > 0 ? Math.round((answeredCount / totalQ) * 100) : 100,
        unansweredCount,
      };
    })
    .sort((a, b) => b.unansweredCount - a.unansweredCount);

  // Deterministic actionable bridge signals
  const bridgeSignals: BridgeSignal[] = [];

  const gapCluster = clusterReadiness.find((r) => r.unansweredCount > 0);
  if (gapCluster) {
    bridgeSignals.push({
      id: `sig_gap_${gapCluster.cluster.id}`,
      text: `「${gapCluster.cluster.name}」还有 ${gapCluster.unansweredCount} 个核心问题缺少实证依据`,
      actionLabel: '去补齐',
      action: { kind: 'open_cluster', clusterId: gapCluster.cluster.id },
    });
  }

  if (staleSyncSources.length > 0) {
    const firstStale = staleSyncSources[0];
    bridgeSignals.push({
      id: `sig_sync_${firstStale.id}`,
      text: `「${firstStale.name}」有待刷新变更`,
      actionLabel: '立即同步',
      action: { kind: 'sync_source', sourceId: firstStale.id },
    });
  }

  if (draftItems.length > 0) {
    bridgeSignals.push({
      id: 'sig_drafts',
      text: `${draftItems.length} 条随手记草稿等待转正`,
      actionLabel: '全部转正',
      action: { kind: 'confirm_all_drafts' },
    });
  } else if (pendingProposals.length > 0) {
    bridgeSignals.push({
      id: 'sig_proposals',
      text: `${pendingProposals.length} 条机器建议等待你拍板定稿`,
      actionLabel: '去拍板',
      action: { kind: 'focus_proposals' },
    });
  }

  return {
    activeItems,
    pendingProposals,
    draftItems,
    confirmedItemsCount,
    cloudVisualCount,
    canonicalDocCount,
    standardRawCount,
    structuredObjectCount,
    totalQuestions,
    answeredQuestions,
    connectedSyncCount,
    staleSyncSources,
    latestSyncIso,
    sevenDayBars,
    maxBarCount,
    sevenDayTotal,
    todayCount,
    axisRows,
    trackRows,
    clusterReadiness,
    bridgeSignals: bridgeSignals.slice(0, 3),
  };
}

export interface InlineTauAnswer {
  query: string;
  mentions: ChatMentionRef[];
  headline: string;
  bullets: string[];
  matchedClusters: Cluster[];
  matchedItems: Item[];
  matchedProposals: Proposal[];
  unansweredHint?: string;
}

export function answerOverviewQueryInline(
  state: GscState,
  rawQuery: string,
  mentions: ChatMentionRef[]
): InlineTauAnswer {
  const q = rawQuery.trim();
  const qLower = q.toLowerCase();
  const activeItems = state.items.filter(
    (i) => i.storageMode !== 'ephemeral_pending_purge'
  );
  const pendingProposals = state.proposals.filter((p) => p.status === 'pending');

  const mentionedClusterIds = new Set(
    mentions
      .filter((m) => m.kind === 'cluster')
      .map((m) => m.id)
      .concat(
        mentions
          .map((m) => m.clusterId)
          .filter((id): id is string => Boolean(id))
      )
  );
  const mentionedItemIds = new Set(
    mentions
      .filter((m) => m.kind === 'raw' || m.kind === 'object' || m.kind === 'item')
      .map((m) => m.id)
  );

  const tokens = qLower
    .split(/[\s,，。？！?!、/]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  const scoreText = (hay: string) => {
    const lower = hay.toLowerCase();
    let score = 0;
    if (qLower && lower.includes(qLower)) score += 6;
    for (const tok of tokens) {
      if (lower.includes(tok)) score += 2;
    }
    return score;
  };

  const matchedClusters = state.clusters
    .map((c) => {
      let score = mentionedClusterIds.has(c.id) ? 10 : 0;
      score += scoreText(`${c.name} ${c.definition}`);
      return { c, score };
    })
    .filter((x) => x.score > 0 || (tokens.length === 0 && mentions.length === 0))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.c);

  const clusterScopeIds = new Set(matchedClusters.map((c) => c.id));

  const matchedItems = activeItems
    .map((item) => {
      let score = mentionedItemIds.has(item.id) ? 12 : 0;
      if (item.clusterIds.some((cid) => clusterScopeIds.has(cid))) score += 2;
      score += scoreText(
        `${item.title} ${item.summary} ${item.content} ${item.domain} ${item.tags.join(' ')}`
      );
      return { item, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((x) => x.item);

  const matchedProposals = pendingProposals
    .filter((p) => {
      if (p.targetClusterId && clusterScopeIds.has(p.targetClusterId)) return true;
      return scoreText(`${p.title} ${p.reason} ${p.proposedValue}`) > 0;
    })
    .slice(0, 2);

  const bullets: string[] = [];

  if (matchedClusters.length > 0 && (matchedItems.length > 0 || qLower.includes('项目') || qLower.includes('cluster') || mentions.some((m) => m.kind === 'cluster'))) {
    const primaryCluster = matchedClusters[0];
    const answered = primaryCluster.questions.filter((cq) => cq.supportingItemIds.length > 0);
    const missing = primaryCluster.questions.filter((cq) => cq.supportingItemIds.length === 0);
    bullets.push(`Cluster「${primaryCluster.name}」边界：${primaryCluster.definition}`);
    if (answered.length > 0) {
      bullets.push(
        `已确认依据（${answered.length}/${primaryCluster.questions.length}）：${
          answered[0].answerSummary || answered[0].prompt
        }`
      );
    }
    if (missing.length > 0) {
      bullets.push(`当前缺口：还有 ${missing.length} 个核心问题待补充实证（如「${missing[0].prompt}」）。`);
    }
  }

  for (const item of matchedItems.slice(0, 3)) {
    const tag =
      item.storageMode === 'cloud_visual'
        ? '云端视觉原件'
        : item.storageMode === 'canonical_doc'
        ? '标准文档'
        : item.category === 'object'
        ? '结构化结论'
        : item.isDraft
        ? '草稿'
        : '原始材料';
    bullets.push(`【${tag}】${item.title}：${item.summary}`);
  }

  if (matchedProposals.length > 0) {
    bullets.push(
      `另有 ${matchedProposals.length} 条相关机器建议待你拍板（如「${matchedProposals[0].title}」），可直接点击下方按钮裁决。`
    );
  }

  const companionName = state.settings.companionName || 'Tau';
  const headline =
    bullets.length > 0
      ? `${companionName} 已检索工作台内已确认材料与 Cluster 边界，整理出以下要点：`
      : `${companionName} 在当前已确认工作台里暂未检索到直接命中「${q || '当前提问'}」的实证记录。`;

  return {
    query: q,
    mentions,
    headline,
    bullets,
    matchedClusters,
    matchedItems,
    matchedProposals,
    unansweredHint:
      bullets.length === 0
        ? '你可以直接在上方「添加资料」补充相关文档，或进入完整对话页让我基于跨 Cluster 材料深度推演。'
        : undefined,
  };
}
