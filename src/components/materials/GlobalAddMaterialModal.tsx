import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCheck,
  Cloud,
  Copy,
  Eye,
  FileCode2,
  FileSpreadsheet,
  FileText,
  FileUp,
  GitBranch,
  Globe,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type { Item, PipelinePresetId, Proposal } from '../../types/gsc';
import {
  classifyIntakeFile,
  formatBytes,
  getPipelinePreset,
  PIPELINE_PRESETS,
  readBrowserFileForIntake,
  runCanonicalPipeline,
  type IntakeTrack,
} from '../../utils/materialPipeline';
import { VerdictModal } from '../proposals/VerdictModal';
import {
  ActionButton,
  emitTactileToast,
  PendingMarker,
  useOverlayLifecycle,
} from '../ui/Primitives';

type IntakeMode = 'file' | 'paste' | 'url';
type VisualBackdrop = 'checker' | 'light' | 'dark';
type PipelinePreviewTab = 'canonical' | 'raw';

interface QueuedIntakeFile {
  localId: string;
  fileName: string;
  customTitle: string;
  mimeType: string;
  fileSizeBytes: number;
  previewDataUrl?: string;
  width?: number;
  height?: number;
  isSvg?: boolean;
  textContent: string;
  sourceUrl?: string;
  track: IntakeTrack;
  autoReason: string;
  pipelineId: PipelinePresetId;
}

interface CompletedBatchResult {
  cloudItems: Item[];
  pipelineResults: Array<{
    proposal: Proposal;
    ephemeralItem: Item;
    pipelineName: string;
  }>;
}

const SAMPLE_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none">
  <rect width="160" height="160" rx="28" fill="#09090B"/>
  <rect x="20" y="20" width="120" height="120" rx="18" stroke="#F6821F" stroke-width="4"/>
  <path d="M52 54H108V70H68V90H100V106H52V54Z" fill="#FFFFFF"/>
  <circle cx="104" cy="98" r="10" fill="#E35D94"/>
</svg>`;

const SAMPLE_INTERVIEW_MD = `# Q4 智能床垫线下体验复盘录音整理
[00:02:14] 受访者A（上海浦东门店店长）：
很多客户进店第一句话不是问传感器精度，而是担心旧床垫怎么搬走处理。
[00:05:40] 关键观测：
- 连续 3 周周末试睡 5 分钟以上的客户中，有 68% 会在现场询问旧床回收补贴。
- 对比组只放参数海报的门店，成单周期平均多出 9 天。
- 待确认分歧：电商团队仍认为首屏应主打双区独立温控曲线，而不是门店试睡预约。`;

const SAMPLE_METRICS_CSV = `store_city,trial_sessions,old_bed_inquiry_rate,avg_close_days,conversion_rate
Shanghai_Pudong,142,0.68,6.2,0.24
Hangzhou_Westlake,98,0.61,7.1,0.21
Beijing_Chaoyang,116,0.54,8.4,0.18
Chengdu_Taikooli,84,0.63,6.8,0.22
Shenzhen_Nanshan_PosterOnly,76,0.19,15.3,0.09`;

const SAMPLE_RFC_MD = `# RFC-024: Agent 上下文交接协议瘦身方案
## 背景与问题
目前跨 Agent 交接时全量附带原始网页全文与冗余日志，导致主推理上下文超载 34%。
## 拟定取舍
- 默认交接仅传递标准化 Object 与结构化摘要，视觉原件统一通过 gsc://cloud URI 引用。
- 当下游显式触发溯源时，再按 Item ID 延迟加载对应原始片段。
## 影响范围
需要同步调整 Cursor MCP 读接口与浏览器扩展自动归档规则。`;

const PASTE_TEMPLATES: Array<{
  label: string;
  title: string;
  body: string;
  pipelineId: PipelinePresetId;
}> = [
  {
    label: '访谈实证模板',
    title: '线下体验店客户访谈实录',
    pipelineId: 'interview_evidence',
    body: `[00:03:12] 访谈对象：门店资深顾问\n核心观察：\n- 试睡超过 5 分钟的用户中，超过六成率先询问售后与搬运方案。\n- 仅展示硬件参数表会导致转化犹豫期拉长。\n待核验：是否需要在预约页置顶“免费旧床回收”权益。`,
  },
  {
    label: '产品决策草稿',
    title: 'V2 知识入库双轨策略评审',
    pipelineId: 'product_decision',
    body: `目标约束：既要保留品牌视觉资产的原文件清晰度，又要防止凌乱原稿污染语义检索。\n拟定决策：视觉资产走云端引用，纯文本与表格经标准口径流水线清洗后销毁临时原稿。\n风险边界：流水线输出结果必须经过人工裁决确认才可写入正式库。`,
  },
  {
    label: '周会纪要模板',
    title: '周五跨团队对齐会纪要',
    pipelineId: 'fact_brief',
    body: `参会方：产品、算法、硬件供应链\n已确认结论：\n1. 下周优先上线供应链交期预测口径。\n2. 浏览器扩展离线队列默认保留 7 天。\n遗留待查：华东仓 Q4 安全库存系数尚缺最新实盘数据。`,
  },
];

function stripExtension(name: string): string {
  return name.replace(/\.[^/.]+$/, '').trim() || name;
}

function getFileVisualIcon(fileName: string, isVisual: boolean) {
  const lower = fileName.toLowerCase();
  if (isVisual) return ImageIcon;
  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.json')) {
    return FileSpreadsheet;
  }
  if (lower.endsWith('.md') || lower.endsWith('.yaml') || lower.endsWith('.yml')) {
    return FileCode2;
  }
  return FileText;
}

export const GlobalAddMaterialModal: React.FC = () => {
  const store = useGscStore();
  const isOpen = store.addMaterialModalOpen;

  const [targetClusterId, setTargetClusterId] = useState<string>('');
  const [queue, setQueue] = useState<QueuedIntakeFile[]>([]);
  const [selectedLocalId, setSelectedLocalId] = useState<string | null>(null);
  const [intakeMode, setIntakeMode] = useState<IntakeMode>('file');
  const [addingMoreOpen, setAddingMoreOpen] = useState(false);

  const [dragActive, setDragActive] = useState(false);
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteBody, setPasteBody] = useState('');
  const [pastePipeline, setPastePipeline] = useState<PipelinePresetId>('fact_brief');

  const [urlInput, setUrlInput] = useState('');
  const [urlTitle, setUrlTitle] = useState('');
  const [urlExcerpt, setUrlExcerpt] = useState('');
  const [urlPipeline, setUrlPipeline] = useState<PipelinePresetId>('fact_brief');

  const [visualBackdrop, setVisualBackdrop] = useState<VisualBackdrop>('checker');
  const [pipelinePreviewTab, setPipelinePreviewTab] = useState<PipelinePreviewTab>('canonical');
  const [readError, setReadError] = useState<string | null>(null);

  const [phase, setPhase] = useState<'staging' | 'processing' | 'done'>('staging');
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [completedBatch, setCompletedBatch] = useState<CompletedBatchResult | null>(null);
  const [copiedUri, setCopiedUri] = useState<string | null>(null);
  const [verdictTarget, setVerdictTarget] = useState<Proposal | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { mounted, visible } = useOverlayLifecycle(isOpen, 280);

  useEffect(() => {
    if (isOpen) {
      setTargetClusterId(store.addMaterialDefaultClusterId ?? '');
      setReadError(null);
      if (store.addMaterialPendingFiles && store.addMaterialPendingFiles.length > 0) {
        const filesToLoad = store.addMaterialPendingFiles;
        gscActions.consumeAddMaterialPendingFiles();
        void enqueueFiles(filesToLoad);
      }
    } else {
      setQueue([]);
      setSelectedLocalId(null);
      setIntakeMode('file');
      setAddingMoreOpen(false);
      setPhase('staging');
      setActiveStageIdx(0);
      setCompletedBatch(null);
      setPasteTitle('');
      setPasteBody('');
      setUrlInput('');
      setUrlTitle('');
      setUrlExcerpt('');
      setReadError(null);
      setVerdictTarget(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, store.addMaterialDefaultClusterId, store.addMaterialPendingFiles]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase !== 'processing' && !verdictTarget) {
        gscActions.closeAddMaterialModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, phase, verdictTarget]);

  const activeItem = useMemo(() => {
    if (queue.length === 0) return null;
    return queue.find((q) => q.localId === selectedLocalId) ?? queue[0];
  }, [queue, selectedLocalId]);

  const targetCluster = useMemo(
    () => store.clusters.find((c) => c.id === targetClusterId),
    [store.clusters, targetClusterId]
  );

  const liveCanonicalPreview = useMemo(() => {
    if (!activeItem || activeItem.track !== 'pipeline_canonical') return null;
    const base = runCanonicalPipeline({
      fileName: activeItem.fileName,
      fileSizeBytes: activeItem.fileSizeBytes,
      rawText: activeItem.textContent,
      pipelineId: activeItem.pipelineId,
      clusterName: targetCluster?.name,
    });
    const editedTitle = activeItem.customTitle.trim();
    return {
      ...base,
      title: editedTitle ? `${editedTitle}（标准口径）` : base.title,
    };
  }, [activeItem, targetCluster?.name]);

  if (!mounted) return null;

  const appendQueuedItems = (items: QueuedIntakeFile[]) => {
    if (items.length === 0) return;
    setQueue((prev) => [...prev, ...items]);
    setSelectedLocalId(items[0].localId);
    setAddingMoreOpen(false);
    setPhase('staging');
  };

  const enqueueFiles = async (fileList: FileList | File[]) => {
    setReadError(null);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const nextItems: QueuedIntakeFile[] = [];
    for (const file of files) {
      try {
        const parsed = await readBrowserFileForIntake(file);
        const cls = classifyIntakeFile(parsed.fileName, parsed.mimeType);
        nextItems.push({
          localId: `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          fileName: parsed.fileName,
          customTitle: stripExtension(parsed.fileName),
          mimeType: parsed.mimeType,
          fileSizeBytes: parsed.fileSizeBytes,
          previewDataUrl: parsed.previewDataUrl,
          width: parsed.width,
          height: parsed.height,
          isSvg: parsed.isSvg,
          textContent: parsed.textContent,
          track: cls.track,
          autoReason: cls.reason,
          pipelineId: cls.suggestedPipelineId,
        });
      } catch {
        setReadError(`文件「${file.name}」读取失败，请确认文件可读后重试。`);
      }
    }

    appendQueuedItems(nextItems);
  };

  const handleLoadSamplePack = (pack: 'dual' | 'csv' | 'rfc') => {
    setReadError(null);
    const nowTag = Date.now().toString(36);
    if (pack === 'dual') {
      const svgUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SAMPLE_LOGO_SVG)}`;
      const logoCls = classifyIntakeFile('gsc-brand-logo.svg', 'image/svg+xml');
      const mdCls = classifyIntakeFile('Q4-智能床垫门店访谈原稿.md', 'text/markdown');
      appendQueuedItems([
        {
          localId: `q_demo_logo_${nowTag}`,
          fileName: 'gsc-brand-logo.svg',
          customTitle: 'GSC 品牌主标识 SVG',
          mimeType: 'image/svg+xml',
          fileSizeBytes: SAMPLE_LOGO_SVG.length,
          previewDataUrl: svgUri,
          width: 160,
          height: 160,
          isSvg: true,
          textContent: SAMPLE_LOGO_SVG,
          track: logoCls.track,
          autoReason: logoCls.reason,
          pipelineId: logoCls.suggestedPipelineId,
        },
        {
          localId: `q_demo_md_${nowTag}`,
          fileName: 'Q4-智能床垫门店访谈原稿.md',
          customTitle: 'Q4 智能床垫门店访谈实录',
          mimeType: 'text/markdown',
          fileSizeBytes: new Blob([SAMPLE_INTERVIEW_MD]).size,
          textContent: SAMPLE_INTERVIEW_MD,
          track: mdCls.track,
          autoReason: mdCls.reason,
          pipelineId: mdCls.suggestedPipelineId,
        },
      ]);
      return;
    }

    if (pack === 'csv') {
      const csvCls = classifyIntakeFile('Q4_门店试睡转化指标.csv', 'text/csv');
      appendQueuedItems([
        {
          localId: `q_demo_csv_${nowTag}`,
          fileName: 'Q4_门店试睡转化指标.csv',
          customTitle: 'Q4 门店试睡与旧床询问转化指标',
          mimeType: 'text/csv',
          fileSizeBytes: new Blob([SAMPLE_METRICS_CSV]).size,
          textContent: SAMPLE_METRICS_CSV,
          track: csvCls.track,
          autoReason: csvCls.reason,
          pipelineId: csvCls.suggestedPipelineId,
        },
      ]);
      return;
    }

    const rfcCls = classifyIntakeFile('RFC-024-Agent交接协议瘦身.md', 'text/markdown');
    appendQueuedItems([
      {
        localId: `q_demo_rfc_${nowTag}`,
        fileName: 'RFC-024-Agent交接协议瘦身.md',
        customTitle: 'RFC-024 Agent 交接协议瘦身方案',
        mimeType: 'text/markdown',
        fileSizeBytes: new Blob([SAMPLE_RFC_MD]).size,
        textContent: SAMPLE_RFC_MD,
        track: rfcCls.track,
        autoReason: rfcCls.reason,
        pipelineId: rfcCls.suggestedPipelineId,
      },
    ]);
  };

  const handleAddPastedText = () => {
    const body = pasteBody.trim();
    if (!body) return;
    const cleanName = (pasteTitle.trim() || '手写资料片段').replace(/\.md$/i, '');
    const fileName = `${cleanName}.md`;
    appendQueuedItems([
      {
        localId: `q_paste_${Date.now().toString(36)}`,
        fileName,
        customTitle: cleanName,
        mimeType: 'text/markdown',
        fileSizeBytes: new Blob([body]).size,
        textContent: body,
        track: 'pipeline_canonical',
        autoReason: '手动速录文本 · 口径化流水线',
        pipelineId: pastePipeline,
      },
    ]);
    setPasteTitle('');
    setPasteBody('');
  };

  const handleAddWebUrl = () => {
    const rawUrl = urlInput.trim();
    if (!rawUrl) return;
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    let hostname = 'webpage';
    try {
      hostname = new URL(normalizedUrl).hostname.replace(/^www\./, '');
    } catch {
      setReadError('请输入有效的网页 URL（如 https://example.com/article）。');
      return;
    }
    setReadError(null);
    const derivedTitle = urlTitle.trim() || `${hostname} 网页摘录`;
    const body =
      urlExcerpt.trim() ||
      `网页来源：${normalizedUrl}\n摘要说明：已通过 GSC 网页摘录器捕获该页面核心语义，交由「${getPipelinePreset(urlPipeline).name}」整理为标准化背景资料。`;

    appendQueuedItems([
      {
        localId: `q_url_${Date.now().toString(36)}`,
        fileName: `${derivedTitle}.md`,
        customTitle: derivedTitle,
        mimeType: 'text/markdown',
        fileSizeBytes: new Blob([body]).size,
        textContent: body,
        sourceUrl: normalizedUrl,
        track: 'pipeline_canonical',
        autoReason: `网页来源 (${hostname}) · 口径化流水线`,
        pipelineId: urlPipeline,
      },
    ]);
    setUrlInput('');
    setUrlTitle('');
    setUrlExcerpt('');
  };

  const updateQueuedItem = (
    localId: string,
    updater: (prev: QueuedIntakeFile) => QueuedIntakeFile
  ) => {
    setQueue((prev) => prev.map((q) => (q.localId === localId ? updater(q) : q)));
  };

  const removeQueuedItem = (localId: string) => {
    setQueue((prev) => {
      const next = prev.filter((q) => q.localId !== localId);
      if (selectedLocalId === localId) {
        setSelectedLocalId(next[0]?.localId ?? null);
      }
      if (next.length === 0) {
        setAddingMoreOpen(false);
      }
      return next;
    });
  };

  const handleRunIntake = () => {
    if (queue.length === 0) return;

    const clusterId = targetClusterId || undefined;
    const hasPipeline = queue.some((q) => q.track === 'pipeline_canonical');

    const executeCommit = () => {
      const cloudItems: Item[] = [];
      const pipelineResults: CompletedBatchResult['pipelineResults'] = [];

      queue.forEach((entry) => {
        if (entry.track === 'cloud_visual') {
          const item = gscActions.ingestCloudVisualAsset({
            fileName: entry.fileName,
            customTitle: entry.customTitle,
            mimeType: entry.mimeType,
            fileSizeBytes: entry.fileSizeBytes,
            previewDataUrl: entry.previewDataUrl,
            width: entry.width,
            height: entry.height,
            isSvg: entry.isSvg,
            clusterId,
            sourceUrl: entry.sourceUrl,
          });
          cloudItems.push(item);
        } else {
          const res = gscActions.submitFileToCanonicalPipeline({
            fileName: entry.fileName,
            customTitle: entry.customTitle,
            fileSizeBytes: entry.fileSizeBytes,
            rawText: entry.textContent,
            pipelineId: entry.pipelineId,
            clusterId,
            sourceUrl: entry.sourceUrl,
          });
          pipelineResults.push({
            ...res,
            pipelineName: getPipelinePreset(entry.pipelineId).name,
          });
        }
      });

      setCompletedBatch({ cloudItems, pipelineResults });
      setPhase('done');
    };

    if (!hasPipeline || store.settings.reduceMotion) {
      executeCommit();
      return;
    }

    setPhase('processing');
    setActiveStageIdx(0);
    window.setTimeout(() => setActiveStageIdx(1), 240);
    window.setTimeout(() => setActiveStageIdx(2), 480);
    window.setTimeout(() => executeCommit(), 720);
  };

  const cloudCount = queue.filter((q) => q.track === 'cloud_visual').length;
  const pipelineCount = queue.filter((q) => q.track === 'pipeline_canonical').length;

  const pendingPipelineProposals = completedBatch
    ? completedBatch.pipelineResults
        .map((r) => store.proposals.find((p) => p.id === r.proposal.id) ?? r.proposal)
        .filter((p) => p.status === 'pending')
    : [];

  const handleAcceptAllProposals = () => {
    if (pendingPipelineProposals.length === 0) return;
    pendingPipelineProposals.forEach((p) => {
      gscActions.adjudicateProposal(p.id, 'accepted');
    });
    emitTactileToast(
      `已全部采用 ${pendingPipelineProposals.length} 份口径文档并清理临时原件`,
      'success'
    );
  };

  const handleCopyUri = (uri: string) => {
    navigator.clipboard?.writeText(uri).catch(() => {});
    setCopiedUri(uri);
    emitTactileToast('云端引用地址已复制到剪贴板', 'success');
    window.setTimeout(() => setCopiedUri((c) => (c === uri ? null : c)), 1600);
  };

  const renderIntakeForm = (compact = false) => (
    <div className="space-y-4">
      {/* 录入方式切换栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-1"
          role="tablist"
          aria-label="选择资料导入方式"
        >
          {[
            { id: 'file' as IntakeMode, label: '本地文件', icon: FileUp },
            { id: 'paste' as IntakeMode, label: '粘贴文本', icon: FileText },
            { id: 'url' as IntakeMode, label: '网页摘录', icon: Globe },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = intakeMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setIntakeMode(tab.id);
                  setReadError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-[12.5px] whitespace-nowrap cursor-pointer transition-all duration-150 ${
                  active
                    ? 'bg-[var(--gsc-surface)] font-semibold text-[var(--gsc-ink-primary)] shadow-[var(--shadow-card)]'
                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 快速演示样本入口 */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11.5px] text-[var(--gsc-ink-muted)] mr-1">快速试样：</span>
          <button
            type="button"
            onClick={() => handleLoadSamplePack('dual')}
            className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-tau)]/60 hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors whitespace-nowrap"
          >
            <Sparkles className="h-3 w-3 text-[var(--gsc-tau)]" strokeWidth={1.6} />
            <span>双轨混排示例</span>
          </button>
          <button
            type="button"
            onClick={() => handleLoadSamplePack('csv')}
            className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:border-[var(--cf-orange)]/60 hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3 w-3 text-[var(--cf-orange)]" strokeWidth={1.6} />
            <span>CSV 转化表</span>
          </button>
          <button
            type="button"
            onClick={() => handleLoadSamplePack('rfc')}
            className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:border-[var(--cf-blue)]/60 hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors whitespace-nowrap"
          >
            <FileCode2 className="h-3 w-3 text-[var(--cf-blue)]" strokeWidth={1.6} />
            <span>RFC 方案</span>
          </button>
        </div>
      </div>

      {intakeMode === 'file' && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              if (e.dataTransfer.files?.length) {
                void enqueueFiles(e.dataTransfer.files);
              }
            }}
            className={`cf-dot-grid relative rounded-[12px] border border-dashed transition-all duration-150 ${
              compact ? 'px-5 py-6' : 'px-6 py-10'
            } text-center ${
              dragActive
                ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)] scale-[1.005]'
                : 'border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)]/45 hover:border-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)]/70'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".svg,.png,.jpg,.jpeg,.webp,.gif,.md,.txt,.csv,.tsv,.json,.yaml,.yml,.pdf,.doc,.docx"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  void enqueueFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            <div className="mx-auto flex max-w-[480px] flex-col items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-card)]">
                <FileUp className="h-5 w-5" strokeWidth={1.5} />
              </div>
              <div className="space-y-1">
                <div className="text-[14.5px] font-semibold text-[var(--gsc-ink-primary)]">
                  拖拽文件到此，或从本机批量选取
                </div>
                <p className="text-[12.5px] text-[var(--gsc-ink-muted)]">
                  支持一次拖入多类混合资料，系统将自动识别格式并分配处理轨道
                </p>
              </div>
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>选取本机文件</span>
              </ActionButton>
            </div>
          </div>

          {/* 双轨能力说明条（仅非紧凑空白态展示） */}
          {!compact && (
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[var(--gsc-border)] rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]">
              <div className="p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]">
                  <Cloud className="h-4 w-4 text-[var(--cf-blue)]" strokeWidth={1.6} />
                  <span>轨道 A · 云端视觉资产托管</span>
                </div>
                <p className="text-[12px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                  针对 SVG / PNG / JPG / WebP 等视觉物料保留高保真云端原件，生成{' '}
                  <span className="font-mono-tabular text-[var(--gsc-ink-primary)]">gsc://</span>{' '}
                  引用地址并支持棋盘格/深浅底板校验。
                </p>
              </div>
              <div className="p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]">
                  <GitBranch className="h-4 w-4 text-[var(--gsc-tau)]" strokeWidth={1.6} />
                  <span>轨道 B · 口径化流水线与原件清理</span>
                </div>
                <p className="text-[12px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                  针对 Markdown / TXT / CSV / JSON 剥离时间轴与格式噪音，映射为统一口径文档，经人工裁决采纳后安全销毁临时原件。
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {intakeMode === 'paste' && (
        <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]">
              速录文本与会议纪要
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {PASTE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => {
                    setPasteTitle(tpl.title);
                    setPasteBody(tpl.body);
                    setPastePipeline(tpl.pipelineId);
                  }}
                  className="rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-2 py-1 text-[11px] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
                >
                  填入{tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={pasteTitle}
              onChange={(e) => setPasteTitle(e.target.value)}
              placeholder="文档标题（如：Q4 供应链评审纪要）"
              className="cf-input-well sm:col-span-7 h-9 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/50 px-3 text-[13px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
            />
            <select
              value={pastePipeline}
              onChange={(e) => setPastePipeline(e.target.value as PipelinePresetId)}
              aria-label="选择目标口径模板"
              className="cf-input-well sm:col-span-5 h-9 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/50 px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
            >
              {PIPELINE_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={compact ? 5 : 7}
            value={pasteBody}
            onChange={(e) => setPasteBody(e.target.value)}
            placeholder="直接粘贴凌乱的会议原话、零散记录、客户反馈或 Markdown 草稿，稍后可在右侧预览台实时查看清洗效果…"
            className="cf-input-well w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/40 px-3 py-2.5 text-[13px] leading-relaxed text-[var(--gsc-ink-primary)] resize-y focus:outline-none focus:border-[var(--cf-orange)]"
          />

          <div className="flex items-center justify-between gap-3">
            <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
              {pasteBody.trim().length} 字符 · 将自动进入「{getPipelinePreset(pastePipeline).name}」
            </span>
            <ActionButton
              size="sm"
              variant="cf-primary"
              disabled={!pasteBody.trim()}
              onClick={handleAddPastedText}
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>加入分流队列</span>
            </ActionButton>
          </div>
        </div>
      )}

      {intakeMode === 'url' && (
        <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-4 space-y-3.5">
          <div className="space-y-0.5">
            <div className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]">
              网页来源 URL 与摘录归档
            </div>
            <p className="text-[12px] text-[var(--gsc-ink-muted)]">
              为文档保留完整来源链接，后续在对象预览台可直接溯源回原网页。
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/research/article"
              className="cf-input-well sm:col-span-7 h-9 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/50 px-3 text-[13px] font-mono-tabular text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
            />
            <select
              value={urlPipeline}
              onChange={(e) => setUrlPipeline(e.target.value as PipelinePresetId)}
              aria-label="网页口径流水线"
              className="cf-input-well sm:col-span-5 h-9 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/50 px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
            >
              {PIPELINE_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            value={urlTitle}
            onChange={(e) => setUrlTitle(e.target.value)}
            placeholder="网页标题（可选，留空将自动从域名提取）"
            className="cf-input-well w-full h-9 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/50 px-3 text-[13px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
          />

          <textarea
            rows={compact ? 4 : 5}
            value={urlExcerpt}
            onChange={(e) => setUrlExcerpt(e.target.value)}
            placeholder="粘贴页面关键段落、技术结论或阅读批注（可选）…"
            className="cf-input-well w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/40 px-3 py-2.5 text-[13px] leading-relaxed text-[var(--gsc-ink-primary)] resize-y focus:outline-none focus:border-[var(--cf-orange)]"
          />

          <div className="flex items-center justify-end">
            <ActionButton
              size="sm"
              variant="cf-primary"
              disabled={!urlInput.trim()}
              onClick={handleAddWebUrl}
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>加入分流队列</span>
            </ActionButton>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <div
        className={`fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[4px] px-4 py-5 transition-opacity duration-[320ms] [transition-timing-function:var(--ease-glide)] ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={() => {
          if (phase !== 'processing') gscActions.closeAddMaterialModal();
        }}
        role="dialog"
        aria-modal="true"
        aria-label="全局添加与分流资料"
      >
        <div
          className={`cf-card flex max-h-[90vh] w-full max-w-[960px] flex-col overflow-hidden transition-all duration-[420ms] [transition-timing-function:var(--ease-glide-lag)] will-change-transform ${
            visible
              ? 'opacity-100 translate-y-0 scale-100'
              : 'opacity-0 translate-y-6 scale-[0.97]'
          }`}
          style={{ boxShadow: 'var(--shadow-overlay)' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* 弹窗顶栏 */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-6 py-4">
            <div className="min-w-0 space-y-0.5">
              <h2 className="text-[17px] font-semibold tracking-tight text-[var(--gsc-ink-primary)]">
                添加与分流资料
              </h2>
              <p className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
                视觉原件直入云端托管 · 文本与数据经流水线统一口径并安全清理原件
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {phase === 'staging' && (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="add-mat-cluster"
                    className="text-[12px] text-[var(--gsc-ink-muted)] whitespace-nowrap"
                  >
                    写入目标
                  </label>
                  <select
                    id="add-mat-cluster"
                    value={targetClusterId}
                    onChange={(e) => setTargetClusterId(e.target.value)}
                    className="cf-input-well h-8 max-w-[210px] rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                  >
                    <option value="">全局资料库（不绑定 Cluster）</option>
                    {store.clusters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                disabled={phase === 'processing'}
                onClick={() => gscActions.closeAddMaterialModal()}
                className="rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] disabled:opacity-40 cursor-pointer shrink-0"
                aria-label="关闭添加资料弹窗"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>
          </div>

          {/* 弹窗主体 */}
          <div className="flex-1 overflow-y-auto">
            {phase === 'done' && completedBatch ? (
              <div className="p-6 space-y-5">
                <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/50 px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                      <Check className="h-4 w-4 text-[var(--gsc-emerald)]" strokeWidth={2.2} />
                      <span>分流处理已完成</span>
                    </div>
                    <p className="text-[12.5px] text-[var(--gsc-ink-secondary)] tabular-nums">
                      云端视觉资产 {completedBatch.cloudItems.length} 份 · 待裁决口径提案{' '}
                      {completedBatch.pipelineResults.length} 份
                      {targetCluster ? ` · 目标工作区：${targetCluster.name}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {pendingPipelineProposals.length > 1 && (
                      <ActionButton
                        size="sm"
                        variant="tau"
                        onClick={handleAcceptAllProposals}
                      >
                        <CheckCheck className="h-3.5 w-3.5" strokeWidth={1.7} />
                        <span>一键全部采用 ({pendingPipelineProposals.length})</span>
                      </ActionButton>
                    )}
                    <ActionButton
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setQueue([]);
                        setSelectedLocalId(null);
                        setCompletedBatch(null);
                        setPhase('staging');
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>继续添加</span>
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="cf-primary"
                      onClick={() => {
                        gscActions.closeAddMaterialModal();
                        navigate(targetClusterId ? `/clusters/${targetClusterId}` : '/knowledge/objects');
                      }}
                    >
                      <span>{targetClusterId ? '前往所属 Cluster' : '前往知识库查看'}</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </ActionButton>
                  </div>
                </div>

                {completedBatch.cloudItems.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                      <Cloud className="h-3.5 w-3.5 text-[var(--cf-blue)]" strokeWidth={1.6} />
                      <span>已写入云端视觉资产 ({completedBatch.cloudItems.length})</span>
                    </div>
                    <ul className="divide-y divide-[var(--gsc-border)] rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]">
                      {completedBatch.cloudItems.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div
                              className="h-11 w-11 shrink-0 rounded-[7px] border border-[var(--gsc-border)] flex items-center justify-center overflow-hidden p-1"
                              style={{
                                backgroundImage:
                                  'repeating-conic-gradient(var(--gsc-surface-muted) 0% 25%, transparent 0% 50%)',
                                backgroundSize: '10px 10px',
                              }}
                            >
                              {item.cloudAsset?.previewDataUrl ? (
                                <img
                                  src={item.cloudAsset.previewDataUrl}
                                  alt={item.title}
                                  className="max-h-full max-w-full object-contain"
                                />
                              ) : (
                                <ImageIcon className="h-4 w-4 text-[var(--gsc-ink-muted)]" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="text-[13.5px] font-medium text-[var(--gsc-ink-primary)] truncate">
                                {item.title}
                              </div>
                              <div className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)] truncate">
                                {item.cloudAsset?.uri}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {item.cloudAsset?.uri && (
                              <ActionButton
                                size="sm"
                                variant="ghost"
                                onClick={() => handleCopyUri(item.cloudAsset!.uri)}
                              >
                                {copiedUri === item.cloudAsset.uri ? (
                                  <Check className="h-3 w-3 text-[var(--cf-orange)]" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                <span>
                                  {copiedUri === item.cloudAsset.uri ? '已复制' : '复制 URI'}
                                </span>
                              </ActionButton>
                            )}
                            <ActionButton
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                gscActions.closeAddMaterialModal();
                                navigate(`/raw/${item.id}`);
                              }}
                            >
                              <Eye className="h-3 w-3" strokeWidth={1.6} />
                              <span>打开预览</span>
                            </ActionButton>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {completedBatch.pipelineResults.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                      <Sparkles className="h-3.5 w-3.5 text-[var(--gsc-tau)]" strokeWidth={1.6} />
                      <span>口径化流水线提案 ({completedBatch.pipelineResults.length})</span>
                    </div>
                    <ul className="space-y-2.5">
                      {completedBatch.pipelineResults.map(({ proposal, pipelineName }) => {
                        const liveProp =
                          store.proposals.find((p) => p.id === proposal.id) ?? proposal;
                        const isResolved = liveProp.status !== 'pending';
                        const acceptedDoc =
                          liveProp.status === 'accepted'
                            ? store.items.find(
                                (i) =>
                                  i.category === 'object' &&
                                  i.storageMode === 'canonical_doc' &&
                                  i.title === liveProp.proposedValue
                              )
                            : undefined;

                        return (
                          <li
                            key={proposal.id}
                            className={`rounded-[10px] border p-4 space-y-2 transition-colors ${
                              liveProp.status === 'accepted'
                                ? 'border-[var(--gsc-emerald)]/35 bg-[var(--gsc-surface)]'
                                : 'border-[var(--gsc-tau)]/40 bg-[var(--gsc-surface)]'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                                <span>{pipelineName}</span>
                                <span aria-hidden="true">·</span>
                                {liveProp.status === 'pending' ? (
                                  <PendingMarker />
                                ) : liveProp.status === 'accepted' ? (
                                  <span className="text-[var(--gsc-emerald)] font-medium">
                                    已采纳 · 临时原件已清理
                                  </span>
                                ) : (
                                  <span>已跳过</span>
                                )}
                              </div>

                              {!isResolved ? (
                                <div className="flex items-center gap-2">
                                  <ActionButton
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                      gscActions.adjudicateProposal(liveProp.id, 'rejected')
                                    }
                                  >
                                    跳过
                                  </ActionButton>
                                  <ActionButton
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setVerdictTarget(liveProp)}
                                  >
                                    详细对照裁决
                                  </ActionButton>
                                  <ActionButton
                                    size="sm"
                                    variant="tau"
                                    onClick={() =>
                                      gscActions.adjudicateProposal(liveProp.id, 'accepted')
                                    }
                                  >
                                    <Check className="h-3 w-3" strokeWidth={1.7} />
                                    <span>直接采用</span>
                                  </ActionButton>
                                </div>
                              ) : acceptedDoc ? (
                                <ActionButton
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    gscActions.closeAddMaterialModal();
                                    navigate(`/knowledge/objects/${acceptedDoc.id}`);
                                  }}
                                >
                                  <Eye className="h-3 w-3" strokeWidth={1.6} />
                                  <span>在对象库查看</span>
                                </ActionButton>
                              ) : null}
                            </div>
                            <div className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                              {liveProp.title}
                            </div>
                            <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
                              {liveProp.impactScope}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            ) : phase === 'processing' ? (
              <div className="py-14 px-6 max-w-[540px] mx-auto space-y-6">
                <div className="text-center space-y-1.5">
                  <div className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
                    正在分流并整理 {queue.length} 份资料…
                  </div>
                  <p className="text-[12.5px] text-[var(--gsc-ink-muted)] tabular-nums">
                    云端视觉资产 {cloudCount} 份 · 口径化流水线 {pipelineCount} 份
                  </p>
                </div>

                {/* 平滑进度条 */}
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--gsc-surface-muted)]">
                  <div
                    className="h-full rounded-full bg-[var(--cf-orange)] transition-all duration-300 ease-out"
                    style={{
                      width: `${Math.min(100, ((activeStageIdx + 1) / 3) * 100)}%`,
                    }}
                  />
                </div>

                <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] divide-y divide-[var(--gsc-border)]">
                  {[
                    '文件格式识别与双轨分流核验',
                    '时间轴/格式噪音剥离与口径结构映射',
                    '封装结构化裁决提案与原件清理清单',
                  ].map((stepLabel, idx) => {
                    const done = idx < activeStageIdx;
                    const current = idx === activeStageIdx;
                    return (
                      <div
                        key={stepLabel}
                        className="flex items-center justify-between px-4 py-3 text-[13px]"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-mono-tabular border transition-colors ${
                              done
                                ? 'border-[var(--cf-orange)] bg-[var(--cf-orange)] text-white'
                                : current
                                ? 'border-[var(--gsc-tau)] text-[var(--gsc-tau)] font-semibold'
                                : 'border-[var(--gsc-border)] text-[var(--gsc-ink-muted)]'
                            }`}
                          >
                            {done ? '✓' : idx + 1}
                          </span>
                          <span
                            className={
                              current
                                ? 'font-medium text-[var(--gsc-ink-primary)]'
                                : done
                                ? 'text-[var(--gsc-ink-secondary)]'
                                : 'text-[var(--gsc-ink-muted)]'
                            }
                          >
                            {stepLabel}
                          </span>
                        </div>
                        <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                          {done ? '完成' : current ? '处理中' : '排队'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : queue.length === 0 ? (
              <div className="p-6 space-y-4">
                {renderIntakeForm(false)}
                {readError && (
                  <div className="rounded-[8px] border border-[var(--gsc-crimson)]/40 bg-[var(--gsc-crimson-soft)] px-3.5 py-2.5 text-[12.5px] text-[var(--gsc-crimson)]">
                    {readError}
                  </div>
                )}
              </div>
            ) : (
              /* 分流工作台双栏布局：左侧待处理队列 + 右侧实时预览与口径调节 */
              <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[460px]">
                {/* 左栏：待分流队列 */}
                <div className="lg:col-span-5 flex flex-col border-b lg:border-b-0 lg:border-r border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/25">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--gsc-border)] px-4 py-3">
                    <div className="flex items-center gap-2 text-[12.5px]">
                      <Layers className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)]" strokeWidth={1.6} />
                      <span className="font-semibold text-[var(--gsc-ink-primary)] tabular-nums">
                        待分流队列 ({queue.length})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAddingMoreOpen((v) => !v)}
                        className={`inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[11.5px] font-medium cursor-pointer transition-colors ${
                          addingMoreOpen
                            ? 'bg-[var(--gsc-surface)] text-[var(--cf-orange)] shadow-[var(--shadow-card)]'
                            : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)]'
                        }`}
                      >
                        <Plus className="h-3 w-3" strokeWidth={1.7} />
                        <span>{addingMoreOpen ? '收起添加' : '继续添置'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setQueue([]);
                          setSelectedLocalId(null);
                          setAddingMoreOpen(false);
                        }}
                        className="text-[11.5px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer px-1.5 py-1"
                      >
                        清空
                      </button>
                    </div>
                  </div>

                  {/* 快速补加文件抽屉 */}
                  {addingMoreOpen && (
                    <div className="border-b border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-3.5">
                      {renderIntakeForm(true)}
                    </div>
                  )}

                  {readError && (
                    <div className="m-3 rounded-[7px] border border-[var(--gsc-crimson)]/40 bg-[var(--gsc-crimson-soft)] px-3 py-2 text-[12px] text-[var(--gsc-crimson)]">
                      {readError}
                    </div>
                  )}

                  {/* 队列条目列表 */}
                  <ul
                    className="flex-1 overflow-y-auto divide-y divide-[var(--gsc-border)]"
                    role="listbox"
                    aria-label="待处理资料队列"
                  >
                    {queue.map((item) => {
                      const selected = activeItem?.localId === item.localId;
                      const isCloud = item.track === 'cloud_visual';
                      const Icon = getFileVisualIcon(item.fileName, isCloud);
                      const presetName = getPipelinePreset(item.pipelineId).name;

                      return (
                        <li
                          key={item.localId}
                          className={`group relative transition-colors ${
                            selected
                              ? 'bg-[var(--gsc-surface)]'
                              : 'hover:bg-[var(--gsc-surface)]/70'
                          }`}
                        >
                          <div
                            role="option"
                            aria-selected={selected}
                            tabIndex={0}
                            onClick={() => setSelectedLocalId(item.localId)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedLocalId(item.localId);
                              }
                            }}
                            className="flex items-start gap-3 px-4 py-3 pr-9 cursor-pointer focus:outline-none"
                          >
                            <div
                              className={`h-10 w-10 shrink-0 rounded-[7px] border flex items-center justify-center overflow-hidden p-1 ${
                                selected
                                  ? 'border-[var(--cf-orange)]/60'
                                  : 'border-[var(--gsc-border)]'
                              } bg-[var(--gsc-surface-muted)]`}
                              style={
                                isCloud && item.previewDataUrl
                                  ? {
                                      backgroundImage:
                                        'repeating-conic-gradient(var(--gsc-surface-muted) 0% 25%, transparent 0% 50%)',
                                      backgroundSize: '8px 8px',
                                    }
                                  : undefined
                              }
                            >
                              {item.previewDataUrl ? (
                                <img
                                  src={item.previewDataUrl}
                                  alt={item.fileName}
                                  className="max-h-full max-w-full object-contain"
                                />
                              ) : (
                                <Icon className="h-4 w-4 text-[var(--gsc-ink-muted)]" strokeWidth={1.6} />
                              )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="text-[13px] font-medium text-[var(--gsc-ink-primary)] truncate">
                                {item.customTitle || item.fileName}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--gsc-ink-muted)]">
                                <span
                                  className={`font-medium ${
                                    isCloud ? 'text-[var(--cf-blue)]' : 'text-[var(--gsc-tau)]'
                                  }`}
                                >
                                  {isCloud ? '云端原件' : presetName}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-tabular">
                                  {formatBytes(item.fileSizeBytes)}
                                </span>
                                {item.sourceUrl && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>网页摘录</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeQueuedItem(item.localId)}
                            className="absolute right-2.5 top-3 rounded-[5px] p-1 text-[var(--gsc-ink-muted)] opacity-70 hover:opacity-100 hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                            aria-label={`移除 ${item.fileName}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* 右栏：实时分流预览与参数台 */}
                {activeItem && (
                  <div className="lg:col-span-7 flex flex-col p-5 space-y-4 overflow-y-auto bg-[var(--gsc-surface)]">
                    {/* 标题修改与处理轨道切换 */}
                    <div className="space-y-3 pb-3.5 border-b border-[var(--gsc-border)]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[11.5px] text-[var(--gsc-ink-muted)] truncate">
                          原文件：{activeItem.fileName} ·{' '}
                          <span className="font-mono-tabular">
                            {formatBytes(activeItem.fileSizeBytes)}
                          </span>
                          {activeItem.width && activeItem.height ? (
                            <span className="font-mono-tabular">
                              {' '}
                              · {activeItem.width}×{activeItem.height} px
                            </span>
                          ) : null}
                        </div>

                        <div
                          className="inline-flex items-center gap-0.5 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 text-[11.5px]"
                          role="group"
                          aria-label="切换处理轨道"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              updateQueuedItem(activeItem.localId, (q) => ({
                                ...q,
                                track: 'cloud_visual',
                              }))
                            }
                            className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-[5px] whitespace-nowrap cursor-pointer transition-all ${
                              activeItem.track === 'cloud_visual'
                                ? 'bg-[var(--gsc-surface)] font-medium text-[var(--cf-blue)] shadow-[var(--shadow-card)]'
                                : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                            }`}
                          >
                            <Cloud className="h-3 w-3" strokeWidth={1.6} />
                            <span>云端原件</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateQueuedItem(activeItem.localId, (q) => ({
                                ...q,
                                track: 'pipeline_canonical',
                              }))
                            }
                            className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-[5px] whitespace-nowrap cursor-pointer transition-all ${
                              activeItem.track === 'pipeline_canonical'
                                ? 'bg-[var(--gsc-surface)] font-medium text-[var(--gsc-tau)] shadow-[var(--shadow-card)]'
                                : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                            }`}
                          >
                            <GitBranch className="h-3 w-3" strokeWidth={1.6} />
                            <span>口径化流水线</span>
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="active-item-custom-title"
                          className="text-[11.5px] font-medium text-[var(--gsc-ink-muted)]"
                        >
                          入库标题（可随时微调）
                        </label>
                        <input
                          id="active-item-custom-title"
                          type="text"
                          value={activeItem.customTitle}
                          onChange={(e) =>
                            updateQueuedItem(activeItem.localId, (q) => ({
                              ...q,
                              customTitle: e.target.value,
                            }))
                          }
                          placeholder={stripExtension(activeItem.fileName)}
                          className="cf-input-well w-full h-9 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 px-3 text-[13.5px] font-medium text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                        />
                      </div>
                    </div>

                    {activeItem.track === 'cloud_visual' ? (
                      /* 轨道 A：云端视觉原件校验台 */
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                            视觉高保真底板校验
                          </span>
                          <div className="inline-flex items-center gap-0.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 text-[11px]">
                            {[
                              { id: 'checker' as VisualBackdrop, label: '棋盘格' },
                              { id: 'light' as VisualBackdrop, label: '浅色底' },
                              { id: 'dark' as VisualBackdrop, label: '深色底' },
                            ].map((mode) => (
                              <button
                                key={mode.id}
                                type="button"
                                onClick={() => setVisualBackdrop(mode.id)}
                                className={`px-2 py-1 rounded-[4px] cursor-pointer transition-colors ${
                                  visualBackdrop === mode.id
                                    ? 'bg-[var(--gsc-surface)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-card)]'
                                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                                }`}
                              >
                                {mode.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div
                          className={`flex h-[220px] items-center justify-center rounded-[10px] border border-[var(--gsc-border)] p-6 overflow-hidden ${
                            visualBackdrop === 'dark'
                              ? 'bg-[#111114]'
                              : visualBackdrop === 'light'
                              ? 'bg-[#FFFFFF]'
                              : ''
                          }`}
                          style={
                            visualBackdrop === 'checker'
                              ? {
                                  backgroundImage:
                                    'repeating-conic-gradient(var(--gsc-surface-muted) 0% 25%, var(--gsc-surface) 0% 50%)',
                                  backgroundSize: '18px 18px',
                                }
                              : undefined
                          }
                        >
                          {activeItem.previewDataUrl ? (
                            <img
                              src={activeItem.previewDataUrl}
                              alt={activeItem.customTitle || activeItem.fileName}
                              className="max-h-full max-w-full object-contain"
                            />
                          ) : (
                            <div className="text-center space-y-1.5 text-[var(--gsc-ink-muted)]">
                              <ImageIcon className="h-8 w-8 mx-auto" strokeWidth={1.4} />
                              <div className="text-[12px]">非像素预览格式（将保留原始二进制文件）</div>
                            </div>
                          )}
                        </div>

                        <div className="rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/40 px-4 py-3 space-y-1.5 text-[12px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[var(--gsc-ink-muted)]">云端永久 URI 预览</span>
                            <span className="font-mono-tabular text-[var(--cf-blue)] truncate">
                              gsc://cloud/visual-assets/{(activeItem.customTitle || 'asset').slice(0, 20)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[var(--gsc-ink-muted)]">原件保留策略</span>
                            <span className="text-[var(--gsc-ink-secondary)]">
                              不压缩 SVG / 高保真保留原件供跨 Agent 引用
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      /* 轨道 B：口径化流水线参数与实时产出对比 */
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <div className="text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                            选择标准化流水线模板
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {PIPELINE_PRESETS.map((preset) => {
                              const selected = activeItem.pipelineId === preset.id;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  onClick={() =>
                                    updateQueuedItem(activeItem.localId, (q) => ({
                                      ...q,
                                      pipelineId: preset.id,
                                    }))
                                  }
                                  className={`rounded-[8px] border p-2.5 text-left cursor-pointer transition-all ${
                                    selected
                                      ? 'border-[var(--gsc-tau)] bg-[var(--gsc-surface)] ring-1 ring-[var(--gsc-tau)]/20'
                                      : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 hover:border-[var(--gsc-border-strong)]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                                      {preset.name}
                                    </span>
                                    <span className="text-[10.5px] text-[var(--gsc-ink-muted)] shrink-0">
                                      {preset.outputAxis}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-[11px] text-[var(--gsc-ink-muted)] line-clamp-1">
                                    {preset.description}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* 实时清洗前后对照 */}
                        <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] overflow-hidden">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 px-3.5 py-2">
                            <div className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--gsc-canvas)]/70 p-0.5 border border-[var(--gsc-border)]">
                              <button
                                type="button"
                                onClick={() => setPipelinePreviewTab('canonical')}
                                className={`px-2.5 py-1 rounded-[4px] text-[11.5px] cursor-pointer transition-colors ${
                                  pipelinePreviewTab === 'canonical'
                                    ? 'bg-[var(--gsc-surface)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-card)]'
                                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                                }`}
                              >
                                标准化输出预览
                              </button>
                              <button
                                type="button"
                                onClick={() => setPipelinePreviewTab('raw')}
                                className={`px-2.5 py-1 rounded-[4px] text-[11.5px] cursor-pointer transition-colors ${
                                  pipelinePreviewTab === 'raw'
                                    ? 'bg-[var(--gsc-surface)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-card)]'
                                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                                }`}
                              >
                                原始输入对照
                              </button>
                            </div>

                            <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                              裁决采纳后将安全销毁原始临时文档
                            </span>
                          </div>

                          <div className="max-h-[210px] overflow-y-auto p-3.5 text-[12.5px] leading-relaxed">
                            {pipelinePreviewTab === 'canonical' && liveCanonicalPreview ? (
                              <div className="space-y-2.5">
                                <div className="space-y-0.5">
                                  <div className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)]">
                                    {liveCanonicalPreview.title}
                                  </div>
                                  <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                                    {liveCanonicalPreview.domain} · {liveCanonicalPreview.axis} ·{' '}
                                    {liveCanonicalPreview.canonicalTemplate}
                                  </div>
                                </div>
                                <pre className="whitespace-pre-wrap font-sans text-[12px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                                  {liveCanonicalPreview.content}
                                </pre>
                              </div>
                            ) : (
                              <pre className="whitespace-pre-wrap font-mono-tabular text-[11.5px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                                {activeItem.textContent}
                              </pre>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 弹窗底栏 */}
          {phase === 'staging' && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-6 py-3.5">
              <div className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                {queue.length === 0
                  ? '可上传文件、粘贴纪要或抓取网页链接，并支持一键载入演示样本'
                  : `队列共 ${queue.length} 份：云端视觉 ${cloudCount} 份 · 口径化流水线 ${pipelineCount} 份`}
              </div>
              <div className="flex items-center gap-2">
                <ActionButton
                  variant="outline"
                  onClick={() => gscActions.closeAddMaterialModal()}
                >
                  取消
                </ActionButton>
                <ActionButton
                  variant="cf-primary"
                  disabled={queue.length === 0}
                  onClick={handleRunIntake}
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span>
                    {queue.length > 0 ? `开始分流处理 (${queue.length})` : '开始分流处理'}
                  </span>
                </ActionButton>
              </div>
            </div>
          )}
        </div>
      </div>

      <VerdictModal
        proposal={verdictTarget}
        onClose={() => setVerdictTarget(null)}
        onAdjudicate={(id, decision) => gscActions.adjudicateProposal(id, decision)}
      />
    </>
  );
};
