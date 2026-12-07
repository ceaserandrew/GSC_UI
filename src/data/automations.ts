import type {
  AutomationCatalogPreset,
  AutomationRule,
  AutomationRunLog,
} from '../types/gsc';

export const AUTOMATION_CATALOG: AutomationCatalogPreset[] = [
  // Featured & GSC Knowledge Pipelines (Core)
  {
    templateId: 'tpl_conflict_sentinel',
    name: 'Cluster 冲突与证据哨兵',
    description:
      '自动扫描多份入库材料间的立论矛盾，唤起 Gamma 对照视角并提交待裁决提案。',
    category: 'gsc_pipeline',
    icon: 'shield',
    accentColor: 'blue',
    triggerType: 'on_conflict',
    scheduleLabel: '材料矛盾触发 · 实时巡检',
    promptInstruction:
      '每当目标 Cluster 出现观点相反或数据不一致的材料时，提取双侧原话摘要，禁止自动合并，并生成一条待裁决的边界对照提案。',
    defaultClusterId: 'cluster_002',
    featured: true,
    proposalKind: 'definition',
  },
  {
    templateId: 'tpl_portrait_scout',
    name: 'Personal Model 演化侦察',
    description:
      '交叉比对跨项目对话与批注，发现反复出现的偏好并提出候选个人画像更新。',
    category: 'gsc_pipeline',
    icon: 'sparkles',
    accentColor: 'tau',
    triggerType: 'schedule',
    scheduleLabel: '每周五 18:00',
    promptInstruction:
      '检索近 7 天已确认的讨论与笔记，识别至少在 2 个不同 Cluster 出现的写作/工程偏好，附带证据 ID 生成一条候选个人模型提案。',
    defaultClusterId: 'cluster_002',
    featured: true,
    proposalKind: 'portrait',
  },
  {
    templateId: 'tpl_context_triage',
    name: '零散材料自动归类建议',
    description:
      '当浏览器扩展或本地文件夹投递未归类碎片时，推荐匹配的 Cluster 并排队裁决。',
    category: 'gsc_pipeline',
    icon: 'inbox',
    accentColor: 'emerald',
    triggerType: 'on_material',
    scheduleLabel: '新材料入库触发',
    promptInstruction:
      '读取新捕获草稿的核心实体与语义向量，匹配最相近的活跃 Cluster 与能力问题轴，生成 group 归属提案供人工确认。',
    defaultClusterId: 'cluster_001',
    featured: true,
    proposalKind: 'group',
  },
  {
    templateId: 'tpl_bom_guard',
    name: 'BOM 与关键指标异动守护',
    description:
      '持续比对新导入报价表或设计规格与历史定稿口径，防止旧指标继续在对话中被引用。',
    category: 'gsc_pipeline',
    icon: 'radar',
    accentColor: 'orange',
    triggerType: 'on_material',
    scheduleLabel: '表格/文档更新触发',
    promptInstruction:
      '解析硬件或架构测算表中关键数值（单价、延迟、功耗）的变化幅度，超过 10% 时立即标注受影响对象并生成修订提案。',
    defaultClusterId: 'cluster_001',
    featured: true,
    proposalKind: 'tag',
  },

  // News & Intelligence (Aligned with reference visual)
  {
    templateId: 'tpl_morning_brief',
    name: 'Morning Brief',
    description:
      '每日早间汇总过夜上下文变更、关键行业动态与今日优先待裁决事项。',
    category: 'news',
    icon: 'sun',
    accentColor: 'blue',
    triggerType: 'schedule',
    scheduleLabel: '每天 08:30',
    promptInstruction:
      '汇编过去 24 小时内关联数据源的更新与待裁决队列，输出 3 分钟速览简报并以提案形式挂载到总览行动区。',
    defaultClusterId: 'cluster_001',
    featured: false,
    proposalKind: 'tag',
  },
  {
    templateId: 'tpl_ai_news_digest',
    name: 'AI News Digest',
    description:
      '追踪模型发布、Agent 协议更新与评测基准波动，提炼可写入研究库的信号。',
    category: 'news',
    icon: 'newspaper',
    accentColor: 'blue',
    triggerType: 'schedule',
    scheduleLabel: '每天 09:00',
    promptInstruction:
      '聚焦大模型推理边界、Context 协议与工具可逆性最新文献，过滤噪音后向「Agent 架构研究」提交结构化标签与摘要建议。',
    defaultClusterId: 'cluster_002',
    featured: true,
    proposalKind: 'tag',
  },
  {
    templateId: 'tpl_x_trends',
    name: 'X Trends Digest',
    description:
      '每日提炼 5 场最具信息密度的架构师与认知科学公开讨论。',
    category: 'news',
    icon: 'flame',
    accentColor: 'blue',
    triggerType: 'schedule',
    scheduleLabel: '每天 20:00',
    promptInstruction:
      '提取高信噪比讨论串中的反常识论据与实测数据，附原始讨论引用锚点生成研究线索提案。',
    defaultClusterId: 'cluster_002',
    featured: false,
    proposalKind: 'group',
  },

  // Research Synthesis
  {
    templateId: 'tpl_paper_aligner',
    name: '跨论文概念对齐助手',
    description:
      '新论文或博客入库后，对比既有「概念」对象字段差异并补充引用链。',
    category: 'research',
    icon: 'book',
    accentColor: 'emerald',
    triggerType: 'on_material',
    scheduleLabel: '文献入库触发',
    promptInstruction:
      '抽取出处中的核心术语定义，与知识台已有概念对象对齐字段差异，若发现新维度则提议更新对象字段。',
    defaultClusterId: 'cluster_002',
    featured: false,
    proposalKind: 'definition',
  },
  {
    templateId: 'tpl_github_rfc_sync',
    name: 'GitHub RFC 与 PR 决策捕捉',
    description:
      '监听绑定仓库的架构 RFC 与 PR 合并讨论，沉淀为可追溯的「决策」候选。',
    category: 'research',
    icon: 'radar',
    accentColor: 'orange',
    triggerType: 'webhook',
    scheduleLabel: 'GitHub Webhook 触发',
    promptInstruction:
      '提取已合并 PR 中的权衡说明与阻塞结论，关联对应项目 Cluster 生成架构决策记录草案提案。',
    defaultClusterId: 'cluster_002',
    featured: false,
    proposalKind: 'rename',
  },

  // Daily & Productivity (Aligned with reference visual)
  {
    templateId: 'tpl_daily_planner',
    name: 'Daily Planner',
    description:
      '结合当前 Cluster 未解答能力问题与截稿节奏，规划当日聚焦深度工作清单。',
    category: 'productivity',
    icon: 'calendar',
    accentColor: 'rose',
    triggerType: 'schedule',
    scheduleLabel: '工作日 08:45',
    promptInstruction:
      '扫描各活跃 Cluster 覆盖率最低的能力问题与 Pending 提案，编排今日 3 个最值得投入的高杠杆推进项。',
    defaultClusterId: 'cluster_001',
    featured: true,
    proposalKind: 'definition',
  },
  {
    templateId: 'tpl_weekly_review',
    name: 'Weekly Review',
    description:
      '周度收口复盘：总结本周已拍板决策、材料增量与遗留未决上下文缺口。',
    category: 'productivity',
    icon: 'checklist',
    accentColor: 'rose',
    triggerType: 'schedule',
    scheduleLabel: '每周日 20:30',
    promptInstruction:
      '汇总本周 TraceEvent 轨迹、已采用提案与仍悬而未决的争议点，生成下周交接摘要提案。',
    defaultClusterId: 'cluster_001',
    featured: false,
    proposalKind: 'definition',
  },
  {
    templateId: 'tpl_task_extractor',
    name: 'Task Extractor',
    description:
      '从近期会议纪要与对话记录中自动抽离行动项、负责人与验证期限。',
    category: 'productivity',
    icon: 'checklist',
    accentColor: 'amber',
    triggerType: 'on_material',
    scheduleLabel: '会议纪要入库触发',
    promptInstruction:
      '扫描新增对话或会议材料中的承诺动作与待验证假设，提取责任人与依赖来源后提议追加标签与任务注释。',
    defaultClusterId: 'cluster_001',
    featured: false,
    proposalKind: 'tag',
  },
];

export const DEFAULT_AUTOMATIONS: AutomationRule[] = [
  {
    id: 'auto_001',
    templateId: 'tpl_conflict_sentinel',
    name: 'Cluster 冲突与证据哨兵',
    description:
      '自动扫描多份入库材料间的立论矛盾，唤起 Gamma 对照视角并提交待裁决提案。',
    category: 'gsc_pipeline',
    icon: 'shield',
    accentColor: 'blue',
    triggerType: 'on_conflict',
    scheduleLabel: '材料矛盾触发 · 实时巡检',
    promptInstruction:
      '每当目标 Cluster 出现观点相反或数据不一致的材料时，提取双侧原话摘要，禁止自动合并，并生成一条待裁决的边界对照提案。',
    targetClusterId: 'cluster_002',
    enabled: true,
    runCount: 4,
    lastRunAt: '2026-12-06T22:40:00.000Z',
    createdAt: '2026-11-28T09:00:00.000Z',
  },
  {
    id: 'auto_002',
    templateId: 'tpl_morning_brief',
    name: 'Morning Brief',
    description:
      '每日早间汇总过夜上下文变更、关键行业动态与今日优先待裁决事项。',
    category: 'news',
    icon: 'sun',
    accentColor: 'blue',
    triggerType: 'schedule',
    scheduleLabel: '每天 08:30',
    promptInstruction:
      '汇编过去 24 小时内关联数据源的更新与待裁决队列，输出 3 分钟速览简报并以提案形式挂载到总览行动区。',
    targetClusterId: 'cluster_001',
    enabled: false,
    runCount: 2,
    lastRunAt: '2026-12-06T00:30:00.000Z',
    createdAt: '2026-11-29T10:15:00.000Z',
  },
];

export const DEFAULT_AUTOMATION_RUNS: AutomationRunLog[] = [
  {
    id: 'run_001',
    automationId: 'auto_001',
    automationName: 'Cluster 冲突与证据哨兵',
    status: 'completed',
    triggerMode: 'event',
    startedAt: '2026-12-06T22:40:00.000Z',
    completedAt: '2026-12-06T22:40:03.000Z',
    durationMs: 2840,
    summary: '检测到「架构备忘 A」与「架构备忘 B」关于检索必要性的论点直接冲突，已提交双视角对照提案。',
    generatedProposalId: 'prop_002',
    generatedProposalTitle: '保留架构备忘 A/B 双视角并标注适用边界',
    targetClusterId: 'cluster_002',
    steps: [
      '扫描「Agent 架构研究」10 份已选边界材料',
      '发现备忘 A/B 在检索路径上存在互斥主张',
      '唤起伴灵 Gamma 对照分析并注入 Proposal 待裁决队列',
    ],
  },
  {
    id: 'run_002',
    automationId: 'auto_002',
    automationName: 'Morning Brief',
    status: 'completed',
    triggerMode: 'scheduled',
    startedAt: '2026-12-06T00:30:00.000Z',
    completedAt: '2026-12-06T00:30:02.000Z',
    durationMs: 1920,
    summary: '汇总「智能床垫」BOM 测算更新与 3 条能力问题覆盖状态，未发现新增阻塞。',
    targetClusterId: 'cluster_001',
    steps: [
      '拉取近 24 小时同步数据源与扩展捕获流',
      '校验「智能床垫」关键问题证据覆盖率 (67%)',
      '生成早间摘要快照并等待唤醒复核',
    ],
  },
];
