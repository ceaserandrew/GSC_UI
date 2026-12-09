import type { ModelTierId } from '../../types/gsc';

export type OnboardingStepId = 'role' | 'sources' | 'tier' | 'verdict';

export type PlatformId =
  | 'obsidian'
  | 'extension'
  | 'notion'
  | 'mcp'
  | 'github'
  | 'feishu'
  | 'x'
  | 'substack';

export type RoleArchetypeId =
  | 'researcher'
  | 'engineer'
  | 'product_lead'
  | 'creator';

export interface RoleArchetype {
  id: RoleArchetypeId;
  title: string;
  subtitle: string;
  workflowFocus: string;
  recommendedTier: ModelTierId;
  recommendedPlatforms: PlatformId[];
  defaultTags: string[];
  goalPlaceholder: string;
}

export interface SourcePlatform {
  id: PlatformId;
  name: string;
  subtitle: string;
  placeholder: string;
  defaultHandle: string;
}

export interface OnboardingGuardrails {
  proposalLock: boolean;
  gammaContrast: boolean;
  strictBoundary: boolean;
}

export interface OnboardingInference {
  id: string;
  title: string;
  text: string;
  source: string;
  axis: '信息' | '立场' | '方向';
}

export const ONBOARDING_STEPS: Array<{
  id: OnboardingStepId;
  code: string;
  label: string;
}> = [
  { id: 'role', code: '01', label: '身份场景' },
  { id: 'sources', code: '02', label: '来源快连' },
  { id: 'tier', code: '03', label: '挡位边界' },
  { id: 'verdict', code: '04', label: '初始裁决' },
];

export const ROLE_ARCHETYPES: RoleArchetype[] = [
  {
    id: 'researcher',
    title: '深度研究者',
    subtitle: '长周期资料溯源、跨文摘比较与假说迭代',
    workflowFocus: '一手原话优先 · 多视角冲突验证',
    recommendedTier: 'heavy',
    recommendedPlatforms: ['obsidian', 'extension', 'notion'],
    defaultTags: ['一手实证优先', '多视角冲突对照', '人机共治裁决'],
    goalPlaceholder: '例如：梳理智能硬件三轮用户访谈中的核心反驳证据',
  },
  {
    id: 'engineer',
    title: 'AI 架构工程师',
    subtitle: '代码设计决策、RFC 规范对齐与 MCP 工具链协同',
    workflowFocus: '协议读写边界 · 可回滚执行计划',
    recommendedTier: 'max',
    recommendedPlatforms: ['github', 'mcp', 'obsidian'],
    defaultTags: ['协议边界隔离', '人机共治裁决', '多视角冲突对照'],
    goalPlaceholder: '例如：为多 Agent 工作流设计提案写回校验规范',
  },
  {
    id: 'product_lead',
    title: '产品与决策负责人',
    subtitle: '周报纪要收敛、路线取舍留痕与跨团队交接',
    workflowFocus: '决策可追溯 · 上下文交接包输出',
    recommendedTier: 'heavy',
    recommendedPlatforms: ['notion', 'feishu', 'extension'],
    defaultTags: ['产品定义与硬件', '人机共治裁决', '一手实证优先'],
    goalPlaceholder: '例如：对齐 Q1 产品路线图中的 BOM 成本与渠道取舍',
  },
  {
    id: 'creator',
    title: '独立创作者与写作者',
    subtitle: '碎片灵感捕获、长期观点脉络沉淀与专栏撰写',
    workflowFocus: '无边框写作 · 个人模型持续演化',
    recommendedTier: 'fast',
    recommendedPlatforms: ['obsidian', 'x', 'substack'],
    defaultTags: ['个人知识归档', '一手实证优先', '多视角冲突对照'],
    goalPlaceholder: '例如：沉淀过去半年的公开思考脉络并整理专栏提纲',
  },
];

export const SOURCE_PLATFORMS: SourcePlatform[] = [
  {
    id: 'obsidian',
    name: 'Obsidian Vault',
    subtitle: '本地双链笔记库直连',
    placeholder: '~/Documents/ObsidianVault',
    defaultHandle: '~/Documents/ObsidianVault/GSC',
  },
  {
    id: 'extension',
    name: 'Chrome 浏览器扩展',
    subtitle: '网页划词与标签页秒收',
    placeholder: '绑定至当前 GSC 工作台',
    defaultHandle: '已开启实时上下文网关',
  },
  {
    id: 'notion',
    name: 'Notion 工作区',
    subtitle: '团队 Wiki 与研究档案',
    placeholder: 'notion.so/your-workspace',
    defaultHandle: 'notion.so/ceaser-context-lab',
  },
  {
    id: 'mcp',
    name: 'Cursor / Claude MCP',
    subtitle: 'Agent 读写协议桥接',
    placeholder: 'mcp://127.0.0.1:4318',
    defaultHandle: 'mcp://gsc-local-bridge',
  },
  {
    id: 'github',
    name: 'GitHub 仓库',
    subtitle: 'Issue / RFC / 代码设计决策',
    placeholder: 'github.com/username',
    defaultHandle: 'github.com/ceaserzhao',
  },
  {
    id: 'feishu',
    name: '飞书文档',
    subtitle: '会议纪要与项目周报流',
    placeholder: 'feishu.cn/drive/folder',
    defaultHandle: 'feishu.cn/drive/gsc-sync',
  },
  {
    id: 'x',
    name: 'X (Twitter)',
    subtitle: '公开思考脉络与书签',
    placeholder: '@handle',
    defaultHandle: '@ceaser_build',
  },
  {
    id: 'substack',
    name: 'Substack 专栏',
    subtitle: '长文通讯与深度订阅',
    placeholder: 'name.substack.com',
    defaultHandle: 'ceaser.substack.com',
  },
];

export const QUICK_BUNDLES: Array<{
  id: string;
  label: string;
  hint: string;
  platforms: PlatformId[];
}> = [
  {
    id: 'researcher',
    label: '研究者极速包',
    hint: 'Obsidian · 扩展 · Notion',
    platforms: ['obsidian', 'extension', 'notion'],
  },
  {
    id: 'engineer',
    label: 'AI 工程师包',
    hint: 'GitHub · MCP · Obsidian',
    platforms: ['github', 'mcp', 'obsidian'],
  },
  {
    id: 'pm',
    label: '产品决策包',
    hint: 'Notion · 飞书 · 扩展',
    platforms: ['notion', 'feishu', 'extension'],
  },
];

export const QUICK_ATTACH_PRESETS = [
  {
    label: '本地研究样本（智能床垫访谈.md）',
    value: 'local://智能床垫三轮访谈原话.md',
  },
  {
    label: '公开长文坐标（Agent 上下文备忘）',
    value: 'https://notes.gsc.local/agent-context-lock',
  },
  {
    label: 'Obsidian 收件箱目录',
    value: '~/Documents/ObsidianVault/GSC-Inbox',
  },
];

export const FOCUS_TAG_OPTIONS = [
  '产品定义与硬件',
  '人机共治裁决',
  '一手实证优先',
  '多视角冲突对照',
  '协议边界隔离',
  '个人知识归档',
];
