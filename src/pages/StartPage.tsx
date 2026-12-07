import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowUp,
  ArrowUpRight,
  AtSign,
  Check,
  Clock,
  Cloud,
  Crown,
  FolderPlus,
  Gauge,
  Hash,
  Inbox,
  LayoutTemplate,
  ListChecks,
  PackageCheck,
  Palette,
  Plug,
  Plus,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  User,
  X,
  Zap,
} from 'lucide-react';
import {
  CompassIllustration,
  HandoffTrayIllustration,
  MicroscopeIllustration,
} from '../components/brand/StartIllustrations';
import {
  type ActiveHashMode,
  type HashCommandItem,
  MentionInputBar,
} from '../components/chat/MentionInputBar';
import { InlineTierSwitcher } from '../components/model/InlineTierSwitcher';
import { StartRecentDrawer } from '../components/start/StartRecentDrawer';
import { ActionButton, emitTactileToast } from '../components/ui/Primitives';
import { ClusterSymbol } from '../components/ui/TypeIcon';
import { getModelTierMeta } from '../data/plans';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type {
  ChatMentionRef,
  ClusterTemplateId,
  ModelTierId,
} from '../types/gsc';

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

export interface StartPageProps {
  initialRecentOpen?: boolean;
}

export const StartPage: React.FC<StartPageProps> = ({
  initialRecentOpen = false,
}) => {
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
  const [recentOpen, setRecentOpen] = useState(initialRecentOpen);

  useEffect(() => {
    if (initialRecentOpen) setRecentOpen(true);
  }, [initialRecentOpen]);

  const [input, setInput] = useState('');
  const [mentions, setMentions] = useState<ChatMentionRef[]>([]);
  const [activeHashMode, setActiveHashMode] = useState<ActiveHashMode | null>(
    null
  );
  const [activeCard, setActiveCard] = useState<'execute' | 'explore' | 'handoff' | null>(
    null
  );

  // Quick Create Cluster modal (triggered by #新建Cluster)
  const [createClusterOpen, setCreateClusterOpen] = useState(false);
  const [newClusterName, setNewClusterName] = useState('');
  const [newClusterDef, setNewClusterDef] = useState('');
  const [newClusterTpl, setNewClusterTpl] =
    useState<ClusterTemplateId>('research');

  const inputRef = useRef<HTMLInputElement>(null);
  const clusterMenuRef = useRef<HTMLDivElement>(null);

  const currentEffort = store.settings.reasoningEffort ?? 'high';
  const activeTier: ModelTierId = store.settings.modelTier ?? 'heavy';
  const activeTierMeta = getModelTierMeta(activeTier);
  const pendingProposalCount = useMemo(
    () => store.proposals.filter((p) => p.status === 'pending').length,
    [store.proposals]
  );

  useEffect(() => {
    if (!clusterMenuOpen && !activeCard && !createClusterOpen) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        clusterMenuOpen &&
        clusterMenuRef.current &&
        !clusterMenuRef.current.contains(target)
      ) {
        setClusterMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setClusterMenuOpen(false);
        setActiveCard(null);
        setCreateClusterOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [clusterMenuOpen, activeCard, createClusterOpen]);

  const selectedCluster = selectedClusterId
    ? store.clusters.find((c) => c.id === selectedClusterId)
    : undefined;

  const startHashCommands = useMemo<HashCommandItem[]>(
    () => [
      {
        id: 'cmd_conflict',
        command: 'conflict',
        label: '对比冲突',
        description: '唤起 @Gamma 对照检索材料间的互斥论据与过早收敛风险',
        category: 'workflow',
        icon: <ShieldAlert className="h-3.5 w-3.5" strokeWidth={2} />,
        kindLabel: '对话模式',
        keywords: 'gamma 冲突 矛盾 对照 质询',
      },
      {
        id: 'cmd_portrait',
        command: 'portrait',
        label: '个人画像',
        description: '梳理当前上下文的 Personal Model 演化并提交候选节点提案',
        category: 'workflow',
        icon: <Sparkles className="h-3.5 w-3.5" strokeWidth={2} />,
        kindLabel: '对话模式',
        keywords: 'personal model 画像 偏好 认知',
      },
      {
        id: 'cmd_handoff',
        command: 'handoff',
        label: '生成交接',
        description: '打包项目取舍、指标边界与阻塞项为 Context Passport 交接包',
        category: 'workflow',
        icon: <PackageCheck className="h-3.5 w-3.5" strokeWidth={2} />,
        kindLabel: '对话模式',
        keywords: 'handoff passport 交接 简报 打包',
      },
      {
        id: 'cmd_rules',
        command: 'rules',
        label: '防幻觉红线',
        description: '制定未裁决提案隔离与强制引用出处规则，生成协作红线提案',
        category: 'workflow',
        icon: <ListChecks className="h-3.5 w-3.5" strokeWidth={2} />,
        kindLabel: '对话模式',
        keywords: '规则 红线 协议 约束',
      },
      {
        id: 'cmd_style',
        command: 'style',
        label: '主页编排',
        description: '用自然语言将目标 Cluster 主页编排为高管简报、蓝图或研报风格',
        category: 'workflow',
        icon: <Palette className="h-3.5 w-3.5" strokeWidth={2} />,
        kindLabel: '对话模式',
        keywords: '风格 排版 视觉 换肤',
      },
      {
        id: 'cmd_import',
        command: 'import',
        label: '导入资料',
        description: '立即打开双轨材料分流弹窗（支持文档、截图与文本粘贴）',
        category: 'workspace',
        icon: <Inbox className="h-3.5 w-3.5" strokeWidth={2} />,
        kindLabel: '立即打开',
        keywords: '添加 上传 资料 导入',
      },
      {
        id: 'cmd_automation',
        command: 'automation',
        label: '新建自动化',
        description: '前往自动化页面并直接打开 3 步常驻代理创建向导',
        category: 'workspace',
        icon: <Zap className="h-3.5 w-3.5" strokeWidth={2} />,
        kindLabel: '前往创建',
        keywords: '定时 巡检 自动化 workflow',
      },
      {
        id: 'cmd_new_cluster',
        command: 'new-cluster',
        label: '新建 Cluster',
        description: '在当前页快速新建协作 Cluster 并带入能力问题骨架',
        category: 'workspace',
        icon: <FolderPlus className="h-3.5 w-3.5" strokeWidth={2} />,
        kindLabel: '立即打开',
        keywords: 'cluster 项目 创建 工作区',
      },
      {
        id: 'cmd_recent',
        command: 'recent',
        label: '最近记录',
        description: '从右侧滑出最近触碰的 Cluster、材料与结构化对象抽屉',
        category: 'workspace',
        icon: <Clock className="h-3.5 w-3.5" strokeWidth={2} />,
        kindLabel: '侧滑面板',
        keywords: 'recent 最近 历史',
      },
      {
        id: 'cmd_proposals',
        command: 'proposals',
        label: '待裁决提案',
        description: `查看总览队列（当前共有 ${pendingProposalCount} 条待人工裁决提案）`,
        category: 'workspace',
        icon: <LayoutTemplate className="h-3.5 w-3.5" strokeWidth={2} />,
        kindLabel: `${pendingProposalCount} 待裁决`,
        keywords: 'proposal 提案 审批 总览',
      },
      {
        id: 'cmd_sync',
        command: 'sync',
        label: '扩展与接口',
        description: '前往 Sync 管理浏览器扩展、MCP 服务、CLI 与 REST API',
        category: 'workspace',
        icon: <Plug className="h-3.5 w-3.5" strokeWidth={2} />,
        kindLabel: '前往页面',
        keywords: 'sync mcp cli 扩展 接口',
      },
      {
        id: 'cmd_effort',
        command: 'effort',
        label: '切换推理深度',
        description: `当前为 ${currentEffort}，点击在 xhigh / high / balanced 间切换`,
        category: 'mode',
        icon: <Gauge className="h-3.5 w-3.5" strokeWidth={2} />,
        kindLabel: currentEffort,
        keywords: 'reasoning effort 深度 xhigh balanced',
      },
      {
        id: 'cmd_scope',
        command: 'scope',
        label: '切换团队 / 个人视野',
        description: `当前为「${scopeMode === 'team' ? '团队' : '个人'}」，点击快速切换上下文范围`,
        category: 'mode',
        icon: <Cloud className="h-3.5 w-3.5" strokeWidth={2} />,
        kindLabel: scopeMode === 'team' ? '团队' : '个人',
        keywords: 'scope 团队 个人 视野',
      },
      {
        id: 'cmd_model',
        command: 'tier',
        label: '切换 DeepSeek 挡位',
        description: `当前为 ${activeTierMeta.label}（${activeTierMeta.engineLabel}），点击在 Fast / Heavy / MAX 间切换`,
        category: 'mode',
        icon: <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={2} />,
        kindLabel: activeTierMeta.label,
        keywords: 'model 模型 fast heavy max deepseek 挡位',
      },
      {
        id: 'cmd_billing',
        command: 'upgrade',
        label: '套餐额度与订阅升级',
        description: '查看 Fast / Heavy / MAX 配额并通过 PayPal / 微信 / 支付宝升级 Plus',
        category: 'workspace',
        icon: <Crown className="h-3.5 w-3.5" strokeWidth={2} />,
        kindLabel: store.subscription.plan.toUpperCase(),
        keywords: 'plus pro billing 支付 订阅 套餐 额度',
      },
    ],
    [pendingProposalCount, currentEffort, scopeMode, activeTierMeta, store.subscription.plan]
  );

  const handleSelectHashCommand = (cmd: HashCommandItem) => {
    switch (cmd.id) {
      case 'cmd_import':
        gscActions.openAddMaterialModal(selectedClusterId);
        return;
      case 'cmd_automation':
        navigate('/automations?new=1');
        return;
      case 'cmd_new_cluster':
        setCreateClusterOpen(true);
        return;
      case 'cmd_recent':
        setRecentOpen(true);
        return;
      case 'cmd_proposals':
        navigate('/overview');
        return;
      case 'cmd_sync':
        navigate('/sync');
        return;
      case 'cmd_billing':
        navigate('/billing');
        return;
      case 'cmd_effort': {
        const order: Array<'xhigh' | 'high' | 'balanced'> = [
          'xhigh',
          'high',
          'balanced',
        ];
        const next = order[(order.indexOf(currentEffort) + 1) % order.length];
        gscActions.updateSettings({ reasoningEffort: next });
        emitTactileToast(`推理深度已切换为 ${next}`, 'info');
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      case 'cmd_scope': {
        const next = scopeMode === 'team' ? 'personal' : 'team';
        setScopeMode(next);
        emitTactileToast(
          `上下文视野已切至「${next === 'team' ? '团队' : '个人'}」`,
          'info'
        );
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      case 'cmd_model': {
        const order: ModelTierId[] = ['fast', 'heavy', 'max'];
        const next = order[(order.indexOf(activeTier) + 1) % order.length];
        gscActions.selectModelTier(next);
        const meta = getModelTierMeta(next);
        emitTactileToast(`已切至 DeepSeek ${meta.label}（${meta.engineLabel}）`, 'info');
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      case 'cmd_conflict': {
        setActiveHashMode({
          id: cmd.id,
          command: cmd.command,
          label: cmd.label,
        });
        if (!mentions.some((m) => m.id === 'comp_gamma')) {
          setMentions((prev) => [
            ...prev,
            {
              id: 'comp_gamma',
              label: 'Gamma（跨视角对照质询）',
              kind: 'companion',
            },
          ]);
        }
        if (!input.trim()) {
          setInput(
            `使用 @Gamma 对照检查${
              selectedCluster ? `「${selectedCluster.name}」` : '当前上下文'
            }中是否存在互斥论据或过早收敛风险`
          );
        }
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      case 'cmd_portrait': {
        setScopeMode('personal');
        setActiveHashMode({
          id: cmd.id,
          command: cmd.command,
          label: cmd.label,
        });
        if (!input.trim()) {
          setInput(
            `梳理我在${
              selectedCluster ? `「${selectedCluster.name}」` : '近期项目'
            }上的 Personal Model 演化并生成画像提案`
          );
        }
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      case 'cmd_handoff': {
        setActiveHashMode({
          id: cmd.id,
          command: cmd.command,
          label: cmd.label,
        });
        if (!input.trim()) {
          setInput(
            `打包${
              selectedCluster ? `「${selectedCluster.name}」` : '当前项目'
            }核心取舍、BOM 边界与待补齐阻塞，生成外部 Agent 交接简报`
          );
        }
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      case 'cmd_rules': {
        setActiveHashMode({
          id: cmd.id,
          command: cmd.command,
          label: cmd.label,
        });
        if (!input.trim()) {
          setInput(
            `为${
              selectedCluster ? `「${selectedCluster.name}」` : '工作区'
            }制定两条防幻觉写回红线，约束未裁决提案不可被下游读取`
          );
        }
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      case 'cmd_style': {
        const targetCl = selectedCluster ?? store.clusters[0];
        if (targetCl && !selectedClusterId) {
          setSelectedClusterId(targetCl.id);
        }
        setActiveHashMode({
          id: cmd.id,
          command: cmd.command,
          label: cmd.label,
        });
        if (!input.trim()) {
          setInput(
            `将「${
              targetCl?.name ?? '当前 Cluster'
            }」主页信息编排设为高管简报视觉风格`
          );
        }
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      default:
        return;
    }
  };

  const canSubmit = Boolean(
    input.trim() || mentions.length > 0 || activeHashMode
  );

  const handleSubmit = () => {
    const rawText = input.trim();
    const modePromptPrefix = activeHashMode
      ? activeHashMode.id === 'cmd_conflict'
        ? '【对比冲突】'
        : activeHashMode.id === 'cmd_portrait'
        ? '【Personal Model 画像演化】'
        : activeHashMode.id === 'cmd_handoff'
        ? '【生成交接 Context Passport】'
        : activeHashMode.id === 'cmd_rules'
        ? '【制定防幻觉写回红线规则】'
        : activeHashMode.id === 'cmd_style'
        ? '【主页视觉排版】'
        : ''
      : '';
    const finalPrompt =
      rawText || modePromptPrefix
        ? `${modePromptPrefix && !rawText.includes(modePromptPrefix.slice(1, 3)) ? `${modePromptPrefix} ` : ''}${rawText}`.trim()
        : '';

    if (!finalPrompt && mentions.length === 0) return;
    const chatId = gscActions.startChatFromPrompt(
      finalPrompt,
      selectedClusterId,
      mentions
    );
    setInput('');
    setMentions([]);
    setActiveHashMode(null);
    navigate(`/chat/${chatId}`);
  };

  const handleQuickCreateCluster = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClusterName.trim()) return;
    const created = gscActions.createCluster(newClusterName, newClusterDef, {
      withTemplateQuestions: newClusterTpl !== 'blank',
      templateId: newClusterTpl,
    });
    setCreateClusterOpen(false);
    setNewClusterName('');
    setNewClusterDef('');
    emitTactileToast(`已创建 Cluster「${created.name}」`, 'success');
    navigate(`/clusters/${created.id}`);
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
    setActiveHashMode(null);
    if (preset.clusterId) {
      setSelectedClusterId(preset.clusterId);
    }
    setActiveCard(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  return (
    <div className="gsc-page-enter relative flex min-h-full w-full flex-col items-center justify-center px-5 sm:px-8 py-8 lg:py-10">
      {/* Top-Right Monochrome Gray SVG Trigger for Demoted Recent Side Panel */}
      <div className="absolute right-5 top-4 sm:right-7 sm:top-5 z-20 flex items-center">
        <button
          type="button"
          onClick={() => setRecentOpen(true)}
          aria-expanded={recentOpen}
          aria-label="最近记录"
          title="查看最近触碰的材料与 Cluster"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-secondary)] transition-colors cursor-pointer"
        >
          <Clock className="h-[18px] w-[18px]" strokeWidth={2} />
        </button>
      </div>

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
            placeholder="按 @ 调用任何素材与伴灵，按 # 或点击下方 # 触发各种功能"
            hashCommands={startHashCommands}
            onSelectHashCommand={handleSelectHashCommand}
            activeHashMode={activeHashMode}
            onClearHashMode={() => setActiveHashMode(null)}
            renderDockFooterLeft={({
              toggleAt,
              toggleHash,
              isAtOpen,
              isHashOpen,
            }) => (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => gscActions.openAddMaterialModal(selectedClusterId)}
                  className="flex h-7 w-7 items-center justify-center rounded-[8px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
                  title="导入材料到 GSC"
                  aria-label="导入材料"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.2} />
                </button>

                <button
                  type="button"
                  onClick={toggleAt}
                  aria-expanded={isAtOpen}
                  className={`inline-flex h-7 items-center gap-1 rounded-[8px] px-2 text-[12px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    isAtOpen
                      ? 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-tau)]'
                      : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                  title="引用 Cluster、材料、对象、提案或伴灵（@）"
                  aria-label="插入 @ 引用"
                >
                  <AtSign className="h-3.5 w-3.5" strokeWidth={2} />
                  <span className="hidden sm:inline">引用</span>
                </button>

                <button
                  type="button"
                  onClick={toggleHash}
                  aria-expanded={isHashOpen}
                  className={`inline-flex h-7 items-center gap-1 rounded-[8px] px-2 text-[12px] font-semibold cursor-pointer transition-colors whitespace-nowrap border ${
                    isHashOpen
                      ? 'border-[var(--cf-orange)]/45 bg-[var(--cf-orange-soft)] text-[var(--cf-orange)]'
                      : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                  title="点击或键入 # 触发各种 GSC 快捷功能与工作流"
                  aria-label="点击 # 触发功能菜单"
                >
                  <Hash className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={2.2} />
                  <span>功能</span>
                </button>

                {/* Direct 1-click Inline DeepSeek Model Tier Switcher (Fast / Heavy / MAX) */}
                <InlineTierSwitcher />
              </div>
            )}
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

      <StartRecentDrawer
        open={recentOpen}
        onClose={() => setRecentOpen(false)}
      />

      {/* Quick Create Cluster Modal (triggered by #新建Cluster) */}
      {createClusterOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setCreateClusterOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="新建 Cluster"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleQuickCreateCluster}
            className="w-full max-w-[460px] rounded-[18px] border border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)] dark:bg-[var(--gsc-canvas)] p-6 space-y-4 shadow-[var(--shadow-overlay)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--gsc-border-subtle)] pb-3">
              <div>
                <h2 className="text-[16px] font-bold text-[var(--gsc-ink-primary)]">
                  新建协作 Cluster
                </h2>
                <p className="text-[12px] text-[var(--gsc-ink-muted)] mt-0.5">
                  创建后自动建立问题骨架并进入独立上下文边界。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateClusterOpen(false)}
                className="rounded-[8px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                aria-label="关闭新建 Cluster 弹窗"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-[12.5px]">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--gsc-ink-secondary)]">
                  Cluster 名称 *
                </span>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newClusterName}
                  onChange={(e) => setNewClusterName(e.target.value)}
                  placeholder="例如：Q1 线下体验店选址研究"
                  className="h-9 w-full rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-3 text-[13px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[var(--gsc-ink-secondary)]">
                  一句核心定位
                </span>
                <input
                  type="text"
                  value={newClusterDef}
                  onChange={(e) => setNewClusterDef(e.target.value)}
                  placeholder="说明这个项目要回答什么问题或产出的决策…"
                  className="h-9 w-full rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-3 text-[13px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                />
              </label>

              <div className="space-y-1.5">
                <span className="block font-semibold text-[var(--gsc-ink-secondary)]">
                  骨架模板
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'research' as ClusterTemplateId, label: '产品调研' },
                    { id: 'takeover' as ClusterTemplateId, label: '接手既有工作' },
                    { id: 'handoff' as ClusterTemplateId, label: 'Agent 交接包' },
                    { id: 'contrast' as ClusterTemplateId, label: '分歧对照' },
                    { id: 'blank' as ClusterTemplateId, label: '空白' },
                  ].map((tpl) => {
                    const active = newClusterTpl === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setNewClusterTpl(tpl.id)}
                        className={`h-7 rounded-[7px] border px-2.5 text-[12px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)] text-[var(--gsc-ink-primary)]'
                            : 'border-[var(--gsc-border)] bg-[var(--gsc-canvas)] text-[var(--gsc-ink-secondary)]'
                        }`}
                      >
                        {tpl.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[var(--gsc-border-subtle)] pt-3">
              <ActionButton
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setCreateClusterOpen(false)}
              >
                取消
              </ActionButton>
              <ActionButton type="submit" size="sm" variant="cf-primary">
                创建并进入
              </ActionButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
