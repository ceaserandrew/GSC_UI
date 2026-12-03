import type {
  Cluster,
  Item,
  ProjectHomeAccent,
  ProjectHomeDensity,
  ProjectHomePreset,
  ProjectHomeSectionId,
  ProjectHomeStyle,
} from '../types/gsc';

export const DEFAULT_SECTION_ORDER: ProjectHomeSectionId[] = [
  'brief',
  'actions',
  'consensus',
  'pulse',
];

export const DEFAULT_HOME_STYLE: ProjectHomeStyle = {
  preset: 'workspace',
  density: 'airy',
  accent: 'tau',
  sectionOrder: DEFAULT_SECTION_ORDER,
};

export const PRESET_META: Record<
  ProjectHomePreset,
  {
    id: ProjectHomePreset;
    label: string;
    subtitle: string;
  }
> = {
  workspace: {
    id: 'workspace',
    label: '工作台标准',
    subtitle: '克制中性留白，平衡阅读与日常推进',
  },
  editorial: {
    id: 'editorial',
    label: '研报刊物',
    subtitle: '温润阅读气质，衬线标题突出核心洞察',
  },
  blueprint: {
    id: 'blueprint',
    label: '工程蓝图',
    subtitle: '细网格标尺与等宽编号，适合架构与协议',
  },
  executive: {
    id: 'executive',
    label: '决策简报',
    subtitle: '高对比决策焦点，适合评审与交接汇报',
  },
};

export const SECTION_LABELS: Record<ProjectHomeSectionId, string> = {
  brief: 'Cluster 定位与导读',
  actions: '待你处理与卡点',
  consensus: '已拍板共识与证据',
  pulse: '最近 Cluster 脉搏',
};

export const ACCENT_META: Record<
  ProjectHomeAccent,
  {
    id: ProjectHomeAccent;
    label: string;
    lightColor: string;
    darkColor: string;
    lightSoft: string;
    darkSoft: string;
  }
> = {
  tau: {
    id: 'tau',
    label: '伴灵玫瑰',
    lightColor: '#E35D94',
    darkColor: '#EC78A8',
    lightSoft: '#FDF2F7',
    darkSoft: '#24141C',
  },
  teal: {
    id: 'teal',
    label: '松石绿',
    lightColor: '#059669',
    darkColor: '#10B981',
    lightSoft: '#ECFDF5',
    darkSoft: '#0E241C',
  },
  indigo: {
    id: 'indigo',
    label: '深海蓝',
    lightColor: '#0051C3',
    darkColor: '#60A5FA',
    lightSoft: '#EFF6FF',
    darkSoft: '#121E33',
  },
  amber: {
    id: 'amber',
    label: 'Cloudflare 橙',
    lightColor: '#F38020',
    darkColor: '#FB923C',
    lightSoft: '#FFF7ED',
    darkSoft: '#26180C',
  },
  slate: {
    id: 'slate',
    label: '极简石墨',
    lightColor: '#0F172A',
    darkColor: '#F4F4F5',
    lightSoft: '#F8FAFC',
    darkSoft: '#18181B',
  },
};

export function resolveHomeStyle(cluster: Cluster): ProjectHomeStyle {
  const s = cluster.homeStyle;
  if (!s) return DEFAULT_HOME_STYLE;
  const order =
    s.sectionOrder && s.sectionOrder.length === 4
      ? s.sectionOrder
      : DEFAULT_SECTION_ORDER;
  return {
    preset: s.preset ?? 'workspace',
    density: s.density ?? 'airy',
    accent: s.accent ?? 'tau',
    sectionOrder: order,
    heroNote: s.heroNote,
    styledBy: s.styledBy,
    updatedAt: s.updatedAt,
  };
}

function moveToFront(
  order: ProjectHomeSectionId[],
  target: ProjectHomeSectionId
): ProjectHomeSectionId[] {
  return [target, ...order.filter((s) => s !== target)];
}

/**
 * 根据项目内容特征或自然语言指令，为该项目主页生成可控的视觉风格配置。
 */
export function generateAgentHomeStyle(
  cluster: Cluster,
  items: Item[],
  objects: Item[],
  pendingCount: number,
  instruction?: string,
  companionName = 'Tau'
): ProjectHomeStyle {
  const base = resolveHomeStyle(cluster);
  const rawPrompt = (instruction ?? '').trim();
  const text = rawPrompt.toLowerCase();
  const clusterText = `${cluster.name} ${cluster.definition}`.toLowerCase();

  let preset: ProjectHomePreset = base.preset;
  let density: ProjectHomeDensity = base.density;
  let accent: ProjectHomeAccent = base.accent;
  let sectionOrder: ProjectHomeSectionId[] = [...base.sectionOrder];

  if (rawPrompt) {
    if (/(研报|刊物|报告|杂志|调研|阅读|论文|温润)/.test(text)) {
      preset = 'editorial';
    } else if (/(蓝图|工程|架构|技术|系统|网格|协议|代码)/.test(text)) {
      preset = 'blueprint';
    } else if (/(简报|汇报|高管|评审|决策|交接|结果导向)/.test(text)) {
      preset = 'executive';
    } else if (/(标准|工作台|极简|恢复默认|常规)/.test(text)) {
      preset = 'workspace';
    }

    if (/(紧凑|高密度|信息多|省空间|精简)/.test(text)) {
      density = 'compact';
    } else if (/(舒展|宽松|留白|呼吸感|大气)/.test(text)) {
      density = 'airy';
    }

    if (/(玫瑰|粉|默认色)/.test(text)) {
      accent = 'tau';
    } else if (/(青|绿|松石|薄荷)/.test(text)) {
      accent = 'teal';
    } else if (/(蓝|靛|冷色)/.test(text)) {
      accent = 'indigo';
    } else if (/(暖|琥珀|橙|茶|棕|米)/.test(text)) {
      accent = 'amber';
    } else if (/(黑|灰|黑白|极简灰|石墨)/.test(text)) {
      accent = 'slate';
    }

    if (/(卡点|待办|待处理|行动|提案优先)/.test(text)) {
      sectionOrder = moveToFront(sectionOrder, 'actions');
    } else if (/(共识|结论|决策优先|成果置顶|结果置顶)/.test(text)) {
      sectionOrder = moveToFront(sectionOrder, 'consensus');
    } else if (/(动态|脉搏|最近)/.test(text)) {
      sectionOrder = moveToFront(sectionOrder, 'pulse');
    } else if (/(定位|简介|背景置顶)/.test(text)) {
      sectionOrder = moveToFront(sectionOrder, 'brief');
    }
  } else {
    // 自动分析项目特征推荐风格
    if (/(架构|协议|系统|agent|工程|sdk|api)/.test(clusterText)) {
      preset = 'blueprint';
      accent = 'indigo';
      density = items.length >= 6 ? 'compact' : 'airy';
      sectionOrder = ['brief', 'consensus', 'actions', 'pulse'];
    } else if (/(访谈|用户|调研|课程|研究|大纲|床垫)/.test(clusterText)) {
      preset = 'editorial';
      accent = 'amber';
      density = 'airy';
      sectionOrder =
        pendingCount > 0
          ? ['brief', 'actions', 'consensus', 'pulse']
          : ['brief', 'consensus', 'actions', 'pulse'];
    } else if (objects.filter((o) => o.kind === 'decision').length >= 2 || cluster.sharedPublic) {
      preset = 'executive';
      accent = 'teal';
      density = 'compact';
      sectionOrder = ['consensus', 'actions', 'brief', 'pulse'];
    } else {
      preset = 'workspace';
      accent = 'tau';
      density = 'airy';
      sectionOrder = ['brief', 'actions', 'consensus', 'pulse'];
    }
  }

  const answeredCount = cluster.questions.filter(
    (q) => q.supportingItemIds.length > 0
  ).length;
  const openCount = cluster.questions.length - answeredCount;
  const decisionCount = objects.filter((o) => o.kind === 'decision').length;

  let heroNote = base.heroNote;
  if (rawPrompt) {
    heroNote = `${companionName} 已按「${rawPrompt.slice(0, 28)}」调整主页编排：当前收录 ${items.length} 份材料、${decisionCount} 项决策，${
      pendingCount > 0 ? `有 ${pendingCount} 项待确认建议优先处理` : '关键结论已对齐'
    }。`;
  } else if (items.length === 0) {
    heroNote = `新 Cluster 起点：建议先导入首批材料，再由 ${companionName} 生成结构化问题骨架。`;
  } else {
    heroNote = `当前共沉淀 ${items.length} 份材料、${decisionCount} 项决策；${
      openCount > 0 || pendingCount > 0
        ? `优先事项：处理 ${pendingCount} 项待裁决与 ${openCount} 个未答关键问题。`
        : '所有已拆解问题均有实证支撑，可直接对外共享或导出交接。'
    }`;
  }

  return {
    preset,
    density,
    accent,
    sectionOrder,
    heroNote,
    styledBy: companionName,
    updatedAt: new Date().toISOString(),
  };
}
