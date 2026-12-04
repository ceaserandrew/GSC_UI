import type { GscState } from '../store/store';

export type PassportFormat = 'prompt' | 'markdown' | 'mcp';

export function buildContextPassport(
  state: GscState,
  options: {
    scopeClusterId?: string;
    format: PassportFormat;
  }
): {
  content: string;
  confirmedItemsCount: number;
  excludedPendingCount: number;
  clusterCount: number;
} {
  const user = state.users.find((u) => u.id === state.loggedInUserId) ?? state.users[0];
  const companionName = state.settings.companionName || 'Tau';
  const scopedClusters =
    options.scopeClusterId && options.scopeClusterId !== 'all'
      ? state.clusters.filter((c) => c.id === options.scopeClusterId)
      : state.clusters;

  const activeFragments = state.canvasFragments.filter((f) => !f.isPlaceholder);
  const collaborationRules = activeFragments
    .filter((f) => f.kind === 'rule')
    .map((f) => f.assertion);
  const cognitiveTraits = activeFragments
    .filter((f) => f.kind !== 'rule')
    .map((f) => f.assertion);
  const activeAssertions = [...collaborationRules, ...cognitiveTraits];

  const confirmedObjects = state.items.filter(
    (i) =>
      i.category === 'object' &&
      !i.isDraft &&
      i.storageMode !== 'ephemeral_pending_purge' &&
      (options.scopeClusterId && options.scopeClusterId !== 'all'
        ? i.clusterIds.includes(options.scopeClusterId)
        : true)
  );

  const confirmedMaterialsCount = state.items.filter(
    (i) =>
      !i.isDraft &&
      i.storageMode !== 'ephemeral_pending_purge' &&
      (options.scopeClusterId && options.scopeClusterId !== 'all'
        ? i.clusterIds.includes(options.scopeClusterId)
        : true)
  ).length;

  const excludedPendingCount = state.proposals.filter((p) => {
    if (p.status !== 'pending') return false;
    if (options.scopeClusterId && options.scopeClusterId !== 'all') {
      return p.targetClusterId === options.scopeClusterId;
    }
    return true;
  }).length;

  if (options.format === 'mcp') {
    const payload = {
      protocol: 'gsc-context-passport/v1',
      owner: user?.name ?? 'Ceaser',
      companion: companionName,
      scope:
        options.scopeClusterId && options.scopeClusterId !== 'all'
          ? scopedClusters[0]?.name ?? options.scopeClusterId
          : 'personal_workspace',
      governance: {
        excludedPendingProposals: excludedPendingCount,
        rule: 'Only human-adjudicated facts are exported; pending proposals remain isolated.',
      },
      collaborationBoundaries: collaborationRules,
      userProfileAssertions: cognitiveTraits.slice(0, 6),
      clusters: scopedClusters.map((c) => ({
        id: c.id,
        name: c.name,
        definition: c.definition,
        answeredQuestions: c.questions
          .filter((q) => q.supportingItemIds.length > 0)
          .map((q) => ({
            dimension: q.axis,
            question: q.prompt,
            summary: q.answerSummary || '已挂载实证材料',
          })),
      })),
      structuredObjects: confirmedObjects.slice(0, 6).map((o) => ({
        title: o.title,
        kind: o.kind,
        summary: o.summary,
      })),
    };
    return {
      content: JSON.stringify(payload, null, 2),
      confirmedItemsCount: confirmedMaterialsCount,
      excludedPendingCount,
      clusterCount: scopedClusters.length,
    };
  }

  if (options.format === 'markdown') {
    const lines = [
      `# ${user?.name ?? 'Ceaser'} 的 GSC Context Passport`,
      '',
      `> 由伴灵「${companionName}」按人工已裁决事实编译（已自动隔离 ${excludedPendingCount} 条未确认提案）`,
      '',
      '## AI 协作边界与红线准则',
      ...(collaborationRules.length > 0
        ? collaborationRules.map((r) => `- ${r}`)
        : ['- 尚未设定协作红线']),
      '',
      '## 已验证认知画像断言',
      ...(cognitiveTraits.length > 0
        ? cognitiveTraits.slice(0, 6).map((a) => `- ${a}`)
        : ['- 尚未录入画像断言']),
      '',
      `## 当前共享 Cluster（${scopedClusters.length}）`,
      ...scopedClusters.flatMap((c) => {
        const answered = c.questions.filter((q) => q.supportingItemIds.length > 0);
        return [
          `### ${c.name}`,
          `- 一句话定义：${c.definition}`,
          `- 已确认支撑要点：${
            answered.length > 0
              ? answered
                  .map((q) => `[${q.axis}] ${q.answerSummary || q.prompt}`)
                  .join('；')
              : '待补充材料'
          }`,
          '',
        ];
      }),
    ];
    return {
      content: lines.join('\n'),
      confirmedItemsCount: confirmedMaterialsCount,
      excludedPendingCount,
      clusterCount: scopedClusters.length,
    };
  }

  // Default: 'prompt' — 零门槛直接贴入任意外部 AI 对话框
  const promptLines = [
    `[GSC Context Passport · 请先读懂我的背景与协作边界再开始协作]`,
    `我是 ${user?.name ?? 'Ceaser'}。以下是我经过人工确认的长期画像与协作红线（已自动剔除未裁决猜测）：`,
    '',
    `1. AI 协作边界与红线准则（务必遵守）：`,
    ...(collaborationRules.length > 0
      ? collaborationRules.map((r) => `   - ${r}`)
      : ['   - 注重事实依据与可追溯决策，未证实猜测必须显式标为待裁决']),
    '',
    `2. 我的核心关注与认知断言：`,
    ...(activeAssertions.length > 0
      ? (cognitiveTraits.length > 0 ? cognitiveTraits : activeAssertions)
          .slice(0, 5)
          .map((a) => `   - ${a}`)
      : ['   - 注重事实依据与可追溯决策']),
    '',
    `3. 当前正在推进的 Cluster 背景：`,
    ...scopedClusters.slice(0, 4).map((c) => {
      const topSummary = c.questions
        .filter((q) => q.supportingItemIds.length > 0 && q.answerSummary)
        .slice(0, 2)
        .map((q) => q.answerSummary)
        .join('；');
      return `   - 「${c.name}」：${c.definition}${topSummary ? `（已确认结论：${topSummary}）` : ''}`;
    }),
    '',
    confirmedObjects.length > 0
      ? `4. 关键已定调原则/决策：${confirmedObjects
          .slice(0, 4)
          .map((o) => o.title)
          .join('、')}`
      : '',
    '',
    `协作约束：如果发现新线索或冲突观点，请用「建议待确认」方式提出，不要直接篡改以上既定事实。`,
  ].filter((line) => line !== '');

  return {
    content: promptLines.join('\n'),
    confirmedItemsCount: confirmedMaterialsCount,
    excludedPendingCount,
    clusterCount: scopedClusters.length,
  };
}
