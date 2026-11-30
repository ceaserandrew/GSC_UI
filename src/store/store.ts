import { useSyncExternalStore } from 'react';
import initialUsers from '../data/users.json';
import initialItems from '../data/items.json';
import initialClusters from '../data/clusters.json';
import initialProposals from '../data/proposals.json';
import initialEvents from '../data/events.json';
import initialChats from '../data/chats.json';
import type {
  AppSettings,
  CapabilityQuestion,
  ChatBlock,
  ChatMentionRef,
  ChatSession,
  Cluster,
  Item,
  ItemKind,
  Proposal,
  SyncSource,
  TraceEvent,
  User,
  UserCanvasFragment,
} from '../types/gsc';
import { nowIsoString } from '../utils/time';

const STORAGE_KEY = 'gsc_workspace_demo_v1';

export interface GscState {
  users: User[];
  items: Item[];
  clusters: Cluster[];
  proposals: Proposal[];
  events: TraceEvent[];
  chats: ChatSession[];
  syncSources: SyncSource[];
  canvasFragments: UserCanvasFragment[];
  settings: AppSettings;
  onboardingCompleted: boolean;
  loggedInUserId: string;
}

const DEFAULT_SYNC_SOURCES: SyncSource[] = [
  {
    id: 'src_001',
    name: 'Notion 访谈与产品库',
    type: 'Notion 工作区',
    lastSyncedAt: '2026-11-30T08:20:00.000Z',
    status: 'connected',
    itemCount: 14,
  },
  {
    id: 'src_002',
    name: '飞书会议纪要与语音转写',
    type: '飞书文档流',
    lastSyncedAt: '2026-11-30T08:15:00.000Z',
    status: 'connected',
    itemCount: 9,
  },
  {
    id: 'src_003',
    name: '本地研究文件夹 (~/Research)',
    type: '本地 Markdown / CSV',
    lastSyncedAt: '2026-11-29T19:30:00.000Z',
    status: 'stale',
    itemCount: 8,
  },
];

const DEFAULT_CANVAS_FRAGMENTS: UserCanvasFragment[] = [
  {
    id: 'frag_001',
    clusterLabel: '「智能床垫」产品线',
    assertion: '做硬件产品时优先压低用户的置换沉没成本，反对无感知的参数堆料',
    evidenceItemId: 'item_001',
    x: 140,
    y: 120,
  },
  {
    id: 'frag_002',
    clusterLabel: '「智能床垫」产品线',
    assertion: '线下门店 5 分钟体感验证比功能清单更有说服力',
    evidenceItemId: 'item_007',
    x: 420,
    y: 165,
  },
  {
    id: 'frag_003',
    clusterLabel: '「Agent 架构研究」',
    assertion: '坚决反对 AI 静默修改事实库，坚持“机器提议 → 人裁决”状态锁',
    evidenceItemId: 'item_015',
    x: 260,
    y: 330,
  },
  {
    id: 'frag_004',
    clusterLabel: '「Novbee 项目」',
    assertion: '偏好左来源/中理解/右产出的三栏推进结构，关注 1280px 下的可用性',
    evidenceItemId: 'item_020',
    x: 580,
    y: 260,
  },
  {
    id: 'frag_005',
    clusterLabel: '「课程大纲」',
    assertion: '正在沉淀面向设计师的人机共治课程方法论',
    evidenceItemId: 'item_022',
    x: 690,
    y: 120,
  },
  {
    id: 'frag_placeholder_1',
    clusterLabel: '「个人知识工作流」',
    assertion: '这里还缺一条关于长期归档习惯的依据',
    x: 520,
    y: 410,
    isPlaceholder: true,
  },
];

const DEFAULT_SETTINGS: AppSettings = {
  providerId: 'gemini',
  provider: 'Google Gemini',
  modelName: 'gemini-2.5-pro-context',
  baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
  apiKeyMasked: 'AIza••••••••••••••••9K2x',
  keyConfigured: true,
  keyVerified: false,
  probeStatus: 'unverified',
  probeMessage: '已填入本地密钥，但尚未完成连通性探测。',
  taskRoutes: {
    drafting: { model: 'gemini-2.5-pro-context', stance: '保守归纳' },
    chat: { model: 'gemini-2.5-flash', stance: '均衡推理' },
    contrast: { model: 'gemini-2.5-pro-context', stance: '多视角对比' },
  },
  modelSuggestion: {
    id: 'msug_001',
    title: '建议将「对话操作流」路由升级为 gemini-2.5-pro-context',
    reason: '当前「智能床垫」与「Agent 架构研究」均含跨文档冲突，Pro 上下文模型对否定结论的召回率更稳。',
    targetModel: 'gemini-2.5-pro-context',
    status: 'pending',
  },
  companionName: 'Tau',
  localAccountName: 'Ceaser（本机工作台）',
  theme: 'light',
  reduceMotion: false,
  defaultLanding: '/',
  gammaContrastAlert: true,
  lowConfidenceGuard: true,
  expandPlanByDefault: true,
  rememberLeftCollapsed: false,
  autoTagProposals: true,
  tags: [
    { key: '四轴维度', values: ['信息', '轨迹', '方向', '立场'] },
    { key: '核心项目域', values: ['产品策略', '用户研究', 'Agent 架构', '供应链'] },
    { key: '证据强度', values: ['强实证', '待验证', '冲突对照'] },
  ],
};

function createDefaultState(): GscState {
  return {
    users: JSON.parse(JSON.stringify(initialUsers)) as User[],
    items: JSON.parse(JSON.stringify(initialItems)) as Item[],
    clusters: JSON.parse(JSON.stringify(initialClusters)) as Cluster[],
    proposals: JSON.parse(JSON.stringify(initialProposals)) as Proposal[],
    events: JSON.parse(JSON.stringify(initialEvents)) as TraceEvent[],
    chats: JSON.parse(JSON.stringify(initialChats)) as ChatSession[],
    syncSources: JSON.parse(JSON.stringify(DEFAULT_SYNC_SOURCES)),
    canvasFragments: JSON.parse(JSON.stringify(DEFAULT_CANVAS_FRAGMENTS)),
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    onboardingCompleted: true,
    loggedInUserId: 'user_ceaser',
  };
}

function loadState(): GscState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<GscState>;
    const fallback = createDefaultState();
    const mergedSettings: AppSettings = { ...fallback.settings, ...(parsed.settings ?? {}) };
    if ((mergedSettings.providerId as string) === 'openai_compat') {
      mergedSettings.providerId = 'openai';
      mergedSettings.provider = 'OpenAI';
    }
    return {
      ...fallback,
      ...parsed,
      settings: mergedSettings,
    };
  } catch {
    return createDefaultState();
  }
}

let state: GscState = loadState();
const listeners = new Set<() => void>();

function applyRootClasses(settings: AppSettings) {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    document.documentElement.classList.toggle('reduce-motion', Boolean(settings.reduceMotion));
  }
}

applyRootClasses(state.settings);

function commit(next: GscState) {
  state = next;
  applyRootClasses(state.settings);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors in sandboxed iframes
  }
  listeners.forEach((fn) => fn());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): GscState {
  return state;
}

export function useGscStore(): GscState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

// ============================================================================
// Actions
// ============================================================================

export const gscActions = {
  resetDemoData() {
    const fresh = createDefaultState();
    commit(fresh);
  },

  clearAllData() {
    const emptyState: GscState = {
      ...createDefaultState(),
      items: [],
      clusters: [],
      proposals: [],
      events: [],
      chats: [],
      canvasFragments: [
        {
          id: 'frag_placeholder_empty',
          clusterLabel: '空白画像',
          assertion: '这里还缺一条可用材料来合成你的兴趣聚落',
          x: 280,
          y: 220,
          isPlaceholder: true,
        },
      ],
    };
    commit(emptyState);
  },

  toggleTheme() {
    const nextTheme = state.settings.theme === 'light' ? 'dark' : 'light';
    commit({
      ...state,
      settings: { ...state.settings, theme: nextTheme },
    });
  },

  updateSettings(patch: Partial<AppSettings>) {
    commit({
      ...state,
      settings: { ...state.settings, ...patch },
    });
  },

  probeModelConnection(simulateSuccess: boolean) {
    const providerId = state.settings.providerId;
    if (providerId !== 'local_demo' && providerId !== 'ollama' && !state.settings.keyConfigured) {
      commit({
        ...state,
        settings: {
          ...state.settings,
          keyVerified: false,
          probeStatus: 'failed',
          probeMessage: '未检测到密钥：请先填入密钥，或切换为「纯本地演示引擎」。',
        },
      });
      return;
    }

    commit({
      ...state,
      settings: { ...state.settings, probeStatus: 'probing', probeMessage: '正在探测端点连通性…' },
    });

    window.setTimeout(() => {
      if (simulateSuccess) {
        commit({
          ...state,
          settings: {
            ...state.settings,
            keyVerified: true,
            probeStatus: 'verified',
            probeLatencyMs: providerId === 'local_demo' ? 12 : providerId === 'ollama' ? 45 : 182,
            probeMessage:
              providerId === 'local_demo'
                ? '纯本地规则引擎就绪（12ms · 零外部请求）。'
                : `连接已验证（182ms · 支持上下文边界与结构化提案输出）。`,
          },
        });
      } else {
        commit({
          ...state,
          settings: {
            ...state.settings,
            keyVerified: false,
            probeStatus: 'unverified',
            probeLatencyMs: undefined,
            probeMessage:
              '探测失败（401 鉴权未通过或端点超时）：密钥已配置但未验证，请核对密钥或切回纯本地演示引擎。',
          },
        });
      }
    }, 550);
  },

  saveModelConfig(payload: {
    providerId: AppSettings['providerId'];
    provider: string;
    modelName: string;
    baseUrl: string;
    rawKey?: string;
  }) {
    const hasKey =
      payload.providerId === 'local_demo' || payload.providerId === 'ollama'
        ? true
        : payload.rawKey !== undefined
        ? payload.rawKey.trim().length > 0
        : state.settings.keyConfigured;

    const masked =
      payload.rawKey && payload.rawKey.trim().length > 0
        ? payload.rawKey.trim().length > 8
          ? `${payload.rawKey.trim().slice(0, 4)}••••••••••••${payload.rawKey.trim().slice(-4)}`
          : '••••••••'
        : hasKey
        ? state.settings.apiKeyMasked
        : '';

    // 修改配置后强制回到“已配置，未验证”状态，绝不伪造绿灯
    commit({
      ...state,
      settings: {
        ...state.settings,
        providerId: payload.providerId,
        provider: payload.provider,
        modelName: payload.modelName,
        baseUrl: payload.baseUrl,
        apiKeyMasked: masked,
        keyConfigured: hasKey,
        keyVerified: false,
        probeStatus: hasKey ? 'unverified' : 'idle',
        probeLatencyMs: undefined,
        probeMessage: hasKey
          ? '配置已保存，状态重置为「已配置，未验证」，请点击探测连接。'
          : '已清空密钥，当前处于未配置状态。',
      },
    });
  },

  removeModelKey() {
    commit({
      ...state,
      settings: {
        ...state.settings,
        apiKeyMasked: '',
        keyConfigured: false,
        keyVerified: false,
        probeStatus: 'idle',
        probeLatencyMs: undefined,
        probeMessage: '密钥已移除，对话将停留在规则推演模式。',
      },
    });
  },

  updateTaskRoute(
    taskKey: keyof AppSettings['taskRoutes'],
    patch: Partial<AppSettings['taskRoutes']['drafting']>
  ) {
    commit({
      ...state,
      settings: {
        ...state.settings,
        taskRoutes: {
          ...state.settings.taskRoutes,
          [taskKey]: {
            ...state.settings.taskRoutes[taskKey],
            ...patch,
          },
        },
      },
    });
  },

  adjudicateModelSuggestion(decision: 'accepted' | 'rejected') {
    const sug = state.settings.modelSuggestion;
    const now = nowIsoString();
    const nextChatRoute =
      decision === 'accepted'
        ? { ...state.settings.taskRoutes.chat, model: sug.targetModel }
        : state.settings.taskRoutes.chat;

    const evt: TraceEvent = {
      id: makeId('evt'),
      actorId: state.loggedInUserId,
      actorName: 'Ceaser',
      narrative:
        decision === 'accepted'
          ? `Ceaser 采纳模型建议：将对话操作流路由升级为 ${sug.targetModel}`
          : `Ceaser 拒绝并跳过了模型切换建议「${sug.title}」`,
      sourceIcon: 'decision',
      createdAt: now,
    };

    commit({
      ...state,
      events: [evt, ...state.events],
      settings: {
        ...state.settings,
        taskRoutes: {
          ...state.settings.taskRoutes,
          chat: nextChatRoute,
        },
        modelSuggestion: {
          ...sug,
          status: decision,
        },
      },
    });
  },

  addTagValue(groupKey: string, newValue: string) {
    const val = newValue.trim();
    if (!val) return;
    const tags = state.settings.tags.map((t) =>
      t.key === groupKey && !t.values.includes(val)
        ? { ...t, values: [...t.values, val] }
        : t
    );
    commit({ ...state, settings: { ...state.settings, tags } });
  },

  removeTagValue(groupKey: string, valueToRemove: string) {
    const tags = state.settings.tags.map((t) =>
      t.key === groupKey
        ? { ...t, values: t.values.filter((v) => v !== valueToRemove) }
        : t
    );
    commit({ ...state, settings: { ...state.settings, tags } });
  },

  loginLocal(userId: string) {
    commit({ ...state, loggedInUserId: userId });
  },

  completeOnboarding() {
    commit({ ...state, onboardingCompleted: true });
  },

  // --------------------------------------------------------------------------
  // Cluster & Capability Question Actions
  // --------------------------------------------------------------------------
  createCluster(name: string, definition: string): Cluster {
    const id = makeId('cluster');
    const now = nowIsoString();
    const newCluster: Cluster = {
      id,
      name: name.trim(),
      definition: definition.trim() || '等待补充项目一句话定义与首批材料。',
      symbol: 'default',
      tintHex: '#F4F4F2',
      darkTintHex: '#1E1E1C',
      members: [{ userId: state.loggedInUserId, role: 'owner' }],
      itemIds: [],
      selectedSourceIds: [],
      needsRecompute: false,
      questions: [],
      sharedPublic: false,
      lastTouchedAt: now,
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: id,
      actorId: state.loggedInUserId,
      actorName: 'Ceaser',
      narrative: `Ceaser 新建了项目「${newCluster.name}」`,
      sourceIcon: 'concept',
      createdAt: now,
    };

    commit({
      ...state,
      clusters: [newCluster, ...state.clusters],
      events: [evt, ...state.events],
    });
    return newCluster;
  },

  toggleClusterSource(clusterId: string, itemId: string) {
    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      const exists = c.selectedSourceIds.includes(itemId);
      const selectedSourceIds = exists
        ? c.selectedSourceIds.filter((id) => id !== itemId)
        : [...c.selectedSourceIds, itemId];
      return {
        ...c,
        selectedSourceIds,
        needsRecompute: true,
        lastTouchedAt: nowIsoString(),
      };
    });
    commit({ ...state, clusters });
  },

  toggleAllClusterSources(clusterId: string) {
    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      const allSelected = c.selectedSourceIds.length === c.itemIds.length && c.itemIds.length > 0;
      return {
        ...c,
        selectedSourceIds: allSelected ? [] : [...c.itemIds],
        needsRecompute: true,
        lastTouchedAt: nowIsoString(),
      };
    });
    commit({ ...state, clusters });
  },

  recomputeCluster(clusterId: string) {
    const target = state.clusters.find((c) => c.id === clusterId);
    if (!target) return;
    const now = nowIsoString();
    const clusters = state.clusters.map((c) =>
      c.id === clusterId ? { ...c, needsRecompute: false, lastTouchedAt: now } : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName: 'Ceaser',
      narrative: `Ceaser 基于勾选的 ${target.selectedSourceIds.length} 份材料重算了「${target.name}」上下文结论`,
      sourceIcon: 'concept',
      createdAt: now,
    };
    commit({
      ...state,
      clusters,
      events: [evt, ...state.events],
    });
  },

  updateClusterDefinition(clusterId: string, definition: string) {
    const target = state.clusters.find((c) => c.id === clusterId);
    if (!target) return;
    const now = nowIsoString();
    const clusters = state.clusters.map((c) =>
      c.id === clusterId ? { ...c, definition, lastTouchedAt: now } : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName: 'Ceaser',
      narrative: `Ceaser 手动修订了「${target.name}」的一句话定义`,
      sourceIcon: 'concept',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  toggleClusterShare(clusterId: string) {
    const target = state.clusters.find((c) => c.id === clusterId);
    if (!target) return;
    const now = nowIsoString();
    const nextShared = !target.sharedPublic;
    const clusters = state.clusters.map((c) =>
      c.id === clusterId ? { ...c, sharedPublic: nextShared, lastTouchedAt: now } : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName: 'Ceaser',
      narrative: nextShared
        ? `Ceaser 开启了「${target.name}」的成员共享视图`
        : `Ceaser 将「${target.name}」设为仅所有者可见`,
      sourceIcon: 'decision',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  attachEvidenceToCQ(clusterId: string, cqId: string, itemId: string) {
    const cluster = state.clusters.find((c) => c.id === clusterId);
    const item = state.items.find((i) => i.id === itemId);
    if (!cluster || !item) return;

    const now = nowIsoString();
    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      const questions = c.questions.map((q) => {
        if (q.id !== cqId) return q;
        if (q.supportingItemIds.includes(itemId)) return q;
        return {
          ...q,
          supportingItemIds: [...q.supportingItemIds, itemId],
          answerSummary: q.answerSummary || `已挂载「${item.title}」作为实证支撑。`,
        };
      });
      return { ...c, questions, lastTouchedAt: now };
    });

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      itemId,
      actorId: state.loggedInUserId,
      actorName: 'Ceaser',
      narrative: `Ceaser 将「${item.title}」挂载到能力问题`,
      sourceIcon: item.kind,
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  detachEvidenceFromCQ(clusterId: string, cqId: string, itemId: string) {
    const item = state.items.find((i) => i.id === itemId);
    const now = nowIsoString();
    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      const questions = c.questions.map((q) => {
        if (q.id !== cqId) return q;
        return {
          ...q,
          supportingItemIds: q.supportingItemIds.filter((id) => id !== itemId),
        };
      });
      return { ...c, questions, lastTouchedAt: now };
    });

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      itemId,
      actorId: state.loggedInUserId,
      actorName: 'Ceaser',
      narrative: `Ceaser 从能力问题撤下了「${item?.title ?? itemId}」`,
      sourceIcon: item?.kind ?? 'document',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  // 动作 5：在项目里点“用材料起草” → 右侧出现一份项目定义草案（待确认）→ 采用后中间区出现 3 条问题
  draftClusterDefinition(clusterId: string): Proposal {
    const cluster = state.clusters.find((c) => c.id === clusterId);
    const now = nowIsoString();
    const selectedIds = cluster?.selectedSourceIds.length
      ? cluster.selectedSourceIds
      : cluster?.itemIds.slice(0, 3) ?? [];

    const firstId = selectedIds[0] ?? 'item_001';
    const secondId = selectedIds[1] ?? firstId;

    const draftQuestions: CapabilityQuestion[] =
      cluster && cluster.questions.length >= 3
        ? cluster.questions.map((q) => ({ ...q }))
        : [
            {
              id: makeId('cq'),
              axis: '信息',
              prompt: `基于当前材料，「${cluster?.name ?? '本项目'}」的核心约束边界是什么？`,
              supportingItemIds: selectedIds.slice(0, 1),
              answerSummary: '已从首份勾选材料提取核心约束。',
            },
            {
              id: makeId('cq'),
              axis: '轨迹',
              prompt: '历史迭代中有哪些明确否决或走不通的方向？',
              supportingItemIds: selectedIds.slice(1, 2),
              answerSummary: selectedIds.length > 1 ? '已关联过程记录材料。' : '',
            },
            {
              id: makeId('cq'),
              axis: '立场',
              prompt: '面向外部协作者或决策者时，最关键的一条立论依据是什么？',
              supportingItemIds: [],
              answerSummary: '',
            },
          ];

    const draftDefinition =
      cluster?.id === 'cluster_003'
        ? '基于多源摘录建立零污染个人知识工作流：以提案状态锁隔离待确认摘要，沉淀跨年度可回溯的概念与决策索引。'
        : cluster?.id === 'cluster_005'
        ? '将《信息架构与人机共治》六周公开课讲义收敛为“材料边界 + 能力问题 + 提案裁决”三段式实训教案。'
        : `基于已勾选的 ${Math.max(selectedIds.length, 1)} 份核心材料重构「${cluster?.name ?? '项目'}」可执行上下文：明确取舍边界、沉淀 3 条可判定能力问题。`;

    const draftProposal: Proposal = {
      id: makeId('prop'),
      type: 'definition',
      typeLabel: '项目定义',
      title: `项目定义草案 · ${cluster?.name ?? '当前项目'}`,
      reason: `依据已勾选材料提炼一句话定义，并生成 3 条覆盖信息/轨迹/立场的能力问题（待你裁决后生效）。`,
      impactScope: `更新「${cluster?.name ?? '项目'}」定义并在中间区生成 3 条能力问题`,
      targetClusterId: clusterId,
      targetItemId: secondId,
      proposedValue: draftDefinition,
      proposedQuestions: draftQuestions,
      status: 'pending',
      createdAt: now,
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName: 'Tau（提议）',
      narrative: `Tau 根据勾选材料为「${cluster?.name ?? '项目'}」起草了一份项目定义草案（待确认）`,
      sourceIcon: 'concept',
      createdAt: now,
    };

    commit({
      ...state,
      proposals: [draftProposal, ...state.proposals],
      events: [evt, ...state.events],
    });
    return draftProposal;
  },

  addMaterialToCluster(
    clusterId: string,
    payload: { existingItemId?: string; title?: string; kind?: ItemKind; content?: string }
  ) {
    const cluster = state.clusters.find((c) => c.id === clusterId);
    if (!cluster) return;
    const now = nowIsoString();

    if (payload.existingItemId) {
      const item = state.items.find((i) => i.id === payload.existingItemId);
      if (!item) return;
      const items = state.items.map((i) =>
        i.id === item.id && !i.clusterIds.includes(clusterId)
          ? { ...i, clusterIds: [...i.clusterIds, clusterId], lastTouchedAt: now }
          : i
      );
      const clusters = state.clusters.map((c) => {
        if (c.id !== clusterId) return c;
        const itemIds = c.itemIds.includes(item.id) ? c.itemIds : [item.id, ...c.itemIds];
        const selectedSourceIds = c.selectedSourceIds.includes(item.id)
          ? c.selectedSourceIds
          : [item.id, ...c.selectedSourceIds];
        return { ...c, itemIds, selectedSourceIds, needsRecompute: true, lastTouchedAt: now };
      });
      const evt: TraceEvent = {
        id: makeId('evt'),
        clusterId,
        itemId: item.id,
        actorId: state.loggedInUserId,
        actorName: 'Ceaser',
        narrative: `Ceaser 把「${item.title}」收进了「${cluster.name}」`,
        sourceIcon: item.kind,
        createdAt: now,
      };
      commit({ ...state, items, clusters, events: [evt, ...state.events] });
      return;
    }

    const newItemId = makeId('item');
    const kind = payload.kind ?? 'document';
    const title = (payload.title || '未命名导入材料').trim();
    const content = (payload.content || '由用户本地拖拽或手动录入的原始材料片段。').trim();
    const newItem: Item = {
      id: newItemId,
      title,
      category: 'raw',
      kind,
      domain: '本地导入',
      axis: '信息',
      sourceName: '本地导入',
      sourceType: kind === 'conversation' ? '对话' : kind === 'file' ? '文件' : '文档',
      summary: content.slice(0, 80),
      content,
      tags: ['本地导入'],
      clusterIds: [clusterId],
      createdAt: now,
      lastTouchedAt: now,
      authorId: state.loggedInUserId,
    };

    const clusters = state.clusters.map((c) =>
      c.id === clusterId
        ? {
            ...c,
            itemIds: [newItemId, ...c.itemIds],
            selectedSourceIds: [newItemId, ...c.selectedSourceIds],
            needsRecompute: true,
            lastTouchedAt: now,
          }
        : c
    );

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      itemId: newItemId,
      actorId: state.loggedInUserId,
      actorName: 'Ceaser',
      narrative: `Ceaser 导入材料「${title}」到「${cluster.name}」`,
      sourceIcon: kind,
      createdAt: now,
    };

    commit({
      ...state,
      items: [newItem, ...state.items],
      clusters,
      events: [evt, ...state.events],
    });
  },

  // --------------------------------------------------------------------------
  // Raw / Objects / Lightup Actions
  // --------------------------------------------------------------------------
  renameItem(itemId: string, newTitle: string) {
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    const target = state.items.find((i) => i.id === itemId);
    if (!target) return;
    const now = nowIsoString();
    const items = state.items.map((i) =>
      i.id === itemId ? { ...i, title: trimmed, lastTouchedAt: now } : i
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId,
      clusterId: target.clusterIds[0],
      actorId: state.loggedInUserId,
      actorName: 'Ceaser',
      narrative: `Ceaser 将「${target.title}」重命名为「${trimmed}」`,
      sourceIcon: target.kind,
      createdAt: now,
    };
    commit({ ...state, items, events: [evt, ...state.events] });
  },

  lightupItem(itemId: string, newTitle: string, clusterId: string) {
    const target = state.items.find((i) => i.id === itemId);
    const cluster = state.clusters.find((c) => c.id === clusterId);
    if (!target || !cluster) return;
    const now = nowIsoString();
    const finalTitle = newTitle.trim() || target.title;

    const items = state.items.map((i) => {
      if (i.id !== itemId) return i;
      const clusterIds = i.clusterIds.includes(clusterId)
        ? i.clusterIds
        : [...i.clusterIds, clusterId];
      return { ...i, title: finalTitle, clusterIds, lastTouchedAt: now };
    });

    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      const itemIds = c.itemIds.includes(itemId) ? c.itemIds : [itemId, ...c.itemIds];
      const selectedSourceIds = c.selectedSourceIds.includes(itemId)
        ? c.selectedSourceIds
        : [itemId, ...c.selectedSourceIds];
      return { ...c, itemIds, selectedSourceIds, lastTouchedAt: now };
    });

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      itemId,
      actorId: state.loggedInUserId,
      actorName: 'Ceaser',
      narrative: `Ceaser 手动点亮「${finalTitle}」并归入「${cluster.name}」`,
      sourceIcon: target.kind,
      createdAt: now,
    };

    commit({ ...state, items, clusters, events: [evt, ...state.events] });
  },

  // --------------------------------------------------------------------------
  // Proposal Adjudication (Single Source of Truth across Overview/Chat/Cluster/Objects)
  // --------------------------------------------------------------------------
  adjudicateProposal(
    proposalId: string,
    decision: 'accepted' | 'rejected',
    options?: { chatId?: string; blockId?: string }
  ) {
    const prop = state.proposals.find((p) => p.id === proposalId);
    if (!prop) return;
    const now = nowIsoString();

    let nextItems = state.items;
    let nextClusters = state.clusters;
    let resultRoute = prop.targetClusterId
      ? `/clusters/${prop.targetClusterId}`
      : prop.targetItemId
      ? `/objects/${prop.targetItemId}`
      : '/overview';

    if (decision === 'accepted') {
      if (prop.type === 'rename' && prop.targetItemId) {
        nextItems = nextItems.map((i) =>
          i.id === prop.targetItemId ? { ...i, title: prop.proposedValue, lastTouchedAt: now } : i
        );
        resultRoute = `/raw/${prop.targetItemId}`;
      } else if (prop.type === 'group' && prop.targetClusterId && prop.targetItemId) {
        nextItems = nextItems.map((i) =>
          i.id === prop.targetItemId && !i.clusterIds.includes(prop.targetClusterId!)
            ? { ...i, clusterIds: [...i.clusterIds, prop.targetClusterId!], lastTouchedAt: now }
            : i
        );
        nextClusters = nextClusters.map((c) => {
          if (c.id !== prop.targetClusterId) return c;
          const itemIds = c.itemIds.includes(prop.targetItemId!)
            ? c.itemIds
            : [prop.targetItemId!, ...c.itemIds];
          const selectedSourceIds = c.selectedSourceIds.includes(prop.targetItemId!)
            ? c.selectedSourceIds
            : [prop.targetItemId!, ...c.selectedSourceIds];
          return { ...c, itemIds, selectedSourceIds, lastTouchedAt: now };
        });
        resultRoute = `/clusters/${prop.targetClusterId}`;
      } else if (prop.type === 'tag' && prop.targetItemId) {
        nextItems = nextItems.map((i) => {
          if (i.id !== prop.targetItemId) return i;
          const tags = i.tags.includes(prop.proposedValue) ? i.tags : [...i.tags, prop.proposedValue];
          const fields = prop.fieldKey
            ? { ...(i.fields ?? {}), [prop.fieldKey]: prop.proposedValue }
            : i.fields;
          return { ...i, tags, fields, lastTouchedAt: now };
        });
        resultRoute = `/objects/${prop.targetItemId}`;
      } else if (prop.type === 'definition' && prop.targetClusterId) {
        nextClusters = nextClusters.map((c) => {
          if (c.id !== prop.targetClusterId) return c;
          return {
            ...c,
            definition: prop.proposedValue,
            questions:
              prop.proposedQuestions && prop.proposedQuestions.length > 0
                ? prop.proposedQuestions
                : c.questions,
            lastTouchedAt: now,
          };
        });
        resultRoute = `/clusters/${prop.targetClusterId}`;
      }
    }

    const nextProposals = state.proposals.map((p) =>
      p.id === proposalId ? { ...p, status: decision } : p
    );

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: prop.targetClusterId,
      itemId: prop.targetItemId,
      actorId: state.loggedInUserId,
      actorName: 'Ceaser',
      narrative:
        decision === 'accepted'
          ? `Ceaser 采纳了建议：${prop.title}`
          : `Ceaser 拒绝并跳过了建议：${prop.title}`,
      sourceIcon: prop.type === 'definition' ? 'concept' : 'decision',
      createdAt: now,
    };

    // Update any chat blocks referencing this proposal so Chat shows immediate in-place Result Card ("已跳过" or "已采纳")
    const nextChats = state.chats.map((chat) => {
      const hasProposalBlock = chat.blocks.some(
        (b) => b.type === 'proposal' && b.proposalId === proposalId
      );
      if (!hasProposalBlock && chat.id !== options?.chatId) return chat;

      const updatedBlocks: ChatBlock[] = chat.blocks.map((b) => {
        if (b.type === 'proposal' && b.proposalId === proposalId) {
          return {
            id: b.id,
            type: 'result',
            createdAt: now,
            sources: b.sources,
            resultStatus: decision === 'accepted' ? 'applied' : 'skipped',
            resultTitle:
              decision === 'accepted' ? `已采纳：${prop.title}` : `已跳过：${prop.title}`,
            resultDetail:
              decision === 'accepted'
                ? `已写入事实库（${prop.impactScope}）。`
                : '已按你的裁决跳过此建议，原条目与项目状态保持不变。',
            targetRoute: decision === 'accepted' ? resultRoute : undefined,
          };
        }
        return b;
      });

      const stillHasPending = updatedBlocks.some((b) => b.type === 'proposal');
      const finalBlocks = stillHasPending
        ? updatedBlocks
        : updatedBlocks.map((b) =>
            b.type === 'plan' && b.steps
              ? {
                  ...b,
                  planTitle: '已完成全部提案裁决',
                  steps: b.steps.map((s) => ({ ...s, status: 'done' as const })),
                }
              : b
          );

      return {
        ...chat,
        status: stillHasPending ? ('awaiting_verdict' as const) : ('completed' as const),
        updatedAt: now,
        blocks: finalBlocks,
      };
    });

    commit({
      ...state,
      items: nextItems,
      clusters: nextClusters,
      proposals: nextProposals,
      events: [evt, ...state.events],
      chats: nextChats,
    });
  },

  // --------------------------------------------------------------------------
  // Chat Actions (Visible Agent Workflow)
  // --------------------------------------------------------------------------
  startChatFromPrompt(
    prompt: string,
    clusterId?: string,
    mentions?: ChatMentionRef[]
  ): string {
    const cleanPrompt =
      prompt.trim() ||
      (mentions && mentions.length > 0
        ? `围绕引用的 ${mentions.map((m) => `@${m.label}`).join('、')} 展开梳理`
        : '');
    const chatId = makeId('chat');
    const now = nowIsoString();
    const safeMentions = mentions ?? [];

    const mentionedClusterRef = safeMentions.find((m) => m.kind === 'cluster');
    const mentionedItemIds = safeMentions
      .filter((m) => m.kind === 'raw' || m.kind === 'object' || m.kind === 'item')
      .map((m) => m.id);
    const mentionedProposalRef = safeMentions.find((m) => m.kind === 'proposal');
    const usesGamma = safeMentions.some((m) => m.kind === 'companion' && m.id === 'comp_gamma');

    const mentionedItems = mentionedItemIds
      .map((id) => state.items.find((i) => i.id === id))
      .filter((i): i is Item => Boolean(i));

    const targetCluster =
      (clusterId && state.clusters.find((c) => c.id === clusterId)) ||
      (mentionedClusterRef && state.clusters.find((c) => c.id === mentionedClusterRef.id)) ||
      (mentionedItems[0]?.clusterIds[0] &&
        state.clusters.find((c) => c.id === mentionedItems[0].clusterIds[0])) ||
      state.clusters[0];

    const fallbackMatchedItems = state.items.filter((i) =>
      cleanPrompt.includes('床垫')
        ? i.clusterIds.includes('cluster_001')
        : cleanPrompt.includes('Agent') || cleanPrompt.includes('架构')
        ? i.clusterIds.includes('cluster_002')
        : targetCluster
        ? i.clusterIds.includes(targetCluster.id)
        : false
    );

    const combinedItems = [
      ...mentionedItems,
      ...fallbackMatchedItems.filter((fi) => !mentionedItems.some((mi) => mi.id === fi.id)),
    ];

    const sources = combinedItems.slice(0, 3).map((i) => ({
      itemId: i.id,
      title: i.title,
      excerpt: i.summary,
    }));

    const newPropId = makeId('prop');
    const sampleItem = mentionedItems[0] ?? combinedItems[0] ?? state.items[0];
    const newProp: Proposal = usesGamma
      ? {
          id: newPropId,
          type: 'tag',
          typeLabel: '质询标签',
          title: sampleItem
            ? `标记「${sampleItem.title.slice(0, 18)}…」存在待核实反方视角`
            : '补充跨材料冲突对照标记「存在反证」',
          reason: `伴灵 Gamma 响应“${cleanPrompt.slice(0, 22)}”，建议先在事实库中保留可证伪冲突标记。`,
          impactScope: sampleItem
            ? `为条目 ${sampleItem.id} 增补对照标签（待你裁决）`
            : '更新项目标签集',
          targetClusterId: targetCluster?.id,
          targetItemId: sampleItem?.id,
          proposedValue: '冲突对照',
          status: 'pending',
          createdAt: now,
        }
      : {
          id: newPropId,
          type: 'tag',
          typeLabel: '标签',
          title: mentionedProposalRef
            ? `围绕提案「${mentionedProposalRef.label.slice(0, 16)}」补充归档依据`
            : sampleItem
            ? `为「${sampleItem.title.slice(0, 18)}…」打上标签「待优先核查」`
            : '新建上下文梳理标签「优先级 P0」',
          reason: `根据你的指令“${cleanPrompt.slice(0, 24)}”，机器识别该条目对当前决策最关键。`,
          impactScope: sampleItem ? `更新条目 ${sampleItem.id} 标签集` : '更新项目标签',
          targetClusterId: targetCluster?.id,
          targetItemId: sampleItem?.id,
          proposedValue: '待优先核查',
          status: 'pending',
          createdAt: now,
        };

    const userBlock: ChatBlock = {
      id: makeId('blk'),
      type: 'user',
      createdAt: now,
      text: cleanPrompt,
      mentions: safeMentions.length > 0 ? safeMentions : undefined,
    };

    const newSession: ChatSession = {
      id: chatId,
      title: cleanPrompt.length > 22 ? `${cleanPrompt.slice(0, 22)}…` : cleanPrompt,
      clusterId: targetCluster?.id,
      status: 'thinking',
      updatedAt: now,
      blocks: [userBlock],
    };

    commit({
      ...state,
      proposals: [newProp, ...state.proposals],
      chats: [newSession, ...state.chats],
    });

    // Smooth 550ms thinking state before revealing Plan Card + Proposal Card
    window.setTimeout(() => {
      const planBlock: ChatBlock = {
        id: makeId('blk'),
        type: 'plan',
        createdAt: nowIsoString(),
        planTitle: usesGamma
          ? `Gamma 跨视角对照：${cleanPrompt.slice(0, 16)}`
          : `执行路径：${cleanPrompt.slice(0, 16)}`,
        sources: sources.length > 0 ? sources : undefined,
        noSourceReason: sources.length === 0,
        steps: [
          {
            id: makeId('step'),
            title:
              mentionedItems.length > 0
                ? `锁定显式 @ 引用的 ${mentionedItems.length} 项依据`
                : '划定当前项目上下文边界',
            detail:
              mentionedItems.length > 0
                ? `已载入 ${mentionedItems.map((i) => i.title).join('、')}。`
                : targetCluster
                ? `锁定「${targetCluster.name}」已勾选的 ${targetCluster.selectedSourceIds.length} 份材料。`
                : '扫描全局本地材料索引。',
            status: 'done',
            canUndo: false,
          },
          {
            id: makeId('step'),
            title: usesGamma
              ? 'Gamma 反方检视与冲突定位'
              : '交叉比对材料并提取候选建议',
            detail: usesGamma
              ? '重点排查前置假设是否与既有材料冲突，生成可裁决质询标签。'
              : mentionedProposalRef
              ? `已关联待裁决提案「${mentionedProposalRef.label}」，等待核验影响范围。`
              : '生成结构化标签提案，遵守“未经裁决不写回”原则。',
            status: 'active',
            canUndo: true,
          },
          {
            id: makeId('step'),
            title: '等待你在消息流中就地裁决',
            detail: '点击 ✓ 采用 或 ✗ 不用，决定是否写入事实库。',
            status: 'pending',
            canUndo: false,
          },
        ],
      };

      const proposalBlock: ChatBlock = {
        id: makeId('blk'),
        type: 'proposal',
        createdAt: nowIsoString(),
        proposalId: newPropId,
        sources: sources.length > 0 ? sources : undefined,
        noSourceReason: sources.length === 0,
      };

      const updatedChats = state.chats.map((c) =>
        c.id === chatId
          ? {
              ...c,
              status: 'awaiting_verdict' as const,
              blocks: [...c.blocks, planBlock, proposalBlock],
            }
          : c
      );

      commit({ ...state, chats: updatedChats });
    }, 550);

    return chatId;
  },

  sendChatMessage(
    chatId: string,
    text: string,
    mentions?: ChatMentionRef[]
  ) {
    const safeMentions = mentions ?? [];
    const cleanText =
      text.trim() ||
      (safeMentions.length > 0
        ? `请基于引用的 ${safeMentions.map((m) => `@${m.label}`).join('、')} 展开分析`
        : '');
    if (!cleanText) return;
    const now = nowIsoString();

    const userBlock: ChatBlock = {
      id: makeId('blk'),
      type: 'user',
      createdAt: now,
      text: cleanText,
      mentions: safeMentions.length > 0 ? safeMentions : undefined,
    };

    const currentChat = state.chats.find((c) => c.id === chatId);
    if (!currentChat) return;

    commit({
      ...state,
      chats: state.chats.map((c) =>
        c.id === chatId
          ? { ...c, status: 'thinking', updatedAt: now, blocks: [...c.blocks, userBlock] }
          : c
      ),
    });

    window.setTimeout(() => {
      const chatLatest = state.chats.find((c) => c.id === chatId);
      if (!chatLatest) return;

      const mentionedItems = safeMentions
        .filter((m) => m.kind === 'raw' || m.kind === 'object' || m.kind === 'item')
        .map((m) => state.items.find((i) => i.id === m.id))
        .filter((i): i is Item => Boolean(i));

      const mentionedClusterRef = safeMentions.find((m) => m.kind === 'cluster');
      const mentionedProposalRef = safeMentions.find((m) => m.kind === 'proposal');
      const usesGamma = safeMentions.some(
        (m) => m.kind === 'companion' && m.id === 'comp_gamma'
      );

      const targetClusterId =
        mentionedClusterRef?.id ?? chatLatest.clusterId ?? 'cluster_001';

      const clusterItems = targetClusterId
        ? state.items.filter((i) => i.clusterIds.includes(targetClusterId)).slice(0, 2)
        : [];

      const refItems = mentionedItems.length > 0 ? mentionedItems : clusterItems;
      const isFailureTest = cleanText.includes('失败') || cleanText.includes('报错');

      if (isFailureTest) {
        const errBlock: ChatBlock = {
          id: makeId('blk'),
          type: 'error',
          createdAt: nowIsoString(),
          errorReason: '本地材料索引未找到匹配的外部数据源快照，模型未强行编造回答。',
          errorSuggestion: '请先在左侧「同步」页触发本地文件夹同步，或使用 @ 直接引用已有条目。',
        };
        commit({
          ...state,
          chats: state.chats.map((c) =>
            c.id === chatId
              ? { ...c, status: 'error', blocks: [...c.blocks, errBlock] }
              : c
          ),
        });
        return;
      }

      const sources = refItems.map((i) => ({
        itemId: i.id,
        title: i.title,
        excerpt: i.summary,
      }));

      const newPropId = makeId('prop');
      const targetItem = refItems[0] ?? state.items[0];
      const newProp: Proposal = usesGamma
        ? {
            id: newPropId,
            type: 'tag',
            typeLabel: '跨视角对照',
            title: `Gamma 建议：将「${targetItem?.title.slice(0, 16) ?? '目标条目'}」标注为需补充反方实证`,
            reason: `响应跨视角质询“${cleanText.slice(0, 22)}”，当前仅存在单侧论据，建议标注以防过早收敛。`,
            impactScope: `为条目 ${targetItem?.id ?? 'item_001'} 添加标签「冲突对照」`,
            targetClusterId,
            targetItemId: targetItem?.id,
            proposedValue: '冲突对照',
            status: 'pending',
            createdAt: nowIsoString(),
          }
        : {
            id: newPropId,
            type: 'rename',
            typeLabel: '改名',
            title: mentionedProposalRef
              ? `基于提案「${mentionedProposalRef.label.slice(0, 14)}」重命名关联条目`
              : `将「${targetItem?.title.slice(0, 16) ?? '目标条目'}」补充核心议题副标题`,
            reason: `响应追问“${cleanText.slice(0, 24)}”，建议提炼核心议题以便后续检索。`,
            impactScope: `仅更新条目可读标题（原 ID ${targetItem?.id ?? 'item_001'} 不变）`,
            targetClusterId,
            targetItemId: targetItem?.id,
            proposedValue: `${targetItem?.title ?? '材料'}（核心实证）`,
            status: 'pending',
            createdAt: nowIsoString(),
          };

      const planBlock: ChatBlock = {
        id: makeId('blk'),
        type: 'plan',
        createdAt: nowIsoString(),
        planTitle: usesGamma
          ? 'Gamma 已完成跨材料反方对照并起草质询提案'
          : '已分析追问并起草下一步建议',
        sources: sources.length > 0 ? sources : undefined,
        noSourceReason: sources.length === 0,
        steps: [
          {
            id: makeId('step'),
            title: '读取引用材料上下文',
            detail:
              sources.length > 0
                ? `已载入 ${sources.map((s) => s.title).join('、')}。`
                : '未指定具体材料，标记为无依据推理。',
            status: 'done',
            canUndo: false,
          },
          {
            id: makeId('step'),
            title: usesGamma ? '提交反方对照提案供裁决' : '提交改名提案供裁决',
            detail: '需要你确认后才会更新事实库。',
            status: 'active',
            canUndo: true,
          },
        ],
      };

      const propBlock: ChatBlock = {
        id: makeId('blk'),
        type: 'proposal',
        createdAt: nowIsoString(),
        proposalId: newPropId,
        sources: sources.length > 0 ? sources : undefined,
        noSourceReason: sources.length === 0,
      };

      commit({
        ...state,
        proposals: [newProp, ...state.proposals],
        chats: state.chats.map((c) =>
          c.id === chatId
            ? {
                ...c,
                status: 'awaiting_verdict',
                updatedAt: nowIsoString(),
                blocks: [...c.blocks, planBlock, propBlock],
              }
            : c
        ),
      });
    }, 550);
  },

  undoPlanStep(chatId: string, blockId: string, stepId: string) {
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;
    const now = nowIsoString();

    let undoneTitle = '已执行步骤';
    const nextBlocks: ChatBlock[] = chat.blocks.map((b) => {
      if (b.id !== blockId || !b.steps) return b;
      return {
        ...b,
        steps: b.steps.map((s) => {
          if (s.id !== stepId) return s;
          undoneTitle = s.title;
          return { ...s, status: 'undone' as const, canUndo: false };
        }),
      };
    });

    const undoBlock: ChatBlock = {
      id: makeId('blk'),
      type: 'undo',
      createdAt: now,
      text: `已撤销步骤「${undoneTitle}」，相关变更已回退并写入项目痕迹。`,
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: chat.clusterId,
      actorId: state.loggedInUserId,
      actorName: 'Ceaser',
      narrative: `Ceaser 在对话中撤销了步骤「${undoneTitle}」`,
      sourceIcon: 'conversation',
      createdAt: now,
    };

    commit({
      ...state,
      chats: state.chats.map((c) =>
        c.id === chatId ? { ...c, updatedAt: now, blocks: [...nextBlocks, undoBlock] } : c
      ),
      events: [evt, ...state.events],
    });
  },

  triggerFailureDemo(chatId: string) {
    const now = nowIsoString();
    const errBlock: ChatBlock = {
      id: makeId('blk'),
      type: 'error',
      createdAt: now,
      errorReason: '材料读取中断：未检测到已验证的模型网关密钥（当前为“已配置，未验证”状态）。',
      errorSuggestion: '前往「设置 → 模型」探测密钥状态，或改用本地预置规则引擎继续整理。',
    };
    commit({
      ...state,
      chats: state.chats.map((c) =>
        c.id === chatId ? { ...c, status: 'error', blocks: [...c.blocks, errBlock] } : c
      ),
    });
  },

  // --------------------------------------------------------------------------
  // Sync & User Canvas Actions
  // --------------------------------------------------------------------------
  syncSourceNow(sourceId: string) {
    const now = nowIsoString();
    commit({
      ...state,
      syncSources: state.syncSources.map((s) =>
        s.id === sourceId ? { ...s, status: 'syncing' } : s
      ),
    });
    window.setTimeout(() => {
      commit({
        ...state,
        syncSources: state.syncSources.map((s) =>
          s.id === sourceId ? { ...s, status: 'connected', lastSyncedAt: now } : s
        ),
      });
    }, 500);
  },

  updateCanvasFragmentPosition(id: string, x: number, y: number) {
    commit({
      ...state,
      canvasFragments: state.canvasFragments.map((f) => (f.id === id ? { ...f, x, y } : f)),
    });
  },
};
