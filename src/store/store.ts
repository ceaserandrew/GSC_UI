import { useSyncExternalStore } from 'react';
import initialUsers from '../data/users.json';
import initialItems from '../data/items.json';
import initialClusters from '../data/clusters.json';
import initialProposals from '../data/proposals.json';
import initialEvents from '../data/events.json';
import initialChats from '../data/chats.json';
import type {
  AppSettings,
  AxisType,
  CapabilityQuestion,
  ChatBlock,
  ChatMentionRef,
  ChatSession,
  Cluster,
  ClusterTemplateId,
  ExtensionCaptureMode,
  ExtensionCaptureRecord,
  ExtensionGatewayState,
  Item,
  ItemKind,
  LastVerdictSnapshot,
  PipelinePresetId,
  PortraitFragmentKind,
  ProjectHomeStyle,
  Proposal,
  RawItemKind,
  SyncSource,
  TraceEvent,
  User,
  UserCanvasFragment,
} from '../types/gsc';
import { normalizeUrlForDedup } from '../data/extensionPages';
import {
  formatBytes,
  getPipelinePreset,
  runCanonicalPipeline,
} from '../utils/materialPipeline';
import {
  generateAgentHomeStyle,
  PRESET_META,
} from '../utils/projectHomeStyle';
import { setTactileToastEnabled } from '../components/ui/Primitives';
import { nowIsoString, setTimeDisplayConfig } from '../utils/time';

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
  extensionGateway: ExtensionGatewayState;
  onboardingCompleted: boolean;
  loggedInUserId: string;
  lastVerdict: LastVerdictSnapshot | null;
  addMaterialModalOpen: boolean;
  addMaterialDefaultClusterId?: string;
  addMaterialPendingFiles?: File[];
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
    kind: 'trait',
    axis: '方向',
    x: 140,
    y: 120,
  },
  {
    id: 'frag_002',
    clusterLabel: '「智能床垫」产品线',
    assertion: '线下门店 5 分钟体感验证比功能清单更有说服力',
    evidenceItemId: 'item_007',
    kind: 'trait',
    axis: '信息',
    x: 420,
    y: 165,
  },
  {
    id: 'frag_003',
    clusterLabel: '「Agent 架构研究」',
    assertion: '坚决反对 AI 静默修改事实库，坚持“机器提议 → 人裁决”状态锁',
    evidenceItemId: 'item_015',
    kind: 'rule',
    axis: '立场',
    x: 260,
    y: 330,
  },
  {
    id: 'frag_006',
    clusterLabel: '「Agent 架构研究」',
    assertion: '长文研报拆解先列核心分歧点与原始来源，再给出推荐结论',
    evidenceItemId: 'item_014',
    kind: 'rule',
    axis: '信息',
    x: 120,
    y: 260,
  },
  {
    id: 'frag_004',
    clusterLabel: '「Novbee 项目」',
    assertion: '偏好左来源/中理解/右产出的三栏推进结构，关注 1280px 下的可用性',
    evidenceItemId: 'item_020',
    kind: 'trait',
    axis: '轨迹',
    x: 580,
    y: 260,
  },
  {
    id: 'frag_005',
    clusterLabel: '「课程大纲」',
    assertion: '正在沉淀面向设计师的人机共治课程方法论',
    evidenceItemId: 'item_022',
    kind: 'trait',
    axis: '轨迹',
    x: 690,
    y: 120,
  },
  {
    id: 'frag_placeholder_1',
    clusterLabel: '「个人知识工作流」',
    assertion: '这里还缺一条关于长期归档习惯的依据',
    axis: '轨迹',
    x: 520,
    y: 410,
    isPlaceholder: true,
  },
];

const DEFAULT_SETTINGS: AppSettings = {
  providerId: 'gemini',
  provider: 'Google Gemini',
  modelName: 'gemini-4-carbon',
  baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
  apiKeyMasked: 'AIza••••••••••••••••9K2x',
  keyConfigured: true,
  keyVerified: false,
  probeStatus: 'unverified',
  probeMessage: '已填入本地密钥，但尚未完成连通性探测。',
  taskRoutes: {
    drafting: { model: 'gemini-4-carbon', stance: '保守归纳' },
    chat: { model: 'gemini-4-hydrogen', stance: '均衡推理' },
    contrast: { model: 'gemini-4-carbon', stance: '多视角对比' },
  },
  modelSuggestion: {
    id: 'msug_001',
    title: '建议将「对话操作流」路由升级为 gemini-4-carbon',
    reason: '当前「智能床垫」与「Agent 架构研究」均含跨文档冲突，Carbon 旗舰模型对否定结论与复杂边界的召回更稳。',
    targetModel: 'gemini-4-carbon',
    status: 'pending',
  },
  companionName: 'Tau',
  localAccountName: 'Ceaser（本机工作台）',
  language: 'zh-CN',
  theme: 'dark',
  themeMode: 'dark',
  dateFormat: 'relative',
  fontDensity: 'comfortable',
  englishFontStyle: 'sans',
  reduceMotion: false,
  toastNotifications: true,
  sidebarPendingBadge: true,
  undoWindowSeconds: 10,
  defaultLanding: '/',
  gammaContrastAlert: true,
  lowConfidenceGuard: true,
  expandPlanByDefault: true,
  rememberLeftCollapsed: false,
  autoTagProposals: true,
  governanceMode: 'tiered',
  tags: [
    { key: '四轴维度', values: ['信息', '轨迹', '方向', '立场'] },
    { key: '核心项目域', values: ['产品策略', '用户研究', 'Agent 架构', '供应链'] },
    { key: '证据强度', values: ['强实证', '待验证', '冲突对照'] },
  ],
};

const DEFAULT_EXTENSION_GATEWAY: ExtensionGatewayState = {
  connectionStatus: 'connected',
  defaultCaptureMode: 'page',
  rememberLastContext: true,
  floatingPopoverEnabled: true,
  boundAccount: {
    isBound: true,
    accountName: 'Ceaser',
    email: 'zhaoceaser@gmail.com',
    workspaceName: 'Ceaser 的全局上下文工作台',
    authProvider: 'google',
    boundAt: '2026-11-28T09:15:00.000Z',
    syncEndpoint: 'https://gateway.gsc.local/v1',
  },
  lastContextIds: ['cluster_002'],
  lastUncategorized: false,
  autoModeEnabled: true,
  autoPausedUntilMs: null,
  autoRules: [
    {
      id: 'rule_substack',
      pattern: '*.substack.com',
      label: 'Substack 深度订阅专栏',
      enabled: true,
    },
    {
      id: 'rule_github',
      pattern: 'github.com/*',
      label: 'GitHub 架构文档与 RFC',
      enabled: true,
    },
    {
      id: 'rule_arxiv',
      pattern: 'arxiv.org/*',
      label: 'arXiv 论文摘要',
      enabled: false,
    },
  ],
  excludedDomains: ['mail.google.com', 'chase.com', 'internal.hr.corp'],
  recentCaptures: [
    {
      id: 'extcap_seed_001',
      itemId: 'item_014',
      mode: 'page',
      isAuto: true,
      title: '架构备忘 B：完全无检索的纯长上下文主张（存在冲突）',
      url: 'https://engineering.substack.com/p/no-rag-long-context-kv-cache',
      domain: 'engineering.substack.com',
      contextIds: ['cluster_002'],
      status: 'promoted',
      createdAt: '2026-11-30T10:35:00.000Z',
    },
    {
      id: 'extcap_seed_002',
      itemId: 'item_003',
      mode: 'selection',
      isAuto: false,
      title: '竞品拆解：Eight Sleep Pod 4 与国内三家方案对比',
      url: 'https://www.eightsleep.com/blog/pod-4-architecture/',
      domain: 'eightsleep.com',
      excerpt: 'Pod 4 通过适配套结构绕开了大件物流退货难题，退货率控制在 4.1% 以内。',
      contextIds: ['cluster_001'],
      status: 'promoted',
      createdAt: '2026-11-30T08:40:00.000Z',
    },
    {
      id: 'extcap_seed_003',
      itemId: 'item_015',
      mode: 'link',
      isAuto: false,
      title: '提案驱动写回协议：为什么 Agent 不能静默修改事实库',
      url: 'https://notes.gsc.local/principles/proposal-lock',
      domain: 'notes.gsc.local',
      contextIds: ['cluster_002'],
      status: 'promoted',
      createdAt: '2026-11-29T17:15:00.000Z',
    },
  ],
};

function enrichSeededWebUrls(items: Item[]): Item[] {
  return items.map((item) => {
    if (item.sourceUrl) return item;
    if (item.id === 'item_014') {
      return {
        ...item,
        sourceUrl: 'https://engineering.substack.com/p/no-rag-long-context-kv-cache',
      };
    }
    if (item.id === 'item_003') {
      return {
        ...item,
        sourceUrl: 'https://www.eightsleep.com/blog/pod-4-architecture/',
      };
    }
    return item;
  });
}

function createDefaultState(): GscState {
  return {
    users: JSON.parse(JSON.stringify(initialUsers)) as User[],
    items: enrichSeededWebUrls(JSON.parse(JSON.stringify(initialItems)) as Item[]),
    clusters: JSON.parse(JSON.stringify(initialClusters)) as Cluster[],
    proposals: JSON.parse(JSON.stringify(initialProposals)) as Proposal[],
    events: JSON.parse(JSON.stringify(initialEvents)) as TraceEvent[],
    chats: JSON.parse(JSON.stringify(initialChats)) as ChatSession[],
    syncSources: JSON.parse(JSON.stringify(DEFAULT_SYNC_SOURCES)),
    canvasFragments: JSON.parse(JSON.stringify(DEFAULT_CANVAS_FRAGMENTS)),
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    extensionGateway: JSON.parse(JSON.stringify(DEFAULT_EXTENSION_GATEWAY)),
    onboardingCompleted: true,
    loggedInUserId: 'user_ceaser',
    lastVerdict: null,
    addMaterialModalOpen: false,
    addMaterialDefaultClusterId: undefined,
    addMaterialPendingFiles: undefined,
  };
}

function getActiveActorName(s: GscState): string {
  const found = s.users.find((u) => u.id === s.loggedInUserId) ?? s.users[0];
  return found?.name ?? 'Ceaser';
}

const LEGACY_MODEL_UPGRADES: Record<string, string> = {
  'gemini-2.5-pro-context': 'gemini-4-carbon',
  'gemini-2.5-pro': 'gemini-4-carbon',
  'gemini-2.5-flash': 'gemini-4-hydrogen',
  'gemini-2.5-flash-lite': 'gemini-3.8-flash',
  'gpt-4.1': 'gpt-6.2-astra',
  'gpt-4o': 'gpt-6.2-sol',
  'o3-mini': 'gpt-6-luna',
  'claude-sonnet-4-20250514': 'claude-opus-5-5',
  'claude-3-7-sonnet': 'claude-sonnet-5-5',
  'claude-3-5-haiku': 'claude-haiku-5-5',
  'deepseek-reasoner': 'deepseek-v4-pro',
  'deepseek-chat': 'deepseek-v4.1-flash',
  'qwen-max-latest': 'qwen3.8-max',
  'qwen-plus': 'qwen3.7-plus',
  'qwq-32b': 'qwen3.8-flash',
  'kimi-k2-0711-preview': 'kimi-k3.1-pro',
  'moonshot-v1-128k': 'kimi-k3',
  'mistral-large-latest': 'mistral-large-4',
  'codestral-latest': 'mistral-small-4',
  'grok-3': 'grok-4.7',
  'grok-3-mini': 'grok-4.3',
  'anthropic/claude-sonnet-4': 'anthropic/claude-opus-5-5',
  'google/gemini-2.5-pro': 'google/gemini-4-carbon',
  'openai/gpt-4.1': 'openai/gpt-6.2-astra',
  'llama-3.3-70b-versatile': 'llama-4-maverick-17b-128e',
  'qwen-qwq-32b': 'qwen-3.8-27b-groq',
  'qwen2.5:14b-instruct': 'qwen3.8:27b',
  'llama3.3:70b': 'llama4:scout',
  'deepseek-r1:14b': 'gemma4:12b',
};

function upgradeLegacyModelId(modelName: string): string {
  return LEGACY_MODEL_UPGRADES[modelName] ?? modelName;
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
    mergedSettings.modelName = upgradeLegacyModelId(mergedSettings.modelName);
    mergedSettings.taskRoutes = {
      drafting: {
        ...mergedSettings.taskRoutes.drafting,
        model: upgradeLegacyModelId(mergedSettings.taskRoutes.drafting.model),
      },
      chat: {
        ...mergedSettings.taskRoutes.chat,
        model: upgradeLegacyModelId(mergedSettings.taskRoutes.chat.model),
      },
      contrast: {
        ...mergedSettings.taskRoutes.contrast,
        model: upgradeLegacyModelId(mergedSettings.taskRoutes.contrast.model),
      },
    };
    if (mergedSettings.modelSuggestion.targetModel === 'gemini-2.5-pro-context') {
      mergedSettings.modelSuggestion = fallback.settings.modelSuggestion;
    }
    const mergedClusters = (parsed.clusters ?? fallback.clusters).map((c) => {
      if (c.homeStyle) return c;
      const seeded = fallback.clusters.find((fc) => fc.id === c.id);
      return seeded?.homeStyle ? { ...c, homeStyle: seeded.homeStyle } : c;
    });
    const rawFragments = parsed.canvasFragments ?? fallback.canvasFragments;
    const mergedFragments = rawFragments.map((f) => {
      const seeded = fallback.canvasFragments.find((sf) => sf.id === f.id);
      if (!seeded) return f;
      return {
        ...f,
        kind: f.kind ?? seeded.kind,
        axis: f.axis ?? seeded.axis,
      };
    });
    const parsedProposals = parsed.proposals ?? fallback.proposals;
    const missingPortraitProposals = fallback.proposals.filter(
      (fp) => fp.type === 'portrait' && !parsedProposals.some((pp) => pp.id === fp.id)
    );
    const mergedExtension: ExtensionGatewayState = {
      ...fallback.extensionGateway,
      ...(parsed.extensionGateway ?? {}),
      floatingPopoverEnabled:
        parsed.extensionGateway?.floatingPopoverEnabled ??
        fallback.extensionGateway.floatingPopoverEnabled,
      boundAccount: {
        ...fallback.extensionGateway.boundAccount,
        ...(parsed.extensionGateway?.boundAccount ?? {}),
      },
      autoRules:
        parsed.extensionGateway?.autoRules && parsed.extensionGateway.autoRules.length > 0
          ? parsed.extensionGateway.autoRules
          : fallback.extensionGateway.autoRules,
      excludedDomains:
        parsed.extensionGateway?.excludedDomains ?? fallback.extensionGateway.excludedDomains,
      recentCaptures:
        parsed.extensionGateway?.recentCaptures ?? fallback.extensionGateway.recentCaptures,
    };
    const OBSIDIAN_PRESET_KEY = 'gsc_ui_preset_v4_inter_bold';
    if (!window.localStorage.getItem(OBSIDIAN_PRESET_KEY)) {
      mergedSettings.theme = 'dark';
      mergedSettings.themeMode = 'dark';
      mergedSettings.englishFontStyle = 'sans';
      try {
        window.localStorage.setItem(OBSIDIAN_PRESET_KEY, '1');
      } catch {
        // Ignore storage write errors
      }
    }
    return {
      ...fallback,
      ...parsed,
      items: enrichSeededWebUrls(parsed.items ?? fallback.items),
      clusters: mergedClusters,
      canvasFragments: mergedFragments,
      proposals:
        missingPortraitProposals.length > 0
          ? [...parsedProposals, ...missingPortraitProposals]
          : parsedProposals,
      settings: mergedSettings,
      extensionGateway: mergedExtension,
      lastVerdict: null,
      addMaterialModalOpen: false,
      addMaterialDefaultClusterId: undefined,
      addMaterialPendingFiles: undefined,
    };
  } catch {
    return createDefaultState();
  }
}

let state: GscState = loadState();
const listeners = new Set<() => void>();

function resolveEffectiveTheme(settings: AppSettings): 'light' | 'dark' {
  if (settings.themeMode === 'system' && typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return settings.theme;
}

function applyRootClasses(settings: AppSettings) {
  setTimeDisplayConfig(settings.language ?? 'zh-CN', settings.dateFormat ?? 'relative');
  setTactileToastEnabled(settings.toastNotifications !== false);
  if (typeof document !== 'undefined') {
    const effectiveTheme = resolveEffectiveTheme(settings);
    document.documentElement.classList.toggle('dark', effectiveTheme === 'dark');
    document.documentElement.classList.toggle('reduce-motion', Boolean(settings.reduceMotion));
    const fontStyle = settings.englishFontStyle ?? 'sans';
    document.documentElement.classList.toggle('gsc-font-sans', fontStyle === 'sans');
    document.documentElement.classList.toggle('gsc-font-manrope', fontStyle === 'manrope');
    document.documentElement.classList.toggle('gsc-font-system', fontStyle === 'system');
    document.documentElement.classList.toggle('gsc-font-serif', fontStyle === 'serif');
    document.documentElement.lang =
      settings.language === 'en-US'
        ? 'en'
        : settings.language === 'zh-TW'
        ? 'zh-Hant'
        : 'zh-CN';
    const fontSize =
      settings.fontDensity === 'compact'
        ? '13px'
        : settings.fontDensity === 'spacious'
        ? '15px'
        : '14px';
    document.documentElement.style.setProperty('--gsc-base-font-size', fontSize);
  }
}

applyRootClasses(state.settings);

if (typeof window !== 'undefined' && window.matchMedia) {
  const mql = window.matchMedia('(prefers-color-scheme: dark)');
  mql.addEventListener?.('change', () => {
    if (state.settings.themeMode === 'system') {
      applyRootClasses(state.settings);
      listeners.forEach((fn) => fn());
    }
  });
}

function commit(next: GscState) {
  state = next;
  applyRootClasses(state.settings);
  try {
    const persistable = {
      ...state,
      addMaterialModalOpen: false,
      addMaterialDefaultClusterId: undefined,
      addMaterialPendingFiles: undefined,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persistable));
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

const chatTimers = new Map<string, number>();

function clearChatTimer(chatId: string) {
  const tid = chatTimers.get(chatId);
  if (tid !== undefined) {
    window.clearTimeout(tid);
    chatTimers.delete(chatId);
  }
}

function buildAssistantProse(opts: {
  prompt: string;
  usesGamma: boolean;
  isStyleIntent?: boolean;
  clusterName?: string;
  sources: Array<{ itemId: string; title: string; excerpt: string }>;
  proposalTitle: string;
  proposalReason: string;
}): string {
  const { prompt, usesGamma, isStyleIntent, clusterName, sources, proposalTitle, proposalReason } = opts;
  const sourceNames =
    sources.length > 0
      ? sources.map((s) => `《${s.title}》`).join('、')
      : '当前已选上下文边界';

  if (isStyleIntent && clusterName) {
    return [
      `已按你的要求「${prompt.slice(0, 32)}」重新编排 **${clusterName}** 的概览排版与视觉密度。`,
      `1. **对齐依据**：综合参考 ${sourceNames} 的结构重点，调整了首屏摘要与板块排列。`,
      `2. **下一步建议**：你可以先在右侧提案中点击「先预览」体验效果，确认满意后再「采用」写入 Cluster 主页配置。`,
    ].join('\n\n');
  }

  if (usesGamma) {
    return [
      `我以 **Gamma 跨视角对照** 视角检索了 ${sourceNames}，重点排查是否存在单侧论据过早收敛的风险：`,
      `1. **对照发现**：${proposalReason}`,
      `2. **建议动作**：生成了质询提案「**${proposalTitle}**」，等待你裁决是否补充为显式对照标记。`,
    ].join('\n\n');
  }

  return [
    `围绕你的指令，我优先核对了 ${sourceNames} 的核心上下文与既有边界：`,
    `1. **梳理结论**：${proposalReason}`,
    `2. **待确认提案**：已起草「**${proposalTitle}**」。按照 GSC 约定，我不会擅自改写事实库，请你在下方直接裁决「采用」或「不用」。`,
  ].join('\n\n');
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
    const currentEffective = resolveEffectiveTheme(state.settings);
    const nextTheme = currentEffective === 'light' ? 'dark' : 'light';
    commit({
      ...state,
      settings: { ...state.settings, theme: nextTheme, themeMode: nextTheme },
    });
  },

  updateSettings(patch: Partial<AppSettings>) {
    const nextSettings: AppSettings = { ...state.settings, ...patch };
    if (patch.theme && !patch.themeMode) {
      nextSettings.themeMode = patch.theme;
    } else if (patch.themeMode) {
      if (patch.themeMode === 'system') {
        nextSettings.theme =
          typeof window !== 'undefined' &&
          window.matchMedia &&
          window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light';
      } else {
        nextSettings.theme = patch.themeMode;
      }
    }
    commit({
      ...state,
      settings: nextSettings,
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
    const actorName = getActiveActorName(state);
    const nextChatRoute =
      decision === 'accepted'
        ? { ...state.settings.taskRoutes.chat, model: sug.targetModel }
        : state.settings.taskRoutes.chat;

    const evt: TraceEvent = {
      id: makeId('evt'),
      actorId: state.loggedInUserId,
      actorName,
      narrative:
        decision === 'accepted'
          ? `${actorName} 采纳模型建议：将对话操作流路由升级为 ${sug.targetModel}`
          : `${actorName} 拒绝并跳过了模型切换建议「${sug.title}」`,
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
    const user = state.users.find((u) => u.id === userId);
    commit({
      ...state,
      loggedInUserId: userId,
      settings: user
        ? { ...state.settings, localAccountName: `${user.name}（本机工作台）` }
        : state.settings,
    });
  },

  registerLocalAccount(payload: {
    name: string;
    email: string;
    role: User['role'];
    bio?: string;
    companionName?: string;
  }): User {
    const cleanName = payload.name.trim() || '新成员';
    const initial = cleanName.slice(0, 1).toUpperCase();
    const palette = ['#111111', '#374151', '#4A5568', '#52525B', '#E35D94'];
    const color = palette[state.users.length % palette.length];
    const roleLabel =
      payload.role === 'owner'
        ? '所有者'
        : payload.role === 'editor'
        ? '协作者'
        : '只读';
    const newUser: User = {
      id: makeId('user'),
      name: cleanName,
      role: payload.role,
      roleLabel,
      initial,
      color,
      bio:
        payload.bio?.trim() ||
        `${payload.email.trim()} · 通过本地工作台创建的新身份`,
    };
    const now = nowIsoString();
    const evt: TraceEvent = {
      id: makeId('evt'),
      actorId: newUser.id,
      actorName: cleanName,
      narrative: `${cleanName} 创建并切入了本地工作台账户（${roleLabel}）`,
      sourceIcon: 'decision',
      createdAt: now,
    };
    commit({
      ...state,
      users: [...state.users, newUser],
      loggedInUserId: newUser.id,
      events: [evt, ...state.events],
      settings: {
        ...state.settings,
        localAccountName: `${cleanName}（本机工作台）`,
        companionName: payload.companionName?.trim() || state.settings.companionName,
      },
    });
    return newUser;
  },

  completeOnboarding() {
    commit({ ...state, onboardingCompleted: true });
  },

  completeOnboardingWithProfile(payload: {
    companionName: string;
    connectedPlatforms: string[];
    coordinatesInput?: string;
    acceptedInferences: Array<{ id: string; text: string; source: string }>;
  }) {
    const now = nowIsoString();
    const cleanCompanion = payload.companionName.trim() || 'Tau';
    const activeUser =
      state.users.find((u) => u.id === state.loggedInUserId) ?? state.users[0];

    const extraFragments: UserCanvasFragment[] = payload.acceptedInferences.map(
      (inf, idx) => ({
        id: makeId('frag'),
        clusterLabel: '初始画像校准',
        assertion: inf.text,
        x: 160 + (idx % 2) * 290,
        y: 130 + Math.floor(idx / 2) * 165,
      })
    );

    const coordText = payload.coordinatesInput?.trim();
    const newSources: SyncSource[] = coordText
      ? [
          {
            id: makeId('src'),
            name: `初始坐标：${coordText.slice(0, 26)}`,
            type: '外部坐标 / 秘密基地',
            lastSyncedAt: now,
            status: 'connected',
            itemCount: 3,
          },
          ...state.syncSources,
        ]
      : state.syncSources;

    const evt: TraceEvent = {
      id: makeId('evt'),
      actorId: state.loggedInUserId,
      actorName: activeUser?.name ?? 'Ceaser',
      narrative: `${activeUser?.name ?? 'Ceaser'} 完成了初始画像校准并激活伴灵「${cleanCompanion}」（连接 ${payload.connectedPlatforms.length} 个来源，采纳 ${payload.acceptedInferences.length} 条画像断言）`,
      sourceIcon: 'concept',
      createdAt: now,
    };

    commit({
      ...state,
      onboardingCompleted: true,
      syncSources: newSources,
      canvasFragments:
        extraFragments.length > 0
          ? [...extraFragments, ...state.canvasFragments]
          : state.canvasFragments,
      events: [evt, ...state.events],
      settings: {
        ...state.settings,
        companionName: cleanCompanion,
      },
    });
  },

  // --------------------------------------------------------------------------
  // Cluster & Capability Question Actions
  // --------------------------------------------------------------------------
  createCluster(
    name: string,
    definition: string,
    options?: { withTemplateQuestions?: boolean; templateId?: ClusterTemplateId }
  ): Cluster {
    const id = makeId('cluster');
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const cleanName = name.trim();
    const tpl = options?.templateId ?? (options?.withTemplateQuestions ? 'research' : 'blank');

    const buildQuestionsForTemplate = (): CapabilityQuestion[] => {
      if (tpl === 'blank' && !options?.withTemplateQuestions) return [];
      if (tpl === 'takeover') {
        return [
          {
            id: makeId('cq'),
            axis: '信息',
            prompt: `「${cleanName}」当前的既有产出、关键干系人与硬约束是什么？`,
            supportingItemIds: [],
          },
          {
            id: makeId('cq'),
            axis: '轨迹',
            prompt: `前面团队已经踩过哪些坑，或者有哪些方案已经被否决？`,
            supportingItemIds: [],
          },
          {
            id: makeId('cq'),
            axis: '方向',
            prompt: `接下来两周最优先要打通的卡点或里程碑是什么？`,
            supportingItemIds: [],
          },
        ];
      }
      if (tpl === 'handoff') {
        return [
          {
            id: makeId('cq'),
            axis: '信息',
            prompt: `外部 Agent 接手「${cleanName}」前必须遵守的输入格式与事实边界是什么？`,
            supportingItemIds: [],
          },
          {
            id: makeId('cq'),
            axis: '立场',
            prompt: `遇到不确定取舍时，Agent 必须停下来请人裁决的红线是什么？`,
            supportingItemIds: [],
          },
          {
            id: makeId('cq'),
            axis: '方向',
            prompt: `本次任务最终需要交付成什么可直接复用的产物？`,
            supportingItemIds: [],
          },
        ];
      }
      if (tpl === 'contrast') {
        return [
          {
            id: makeId('cq'),
            axis: '信息',
            prompt: `不同材料或成员之间，有哪些核心事实本身是一致的？`,
            supportingItemIds: [],
          },
          {
            id: makeId('cq'),
            axis: '立场',
            prompt: `各方结论产生根本分歧的前置假设分别是什么？`,
            supportingItemIds: [],
          },
          {
            id: makeId('cq'),
            axis: '轨迹',
            prompt: `目前各自拿出了哪些一线实证来支撑自己的主张？`,
            supportingItemIds: [],
          },
        ];
      }
      return [
        {
          id: makeId('cq'),
          axis: '信息',
          prompt: `「${cleanName}」的核心事实与硬性边界约束是什么？`,
          supportingItemIds: [],
        },
        {
          id: makeId('cq'),
          axis: '轨迹',
          prompt: `围绕「${cleanName}」已经做过哪些尝试或被否决的方案？`,
          supportingItemIds: [],
        },
        {
          id: makeId('cq'),
          axis: '立场',
          prompt: `对外交付或决策评审时，最关键的一条判断依据是什么？`,
          supportingItemIds: [],
        },
      ];
    };

    const templateQuestions = buildQuestionsForTemplate();

    const newCluster: Cluster = {
      id,
      name: cleanName,
      definition: definition.trim() || '等待补充 Cluster 一句话定义与首批材料。',
      symbol: 'default',
      tintHex: '#F4F4F2',
      darkTintHex: '#1E1E1C',
      members: [{ userId: state.loggedInUserId, role: 'owner' }],
      itemIds: [],
      selectedSourceIds: [],
      needsRecompute: false,
      questions: templateQuestions,
      sharedPublic: false,
      lastTouchedAt: now,
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: id,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 新建了 Cluster「${newCluster.name}」`,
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
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) =>
      c.id === clusterId ? { ...c, needsRecompute: false, lastTouchedAt: now } : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 基于勾选的 ${target.selectedSourceIds.length} 份材料重算了「${target.name}」上下文结论`,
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
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) =>
      c.id === clusterId ? { ...c, definition, lastTouchedAt: now } : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 手动修订了「${target.name}」的一句话定义`,
      sourceIcon: 'concept',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  updateQuestionSummary(clusterId: string, cqId: string, summary: string) {
    const target = state.clusters.find((c) => c.id === clusterId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      return {
        ...c,
        lastTouchedAt: now,
        questions: c.questions.map((q) =>
          q.id === cqId ? { ...q, answerSummary: summary.trim() } : q
        ),
      };
    });
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 修订了「${target.name}」的一条能力问题结论摘要`,
      sourceIcon: 'cq',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  toggleClusterShare(clusterId: string) {
    const target = state.clusters.find((c) => c.id === clusterId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const nextShared = !target.sharedPublic;
    const clusters = state.clusters.map((c) =>
      c.id === clusterId ? { ...c, sharedPublic: nextShared, lastTouchedAt: now } : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: nextShared
        ? `${actorName} 开启了「${target.name}」的成员共享视图`
        : `${actorName} 将「${target.name}」设为仅所有者可见`,
      sourceIcon: 'decision',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  updateClusterHomeStyle(
    clusterId: string,
    homeStyle: ProjectHomeStyle,
    actorOverride?: string
  ) {
    const target = state.clusters.find((c) => c.id === clusterId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = actorOverride ?? getActiveActorName(state);
    const nextStyle: ProjectHomeStyle = {
      ...homeStyle,
      styledBy: homeStyle.styledBy ?? actorName,
      updatedAt: now,
    };
    const clusters = state.clusters.map((c) =>
      c.id === clusterId ? { ...c, homeStyle: nextStyle, lastTouchedAt: now } : c
    );
    const presetLabel = PRESET_META[nextStyle.preset]?.label ?? nextStyle.preset;
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将「${target.name}」主页视觉切换为「${presetLabel}」`,
      sourceIcon: 'concept',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  resetClusterHomeStyle(clusterId: string) {
    const target = state.clusters.find((c) => c.id === clusterId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) =>
      c.id === clusterId ? { ...c, homeStyle: undefined, lastTouchedAt: now } : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将「${target.name}」主页视觉恢复为默认工作台风格`,
      sourceIcon: 'concept',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  attachEvidenceToCQ(clusterId: string, cqId: string, itemId: string) {
    const cluster = state.clusters.find((c) => c.id === clusterId);
    const item = state.items.find((i) => i.id === itemId);
    if (!cluster || !item) return;

    const now = nowIsoString();
    const actorName = getActiveActorName(state);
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
      actorName,
      narrative: `${actorName} 将「${item.title}」挂载到能力问题`,
      sourceIcon: item.kind,
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  detachEvidenceFromCQ(clusterId: string, cqId: string, itemId: string) {
    const item = state.items.find((i) => i.id === itemId);
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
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
      actorName,
      narrative: `${actorName} 从能力问题撤下了「${item?.title ?? itemId}」`,
      sourceIcon: item?.kind ?? 'document',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  addCapabilityQuestion(
    clusterId: string,
    payload: { axis: AxisType; prompt: string; answerSummary?: string }
  ) {
    const target = state.clusters.find((c) => c.id === clusterId);
    const cleanPrompt = payload.prompt.trim();
    if (!target || !cleanPrompt) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const newQuestion: CapabilityQuestion = {
      id: makeId('cq'),
      axis: payload.axis,
      prompt: cleanPrompt,
      supportingItemIds: [],
      answerSummary: payload.answerSummary?.trim() || '',
    };
    const clusters = state.clusters.map((c) =>
      c.id === clusterId
        ? { ...c, questions: [...c.questions, newQuestion], lastTouchedAt: now }
        : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 为「${target.name}」新增了能力问题：${cleanPrompt.slice(0, 26)}`,
      sourceIcon: 'cq',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  updateCapabilityQuestion(
    clusterId: string,
    cqId: string,
    payload: { axis?: AxisType; prompt?: string; answerSummary?: string }
  ) {
    const target = state.clusters.find((c) => c.id === clusterId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      return {
        ...c,
        lastTouchedAt: now,
        questions: c.questions.map((q) => {
          if (q.id !== cqId) return q;
          return {
            ...q,
            axis: payload.axis ?? q.axis,
            prompt: payload.prompt !== undefined ? payload.prompt.trim() || q.prompt : q.prompt,
            answerSummary:
              payload.answerSummary !== undefined
                ? payload.answerSummary.trim()
                : q.answerSummary,
          };
        }),
      };
    });
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 修订了「${target.name}」的一条能力问题`,
      sourceIcon: 'cq',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  deleteCapabilityQuestion(clusterId: string, cqId: string) {
    const target = state.clusters.find((c) => c.id === clusterId);
    const q = target?.questions.find((item) => item.id === cqId);
    if (!target || !q) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) =>
      c.id === clusterId
        ? {
            ...c,
            questions: c.questions.filter((item) => item.id !== cqId),
            lastTouchedAt: now,
          }
        : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 移除了能力问题「${q.prompt.slice(0, 22)}」`,
      sourceIcon: 'cq',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  addClusterMember(clusterId: string, userId: string, role: 'editor' | 'viewer' = 'editor') {
    const target = state.clusters.find((c) => c.id === clusterId);
    const user = state.users.find((u) => u.id === userId);
    if (!target || !user) return;
    if (target.members.some((m) => m.userId === userId)) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) =>
      c.id === clusterId
        ? { ...c, members: [...c.members, { userId, role }], lastTouchedAt: now }
        : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将 ${user.name} 加入「${target.name}」（${role === 'editor' ? '协作者' : '只读'}）`,
      sourceIcon: 'decision',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  updateClusterMemberRole(clusterId: string, userId: string, role: 'editor' | 'viewer') {
    const target = state.clusters.find((c) => c.id === clusterId);
    const user = state.users.find((u) => u.id === userId);
    if (!target || !user) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      return {
        ...c,
        lastTouchedAt: now,
        members: c.members.map((m) =>
          m.userId === userId && m.role !== 'owner' ? { ...m, role } : m
        ),
      };
    });
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将 ${user.name} 在「${target.name}」的权限调整为${role === 'editor' ? '协作者' : '只读'}`,
      sourceIcon: 'decision',
      createdAt: now,
    };
    commit({ ...state, clusters, events: [evt, ...state.events] });
  },

  removeClusterMember(clusterId: string, userId: string) {
    const target = state.clusters.find((c) => c.id === clusterId);
    const member = target?.members.find((m) => m.userId === userId);
    const user = state.users.find((u) => u.id === userId);
    if (!target || !member || member.role === 'owner') return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const clusters = state.clusters.map((c) =>
      c.id === clusterId
        ? {
            ...c,
            members: c.members.filter((m) => m.userId !== userId),
            lastTouchedAt: now,
          }
        : c
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将 ${user?.name ?? userId} 移出了「${target.name}」成员列表`,
      sourceIcon: 'decision',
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
              prompt: `基于当前材料，「${cluster?.name ?? '该 Cluster'}」的核心约束边界是什么？`,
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
        : `基于已勾选的 ${Math.max(selectedIds.length, 1)} 份核心材料重构「${cluster?.name ?? 'Cluster'}」可执行上下文：明确取舍边界、沉淀 3 条可判定能力问题。`;

    const draftProposal: Proposal = {
      id: makeId('prop'),
      type: 'definition',
      typeLabel: 'Cluster 定义',
      title: `Cluster 定义草案 · ${cluster?.name ?? '当前 Cluster'}`,
      reason: `依据已勾选材料提炼一句话定义，并生成 3 条覆盖信息/轨迹/立场的能力问题（待你裁决后生效）。`,
      impactScope: `更新「${cluster?.name ?? 'Cluster'}」定义并在中间区生成 3 条能力问题`,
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
      narrative: `Tau 根据勾选材料为「${cluster?.name ?? 'Cluster'}」起草了一份 Cluster 定义草案（待确认）`,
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
    const actorName = getActiveActorName(state);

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
        actorName,
        narrative: `${actorName} 把「${item.title}」收进了「${cluster.name}」`,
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
      actorName,
      narrative: `${actorName} 导入材料「${title}」到「${cluster.name}」`,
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

  removeMaterialFromCluster(clusterId: string, itemId: string) {
    const cluster = state.clusters.find((c) => c.id === clusterId);
    const item = state.items.find((i) => i.id === itemId);
    if (!cluster || !item) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);

    const items = state.items.map((i) =>
      i.id === itemId
        ? {
            ...i,
            clusterIds: i.clusterIds.filter((id) => id !== clusterId),
            lastTouchedAt: now,
          }
        : i
    );

    const clusters = state.clusters.map((c) => {
      if (c.id !== clusterId) return c;
      return {
        ...c,
        itemIds: c.itemIds.filter((id) => id !== itemId),
        selectedSourceIds: c.selectedSourceIds.filter((id) => id !== itemId),
        questions: c.questions.map((q) => ({
          ...q,
          supportingItemIds: q.supportingItemIds.filter((id) => id !== itemId),
        })),
        needsRecompute: true,
        lastTouchedAt: now,
      };
    });

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      itemId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将「${item.title}」移出了「${cluster.name}」（原始材料仍保留在全局库）`,
      sourceIcon: item.kind,
      createdAt: now,
    };

    commit({
      ...state,
      items,
      clusters,
      events: [evt, ...state.events],
    });
  },

  createStructuredObjectInCluster(
    clusterId: string,
    payload: {
      title: string;
      kind: 'concept' | 'decision' | 'hypothesis';
      summary: string;
      content?: string;
      axis?: AxisType;
      evidenceItemIds?: string[];
    }
  ): Item | null {
    const cluster = state.clusters.find((c) => c.id === clusterId);
    const cleanTitle = payload.title.trim();
    const cleanSummary = payload.summary.trim();
    if (!cluster || !cleanTitle || !cleanSummary) return null;

    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const sourceType =
      payload.kind === 'concept'
        ? '概念'
        : payload.kind === 'decision'
        ? '决策'
        : '假设';

    const evidenceIds = payload.evidenceItemIds ?? [];
    const relations = evidenceIds.map((id) => ({
      targetId: id,
      label: payload.kind === 'decision' ? '实证依据' : '来源关联',
    }));

    const newItem: Item = {
      id: makeId('obj'),
      title: cleanTitle,
      category: 'object',
      kind: payload.kind,
      domain: cluster.name,
      axis: payload.axis ?? (payload.kind === 'decision' ? '立场' : '信息'),
      sourceName: `沉淀自「${cluster.name}」`,
      sourceType,
      summary: cleanSummary,
      content: (payload.content || cleanSummary).trim(),
      tags: [sourceType, '人工沉淀'],
      clusterIds: [clusterId],
      fields: {
        类型: sourceType,
        所属项目: cluster.name,
        核心陈述: cleanSummary,
        沉淀人: actorName,
      },
      relations,
      evidenceItemIds: evidenceIds,
      createdAt: now,
      lastTouchedAt: now,
      authorId: state.loggedInUserId,
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      itemId: newItem.id,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 在「${cluster.name}」新建${sourceType}对象「${cleanTitle}」`,
      sourceIcon: payload.kind,
      createdAt: now,
    };

    commit({
      ...state,
      items: [newItem, ...state.items],
      events: [evt, ...state.events],
    });
    return newItem;
  },

  updateStructuredObjectSummary(
    itemId: string,
    payload: { title?: string; summary?: string; content?: string; axis?: AxisType }
  ) {
    const target = state.items.find((i) => i.id === itemId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const items = state.items.map((i) => {
      if (i.id !== itemId) return i;
      const nextSummary =
        payload.summary !== undefined ? payload.summary.trim() || i.summary : i.summary;
      return {
        ...i,
        title: payload.title !== undefined ? payload.title.trim() || i.title : i.title,
        summary: nextSummary,
        content: payload.content !== undefined ? payload.content.trim() || i.content : i.content,
        axis: payload.axis ?? i.axis,
        fields: i.fields
          ? { ...i.fields, 核心陈述: nextSummary }
          : { 核心陈述: nextSummary },
        lastTouchedAt: now,
      };
    });
    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId,
      clusterId: target.clusterIds[0],
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 更新了结构化对象「${target.title}」的陈述内容`,
      sourceIcon: target.kind,
      createdAt: now,
    };
    commit({ ...state, items, events: [evt, ...state.events] });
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
    const actorName = getActiveActorName(state);
    const items = state.items.map((i) =>
      i.id === itemId ? { ...i, title: trimmed, lastTouchedAt: now } : i
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId,
      clusterId: target.clusterIds[0],
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将「${target.title}」重命名为「${trimmed}」`,
      sourceIcon: target.kind,
      createdAt: now,
    };
    commit({ ...state, items, events: [evt, ...state.events] });
  },

  updateObjectFields(itemId: string, fields: Record<string, string>) {
    const target = state.items.find((i) => i.id === itemId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const items = state.items.map((i) =>
      i.id === itemId ? { ...i, fields, lastTouchedAt: now } : i
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId,
      clusterId: target.clusterIds[0],
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 人工修订了结构化对象「${target.title}」的字段属性`,
      sourceIcon: target.kind,
      createdAt: now,
    };
    commit({ ...state, items, events: [evt, ...state.events] });
  },

  lightupItem(itemId: string, newTitle: string, clusterId: string, axis?: AxisType) {
    const target = state.items.find((i) => i.id === itemId);
    const cluster = state.clusters.find((c) => c.id === clusterId);
    if (!target || !cluster) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const finalTitle = newTitle.trim() || target.title;

    const items = state.items.map((i) => {
      if (i.id !== itemId) return i;
      const clusterIds = i.clusterIds.includes(clusterId)
        ? i.clusterIds
        : [...i.clusterIds, clusterId];
      return {
        ...i,
        title: finalTitle,
        axis: axis ?? i.axis,
        clusterIds,
        lastTouchedAt: now,
      };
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
      actorName,
      narrative: `${actorName} 手动点亮「${finalTitle}」并归入「${cluster.name}」`,
      sourceIcon: target.kind,
      createdAt: now,
    };

    commit({ ...state, items, clusters, events: [evt, ...state.events] });
  },

  // --------------------------------------------------------------------------
  // Proposal Adjudication (Single Source of Truth + Reversible Snapshot)
  // --------------------------------------------------------------------------
  adjudicateProposal(
    proposalId: string,
    decision: 'accepted' | 'rejected',
    options?: { chatId?: string; blockId?: string }
  ) {
    const prop = state.proposals.find((p) => p.id === proposalId);
    if (!prop) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);

    const previousItems = state.items;
    const previousClusters = state.clusters;
    const previousChats = state.chats;
    const previousCanvasFragments = state.canvasFragments;
    const previousStatus = prop.status;

    let nextItems = state.items;
    let nextClusters = state.clusters;
    let nextCanvasFragments = state.canvasFragments;
    let resultRoute = prop.targetClusterId
      ? `/clusters/${prop.targetClusterId}`
      : prop.targetItemId
      ? `/knowledge/objects/${prop.targetItemId}`
      : '/';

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
        resultRoute = `/knowledge/objects/${prop.targetItemId}`;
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
      } else if (prop.type === 'style' && prop.targetClusterId && prop.proposedHomeStyle) {
        nextClusters = nextClusters.map((c) =>
          c.id === prop.targetClusterId
            ? {
                ...c,
                homeStyle: { ...prop.proposedHomeStyle!, updatedAt: now },
                lastTouchedAt: now,
              }
            : c
        );
        resultRoute = `/clusters/${prop.targetClusterId}`;
      } else if (prop.type === 'pipeline_doc' && prop.proposedCanonicalDoc) {
        const doc = prop.proposedCanonicalDoc;
        const newCanonicalId = makeId('obj');
        const canonicalItem: Item = {
          id: newCanonicalId,
          title: doc.title,
          category: 'object',
          kind: doc.kind,
          domain: doc.domain,
          axis: doc.axis,
          sourceName: `${doc.pipelineName}（原件已销毁）`,
          sourceType: '口径化文档',
          summary: doc.summary,
          content: doc.content,
          tags: doc.tags,
          clusterIds: prop.targetClusterId ? [prop.targetClusterId] : [],
          fields: doc.fields,
          createdAt: now,
          lastTouchedAt: now,
          authorId: state.loggedInUserId,
          storageMode: 'canonical_doc',
          pipelineMeta: {
            pipelineId: doc.pipelineId,
            pipelineName: doc.pipelineName,
            canonicalTemplate: doc.canonicalTemplate,
            originalFileName: doc.originalFileName,
            originalSizeBytes: doc.originalSizeBytes,
            purgedRawAt: now,
          },
        };

        // 写入口径化文档并永久丢弃对应的暂存原始文档
        nextItems = [
          canonicalItem,
          ...nextItems.filter((i) => i.id !== doc.ephemeralRawItemId),
        ];

        nextClusters = nextClusters.map((c) => {
          const cleanItemIds = c.itemIds.filter((id) => id !== doc.ephemeralRawItemId);
          const cleanSelected = c.selectedSourceIds.filter(
            (id) => id !== doc.ephemeralRawItemId
          );
          if (c.id === prop.targetClusterId) {
            return {
              ...c,
              itemIds: [newCanonicalId, ...cleanItemIds],
              selectedSourceIds: [newCanonicalId, ...cleanSelected],
              lastTouchedAt: now,
            };
          }
          return { ...c, itemIds: cleanItemIds, selectedSourceIds: cleanSelected };
        });

        resultRoute = `/knowledge/objects/${newCanonicalId}`;
      } else if (prop.type === 'portrait' && prop.proposedPortrait) {
        const pInfo = prop.proposedPortrait;
        const count = nextCanvasFragments.length;
        const newFrag: UserCanvasFragment = {
          id: makeId('frag'),
          clusterLabel: pInfo.clusterLabel,
          assertion: pInfo.assertion,
          kind: pInfo.kind,
          axis: pInfo.axis,
          evidenceItemId: pInfo.evidenceItemId ?? prop.targetItemId,
          updatedAt: now,
          x: 110 + ((count % 3) * 280),
          y: 90 + (Math.floor(count / 3) * 185),
        };
        nextCanvasFragments = [...nextCanvasFragments, newFrag];
        resultRoute = '/user';
      }
    } else if (prop.type === 'pipeline_doc' && prop.proposedCanonicalDoc) {
      // 拒绝该口径化提案时同步清理暂存的待销毁原始文档，避免孤儿数据残留
      const ephId = prop.proposedCanonicalDoc.ephemeralRawItemId;
      nextItems = nextItems.filter((i) => i.id !== ephId);
      nextClusters = nextClusters.map((c) => ({
        ...c,
        itemIds: c.itemIds.filter((id) => id !== ephId),
        selectedSourceIds: c.selectedSourceIds.filter((id) => id !== ephId),
      }));
    }

    const nextProposals = state.proposals.map((p) =>
      p.id === proposalId ? { ...p, status: decision } : p
    );

    const evtId = makeId('evt');
    const evt: TraceEvent = {
      id: evtId,
      clusterId: prop.targetClusterId,
      itemId: prop.targetItemId,
      actorId: state.loggedInUserId,
      actorName,
      narrative:
        prop.type === 'pipeline_doc' && prop.proposedCanonicalDoc
          ? decision === 'accepted'
            ? `${actorName} 采纳口径化文档「${prop.proposedCanonicalDoc.title}」，并已销毁原始文档「${prop.proposedCanonicalDoc.originalFileName}」`
            : `${actorName} 拒绝了口径化文档提案，并清理暂存原件「${prop.proposedCanonicalDoc.originalFileName}」`
          : decision === 'accepted'
          ? `${actorName} 采纳了建议：${prop.title}`
          : `${actorName} 拒绝并跳过了建议：${prop.title}`,
      sourceIcon:
        prop.type === 'definition' || prop.type === 'pipeline_doc' ? 'concept' : 'decision',
      createdAt: now,
    };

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
                : '已按你的裁决跳过此建议，原条目与 Cluster 状态保持不变。',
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
      canvasFragments: nextCanvasFragments,
      proposals: nextProposals,
      events: [evt, ...state.events],
      chats: nextChats,
      lastVerdict: {
        proposalId: prop.id,
        proposalTitle: prop.title,
        decision,
        previousStatus,
        previousItems,
        previousClusters,
        previousChats,
        previousCanvasFragments,
        addedEventId: evtId,
        createdAtMs: Date.now(),
      },
    });
  },

  undoLastVerdict() {
    const snap = state.lastVerdict;
    if (!snap) return;
    commit({
      ...state,
      items: snap.previousItems,
      clusters: snap.previousClusters,
      chats: snap.previousChats,
      canvasFragments: snap.previousCanvasFragments ?? state.canvasFragments,
      proposals: state.proposals.map((p) =>
        p.id === snap.proposalId ? { ...p, status: snap.previousStatus } : p
      ),
      events: state.events.filter((e) => e.id !== snap.addedEventId),
      lastVerdict: null,
    });
  },

  dismissLastVerdict() {
    if (!state.lastVerdict) return;
    commit({ ...state, lastVerdict: null });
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

    const isStyleIntent =
      /(风格|视觉|排版|模板|版面|主页|配色|蓝图|研报|刊物|简报|紧凑|舒展|置顶)/.test(
        cleanPrompt
      ) && Boolean(targetCluster);

    const newPropId = makeId('prop');
    const sampleItem = mentionedItems[0] ?? combinedItems[0] ?? state.items[0];
    const proposedStyle =
      isStyleIntent && targetCluster
        ? generateAgentHomeStyle(
            targetCluster,
            state.items.filter((i) => targetCluster.itemIds.includes(i.id)),
            state.items.filter(
              (i) => i.category === 'object' && i.clusterIds.includes(targetCluster.id)
            ),
            state.proposals.filter(
              (p) => p.targetClusterId === targetCluster.id && p.status === 'pending'
            ).length,
            cleanPrompt,
            state.settings.companionName || 'Tau'
          )
        : undefined;

    const newProp: Proposal =
      isStyleIntent && targetCluster && proposedStyle
        ? {
            id: newPropId,
            type: 'style',
            typeLabel: '主页视觉',
            title: `将「${targetCluster.name}」主页设为「${PRESET_META[proposedStyle.preset].label}」风格`,
            reason: `依据你的指令“${cleanPrompt.slice(0, 26)}”，重新编排 Cluster 概览排版与视觉层次。`,
            impactScope: `更新「${targetCluster.name}」主页气质、密度与板块顺序（支持随时撤销或调整）`,
            targetClusterId: targetCluster.id,
            proposedValue: PRESET_META[proposedStyle.preset].label,
            proposedHomeStyle: proposedStyle,
            status: 'pending',
            createdAt: now,
          }
        : usesGamma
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
              : '更新 Cluster 标签集',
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
            impactScope: sampleItem ? `更新条目 ${sampleItem.id} 标签集` : '更新 Cluster 标签',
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

    // Smooth thinking beat before revealing collapsible reasoning + live streaming prose
    clearChatTimer(chatId);
    const delayMs = state.settings.reduceMotion ? 0 : 420;
    const timerId = window.setTimeout(() => {
      chatTimers.delete(chatId);
      const isInstant = state.settings.reduceMotion;
      const assistantText = buildAssistantProse({
        prompt: cleanPrompt,
        usesGamma,
        isStyleIntent,
        clusterName: targetCluster?.name,
        sources,
        proposalTitle: newProp.title,
        proposalReason: newProp.reason,
      });

      const planBlock: ChatBlock = {
        id: makeId('blk'),
        type: 'plan',
        createdAt: nowIsoString(),
        companionId: usesGamma ? 'comp_gamma' : 'comp_tau',
        assistantText,
        isStreaming: !isInstant,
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
                : '划定当前 Cluster 上下文边界',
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
              status: isInstant ? ('awaiting_verdict' as const) : ('streaming' as const),
              blocks: [...c.blocks, planBlock, proposalBlock],
            }
          : c
      );

      commit({ ...state, chats: updatedChats });
    }, delayMs);
    chatTimers.set(chatId, timerId);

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

    clearChatTimer(chatId);
    commit({
      ...state,
      chats: state.chats.map((c) =>
        c.id === chatId
          ? { ...c, status: 'thinking', updatedAt: now, blocks: [...c.blocks, userBlock] }
          : c
      ),
    });

    const delayMs = state.settings.reduceMotion ? 0 : 420;
    const timerId = window.setTimeout(() => {
      chatTimers.delete(chatId);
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

      const isInstant = state.settings.reduceMotion;
      const assistantText = buildAssistantProse({
        prompt: cleanText,
        usesGamma,
        sources,
        proposalTitle: newProp.title,
        proposalReason: newProp.reason,
      });

      const planBlock: ChatBlock = {
        id: makeId('blk'),
        type: 'plan',
        createdAt: nowIsoString(),
        companionId: usesGamma ? 'comp_gamma' : 'comp_tau',
        assistantText,
        isStreaming: !isInstant,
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
                status: isInstant ? 'awaiting_verdict' : 'streaming',
                updatedAt: nowIsoString(),
                blocks: [...c.blocks, planBlock, propBlock],
              }
            : c
        ),
      });
    }, delayMs);
    chatTimers.set(chatId, timerId);
  },

  finishChatStreaming(chatId: string) {
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;
    const hasPendingProposal = chat.blocks.some(
      (b) =>
        b.type === 'proposal' &&
        b.proposalId &&
        state.proposals.some((p) => p.id === b.proposalId && p.status === 'pending')
    );
    commit({
      ...state,
      chats: state.chats.map((c) =>
        c.id === chatId
          ? {
              ...c,
              status: hasPendingProposal ? 'awaiting_verdict' : 'completed',
              blocks: c.blocks.map((b) =>
                b.isStreaming ? { ...b, isStreaming: false } : b
              ),
            }
          : c
      ),
    });
  },

  stopChatStreaming(chatId: string, truncatedText?: string) {
    clearChatTimer(chatId);
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;

    if (chat.status === 'thinking') {
      const stoppedBlock: ChatBlock = {
        id: makeId('blk'),
        type: 'plan',
        createdAt: nowIsoString(),
        companionId: 'comp_tau',
        planTitle: '已手动停止思考',
        assistantText: '已按你的指令中止本次回应。',
        stopped: true,
        noSourceReason: true,
        steps: [],
      };
      const hasEarlierPending = chat.blocks.some(
        (b) =>
          b.type === 'proposal' &&
          b.proposalId &&
          state.proposals.some((p) => p.id === b.proposalId && p.status === 'pending')
      );
      commit({
        ...state,
        chats: state.chats.map((c) =>
          c.id === chatId
            ? {
                ...c,
                status: hasEarlierPending ? 'awaiting_verdict' : 'completed',
                blocks: [...c.blocks, stoppedBlock],
              }
            : c
        ),
      });
      return;
    }

    const streamingIdx = chat.blocks.findIndex((b) => b.isStreaming);
    if (streamingIdx === -1) return;

    const discardedProposalIds = new Set<string>();
    const nextBlocks: ChatBlock[] = [];
    chat.blocks.forEach((b, idx) => {
      if (idx === streamingIdx) {
        const cleanTrunc = truncatedText?.trim();
        nextBlocks.push({
          ...b,
          assistantText: cleanTrunc && cleanTrunc.length > 0 ? cleanTrunc : b.assistantText,
          isStreaming: false,
          stopped: true,
        });
      } else if (idx > streamingIdx && b.type === 'proposal' && b.proposalId) {
        discardedProposalIds.add(b.proposalId);
      } else {
        nextBlocks.push(b);
      }
    });

    const nextProposals =
      discardedProposalIds.size > 0
        ? state.proposals.filter((p) => !discardedProposalIds.has(p.id))
        : state.proposals;

    const hasRemainingPending = nextBlocks.some(
      (b) =>
        b.type === 'proposal' &&
        b.proposalId &&
        nextProposals.some((p) => p.id === b.proposalId && p.status === 'pending')
    );

    commit({
      ...state,
      proposals: nextProposals,
      chats: state.chats.map((c) =>
        c.id === chatId
          ? {
              ...c,
              status: hasRemainingPending ? 'awaiting_verdict' : 'completed',
              blocks: nextBlocks,
            }
          : c
      ),
    });
  },

  regenerateChatTurn(chatId: string, userBlockId: string) {
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;
    const userIdx = chat.blocks.findIndex((b) => b.id === userBlockId && b.type === 'user');
    if (userIdx === -1) return;

    clearChatTimer(chatId);
    const userBlock = chat.blocks[userIdx];
    const nextUserIdx = chat.blocks.findIndex(
      (b, i) => i > userIdx && b.type === 'user'
    );
    const turnEndIdx = nextUserIdx === -1 ? chat.blocks.length : nextUserIdx;

    const removedSlice = chat.blocks.slice(userIdx + 1, turnEndIdx);
    const removedProposalIds = new Set(
      removedSlice
        .filter((b) => b.type === 'proposal' && b.proposalId)
        .map((b) => b.proposalId!)
    );

    const trimmedBlocks = [
      ...chat.blocks.slice(0, userIdx + 1),
      ...chat.blocks.slice(turnEndIdx),
    ];

    const safeMentions = userBlock.mentions ?? [];
    const cleanText = userBlock.text ?? '';
    const now = nowIsoString();

    commit({
      ...state,
      proposals:
        removedProposalIds.size > 0
          ? state.proposals.filter(
              (p) => !(removedProposalIds.has(p.id) && p.status === 'pending')
            )
          : state.proposals,
      chats: state.chats.map((c) =>
        c.id === chatId
          ? { ...c, status: 'thinking', updatedAt: now, blocks: trimmedBlocks }
          : c
      ),
    });

    const delayMs = state.settings.reduceMotion ? 0 : 420;
    const timerId = window.setTimeout(() => {
      chatTimers.delete(chatId);
      const chatLatest = state.chats.find((c) => c.id === chatId);
      if (!chatLatest) return;

      const mentionedItems = safeMentions
        .filter((m) => m.kind === 'raw' || m.kind === 'object' || m.kind === 'item')
        .map((m) => state.items.find((i) => i.id === m.id))
        .filter((i): i is Item => Boolean(i));
      const mentionedClusterRef = safeMentions.find((m) => m.kind === 'cluster');
      const usesGamma = safeMentions.some(
        (m) => m.kind === 'companion' && m.id === 'comp_gamma'
      );
      const targetClusterId =
        mentionedClusterRef?.id ?? chatLatest.clusterId ?? 'cluster_001';
      const clusterItems = targetClusterId
        ? state.items.filter((i) => i.clusterIds.includes(targetClusterId)).slice(0, 2)
        : [];
      const refItems = mentionedItems.length > 0 ? mentionedItems : clusterItems;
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
            title: `Gamma 重检：为「${targetItem?.title.slice(0, 14) ?? '目标条目'}」补齐反证边界`,
            reason: `重新梳理“${cleanText.slice(0, 20)}”后，建议保留独立反方视角标注以便对比核查。`,
            impactScope: `为条目 ${targetItem?.id ?? 'item_001'} 添加标签「反证复核」`,
            targetClusterId,
            targetItemId: targetItem?.id,
            proposedValue: '反证复核',
            status: 'pending',
            createdAt: nowIsoString(),
          }
        : {
            id: newPropId,
            type: 'tag',
            typeLabel: '标签',
            title: `重新梳理：将「${targetItem?.title.slice(0, 15) ?? '目标条目'}」标记为「重点实证」`,
            reason: `再次核查“${cleanText.slice(0, 22)}”与当前边界材料，建议提炼关键标签提升检索精度。`,
            impactScope: `为条目 ${targetItem?.id ?? 'item_001'} 增补标签（待你裁决）`,
            targetClusterId,
            targetItemId: targetItem?.id,
            proposedValue: '重点实证',
            status: 'pending',
            createdAt: nowIsoString(),
          };

      const isInstant = state.settings.reduceMotion;
      const assistantText = buildAssistantProse({
        prompt: cleanText,
        usesGamma,
        sources,
        proposalTitle: newProp.title,
        proposalReason: newProp.reason,
      });

      const planBlock: ChatBlock = {
        id: makeId('blk'),
        type: 'plan',
        createdAt: nowIsoString(),
        companionId: usesGamma ? 'comp_gamma' : 'comp_tau',
        assistantText,
        isStreaming: !isInstant,
        planTitle: usesGamma
          ? 'Gamma 重新对照与提案重拟'
          : '已重新检索依据并拟定新提案',
        sources: sources.length > 0 ? sources : undefined,
        noSourceReason: sources.length === 0,
        steps: [
          {
            id: makeId('step'),
            title: '重检上下文与引用依据',
            detail:
              sources.length > 0
                ? `已重新核对 ${sources.map((s) => s.title).join('、')}。`
                : '基于当前会话规则重新推演。',
            status: 'done',
            canUndo: false,
          },
          {
            id: makeId('step'),
            title: '提交更新后的待裁决提案',
            detail: '原有旧待裁决提案已替换为本轮最新建议。',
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

      const insertAt = chatLatest.blocks.findIndex((b) => b.id === userBlockId);
      const updatedBlocks =
        insertAt === -1
          ? [...chatLatest.blocks, planBlock, propBlock]
          : [
              ...chatLatest.blocks.slice(0, insertAt + 1),
              planBlock,
              propBlock,
              ...chatLatest.blocks.slice(insertAt + 1),
            ];

      commit({
        ...state,
        proposals: [newProp, ...state.proposals],
        chats: state.chats.map((c) =>
          c.id === chatId
            ? {
                ...c,
                status: isInstant ? 'awaiting_verdict' : 'streaming',
                updatedAt: nowIsoString(),
                blocks: updatedBlocks,
              }
            : c
        ),
      });
    }, delayMs);
    chatTimers.set(chatId, timerId);
  },

  createBlankChatSession(clusterId?: string): string {
    const id = makeId('chat');
    const now = nowIsoString();
    const cluster = clusterId ? state.clusters.find((c) => c.id === clusterId) : undefined;
    const newSession: ChatSession = {
      id,
      title: cluster ? `${cluster.name} · 新会话` : '未命名操作会话',
      clusterId: cluster?.id,
      status: 'completed',
      updatedAt: now,
      blocks: [],
    };
    commit({
      ...state,
      chats: [newSession, ...state.chats],
    });
    return id;
  },

  deleteChatSession(chatId: string) {
    clearChatTimer(chatId);
    commit({
      ...state,
      chats: state.chats.filter((c) => c.id !== chatId),
    });
  },

  undoPlanStep(chatId: string, blockId: string, stepId: string) {
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);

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
      text: `已撤销步骤「${undoneTitle}」，相关变更已回退并写入工作台痕迹。`,
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: chat.clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 在对话中撤销了步骤「${undoneTitle}」`,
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

  addSyncSourceWithContent(payload: {
    sourceName: string;
    sourceType: string;
    itemTitle: string;
    content: string;
    kind?: RawItemKind;
  }) {
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const kind: RawItemKind = payload.kind ?? 'document';
    const itemId = makeId('item');
    const cleanSource = payload.sourceName.trim() || '本地工作区导入';
    const cleanTitle = payload.itemTitle.trim() || '新同步导入材料';
    const cleanContent = payload.content.trim() || '由本地同步工具引入的原始参考材料。';

    const newItem: Item = {
      id: itemId,
      title: cleanTitle,
      category: 'raw',
      kind,
      domain: '同步导入',
      axis: '信息',
      sourceName: cleanSource,
      sourceType: payload.sourceType || '本地文档',
      summary: cleanContent.slice(0, 90),
      content: cleanContent,
      tags: ['新导入'],
      clusterIds: [],
      createdAt: now,
      lastTouchedAt: now,
      authorId: state.loggedInUserId,
    };

    const existingSource = state.syncSources.find((s) => s.name === cleanSource);
    const nextSources: SyncSource[] = existingSource
      ? state.syncSources.map((s) =>
          s.id === existingSource.id
            ? { ...s, lastSyncedAt: now, status: 'connected', itemCount: s.itemCount + 1 }
            : s
        )
      : [
          {
            id: makeId('src'),
            name: cleanSource,
            type: payload.sourceType || '本地 Markdown / 剪贴板',
            lastSyncedAt: now,
            status: 'connected',
            itemCount: 1,
          },
          ...state.syncSources,
        ];

    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 通过「${cleanSource}」同步导入了新材料「${cleanTitle}」`,
      sourceIcon: kind,
      createdAt: now,
    };

    commit({
      ...state,
      items: [newItem, ...state.items],
      syncSources: nextSources,
      events: [evt, ...state.events],
    });
  },

  updateCanvasFragmentPosition(id: string, x: number, y: number) {
    commit({
      ...state,
      canvasFragments: state.canvasFragments.map((f) => (f.id === id ? { ...f, x, y } : f)),
    });
  },

  addCanvasFragment(payload: {
    clusterLabel: string;
    assertion: string;
    evidenceItemId?: string;
    kind?: PortraitFragmentKind;
    axis?: AxisType;
  }): string | undefined {
    const cleanAssertion = payload.assertion.trim();
    if (!cleanAssertion) return undefined;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const count = state.canvasFragments.length;
    const newFrag: UserCanvasFragment = {
      id: makeId('frag'),
      clusterLabel: payload.clusterLabel.trim() || '自定义画像断言',
      assertion: cleanAssertion,
      evidenceItemId: payload.evidenceItemId || undefined,
      kind: payload.kind ?? 'trait',
      axis: payload.axis,
      updatedAt: now,
      x: 110 + ((count % 3) * 280),
      y: 90 + (Math.floor(count / 3) * 185),
    };
    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId: payload.evidenceItemId || undefined,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 在用户画像新增了${
        payload.kind === 'rule' ? '一条协作红线' : '一条断言'
      }：「${cleanAssertion.slice(0, 24)}」`,
      sourceIcon: 'concept',
      createdAt: now,
    };
    commit({
      ...state,
      canvasFragments: [...state.canvasFragments, newFrag],
      events: [evt, ...state.events],
    });
    return newFrag.id;
  },

  updateCanvasFragment(
    id: string,
    patch: Partial<
      Pick<
        UserCanvasFragment,
        'clusterLabel' | 'assertion' | 'evidenceItemId' | 'kind' | 'axis' | 'isPlaceholder'
      >
    >
  ) {
    const now = nowIsoString();
    commit({
      ...state,
      canvasFragments: state.canvasFragments.map((f) =>
        f.id === id
          ? {
              ...f,
              ...patch,
              isPlaceholder:
                patch.isPlaceholder !== undefined
                  ? patch.isPlaceholder
                  : patch.assertion && f.isPlaceholder
                  ? false
                  : f.isPlaceholder,
              updatedAt: now,
            }
          : f
      ),
    });
  },

  arrangeCanvasFragmentsGrid() {
    const sorted = [...state.canvasFragments].sort((a, b) => {
      const rank = (f: UserCanvasFragment) =>
        f.isPlaceholder ? 2 : f.kind === 'rule' ? 0 : 1;
      return rank(a) - rank(b);
    });
    const posMap = new Map<string, { x: number; y: number }>();
    sorted.forEach((f, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      posMap.set(f.id, { x: 84 + col * 290, y: 80 + row * 190 });
    });
    commit({
      ...state,
      canvasFragments: state.canvasFragments.map((f) => {
        const nextPos = posMap.get(f.id);
        return nextPos ? { ...f, x: nextPos.x, y: nextPos.y } : f;
      }),
    });
  },

  deleteCanvasFragment(id: string) {
    commit({
      ...state,
      canvasFragments: state.canvasFragments.filter((f) => f.id !== id),
    });
  },

  // --------------------------------------------------------------------------
  // 碎片投喂箱（Drop-and-Forget）与分级治理（Tiered Governance）
  // --------------------------------------------------------------------------
  quickFeedDrop(
    rawText: string,
    clusterId?: string
  ): { item: Item; isDraft: boolean } | null {
    const clean = rawText.trim();
    if (!clean) return null;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const isUrl = /^https?:\/\//i.test(clean);
    const kind: RawItemKind = isUrl
      ? 'file'
      : clean.includes('：') || clean.includes('Q:') || clean.length < 140
      ? 'conversation'
      : 'document';

    const firstLine = clean.split('\n')[0].trim();
    const title = isUrl
      ? `网页坐标：${clean.replace(/^https?:\/\//i, '').slice(0, 34)}`
      : firstLine.length > 26
      ? `${firstLine.slice(0, 26)}…`
      : firstLine;

    const itemId = makeId('item');
    const isTiered = state.settings.governanceMode === 'tiered';
    const matchedCluster = clusterId
      ? state.clusters.find((c) => c.id === clusterId)
      : undefined;

    const newItem: Item = {
      id: itemId,
      title,
      category: 'raw',
      kind,
      domain: matchedCluster?.name ?? '碎片投喂箱',
      axis: '信息',
      sourceName: isUrl ? '网页快捷投喂' : '随手投喂碎片',
      sourceType: kind === 'conversation' ? '片段记录' : kind === 'file' ? '网页/坐标' : '文档摘录',
      summary: clean.slice(0, 96),
      content: clean,
      tags: isTiered ? ['草稿上下文', '待归组'] : ['待确认材料'],
      clusterIds: matchedCluster ? [matchedCluster.id] : [],
      createdAt: now,
      lastTouchedAt: now,
      authorId: state.loggedInUserId,
      isDraft: isTiered,
    };

    const nextClusters = matchedCluster
      ? state.clusters.map((c) =>
          c.id === matchedCluster.id
            ? {
                ...c,
                itemIds: [itemId, ...c.itemIds],
                selectedSourceIds: [itemId, ...c.selectedSourceIds],
                needsRecompute: true,
                lastTouchedAt: now,
              }
            : c
        )
      : state.clusters;

    // 严格模式或未归组且开启自动标牌时，附上轻量归组建议供后续裁决
    const autoProposal: Proposal | null =
      !isTiered || state.settings.autoTagProposals
        ? {
            id: makeId('prop'),
            type: 'group',
            typeLabel: '归组',
            title: `建议将刚投喂的「${title.slice(0, 18)}」归入「${
              (matchedCluster ?? state.clusters[0])?.name ?? '待选 Cluster'
            }」`,
            reason: isTiered
              ? '已先行暂存为可撤回草稿；若确认纳入正式 Cluster 边界可点击采用。'
              : '严格治理模式：新投喂材料需由你裁决归属 Cluster。',
            impactScope: `归入 Cluster 并写入正式材料索引`,
            targetClusterId: (matchedCluster ?? state.clusters[0])?.id,
            targetItemId: itemId,
            proposedValue: (matchedCluster ?? state.clusters[0])?.name ?? '默认 Cluster',
            status: 'pending',
            createdAt: now,
          }
        : null;

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: matchedCluster?.id,
      itemId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: isTiered
        ? `${actorName} 投喂了碎片「${title}」（已暂存为可撤回草稿）`
        : `${actorName} 投喂了材料「${title}」（严格模式 · 待确认）`,
      sourceIcon: kind,
      createdAt: now,
    };

    commit({
      ...state,
      items: [newItem, ...state.items],
      clusters: nextClusters,
      proposals: autoProposal ? [autoProposal, ...state.proposals] : state.proposals,
      events: [evt, ...state.events],
    });

    return { item: newItem, isDraft: isTiered };
  },

  confirmDraftItem(itemId: string) {
    const target = state.items.find((i) => i.id === itemId);
    if (!target) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const items = state.items.map((i) =>
      i.id === itemId
        ? {
            ...i,
            isDraft: false,
            tags: i.tags.filter((t) => t !== '草稿上下文'),
            lastTouchedAt: now,
          }
        : i
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId,
      clusterId: target.clusterIds[0],
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将草稿「${target.title}」确认为正式上下文材料`,
      sourceIcon: target.kind,
      createdAt: now,
    };
    commit({ ...state, items, events: [evt, ...state.events] });
  },

  discardDraftItem(itemId: string) {
    const target = state.items.find((i) => i.id === itemId);
    if (!target) return;
    const clusters = state.clusters.map((c) => ({
      ...c,
      itemIds: c.itemIds.filter((id) => id !== itemId),
      selectedSourceIds: c.selectedSourceIds.filter((id) => id !== itemId),
    }));
    const proposals = state.proposals.filter((p) => p.targetItemId !== itemId);
    const items = state.items.filter((i) => i.id !== itemId);
    commit({ ...state, items, clusters, proposals });
  },

  confirmClusterDrafts(clusterId: string) {
    const cluster = state.clusters.find((c) => c.id === clusterId);
    if (!cluster) return;
    const draftIds = new Set(
      state.items
        .filter((i) => cluster.itemIds.includes(i.id) && i.isDraft)
        .map((i) => i.id)
    );
    if (draftIds.size === 0) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const items = state.items.map((i) =>
      draftIds.has(i.id)
        ? {
            ...i,
            isDraft: false,
            tags: i.tags.filter((t) => t !== '草稿上下文'),
            lastTouchedAt: now,
          }
        : i
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将「${cluster.name}」内 ${draftIds.size} 份草稿材料批量转为正式上下文`,
      sourceIcon: 'document',
      createdAt: now,
    };
    commit({ ...state, items, events: [evt, ...state.events] });
  },

  confirmAllDraftItems() {
    const draftIds = new Set(
      state.items
        .filter((i) => i.isDraft && i.storageMode !== 'ephemeral_pending_purge')
        .map((i) => i.id)
    );
    if (draftIds.size === 0) return;
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const items = state.items.map((i) =>
      draftIds.has(i.id)
        ? {
            ...i,
            isDraft: false,
            tags: i.tags.filter((t) => t !== '草稿上下文'),
            lastTouchedAt: now,
          }
        : i
    );
    const evt: TraceEvent = {
      id: makeId('evt'),
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将工作台全部 ${draftIds.size} 条草稿材料一键转正为正式上下文`,
      sourceIcon: 'document',
      createdAt: now,
    };
    commit({ ...state, items, events: [evt, ...state.events] });
  },

  // --------------------------------------------------------------------------
  // Global Add Material Modal & Dual-Track Ingestion
  // --------------------------------------------------------------------------
  openAddMaterialModal(defaultClusterId?: string, initialFiles?: File[]) {
    commit({
      ...state,
      addMaterialModalOpen: true,
      addMaterialDefaultClusterId: defaultClusterId,
      addMaterialPendingFiles:
        initialFiles && initialFiles.length > 0 ? initialFiles : undefined,
    });
  },

  consumeAddMaterialPendingFiles() {
    if (!state.addMaterialPendingFiles) return;
    commit({
      ...state,
      addMaterialPendingFiles: undefined,
    });
  },

  closeAddMaterialModal() {
    if (!state.addMaterialModalOpen && !state.addMaterialPendingFiles) return;
    commit({
      ...state,
      addMaterialModalOpen: false,
      addMaterialPendingFiles: undefined,
    });
  },

  ingestCloudVisualAsset(payload: {
    fileName: string;
    mimeType: string;
    fileSizeBytes: number;
    previewDataUrl?: string;
    width?: number;
    height?: number;
    isSvg?: boolean;
    clusterId?: string;
    note?: string;
  }): Item {
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const id = makeId('item');
    const cleanTitle = payload.fileName.replace(/\.[^/.]+$/, '').trim() || payload.fileName;
    const ext = payload.fileName.includes('.')
      ? payload.fileName.split('.').pop()?.toLowerCase() ?? 'bin'
      : 'bin';
    const safeSlug = cleanTitle
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'asset';
    const shortHash = id.slice(-6);
    const cloudUri = `gsc://cloud/visual-assets/${safeSlug}-${shortHash}.${ext}`;
    const dimText =
      payload.width && payload.height ? `${payload.width}×${payload.height} px` : '原始尺寸保留';

    const newItem: Item = {
      id,
      title: cleanTitle,
      category: 'raw',
      kind: 'file',
      domain: '视觉与品牌资产',
      sourceName: '云端视觉托管',
      sourceType: payload.isSvg ? '矢量 SVG（云端保留）' : '视觉图像（云端保留）',
      summary:
        payload.note?.trim() ||
        `云端保留原件「${payload.fileName}」（${dimText} · ${formatBytes(payload.fileSizeBytes)}），用于保持 Logo 与关键视觉元素高保真可引用。`,
      content: [
        `云端持久化地址：${cloudUri}`,
        `原始文件名：${payload.fileName}`,
        `规格：${payload.mimeType} · ${dimText} · ${formatBytes(payload.fileSizeBytes)}`,
        payload.note?.trim() ? `补充说明：${payload.note.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      tags: ['云端文件', '视觉保留'],
      clusterIds: payload.clusterId ? [payload.clusterId] : [],
      createdAt: now,
      lastTouchedAt: now,
      authorId: state.loggedInUserId,
      storageMode: 'cloud_visual',
      cloudAsset: {
        uri: cloudUri,
        previewDataUrl: payload.previewDataUrl,
        mimeType: payload.mimeType,
        fileSizeBytes: payload.fileSizeBytes,
        width: payload.width,
        height: payload.height,
        originalFileName: payload.fileName,
        isSvg: payload.isSvg,
      },
    };

    const nextClusters = payload.clusterId
      ? state.clusters.map((c) =>
          c.id === payload.clusterId
            ? {
                ...c,
                itemIds: [id, ...c.itemIds],
                selectedSourceIds: [id, ...c.selectedSourceIds],
                lastTouchedAt: now,
              }
            : c
        )
      : state.clusters;

    const evt: TraceEvent = {
      id: makeId('evt'),
      itemId: id,
      clusterId: payload.clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 上传视觉资产「${payload.fileName}」至云端并生成永久引用`,
      sourceIcon: 'file',
      createdAt: now,
    };

    commit({
      ...state,
      items: [newItem, ...state.items],
      clusters: nextClusters,
      events: [evt, ...state.events],
    });

    return newItem;
  },

  submitFileToCanonicalPipeline(payload: {
    fileName: string;
    fileSizeBytes: number;
    rawText: string;
    pipelineId: PipelinePresetId;
    clusterId?: string;
  }): { proposal: Proposal; ephemeralItem: Item } {
    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const cluster = payload.clusterId
      ? state.clusters.find((c) => c.id === payload.clusterId)
      : undefined;
    const preset = getPipelinePreset(payload.pipelineId);
    const canonical = runCanonicalPipeline({
      fileName: payload.fileName,
      fileSizeBytes: payload.fileSizeBytes,
      rawText: payload.rawText,
      pipelineId: payload.pipelineId,
      clusterName: cluster?.name,
    });

    const ephemeralId = makeId('eph');
    const ephemeralItem: Item = {
      id: ephemeralId,
      title: `${payload.fileName}（待裁决后销毁）`,
      category: 'raw',
      kind: 'document',
      domain: canonical.domain,
      sourceName: '流水线隔离暂存区',
      sourceType: `原始文档（待 ${preset.name} 裁决）`,
      summary: `已通过「${preset.name}」生成结构化提案，待采纳后永久销毁此原始文档。`,
      content: payload.rawText.slice(0, 6000),
      tags: ['待销毁原件'],
      clusterIds: payload.clusterId ? [payload.clusterId] : [],
      createdAt: now,
      lastTouchedAt: now,
      authorId: state.loggedInUserId,
      storageMode: 'ephemeral_pending_purge',
    };

    const proposalId = makeId('prop');
    const proposal: Proposal = {
      id: proposalId,
      type: 'pipeline_doc',
      typeLabel: '口径化文档',
      title: `采纳「${canonical.title}」并丢弃原文档`,
      reason: `原始文档「${payload.fileName}」已通过「${preset.name}」流水线完成降噪与术语对齐，转化为口径统一的结构化文档（${preset.templateLabel}）。`,
      impactScope: `写入结构化文档「${canonical.title}」${
        cluster ? `至「${cluster.name}」` : ''
      }，同时永久销毁原始文档「${payload.fileName}」（${formatBytes(payload.fileSizeBytes)}）。`,
      targetClusterId: payload.clusterId,
      targetItemId: ephemeralId,
      proposedValue: canonical.title,
      proposedCanonicalDoc: {
        ...canonical,
        ephemeralRawItemId: ephemeralId,
        originalFileName: payload.fileName,
        originalSizeBytes: payload.fileSizeBytes,
      },
      status: 'pending',
      createdAt: now,
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: payload.clusterId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: `${actorName} 将「${payload.fileName}」送入「${preset.name}」提炼口径化文档，等待裁决后丢弃原件`,
      sourceIcon: 'concept',
      createdAt: now,
    };

    commit({
      ...state,
      items: [ephemeralItem, ...state.items],
      proposals: [proposal, ...state.proposals],
      events: [evt, ...state.events],
    });

    return { proposal, ephemeralItem };
  },

  // --------------------------------------------------------------------------
  // GSC Browser Extension (Context Gateway) Actions
  // --------------------------------------------------------------------------
  setExtensionConnection(status: 'connected' | 'offline') {
    const prevExt = state.extensionGateway;
    if (status === 'offline') {
      commit({
        ...state,
        extensionGateway: { ...prevExt, connectionStatus: 'offline' },
      });
      return { flushedCount: 0 };
    }

    const queued = prevExt.recentCaptures.filter((r) => r.status === 'queued_offline');
    if (queued.length === 0) {
      commit({
        ...state,
        extensionGateway: { ...prevExt, connectionStatus: 'connected' },
      });
      return { flushedCount: 0 };
    }

    const now = nowIsoString();
    const actorName = getActiveActorName(state);
    const createdItems: Item[] = [];
    const createdEvents: TraceEvent[] = [];
    let nextClusters = state.clusters;
    const syncedMap = new Map<string, string>();

    queued.forEach((rec) => {
      const itemId = makeId('item');
      syncedMap.set(rec.id, itemId);
      const modeLabel =
        rec.mode === 'selection' ? '网页划词' : rec.mode === 'link' ? '网页链接' : '整页快照';
      const newItem: Item = {
        id: itemId,
        title: rec.title,
        category: 'raw',
        kind: rec.mode === 'link' ? 'file' : 'document',
        domain: rec.domain,
        axis: '信息',
        sourceName: `浏览器拓展 · ${rec.domain}`,
        sourceType: modeLabel,
        sourceUrl: rec.url,
        summary: (rec.excerpt || rec.note || `来自 ${rec.url} 的离线排队捕获`).slice(0, 120),
        content: [
          `来源网页：${rec.url}`,
          rec.excerpt ? `划选摘录：\n${rec.excerpt}` : '',
          rec.note ? `备注：${rec.note}` : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
        tags: ['浏览器捕获', modeLabel],
        clusterIds: rec.contextIds,
        createdAt: rec.createdAt,
        lastTouchedAt: now,
        authorId: state.loggedInUserId,
        isDraft: true,
      };
      createdItems.push(newItem);

      if (rec.contextIds.length > 0) {
        nextClusters = nextClusters.map((c) =>
          rec.contextIds.includes(c.id)
            ? {
                ...c,
                itemIds: [itemId, ...c.itemIds],
                selectedSourceIds: [itemId, ...c.selectedSourceIds],
                needsRecompute: true,
                lastTouchedAt: now,
              }
            : c
        );
      }

      createdEvents.push({
        id: makeId('evt'),
        clusterId: rec.contextIds[0],
        itemId,
        actorId: state.loggedInUserId,
        actorName,
        narrative: `${actorName} 恢复拓展连接并同步离线捕获「${rec.title}」`,
        sourceIcon: newItem.kind,
        createdAt: now,
      });
    });

    const nextRecent = prevExt.recentCaptures.map((r) =>
      syncedMap.has(r.id)
        ? { ...r, itemId: syncedMap.get(r.id), status: 'draft' as const }
        : r
    );

    commit({
      ...state,
      items: [...createdItems, ...state.items],
      clusters: nextClusters,
      events: [...createdEvents, ...state.events],
      extensionGateway: {
        ...prevExt,
        connectionStatus: 'connected',
        recentCaptures: nextRecent,
      },
    });

    return { flushedCount: queued.length };
  },

  updateExtensionPreferences(
    patch: Partial<
      Pick<
        ExtensionGatewayState,
        'defaultCaptureMode' | 'rememberLastContext' | 'floatingPopoverEnabled'
      >
    >
  ) {
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        ...patch,
      },
    });
  },

  bindExtensionAccount(payload: {
    accountName: string;
    email: string;
    workspaceName?: string;
    authProvider?: ExtensionGatewayState['boundAccount']['authProvider'];
    syncEndpoint?: string;
    userId?: string;
  }) {
    const prevBound = state.extensionGateway.boundAccount;
    const nextUserId =
      payload.userId && state.users.some((u) => u.id === payload.userId)
        ? payload.userId
        : state.loggedInUserId;
    commit({
      ...state,
      loggedInUserId: nextUserId,
      extensionGateway: {
        ...state.extensionGateway,
        connectionStatus: 'connected',
        boundAccount: {
          isBound: true,
          accountName: payload.accountName.trim() || prevBound.accountName || 'Ceaser',
          email: payload.email.trim() || prevBound.email || 'zhaoceaser@gmail.com',
          workspaceName:
            payload.workspaceName?.trim() ||
            prevBound.workspaceName ||
            'GSC 全局工作台',
          authProvider: payload.authProvider ?? prevBound.authProvider,
          boundAt: nowIsoString(),
          syncEndpoint:
            payload.syncEndpoint?.trim() ||
            prevBound.syncEndpoint ||
            'https://gateway.gsc.local/v1',
        },
      },
    });
  },

  unbindExtensionAccount() {
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        connectionStatus: 'offline',
        boundAccount: {
          ...state.extensionGateway.boundAccount,
          isBound: false,
        },
      },
    });
  },

  setExtensionLastContexts(contextIds: string[], uncategorized: boolean) {
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        lastContextIds: uncategorized ? [] : contextIds,
        lastUncategorized: uncategorized,
      },
    });
  },

  toggleExtensionAutoMode(enabled?: boolean) {
    const nextEnabled =
      enabled !== undefined ? enabled : !state.extensionGateway.autoModeEnabled;
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        autoModeEnabled: nextEnabled,
        autoPausedUntilMs: nextEnabled ? null : state.extensionGateway.autoPausedUntilMs,
      },
    });
  },

  pauseExtensionAutoMode(minutes: number | null) {
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        autoPausedUntilMs: minutes === null ? null : Date.now() + minutes * 60 * 1000,
      },
    });
  },

  addExtensionAutoRule(pattern: string, label: string) {
    const cleanPattern = pattern.trim().toLowerCase();
    if (!cleanPattern) return;
    if (
      state.extensionGateway.autoRules.some(
        (r) => r.pattern.toLowerCase() === cleanPattern
      )
    ) {
      return;
    }
    const newRule = {
      id: makeId('rule'),
      pattern: cleanPattern,
      label: label.trim() || cleanPattern,
      enabled: true,
    };
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        autoRules: [newRule, ...state.extensionGateway.autoRules],
      },
    });
  },

  toggleExtensionAutoRule(ruleId: string) {
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        autoRules: state.extensionGateway.autoRules.map((r) =>
          r.id === ruleId ? { ...r, enabled: !r.enabled } : r
        ),
      },
    });
  },

  removeExtensionAutoRule(ruleId: string) {
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        autoRules: state.extensionGateway.autoRules.filter((r) => r.id !== ruleId),
      },
    });
  },

  excludeExtensionDomain(domain: string) {
    const clean = domain.trim().toLowerCase();
    if (!clean || state.extensionGateway.excludedDomains.includes(clean)) return;
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        excludedDomains: [clean, ...state.extensionGateway.excludedDomains],
      },
    });
  },

  removeExcludedExtensionDomain(domain: string) {
    const clean = domain.trim().toLowerCase();
    commit({
      ...state,
      extensionGateway: {
        ...state.extensionGateway,
        excludedDomains: state.extensionGateway.excludedDomains.filter(
          (d) => d !== clean
        ),
      },
    });
  },

  captureFromExtension(payload: {
    title: string;
    url: string;
    domain: string;
    mode: ExtensionCaptureMode;
    content: string;
    excerpt?: string;
    note?: string;
    contextIds: string[];
    uncategorized: boolean;
    isAuto?: boolean;
    forceSaveDuplicate?: boolean;
  }): {
    status: 'saved' | 'dedup_skipped' | 'queued_offline';
    record: ExtensionCaptureRecord;
    item?: Item;
  } {
    const now = nowIsoString();
    const ext = state.extensionGateway;
    const actorName = getActiveActorName(state);
    const targetClusterIds = payload.uncategorized ? [] : payload.contextIds;
    const normUrl = normalizeUrlForDedup(payload.url);

    // 重复内容检测：对比已入库材料的 sourceUrl 与标题指纹
    const duplicateItem = !payload.forceSaveDuplicate
      ? state.items.find((item) => {
          if (item.sourceUrl && normalizeUrlForDedup(item.sourceUrl) === normUrl) {
            return true;
          }
          if (
            item.title.trim().toLowerCase() === payload.title.trim().toLowerCase() &&
            payload.mode === 'page'
          ) {
            return true;
          }
          return false;
        })
      : undefined;

    if (duplicateItem) {
      const skipRecord: ExtensionCaptureRecord = {
        id: makeId('extcap'),
        itemId: duplicateItem.id,
        mode: payload.mode,
        isAuto: Boolean(payload.isAuto),
        title: payload.title,
        url: payload.url,
        domain: payload.domain,
        excerpt: payload.excerpt,
        note: payload.note,
        contextIds: targetClusterIds,
        status: 'dedup_skipped',
        matchedDuplicateItemId: duplicateItem.id,
        matchedDuplicateTitle: duplicateItem.title,
        createdAt: now,
      };
      commit({
        ...state,
        extensionGateway: {
          ...ext,
          lastContextIds: ext.rememberLastContext ? targetClusterIds : ext.lastContextIds,
          lastUncategorized: ext.rememberLastContext
            ? payload.uncategorized
            : ext.lastUncategorized,
          recentCaptures: [
            skipRecord,
            ...ext.recentCaptures.filter(
              (r) =>
                !(
                  r.status === 'dedup_skipped' &&
                  normalizeUrlForDedup(r.url) === normUrl
                )
            ),
          ].slice(0, 18),
        },
      });
      return { status: 'dedup_skipped', record: skipRecord };
    }

    if (ext.connectionStatus === 'offline') {
      const queuedRecord: ExtensionCaptureRecord = {
        id: makeId('extcap'),
        mode: payload.mode,
        isAuto: Boolean(payload.isAuto),
        title: payload.title,
        url: payload.url,
        domain: payload.domain,
        excerpt: payload.excerpt,
        note: payload.note,
        contextIds: targetClusterIds,
        status: 'queued_offline',
        createdAt: now,
      };
      commit({
        ...state,
        extensionGateway: {
          ...ext,
          lastContextIds: ext.rememberLastContext ? targetClusterIds : ext.lastContextIds,
          lastUncategorized: ext.rememberLastContext
            ? payload.uncategorized
            : ext.lastUncategorized,
          recentCaptures: [queuedRecord, ...ext.recentCaptures].slice(0, 18),
        },
      });
      return { status: 'queued_offline', record: queuedRecord };
    }

    const itemId = makeId('item');
    const firstCluster = targetClusterIds[0]
      ? state.clusters.find((c) => c.id === targetClusterIds[0])
      : undefined;
    const modeLabel =
      payload.mode === 'selection'
        ? '网页划词'
        : payload.mode === 'link'
        ? '网页链接'
        : payload.isAuto
        ? '自动捕获'
        : '整页快照';

    const cleanSummary = (
      payload.excerpt ||
      payload.note ||
      payload.content ||
      `保存自 ${payload.domain}`
    )
      .trim()
      .slice(0, 120);

    const fullContent = [
      `来源地址：${payload.url}`,
      `采集模式：${modeLabel}${payload.isAuto ? '（Auto Mode 规则触发）' : ''}`,
      payload.excerpt ? `划选核心摘录：\n「${payload.excerpt.trim()}」` : '',
      payload.note?.trim() ? `附言备忘：${payload.note.trim()}` : '',
      payload.mode === 'page' ? `正文摘要：\n${payload.content.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const newItem: Item = {
      id: itemId,
      title:
        payload.mode === 'selection' && payload.excerpt
          ? `${payload.title.slice(0, 28)} · 摘录`
          : payload.title,
      category: 'raw',
      kind: payload.mode === 'link' ? 'file' : 'document',
      domain: firstCluster?.name ?? payload.domain,
      axis: '信息',
      sourceName: `Chrome 拓展 · ${payload.domain}`,
      sourceType: modeLabel,
      sourceUrl: payload.url,
      summary: cleanSummary,
      content: fullContent,
      tags: payload.isAuto
        ? ['Auto Mode', '草稿上下文']
        : ['浏览器捕获', modeLabel, '草稿上下文'],
      clusterIds: targetClusterIds,
      createdAt: now,
      lastTouchedAt: now,
      authorId: state.loggedInUserId,
      isDraft: true,
    };

    const nextClusters =
      targetClusterIds.length > 0
        ? state.clusters.map((c) =>
            targetClusterIds.includes(c.id)
              ? {
                  ...c,
                  itemIds: [itemId, ...c.itemIds],
                  selectedSourceIds: [itemId, ...c.selectedSourceIds],
                  needsRecompute: true,
                  lastTouchedAt: now,
                }
              : c
          )
        : state.clusters;

    const captureRecord: ExtensionCaptureRecord = {
      id: makeId('extcap'),
      itemId,
      mode: payload.mode,
      isAuto: Boolean(payload.isAuto),
      title: newItem.title,
      url: payload.url,
      domain: payload.domain,
      excerpt: payload.excerpt,
      note: payload.note,
      contextIds: targetClusterIds,
      status: 'draft',
      createdAt: now,
    };

    const evt: TraceEvent = {
      id: makeId('evt'),
      clusterId: targetClusterIds[0],
      itemId,
      actorId: state.loggedInUserId,
      actorName,
      narrative: payload.isAuto
        ? `Auto Mode 自动捕获网页「${newItem.title}」至 GSC 草稿队列`
        : `${actorName} 通过浏览器拓展捕获「${newItem.title}」（${modeLabel}）`,
      sourceIcon: newItem.kind,
      createdAt: now,
    };

    commit({
      ...state,
      items: [newItem, ...state.items],
      clusters: nextClusters,
      events: [evt, ...state.events],
      extensionGateway: {
        ...ext,
        lastContextIds: ext.rememberLastContext ? targetClusterIds : ext.lastContextIds,
        lastUncategorized: ext.rememberLastContext
          ? payload.uncategorized
          : ext.lastUncategorized,
        recentCaptures: [captureRecord, ...ext.recentCaptures].slice(0, 18),
      },
    });

    return { status: 'saved', record: captureRecord, item: newItem };
  },

  undoExtensionCapture(recordId: string) {
    const rec = state.extensionGateway.recentCaptures.find((r) => r.id === recordId);
    if (!rec) return;
    const itemId = rec.itemId;
    const nextRecent = state.extensionGateway.recentCaptures.filter(
      (r) => r.id !== recordId
    );

    if (!itemId || rec.status === 'dedup_skipped' || rec.status === 'queued_offline') {
      commit({
        ...state,
        extensionGateway: {
          ...state.extensionGateway,
          recentCaptures: nextRecent,
        },
      });
      return;
    }

    const nextItems = state.items.filter((i) => i.id !== itemId);
    const nextClusters = state.clusters.map((c) => ({
      ...c,
      itemIds: c.itemIds.filter((id) => id !== itemId),
      selectedSourceIds: c.selectedSourceIds.filter((id) => id !== itemId),
    }));
    const nextEvents = state.events.filter((e) => e.itemId !== itemId);

    commit({
      ...state,
      items: nextItems,
      clusters: nextClusters,
      events: nextEvents,
      extensionGateway: {
        ...state.extensionGateway,
        recentCaptures: nextRecent,
      },
    });
  },
};
