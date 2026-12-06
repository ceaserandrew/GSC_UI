import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  Cloud,
  Plus,
  SlidersHorizontal,
  User,
  X,
} from 'lucide-react';
import {
  PROVIDER_CATALOG,
  ProviderLogo,
} from '../components/brand/ProviderLogos';
import {
  CompassIllustration,
  HandoffTrayIllustration,
  MicroscopeIllustration,
} from '../components/brand/StartIllustrations';
import { MentionInputBar } from '../components/chat/MentionInputBar';
import { ClusterSymbol } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { ChatMentionRef, ModelProviderId } from '../types/gsc';

const EFFORT_LEVELS = [
  { id: 'xhigh', label: 'xhigh', hint: '深度推演' },
  { id: 'high', label: 'high', hint: '标准推理' },
  { id: 'balanced', label: 'balanced', hint: '均衡响应' },
] as const;

interface StartCasePreset {
  id: string;
  title: string;
  prompt: string;
  clusterId?: string;
  mentions: ChatMentionRef[];
}

const EXECUTE_CASE_PRESETS: StartCasePreset[] = [
  {
    id: 'exec_rules',
    title: '为「Agent 架构研究」制定防幻觉写回红线',
    prompt:
      '为「Agent 架构研究」制定两条防幻觉写回红线，约束未裁决提案不能被下游读取',
    clusterId: 'cluster_002',
    mentions: [
      { id: 'cluster_002', label: '「Agent 架构研究」', kind: 'cluster' },
      {
        id: 'item_015',
        label: '提案驱动写回协议：为什么 Agent 不能静默修改事实库',
        kind: 'raw',
        itemKind: 'document',
        clusterId: 'cluster_002',
      },
      {
        id: 'item_016',
        label: 'Multi-Agent 幻觉传播案例：子 Agent 互相引用未证实摘要',
        kind: 'raw',
        itemKind: 'conversation',
        clusterId: 'cluster_002',
      },
    ],
  },
  {
    id: 'exec_bom',
    title: '对比分体薄垫 vs 一体旗舰 BOM 并更新定义',
    prompt:
      '对比分体薄垫 vs 一体旗舰 BOM 测算并更新「智能床垫」项目定义',
    clusterId: 'cluster_001',
    mentions: [
      { id: 'cluster_001', label: '「智能床垫」产品线', kind: 'cluster' },
      {
        id: 'item_004',
        label: '成本模型 v2：分体薄垫 vs 一体旗舰 BOM 测算',
        kind: 'raw',
        itemKind: 'file',
        clusterId: 'cluster_001',
      },
      {
        id: 'item_002',
        label: '产品方向争议：先做轻薄适配垫还是旗舰一体床',
        kind: 'raw',
        itemKind: 'conversation',
        clusterId: 'cluster_001',
      },
    ],
  },
  {
    id: 'exec_gamma',
    title: '用 @Gamma 对照「架构备忘 A/B」冲突边界',
    prompt:
      '使用 @Gamma 对照检索「架构备忘 A/B」是否存在单侧论据过早收敛风险',
    clusterId: 'cluster_002',
    mentions: [
      { id: 'comp_gamma', label: 'Gamma 对照', kind: 'companion' },
      {
        id: 'item_013',
        label: '架构备忘 A：单上下文窗全量注入的延迟实测',
        kind: 'raw',
        itemKind: 'document',
        clusterId: 'cluster_002',
      },
      {
        id: 'item_014',
        label: '架构备忘 B：完全无检索的纯长上下文主张（存在冲突）',
        kind: 'raw',
        itemKind: 'document',
        clusterId: 'cluster_002',
      },
    ],
  },
];

const EXPLORE_CASE_PRESETS: StartCasePreset[] = [
  {
    id: 'explore_cognition',
    title: '梳理分布式认知与状态锁上的个人模型演化',
    prompt:
      '梳理我在「分布式认知与状态锁」上的 Personal Model 演化并生成画像提案',
    clusterId: 'cluster_002',
    mentions: [
      {
        id: 'item_018',
        label: '用户对“可见过程”的信任度盲测结果',
        kind: 'raw',
        itemKind: 'document',
        clusterId: 'cluster_002',
      },
      {
        id: 'item_015',
        label: '提案驱动写回协议：为什么 Agent 不能静默修改事实库',
        kind: 'raw',
        itemKind: 'document',
        clusterId: 'cluster_002',
      },
    ],
  },
  {
    id: 'explore_verify',
    title: '用 @Gamma 检验“线下体感优先”推断是否成立',
    prompt:
      '用 @Gamma 检验个人画像中“线下体感优先”的推断是否受区域样本局限',
    clusterId: 'cluster_001',
    mentions: [
      { id: 'comp_gamma', label: 'Gamma 对照', kind: 'companion' },
      {
        id: 'item_007',
        label: '渠道试销复盘：杭州两家买手店首月转化数据',
        kind: 'raw',
        itemKind: 'document',
        clusterId: 'cluster_001',
      },
      {
        id: 'item_009',
        label: 'App 睡眠报告改版：砍掉 14 项无意义评分',
        kind: 'raw',
        itemKind: 'document',
        clusterId: 'cluster_001',
      },
    ],
  },
];

const HANDOFF_CASE_PRESETS: StartCasePreset[] = [
  {
    id: 'handoff_passport',
    title: '打包「智能床垫」核心取舍生成外部交接简报',
    prompt:
      '打包「智能床垫」核心取舍、BOM 边界与待补齐阻塞，生成外部 Agent 交接简报',
    clusterId: 'cluster_001',
    mentions: [
      { id: 'cluster_001', label: '「智能床垫」产品线', kind: 'cluster' },
      {
        id: 'item_001',
        label: '访谈记录 · 第三轮：华东中高端用户复访',
        kind: 'raw',
        itemKind: 'document',
        clusterId: 'cluster_001',
      },
      {
        id: 'item_007',
        label: '渠道试销复盘：杭州两家买手店首月转化数据',
        kind: 'raw',
        itemKind: 'document',
        clusterId: 'cluster_001',
      },
    ],
  },
  {
    id: 'handoff_novbee',
    title: '继续「Novbee」梳理并设为高管简报主页风格',
    prompt:
      '继续「Novbee 项目」梳理，将主页信息编排设为高管简报视觉',
    clusterId: 'cluster_004',
    mentions: [
      { id: 'cluster_004', label: '「Novbee 项目」', kind: 'cluster' },
      {
        id: 'item_020',
        label: 'Novbee 首屏信息密度对比：三栏 vs 双栏实测',
        kind: 'raw',
        itemKind: 'conversation',
        clusterId: 'cluster_004',
      },
      {
        id: 'item_021',
        label: 'Novbee 外部协作者权限边界确认',
        kind: 'raw',
        itemKind: 'document',
        clusterId: 'cluster_004',
      },
    ],
  },
];

const MODEL_DISPLAY_MAP: Record<string, string> = {
  'gemini-4-carbon': 'Gemini 4 Carbon',
  'gemini-4-neon': 'Gemini 4 Neon',
  'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
  'gemini-3.8-flash': 'Gemini 3.8 Flash',
  'gpt-6.2-astra': 'GPT-6.2 Astra',
  'gpt-6.2-sol': 'GPT-6.2 Sol',
  'gpt-6.1-terra': 'GPT-6.1 Terra',
  'gpt-6-luna': 'GPT-6 Luna',
  'claude-opus-5-5': 'Claude Opus 5.5',
  'claude-sonnet-5-5': 'Claude Sonnet 5.5',
  'claude-fable-5-2': 'Claude Fable 5.2',
  'claude-haiku-5-5': 'Claude Haiku 5.5',
  'deepseek-v4-pro': 'DeepSeek V4 Pro',
  'deepseek-v4.1-flash': 'DeepSeek V4.1 Flash',
  'deepseek-flash': 'DeepSeek Flash',
  'qwen3.8-max': 'Qwen 3.8 Max',
  'qwen3.7-plus': 'Qwen 3.7 Plus',
  'qwen3.8-flash': 'Qwen 3.8 Flash',
  'kimi-k3.1-pro': 'Kimi K3.1 Pro',
  'kimi-k3.1-pro-highspeed': 'Kimi K3.1 Highspeed',
  'kimi-k3': 'Kimi K3',
  'mistral-large-4': 'Mistral Large 4',
  'mistral-small-4': 'Mistral Small 4',
  'ministral-3': 'Ministral 3',
  'grok-4.7': 'Grok 4.7',
  'grok-4.6': 'Grok 4.6',
  'grok-4.3': 'Grok 4.3',
  'gsc-local-rules-v1': 'GSC 本地规则引擎',
};

function formatModelLabel(modelName: string): string {
  if (MODEL_DISPLAY_MAP[modelName]) return MODEL_DISPLAY_MAP[modelName];
  return modelName;
}

export const StartPage: React.FC = () => {
  const store = useGscStore();
  const isDark = store.settings.theme === 'dark';

  const activeUser =
    store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];
  const displayName =
    activeUser?.name === 'Ceaser'
      ? 'CeaserZhao'
      : activeUser?.name ?? 'CeaserZhao';

  const [scopeMode, setScopeMode] = useState<'team' | 'personal'>('team');
  const [selectedClusterId, setSelectedClusterId] = useState<string | undefined>(
    undefined
  );
  const [clusterMenuOpen, setClusterMenuOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [browsingProviderId, setBrowsingProviderId] = useState<ModelProviderId>(
    store.settings.providerId
  );

  const [input, setInput] = useState('');
  const [mentions, setMentions] = useState<ChatMentionRef[]>([]);
  const [activeCard, setActiveCard] = useState<'execute' | 'explore' | 'handoff' | null>(
    null
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const clusterMenuRef = useRef<HTMLDivElement>(null);
  const modelMenuRef = useRef<HTMLDivElement>(null);

  const currentEffort = store.settings.reasoningEffort ?? 'xhigh';

  useEffect(() => {
    setBrowsingProviderId(store.settings.providerId);
  }, [store.settings.providerId]);

  useEffect(() => {
    if (!clusterMenuOpen && !modelMenuOpen && !activeCard) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        clusterMenuOpen &&
        clusterMenuRef.current &&
        !clusterMenuRef.current.contains(target)
      ) {
        setClusterMenuOpen(false);
      }
      if (
        modelMenuOpen &&
        modelMenuRef.current &&
        !modelMenuRef.current.contains(target)
      ) {
        setModelMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setClusterMenuOpen(false);
        setModelMenuOpen(false);
        setActiveCard(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [clusterMenuOpen, modelMenuOpen, activeCard]);

  const selectedCluster = selectedClusterId
    ? store.clusters.find((c) => c.id === selectedClusterId)
    : undefined;

  const browsingProvider = useMemo(
    () =>
      PROVIDER_CATALOG.find((p) => p.id === browsingProviderId) ??
      PROVIDER_CATALOG[0],
    [browsingProviderId]
  );

  const canSubmit = Boolean(input.trim() || mentions.length > 0);

  const handleSubmit = () => {
    const q = input.trim();
    if (!q && mentions.length === 0) return;
    const chatId = gscActions.startChatFromPrompt(
      q,
      selectedClusterId,
      mentions
    );
    setInput('');
    setMentions([]);
    navigate(`/chat/${chatId}`);
  };

  const launchCaseDemo = (preset: StartCasePreset) => {
    const chatId = gscActions.startChatFromPrompt(
      preset.prompt,
      preset.clusterId,
      preset.mentions
    );
    navigate(`/chat/${chatId}`);
  };

  const activePresetGroup = useMemo(() => {
    if (activeCard === 'execute') {
      return {
        label: '执行',
        subtitle: '选择一个场景模板，立即展开编排与决策对话',
        presets: EXECUTE_CASE_PRESETS,
      };
    }
    if (activeCard === 'explore') {
      return {
        label: '探索',
        subtitle: '围绕你的 Personal Model 轨迹发起演化检索与校验',
        presets: EXPLORE_CASE_PRESETS,
      };
    }
    if (activeCard === 'handoff') {
      return {
        label: '交接',
        subtitle: '打包项目取舍或延续既有上下文编排',
        presets: HANDOFF_CASE_PRESETS,
      };
    }
    return null;
  }, [activeCard]);

  const fillPresetToComposer = (preset: StartCasePreset) => {
    setInput(preset.prompt);
    setMentions(preset.mentions);
    if (preset.clusterId) {
      setSelectedClusterId(preset.clusterId);
    }
    setActiveCard(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  return (
    <div className="gsc-page-enter relative flex min-h-full w-full flex-col items-center justify-center px-5 sm:px-8 py-8 lg:py-10">
      <div className="w-full max-w-[820px] flex flex-col gap-6">
        {/* 1. Greeting Header */}
        <header className="space-y-1.5 px-0.5">
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-[var(--gsc-ink-primary)] leading-tight">
            早上好, {displayName}
          </h1>
          <p className="text-[14px] sm:text-[15px] font-bold text-[var(--gsc-ink-primary)]/90 leading-relaxed">
            这里是GSC，我们致力于成为人类和Agent共同的思考基础设施
          </p>
        </header>

        {/* 2. 3-Card Bento Grid (执行 / 探索 / 交接) */}
        <section
          aria-label="核心场景入口"
          className="grid grid-cols-1 md:grid-cols-12 gap-4"
        >
          {/* Left Tall Card: 执行 */}
          <button
            type="button"
            onClick={() =>
              setActiveCard((prev) => (prev === 'execute' ? null : 'execute'))
            }
            aria-expanded={activeCard === 'execute'}
            className={`group relative md:col-span-6 md:row-span-2 flex flex-col justify-between rounded-[20px] border p-5 sm:p-6 text-left shadow-[var(--shadow-card)] transition-all duration-200 cursor-pointer min-h-[340px] ${
              activeCard === 'execute'
                ? 'border-[var(--cf-orange)]/70 bg-[var(--gsc-surface-elevated)] ring-1 ring-[var(--cf-orange)]/25'
                : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)] hover:-translate-y-0.5'
            }`}
          >
            <div>
              <h2 className="text-[22px] font-bold tracking-tight text-[var(--gsc-ink-primary)]">
                执行
              </h2>
              <p className="mt-1.5 text-[13px] font-medium leading-[1.6] text-[var(--gsc-ink-secondary)] max-w-[260px]">
                创建新Cluster，或是更改规则？休息一会，然后我们开始头脑风暴吧！
              </p>
            </div>

            <div className="my-2 flex items-center justify-center flex-1">
              <MicroscopeIllustration
                isDark={isDark}
                className="w-full max-w-[204px] h-auto transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
          </button>

          {/* Right Top Card: 探索 */}
          <button
            type="button"
            onClick={() =>
              setActiveCard((prev) => (prev === 'explore' ? null : 'explore'))
            }
            aria-expanded={activeCard === 'explore'}
            className={`group relative md:col-span-6 flex items-center justify-between gap-3 rounded-[20px] border p-5 sm:p-6 text-left shadow-[var(--shadow-card)] transition-all duration-200 cursor-pointer min-h-[162px] ${
              activeCard === 'explore'
                ? 'border-[var(--cf-orange)]/70 bg-[var(--gsc-surface-elevated)] ring-1 ring-[var(--cf-orange)]/25'
                : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)] hover:-translate-y-0.5'
            }`}
          >
            <div className="space-y-1.5 min-w-0 flex-1 self-start">
              <h2 className="text-[22px] font-bold tracking-tight text-[var(--gsc-ink-primary)]">
                探索
              </h2>
              <p className="text-[13px] font-medium leading-[1.6] text-[var(--gsc-ink-secondary)]">
                探索你的画像，思维方式，和更多:3
              </p>
            </div>

            <div className="shrink-0 -mr-1">
              <CompassIllustration
                isDark={isDark}
                className="w-[116px] sm:w-[132px] h-auto transition-transform duration-300 group-hover:scale-[1.04]"
              />
            </div>
          </button>

          {/* Right Bottom Card: 交接 */}
          <button
            type="button"
            onClick={() =>
              setActiveCard((prev) => (prev === 'handoff' ? null : 'handoff'))
            }
            aria-expanded={activeCard === 'handoff'}
            className={`group relative md:col-span-6 flex items-center justify-between gap-3 rounded-[20px] border p-5 sm:p-6 text-left shadow-[var(--shadow-card)] transition-all duration-200 cursor-pointer min-h-[162px] ${
              activeCard === 'handoff'
                ? 'border-[var(--cf-orange)]/70 bg-[var(--gsc-surface-elevated)] ring-1 ring-[var(--cf-orange)]/25'
                : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)] hover:-translate-y-0.5'
            }`}
          >
            <div className="space-y-1.5 min-w-0 flex-1 self-start">
              <h2 className="text-[22px] font-bold tracking-tight text-[var(--gsc-ink-primary)]">
                交接
              </h2>
              <p className="text-[13px] font-medium leading-[1.6] text-[var(--gsc-ink-secondary)]">
                继续您的工作，并优化GSC的内容编排
              </p>
            </div>

            <div className="shrink-0 -mr-1">
              <HandoffTrayIllustration
                isDark={isDark}
                className="w-[116px] sm:w-[132px] h-auto transition-transform duration-300 group-hover:scale-[1.04]"
              />
            </div>
          </button>
        </section>

        {/* Contextual Case Templates Drawer (shown only after clicking a card) */}
        {activePresetGroup && (
          <section
            aria-label={`${activePresetGroup.label}模板列表`}
            className="gsc-row-drop-in rounded-[18px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-4 sm:p-5 shadow-[var(--shadow-card)] space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-bold text-[var(--gsc-ink-primary)]">
                  {activePresetGroup.label} · 案例提示词模板
                </h3>
                <p className="text-[12px] text-[var(--gsc-ink-secondary)] mt-0.5">
                  {activePresetGroup.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveCard(null)}
                className="rounded-[8px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer shrink-0"
                aria-label="收起模板"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {activePresetGroup.presets.map((preset) => (
                <div
                  key={preset.id}
                  className="group/item flex items-center justify-between gap-3 rounded-[12px] border border-[var(--gsc-border)]/80 bg-[var(--gsc-surface-muted)]/40 hover:bg-[var(--gsc-surface-muted)] hover:border-[var(--gsc-border-strong)] px-3.5 py-2.5 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => launchCaseDemo(preset)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="text-[13px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                      {preset.title}
                    </div>
                    <div className="text-[11.5px] text-[var(--gsc-ink-muted)] truncate mt-0.5">
                      {preset.prompt}
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => fillPresetToComposer(preset)}
                      className="rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      填入
                    </button>
                    <button
                      type="button"
                      onClick={() => launchCaseDemo(preset)}
                      className="inline-flex items-center gap-1 rounded-[7px] bg-[var(--gsc-ink-primary)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-canvas)] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                    >
                      <span>开始对话</span>
                      <ArrowUpRight className="h-3 w-3" strokeWidth={2.2} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. Two-Tier Matte Composer Dock */}
        <section
          aria-label="伴灵上下文指令台"
          className="mt-1 rounded-[20px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 p-2 shadow-[var(--shadow-card)]"
        >
          {/* Top Scope & Cluster Selector Strip */}
          <div className="flex items-center gap-4 px-3 pt-1 pb-2 text-[12px] font-bold text-[var(--gsc-ink-secondary)]">
            <button
              type="button"
              onClick={() =>
                setScopeMode((prev) => (prev === 'team' ? 'personal' : 'team'))
              }
              className="inline-flex items-center gap-1.5 rounded-[7px] px-1.5 py-0.5 hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
              title="切换协作可见范围（团队 / 个人）"
            >
              {scopeMode === 'team' ? (
                <Cloud
                  className="h-3.5 w-3.5 text-[var(--gsc-ink-secondary)]"
                  strokeWidth={2.2}
                />
              ) : (
                <User
                  className="h-3.5 w-3.5 text-[var(--cf-orange)]"
                  strokeWidth={2.2}
                />
              )}
              <span>{scopeMode === 'team' ? '团队' : '个人'}</span>
            </button>

            <div className="relative" ref={clusterMenuRef}>
              <button
                type="button"
                onClick={() => setClusterMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-[7px] px-1.5 py-0.5 cursor-pointer transition-colors ${
                  selectedCluster
                    ? 'text-[var(--gsc-ink-primary)]'
                    : 'hover:text-[var(--gsc-ink-primary)]'
                }`}
                aria-expanded={clusterMenuOpen}
                title="指定上下文 Cluster"
              >
                {selectedCluster ? (
                  <ClusterSymbol symbol={selectedCluster.symbol} size={13} />
                ) : (
                  <Archive
                    className="h-3.5 w-3.5 text-[var(--gsc-ink-secondary)]"
                    strokeWidth={2.2}
                  />
                )}
                <span className="truncate max-w-[180px]">
                  {selectedCluster ? selectedCluster.name : '选择 Cluster'}
                </span>
              </button>

              {clusterMenuOpen && (
                <div
                  className="cf-card absolute left-0 bottom-full mb-2 z-50 w-[240px] py-1.5"
                  style={{ boxShadow: 'var(--shadow-overlay)' }}
                >
                  <div className="px-3 py-1 text-[11px] font-bold text-[var(--gsc-ink-muted)]">
                    限定当前思考范围
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClusterId(undefined);
                      setClusterMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[12.5px] cursor-pointer hover:bg-[var(--gsc-surface-muted)] ${
                      !selectedClusterId
                        ? 'font-bold text-[var(--gsc-ink-primary)]'
                        : 'text-[var(--gsc-ink-secondary)]'
                    }`}
                  >
                    <span>全部全局上下文</span>
                    {!selectedClusterId && (
                      <Check
                        className="h-3.5 w-3.5 text-[var(--cf-orange)]"
                        strokeWidth={2.2}
                      />
                    )}
                  </button>
                  <div className="max-h-52 overflow-y-auto">
                    {store.clusters.map((c) => {
                      const active = c.id === selectedClusterId;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedClusterId(c.id);
                            setClusterMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[12.5px] cursor-pointer hover:bg-[var(--gsc-surface-muted)] ${
                            active
                              ? 'font-bold text-[var(--gsc-ink-primary)] bg-[var(--gsc-surface-muted)]/60'
                              : 'text-[var(--gsc-ink-secondary)]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <ClusterSymbol symbol={c.symbol} size={14} />
                            <span className="truncate">{c.name}</span>
                          </span>
                          {active && (
                            <Check
                              className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0"
                              strokeWidth={2.2}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Inner Recessed Composer Input Well */}
          <MentionInputBar
            value={input}
            onChange={setInput}
            mentions={mentions}
            onMentionsChange={setMentions}
            onSubmit={handleSubmit}
            preferredClusterId={selectedClusterId}
            inputRef={inputRef}
            variant="dock"
            formClassName="rounded-[15px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)]/75 px-4 pt-3.5 pb-2.5 space-y-3 focus-within:border-[var(--gsc-border-strong)] transition-colors"
            inputClassName="h-9 text-[13.5px]"
            ariaLabel="GSC 上下文指令输入框"
            placeholder="按@调出子菜单，可调用GSC里的任何素材"
            dockFooterLeftSlot={
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => gscActions.openAddMaterialModal(selectedClusterId)}
                  className="flex h-7 w-7 items-center justify-center rounded-[8px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
                  title="导入材料到 GSC"
                  aria-label="导入材料"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.2} />
                </button>

                {/* Model & Reasoning Effort Selector */}
                <div className="relative" ref={modelMenuRef}>
                  <button
                    type="button"
                    onClick={() => setModelMenuOpen((v) => !v)}
                    aria-expanded={modelMenuOpen}
                    aria-haspopup="dialog"
                    className={`inline-flex items-center gap-1.5 rounded-[8px] px-2 py-1 text-[12px] font-semibold cursor-pointer transition-colors ${
                      modelMenuOpen
                        ? 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-primary)]'
                        : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)]'
                    }`}
                    title="切换推理模型与思考深度"
                  >
                    <ProviderLogo
                      id={store.settings.providerId}
                      size={15}
                      className="rounded-[4px]"
                    />
                    <span className="truncate max-w-[160px] text-[var(--gsc-ink-primary)]/90">
                      {formatModelLabel(store.settings.modelName)}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                      {currentEffort}
                    </span>
                    <ChevronDown
                      className={`h-3 w-3 text-[var(--gsc-ink-muted)] transition-transform duration-150 ${
                        modelMenuOpen ? 'rotate-180' : ''
                      }`}
                      strokeWidth={2}
                    />
                  </button>

                  {modelMenuOpen && (
                    <div
                      role="dialog"
                      aria-label="选择推理模型与思考深度"
                      className="cf-card absolute left-0 bottom-full mb-2.5 z-50 w-[min(440px,calc(100vw-48px))] overflow-hidden"
                      style={{ boxShadow: 'var(--shadow-overlay)' }}
                    >
                      {/* Reasoning Effort Row */}
                      <div className="flex items-center justify-between gap-2 border-b border-[var(--gsc-border)] px-3 py-2.5 bg-[var(--gsc-surface-muted)]/40">
                        <span className="text-[11.5px] font-semibold text-[var(--gsc-ink-secondary)] whitespace-nowrap">
                          推理深度
                        </span>
                        <div className="flex items-center gap-1 rounded-[8px] bg-[var(--gsc-canvas)]/80 p-0.5 border border-[var(--gsc-border)]">
                          {EFFORT_LEVELS.map((lv) => {
                            const active = currentEffort === lv.id;
                            return (
                              <button
                                key={lv.id}
                                type="button"
                                onClick={() =>
                                  gscActions.updateSettings({
                                    reasoningEffort: lv.id,
                                  })
                                }
                                className={`inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[11px] cursor-pointer transition-colors whitespace-nowrap ${
                                  active
                                    ? 'bg-[var(--gsc-surface)] font-semibold text-[var(--gsc-ink-primary)] shadow-[var(--shadow-card)]'
                                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                                }`}
                                title={lv.hint}
                              >
                                <span className="font-mono-tabular">{lv.label}</span>
                                <span className="hidden sm:inline text-[10.5px] opacity-80">
                                  · {lv.hint}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Two-Column Provider + Model Picker */}
                      <div className="grid grid-cols-12 h-[252px]">
                        {/* Left: Providers */}
                        <div className="col-span-5 border-r border-[var(--gsc-border)] overflow-y-auto p-1.5 space-y-0.5">
                          {PROVIDER_CATALOG.map((p) => {
                            const isBrowsing = p.id === browsingProvider.id;
                            const isActiveProvider =
                              p.id === store.settings.providerId;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => setBrowsingProviderId(p.id)}
                                className={`flex w-full items-center justify-between gap-1.5 rounded-[8px] px-2 py-1.5 text-left text-[12px] cursor-pointer transition-colors ${
                                  isBrowsing
                                    ? 'bg-[var(--gsc-surface-muted)] font-semibold text-[var(--gsc-ink-primary)]'
                                    : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/60 hover:text-[var(--gsc-ink-primary)]'
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <ProviderLogo id={p.id} size={15} />
                                  <span className="truncate">{p.label}</span>
                                </span>
                                {isActiveProvider && (
                                  <span className="text-[10px] font-medium text-[var(--cf-orange)] shrink-0">
                                    当前
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {/* Right: Models for Browsed Provider */}
                        <div className="col-span-7 flex flex-col justify-between overflow-y-auto p-2">
                          <div className="space-y-1">
                            <div className="px-2 py-1 text-[11px] font-medium text-[var(--gsc-ink-muted)] truncate">
                              {browsingProvider.tag}
                            </div>
                            {browsingProvider.models.map((m) => {
                              const selected =
                                store.settings.providerId === browsingProvider.id &&
                                store.settings.modelName === m;
                              return (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => {
                                    gscActions.selectStartModel({
                                      providerId: browsingProvider.id,
                                      provider: browsingProvider.label,
                                      modelName: m,
                                      baseUrl: browsingProvider.defaultUrl,
                                    });
                                    setModelMenuOpen(false);
                                  }}
                                  className={`flex w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-left text-[12px] cursor-pointer transition-colors ${
                                    selected
                                      ? 'bg-[var(--gsc-surface-muted)] font-semibold text-[var(--gsc-ink-primary)]'
                                      : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/60 hover:text-[var(--gsc-ink-primary)]'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <div className="truncate">
                                      {formatModelLabel(m)}
                                    </div>
                                    <div className="truncate font-mono-tabular text-[10.5px] text-[var(--gsc-ink-muted)]">
                                      {m}
                                    </div>
                                  </div>
                                  {selected && (
                                    <Check
                                      className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0"
                                      strokeWidth={2.2}
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Popover Footer */}
                      <div className="flex items-center justify-between gap-2 border-t border-[var(--gsc-border)] px-3 py-2 text-[11px] text-[var(--gsc-ink-muted)] bg-[var(--gsc-surface-muted)]/30">
                        <span className="truncate">
                          {store.settings.providerId === 'local_demo' ||
                          store.settings.providerId === 'ollama'
                            ? '本地直连引擎'
                            : store.settings.keyConfigured
                            ? `已配置 ${store.settings.provider} 密钥`
                            : '需配置 API 密钥'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setModelMenuOpen(false);
                            navigate('/settings/model');
                          }}
                          className="inline-flex items-center gap-1 font-semibold text-[var(--gsc-ink-primary)] hover:text-[var(--cf-orange)] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                        >
                          <SlidersHorizontal className="h-3 w-3" strokeWidth={2} />
                          <span>更多模型与密钥设置</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            }
            submitSlot={
              <button
                type="submit"
                disabled={!canSubmit}
                aria-label="发送指令"
                className={`cf-keycap inline-flex h-8 w-8 items-center justify-center rounded-full transition-all duration-150 cursor-pointer disabled:cursor-not-allowed ${
                  canSubmit
                    ? 'bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] hover:opacity-90 shadow-[var(--shadow-btn-secondary)]'
                    : 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-muted)] opacity-75'
                }`}
              >
                <ArrowUp className="h-4 w-4" strokeWidth={2.3} />
              </button>
            }
          />
        </section>
      </div>
    </div>
  );
};
