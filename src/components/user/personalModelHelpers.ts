import type {
  PersonalNodeStatus,
  PersonalOrigin,
  PersonalRelationType,
  PersonalTopicCategory,
  UserCanvasFragment,
} from '../../types/gsc';

export interface TopicCategoryMeta {
  id: PersonalTopicCategory;
  index: string;
  label: string;
  english: string;
  subtitle: string;
  accentHex: string;
}

export const PERSONAL_TOPIC_CATEGORIES: TopicCategoryMeta[] = [
  {
    id: 'interests',
    index: '01',
    label: '持续兴趣',
    english: 'Interests',
    subtitle: '反复研究、跨 Context 涌现的技术与认知课题',
    accentHex: '#059669',
  },
  {
    id: 'goals',
    index: '02',
    label: '当前目标',
    english: 'Goals',
    subtitle: '正在推进的产品路线、方法论沉淀与长期方向',
    accentHex: '#4f46e5',
  },
  {
    id: 'preferences',
    index: '03',
    label: '协作偏好',
    english: 'Preferences',
    subtitle: '人机协作边界、信息密度要求与明确红线准则',
    accentHex: '#0051c3',
  },
  {
    id: 'patterns',
    index: '04',
    label: '行为与模式',
    english: 'Patterns',
    subtitle: '从历史决策与实证取舍中归纳的反复行为倾向',
    accentHex: '#7c3aed',
  },
  {
    id: 'background',
    index: '05',
    label: '背景与已淘汰假设',
    english: 'Facts & History',
    subtitle: '保留演变脉络的过往假设、事实背景与边界记录',
    accentHex: '#71717a',
  },
];

export const AVAILABLE_AGENTS = [
  {
    id: 'Tau 伴灵',
    label: 'Tau 伴灵',
    role: '日常协作梳理与起草建议',
  },
  {
    id: 'Gamma 对照引擎',
    label: 'Gamma 对照引擎',
    role: '反方质询与跨材料冲突对照',
  },
  {
    id: 'Claude Code 协作者',
    label: 'Claude Code 协作者',
    role: '工程实现与外部 Context Passport 读取',
  },
] as const;

export interface SpatialClusterBox {
  id: 'interests' | 'goals' | 'preferences' | 'patterns';
  index: string;
  label: string;
  english: string;
  description: string;
  x: number;
  y: number;
  w: number;
  h: number;
  accent: string;
}

export const SPATIAL_CLUSTER_BOXES: SpatialClusterBox[] = [
  {
    id: 'interests',
    index: '01',
    label: '持续兴趣',
    english: 'Interests',
    description: '长期追踪课题与新兴研究支线',
    x: 56,
    y: 56,
    w: 620,
    h: 372,
    accent: '#059669',
  },
  {
    id: 'goals',
    index: '02',
    label: '当前目标',
    english: 'Goals',
    description: '产品方向准则与阶段性交付目标',
    x: 720,
    y: 56,
    w: 604,
    h: 372,
    accent: '#4f46e5',
  },
  {
    id: 'preferences',
    index: '03',
    label: '协作偏好与红线',
    english: 'Preferences',
    description: 'Agent 协同边界、写回锁与版式偏好',
    x: 56,
    y: 458,
    w: 620,
    h: 382,
    accent: '#0051c3',
  },
  {
    id: 'patterns',
    index: '04',
    label: '行为模式与演化脉络',
    english: 'Patterns & History',
    description: '决策倾向归纳与历史淘汰假设档案',
    x: 720,
    y: 458,
    w: 604,
    h: 382,
    accent: '#71717a',
  },
];

export function resolveFragmentCategory(f: UserCanvasFragment): PersonalTopicCategory {
  if (f.topicCategory) return f.topicCategory;
  return f.kind === 'rule' ? 'preferences' : 'patterns';
}

export function resolveSpatialBucket(
  f: UserCanvasFragment
): 'interests' | 'goals' | 'preferences' | 'patterns' {
  const cat = resolveFragmentCategory(f);
  if (cat === 'background') return 'patterns';
  return cat;
}

export function resolveFragmentStatus(f: UserCanvasFragment): PersonalNodeStatus {
  if (f.status) return f.status;
  return f.isPlaceholder ? 'proposed' : 'confirmed';
}

export function resolveFragmentOrigin(f: UserCanvasFragment): PersonalOrigin {
  if (f.origin) return f.origin;
  return f.kind === 'rule' ? 'explicit' : 'inferred';
}

export function getStatusLabel(status: PersonalNodeStatus): string {
  switch (status) {
    case 'confirmed':
      return '已确认 · Confirmed';
    case 'proposed':
      return '候选理解 · Proposed';
    case 'outdated':
      return '已过时 · Outdated';
    case 'rejected':
      return '已驳回 · Rejected';
  }
}

export function getOriginLabel(origin: PersonalOrigin): string {
  return origin === 'explicit' ? '用户明确陈述' : 'GSC 实证推断';
}

export function getRelationLabel(type: PersonalRelationType): string {
  switch (type) {
    case 'belongs_to':
      return '归属集群 · Belongs to';
    case 'related_to':
      return '语义关联 · Related to';
    case 'supported_by':
      return '实证支撑 · Supported by';
    case 'evolved_from':
      return '演化承接 · Evolved from';
  }
}

export function getFragmentEvidenceIds(f: UserCanvasFragment): string[] {
  const merged = new Set<string>();
  if (f.evidenceItemId) merged.add(f.evidenceItemId);
  (f.evidenceItemIds ?? []).forEach((id) => {
    if (id) merged.add(id);
  });
  return Array.from(merged);
}

export function getCategoryMeta(cat: PersonalTopicCategory): TopicCategoryMeta {
  return (
    PERSONAL_TOPIC_CATEGORIES.find((c) => c.id === cat) ?? PERSONAL_TOPIC_CATEGORIES[0]
  );
}
