import { resolveMaterialFormat, type MaterialBrandFormat } from '../components/ui/MaterialFormatLogo';
import type {
  Cluster,
  ExtensionGatewayState,
  Item,
  Proposal,
} from '../types/gsc';

export interface RepoFileEntry {
  id: string;
  item: Item;
  fileName: string;
  ext: string;
  format: MaterialBrandFormat;
  badgeLabel: string;
  folderId: string;
  selected: boolean;
  isDraft: boolean;
  sharedAcross: boolean;
  sizeLabel: string;
}

export interface RepoFolderGroup {
  id: string;
  name: string;
  pathLabel: string;
  tintColor: string;
  description: string;
  files: RepoFileEntry[];
}

export interface ArchSourceBranch {
  id: string;
  channelKey: string;
  kicker: string;
  slug: string;
  title: string;
  subtitle: string;
  statusLabel: 'Synced' | 'Draft' | 'Empty';
  statusTone: 'emerald' | 'amber' | 'muted';
  itemCount: number;
  selectedCount: number;
  lastTouchedAt: string;
  itemIds: string[];
  primaryFormat: MaterialBrandFormat;
}

export interface ArchDeploymentNode {
  id: string;
  kicker: string;
  slug: string;
  title: string;
  subtitle: string;
  statusLabel: string;
  statusTone: 'emerald' | 'amber' | 'muted' | 'orange';
  metricLabel: string;
  metricValue: string;
  updatedAt: string;
  actionType: 'passport' | 'extension' | 'members' | 'sync';
  primaryActionLabel: string;
  secondaryActionLabel: string;
}

export interface ClusterArchitectureProjection {
  root: {
    id: string;
    kicker: string;
    slug: string;
    title: string;
    subtitle: string;
    statusLabel: string;
    statusTone: 'emerald' | 'amber';
    selectedCount: number;
    totalCount: number;
    objectCount: number;
    pendingCount: number;
    lastTouchedAt: string;
  };
  sourceBranches: ArchSourceBranch[];
  deploymentTargets: ArchDeploymentNode[];
}

function getFileExtensionForFormat(format: MaterialBrandFormat, badgeLabel: string): string {
  switch (format) {
    case 'pdf':
      return 'pdf';
    case 'excel':
      return badgeLabel.toLowerCase() === 'csv' ? 'csv' : 'xlsx';
    case 'word':
      return 'docx';
    case 'markdown':
      return 'md';
    case 'json':
      return badgeLabel.toLowerCase() === 'yaml' ? 'yaml' : 'json';
    case 'svg':
      return 'svg';
    case 'image':
      return badgeLabel.toLowerCase() || 'png';
    case 'figma':
      return 'fig';
    case 'github':
      return 'repo';
    case 'notion':
      return 'notion';
    case 'feishu':
      return 'lark';
    case 'gmail':
      return 'eml';
    default:
      return 'md';
  }
}

function sanitizeFileSlug(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/[·：:？?！!《》「」【】()（）/\\]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 42);
  return cleaned || 'untitled-material';
}

function estimateSizeLabel(item: Item): string {
  if (item.cloudAsset?.fileSizeBytes) {
    const kb = Math.max(1, Math.round(item.cloudAsset.fileSizeBytes / 1024));
    return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
  }
  if (item.pipelineMeta?.originalSizeBytes) {
    const kb = Math.max(1, Math.round(item.pipelineMeta.originalSizeBytes / 1024));
    return `${kb} KB`;
  }
  const bytes = Math.max(1.2, (item.content.length * 2.4) / 1024);
  return `${bytes.toFixed(1)} KB`;
}

export function projectClusterRepoTree(
  cluster: Cluster,
  clusterItems: Item[],
  clusterObjects: Item[]
): RepoFolderGroup[] {
  const folderDefs: Record<
    string,
    { name: string; pathLabel: string; tintColor: string; description: string }
  > = {
    research: {
      name: 'research',
      pathLabel: 'research/',
      tintColor: '#60A5FA',
      description: '用户访谈、竞品拆解与实证原始记录',
    },
    specs: {
      name: 'specs',
      pathLabel: 'specs/',
      tintColor: '#38BDF8',
      description: '技术规范、工程验证与系统架构文档',
    },
    meetings: {
      name: 'meetings',
      pathLabel: 'meetings/',
      tintColor: '#6366F1',
      description: '周会纪要、路线争议对话与评审记录',
    },
    data: {
      name: 'data',
      pathLabel: 'data/',
      tintColor: '#34D399',
      description: 'BOM 模型、数据报表与渠道试销统计',
    },
    assets: {
      name: 'assets',
      pathLabel: 'assets/',
      tintColor: '#A78BFA',
      description: '云端视觉原件、Figma 与 SVG 资产',
    },
    drafts: {
      name: 'drafts',
      pathLabel: 'drafts/',
      tintColor: '#E57DA8',
      description: '插件捕获与待转正随手草稿',
    },
  };

  const buckets: Record<string, RepoFileEntry[]> = {
    research: [],
    specs: [],
    meetings: [],
    data: [],
    assets: [],
    drafts: [],
  };

  clusterItems.forEach((item) => {
    const { format, badgeLabel } = resolveMaterialFormat(item);
    const ext = getFileExtensionForFormat(format, badgeLabel);
    const fileName = `${sanitizeFileSlug(item.title)}.${ext}`;

    let folderId = 'research';
    if (item.isDraft) {
      folderId = 'drafts';
    } else if (
      item.storageMode === 'cloud_visual' ||
      format === 'image' ||
      format === 'svg' ||
      format === 'figma'
    ) {
      folderId = 'assets';
    } else if (format === 'excel' || format === 'json') {
      folderId = 'data';
    } else if (item.kind === 'conversation' || format === 'feishu' || format === 'gmail') {
      folderId = 'meetings';
    } else if (
      format === 'github' ||
      format === 'pdf' ||
      /架构|工程|协议|规范|设计|测试/.test(`${item.domain} ${item.title}`)
    ) {
      folderId = 'specs';
    }

    buckets[folderId].push({
      id: item.id,
      item,
      fileName,
      ext,
      format,
      badgeLabel,
      folderId,
      selected: cluster.selectedSourceIds.includes(item.id),
      isDraft: Boolean(item.isDraft),
      sharedAcross: item.clusterIds.length > 1,
      sizeLabel: estimateSizeLabel(item),
    });
  });

  const nonEmpty = Object.entries(folderDefs)
    .map(([id, def]) => ({
      id,
      ...def,
      files: buckets[id] ?? [],
    }))
    .filter((g) => g.files.length > 0);

  // If objects exist, expose a compact virtual docs folder only if needed, or keep clean real materials folders
  if (nonEmpty.length === 0 && clusterObjects.length > 0) {
    return [
      {
        id: 'decisions',
        name: 'decisions',
        pathLabel: 'decisions/',
        tintColor: '#0285FF',
        description: '已沉淀结构化决策与概念索引',
        files: clusterObjects.map((obj) => {
          const { format, badgeLabel } = resolveMaterialFormat(obj);
          return {
            id: obj.id,
            item: obj,
            fileName: `${sanitizeFileSlug(obj.title)}.md`,
            ext: 'md',
            format,
            badgeLabel,
            folderId: 'decisions',
            selected: true,
            isDraft: false,
            sharedAcross: obj.clusterIds.length > 1,
            sizeLabel: estimateSizeLabel(obj),
          };
        }),
      },
    ];
  }

  return nonEmpty;
}

export function projectClusterArchitectureGraph(
  cluster: Cluster,
  clusterItems: Item[],
  clusterObjects: Item[],
  pendingProposals: Proposal[],
  extension: ExtensionGatewayState
): ClusterArchitectureProjection {
  const clusterSlug = cluster.id.replace('cluster_', 'cluster-');

  // Group items by provenance channel
  const channelMap = new Map<
    string,
    {
      channelKey: string;
      kicker: string;
      slug: string;
      title: string;
      items: Item[];
      primaryFormat: MaterialBrandFormat;
    }
  >();

  clusterItems.forEach((item) => {
    const { format } = resolveMaterialFormat(item);
    const src = `${item.sourceName} ${item.sourceType}`.toLowerCase();

    let channelKey = 'local-docs';
    let kicker = 'Source · Docs';
    let slug = 'local-documents';
    let title = '本地文档与结构化研究';
    let primaryFormat: MaterialBrandFormat = format;

    if (item.sourceUrl || /扩展|插件|web|chrome|browser/.test(src)) {
      channelKey = 'web-capture';
      kicker = 'Source · Web';
      slug = 'extension-captures';
      title = '浏览器扩展与网页捕获';
    } else if (/notion/.test(src)) {
      channelKey = 'notion';
      kicker = 'Source · Notion';
      slug = 'notion-knowledge-base';
      title = 'Notion 访谈与数据库';
      primaryFormat = 'notion';
    } else if (/飞书|lark/.test(src)) {
      channelKey = 'feishu';
      kicker = 'Source · Feishu';
      slug = 'feishu-discussions';
      title = '飞书纪要与同步会话';
      primaryFormat = 'feishu';
    } else if (/github|仓库|repo/.test(src)) {
      channelKey = 'github';
      kicker = 'Source · GitHub';
      slug = 'github-repository';
      title = 'GitHub 仓库与工程规范';
      primaryFormat = 'github';
    } else if (format === 'excel') {
      channelKey = 'spreadsheets';
      kicker = 'Source · Sheets';
      slug = 'bom-and-metrics';
      title = '成本测算与渠道表格';
      primaryFormat = 'excel';
    } else if (format === 'pdf' || item.storageMode === 'canonical_doc') {
      channelKey = 'reports';
      kicker = 'Source · Reports';
      slug = 'verified-reports';
      title = '实验室报告与口径归档';
      primaryFormat = 'pdf';
    } else if (item.storageMode === 'cloud_visual' || format === 'figma' || format === 'svg' || format === 'image') {
      channelKey = 'visual-assets';
      kicker = 'Source · Assets';
      slug = 'cloud-visual-assets';
      title = '云端视觉原件与设计稿';
    }

    const existing = channelMap.get(channelKey);
    if (existing) {
      existing.items.push(item);
    } else {
      channelMap.set(channelKey, {
        channelKey,
        kicker,
        slug,
        title,
        items: [item],
        primaryFormat,
      });
    }
  });

  const sourceBranches: ArchSourceBranch[] = Array.from(channelMap.values())
    .slice(0, 4)
    .map((group) => {
      const selectedCount = group.items.filter((i) =>
        cluster.selectedSourceIds.includes(i.id)
      ).length;
      const draftCount = group.items.filter((i) => i.isDraft).length;
      const latest =
        [...group.items].sort((a, b) =>
          b.lastTouchedAt.localeCompare(a.lastTouchedAt)
        )[0]?.lastTouchedAt ?? cluster.lastTouchedAt;

      return {
        id: `branch_${group.channelKey}`,
        channelKey: group.channelKey,
        kicker: group.kicker,
        slug: group.slug,
        title: group.title,
        subtitle: `纳入边界 ${selectedCount}/${group.items.length} 份${draftCount > 0 ? ` · ${draftCount} 草稿` : ''}`,
        statusLabel: draftCount > 0 && selectedCount === 0 ? 'Draft' : 'Synced',
        statusTone: draftCount > 0 && selectedCount === 0 ? 'amber' : 'emerald',
        itemCount: group.items.length,
        selectedCount,
        lastTouchedAt: latest,
        itemIds: group.items.map((i) => i.id),
        primaryFormat: group.primaryFormat,
      };
    });

  // Deployment & integration endpoints
  const canonicalCount = clusterItems.filter(
    (i) => i.storageMode === 'canonical_doc'
  ).length;
  const cloudAssetCount = clusterItems.filter(
    (i) => i.storageMode === 'cloud_visual'
  ).length;
  const extCapturesForCluster = extension.recentCaptures.filter((cap) =>
    cap.contextIds.includes(cluster.id)
  ).length;

  const deploymentTargets: ArchDeploymentNode[] = [
    {
      id: 'deploy_passport',
      kicker: 'Deployment · MCP',
      slug: `passport-${clusterSlug}`,
      title: 'Context Passport 分发端',
      subtitle: `向外部 Agent 暴露 ${cluster.selectedSourceIds.length} 份边界材料与 ${clusterObjects.length} 项共识`,
      statusLabel: cluster.selectedSourceIds.length > 0 ? 'Active' : 'Standby',
      statusTone: cluster.selectedSourceIds.length > 0 ? 'emerald' : 'muted',
      metricLabel: 'Objects',
      metricValue: `${clusterObjects.length} 项`,
      updatedAt: cluster.lastTouchedAt,
      actionType: 'passport',
      primaryActionLabel: '携带卡',
      secondaryActionLabel: '日志',
    },
    {
      id: 'deploy_extension',
      kicker: 'Deployment · Gateway',
      slug: 'chrome-extension-relay',
      title: '浏览器扩展捕获通道',
      subtitle:
        extension.connectionStatus === 'connected'
          ? extension.autoModeEnabled
            ? 'Auto Mode 规则监听中，直连当前 Cluster'
            : '已登录连接，支持一键采纳或入草稿'
          : '扩展当前离线，采集记录暂存本地队列',
      statusLabel:
        extension.connectionStatus === 'connected' ? 'Connected' : 'Offline',
      statusTone:
        extension.connectionStatus === 'connected' ? 'emerald' : 'amber',
      metricLabel: 'Captures',
      metricValue: `${extCapturesForCluster} 条`,
      updatedAt: extension.recentCaptures[0]?.createdAt ?? cluster.lastTouchedAt,
      actionType: 'extension',
      primaryActionLabel: '扩展控制台',
      secondaryActionLabel: '配置',
    },
    {
      id: 'deploy_sharing',
      kicker: 'Deployment · Access',
      slug: cluster.sharedPublic ? 'team-shared-boundary' : 'private-workspace',
      title: cluster.sharedPublic ? '团队共享只读边界' : '私有单人工作区',
      subtitle: cluster.sharedPublic
        ? `${cluster.members.length} 位成员协作（只读成员不可裁决提案）`
        : `仅所有者可见材料细节与未裁决提案`,
      statusLabel: cluster.sharedPublic ? 'Shared' : 'Private',
      statusTone: cluster.sharedPublic ? 'emerald' : 'orange',
      metricLabel: 'Members',
      metricValue: `${cluster.members.length} 人`,
      updatedAt: cluster.lastTouchedAt,
      actionType: 'members',
      primaryActionLabel: '成员权限',
      secondaryActionLabel: 'Logs',
    },
    {
      id: 'deploy_sync',
      kicker: 'Deployment · Pipeline',
      slug: 'canonical-pipeline-store',
      title: '双轨口径化与云端归档',
      subtitle: `口径文档 ${canonicalCount} 份 · 云端原件 ${cloudAssetCount} 份`,
      statusLabel: pendingProposals.length > 0 ? `${pendingProposals.length} Pending` : 'Ready',
      statusTone: pendingProposals.length > 0 ? 'amber' : 'emerald',
      metricLabel: 'Indexed',
      metricValue: `${clusterItems.length} 份`,
      updatedAt: cluster.lastTouchedAt,
      actionType: 'sync',
      primaryActionLabel: '同步与导出',
      secondaryActionLabel: 'Logs',
    },
  ];

  return {
    root: {
      id: cluster.id,
      kicker: 'Cluster Core',
      slug: clusterSlug,
      title: cluster.name,
      subtitle: cluster.definition,
      statusLabel: cluster.needsRecompute ? 'Recompute' : 'Synced',
      statusTone: cluster.needsRecompute ? 'amber' : 'emerald',
      selectedCount: cluster.selectedSourceIds.length,
      totalCount: clusterItems.length,
      objectCount: clusterObjects.length,
      pendingCount: pendingProposals.length,
      lastTouchedAt: cluster.lastTouchedAt,
    },
    sourceBranches,
    deploymentTargets,
  };
}

export interface GeneratedIntroVariant {
  angleLabel: string;
  intro: string;
  nextIndex: number;
}

export function generateClusterIntroVariant(
  cluster: Cluster,
  clusterItems: Item[],
  clusterObjects: Item[],
  ownerName: string,
  currentDefinition: string,
  stepIndex: number
): GeneratedIntroVariant {
  const selectedItems = clusterItems.filter((it) =>
    cluster.selectedSourceIds.includes(it.id)
  );
  const activePool = selectedItems.length > 0 ? selectedItems : clusterItems;
  const domains = Array.from(
    new Set(activePool.map((it) => it.domain).filter(Boolean))
  ).slice(0, 3);
  const domainPhrase =
    domains.length > 0 ? domains.join('、') : '多源上下文协同';
  const sourceNames = Array.from(
    new Set(activePool.map((it) => it.sourceName).filter(Boolean))
  ).slice(0, 3);
  const sourcePhrase =
    sourceNames.length > 0 ? sourceNames.join(' / ') : '本地与云端材料';

  const answeredQs = cluster.questions.filter(
    (q) => q.supportingItemIds.length > 0
  );
  const openQs = cluster.questions.filter(
    (q) => q.supportingItemIds.length === 0
  );
  const topHighlightTitles = activePool
    .slice(0, 2)
    .map((it) => `「${it.title}」`)
    .join('与');
  const topObjectTitles = clusterObjects
    .slice(0, 2)
    .map((o) => `「${o.title}」`)
    .join('、');
  const draftCount = clusterItems.filter((it) => Boolean(it.isDraft)).length;
  const sharedCount = clusterItems.filter((it) => it.clusterIds.length > 1).length;

  const variants: Array<{ angleLabel: string; intro: string }> = [
    {
      angleLabel: '全景概览',
      intro: `${cluster.name}聚焦${domainPhrase}方向，当前已汇集 ${clusterItems.length} 份原始材料（其中 ${selectedItems.length} 份已纳入推理边界），沉淀 ${clusterObjects.length} 项结构化共识，并完成 ${answeredQs.length}/${cluster.questions.length} 项核心能力问题实证。`,
    },
    {
      angleLabel: '共识主线',
      intro:
        clusterObjects.length > 0
          ? `围绕「${cluster.name}」的核心推演已收敛出 ${clusterObjects.length} 项关键结论，重点依托${topObjectTitles}建立团队共享口径；所有变更均遵循「机器只提议、人裁决后生效」的边界治理原则。`
          : `「${cluster.name}」正处于原始证据聚合与能力问题对齐阶段，已围绕 ${cluster.questions.length} 项关键问题建立索引，待进一步裁决沉淀结构化决策对象。`,
    },
    {
      angleLabel: '证据版图',
      intro: `该项目主要采集自 ${sourcePhrase} 等渠道${topHighlightTitles ? `（含核心资料${topHighlightTitles}）` : ''}，覆盖${domainPhrase}领域的一手实证与规范文档，支持随时增删勾选来动态划定 AI 伴灵与外部代理的可见范围。`,
    },
    {
      angleLabel: '待解卡点',
      intro:
        openQs.length > 0
          ? `当前「${cluster.name}」仍保留 ${openQs.length} 项待补齐能力问题（如「${openQs[0].prompt}」）${draftCount > 0 ? `，另有 ${draftCount} 份随手草稿待转正归档` : ''}；优先围绕已实证线索推进下一轮验证即可收口。`
          : `「${cluster.name}」现有的 ${cluster.questions.length} 项能力问题均已挂接支撑材料${draftCount > 0 ? `，当前还有 ${draftCount} 份新捕获草稿等待人工审阅转正` : '，整体证据链条已闭环，可直接对外生成 Context Passport'}。`,
    },
    {
      angleLabel: '协同与交付',
      intro: `由 ${ownerName} 主导、共 ${cluster.members.length} 位成员参与的${cluster.sharedPublic ? '团队共享' : '个人专属'}上下文空间${sharedCount > 0 ? `（含 ${sharedCount} 份跨项目复用资料）` : ''}，可通过右侧工作台实时查阅项目文件树与来源—部署拓扑，并一键导出标准化携带卡。`,
    },
    {
      angleLabel: '精炼名片',
      intro: `${cluster.name}：以 ${selectedItems.length} 份高可信边界资料为底座、持续校准${domainPhrase}关键决策的活体项目记忆体。`,
    },
  ];

  // Ensure clicking repeatedly always produces a visibly different introduction
  let chosenIdx = ((stepIndex % variants.length) + variants.length) % variants.length;
  if (variants[chosenIdx].intro.trim() === currentDefinition.trim()) {
    chosenIdx = (chosenIdx + 1) % variants.length;
  }

  return {
    angleLabel: variants[chosenIdx].angleLabel,
    intro: variants[chosenIdx].intro,
    nextIndex: chosenIdx + 1,
  };
}

