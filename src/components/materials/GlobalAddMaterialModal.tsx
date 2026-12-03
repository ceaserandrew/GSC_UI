import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Cloud,
  Copy,
  FileText,
  FileUp,
  Flame,
  GitBranch,
  Image as ImageIcon,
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
  type IntakeTrack,
} from '../../utils/materialPipeline';
import { VerdictModal } from '../proposals/VerdictModal';
import {
  ActionButton,
  emitTactileToast,
  PendingMarker,
  useOverlayLifecycle,
} from '../ui/Primitives';

interface QueuedIntakeFile {
  localId: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  previewDataUrl?: string;
  width?: number;
  height?: number;
  isSvg?: boolean;
  textContent: string;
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

export const GlobalAddMaterialModal: React.FC = () => {
  const store = useGscStore();
  const isOpen = store.addMaterialModalOpen;

  const [targetClusterId, setTargetClusterId] = useState<string>('');
  const [queue, setQueue] = useState<QueuedIntakeFile[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteBody, setPasteBody] = useState('');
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
      // 关闭时复位临时队列与结果
      setQueue([]);
      setPhase('staging');
      setActiveStageIdx(0);
      setCompletedBatch(null);
      setPasteOpen(false);
      setPasteTitle('');
      setPasteBody('');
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

  if (!mounted) return null;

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

    if (nextItems.length > 0) {
      setQueue((prev) => [...prev, ...nextItems]);
      setPhase('staging');
    }
  };

  const handleLoadDemoSamples = () => {
    setReadError(null);
    const svgUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SAMPLE_LOGO_SVG)}`;
    const logoCls = classifyIntakeFile('gsc-brand-logo.svg', 'image/svg+xml');
    const mdCls = classifyIntakeFile('Q4-智能床垫门店访谈原稿.md', 'text/markdown');

    const demoQueue: QueuedIntakeFile[] = [
      {
        localId: `q_demo_logo_${Date.now().toString(36)}`,
        fileName: 'gsc-brand-logo.svg',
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
        localId: `q_demo_md_${Date.now().toString(36)}`,
        fileName: 'Q4-智能床垫门店访谈原稿.md',
        mimeType: 'text/markdown',
        fileSizeBytes: new Blob([SAMPLE_INTERVIEW_MD]).size,
        textContent: SAMPLE_INTERVIEW_MD,
        track: mdCls.track,
        autoReason: mdCls.reason,
        pipelineId: mdCls.suggestedPipelineId,
      },
    ];

    setQueue((prev) => [...prev, ...demoQueue]);
  };

  const handleAddPastedText = () => {
    const body = pasteBody.trim();
    if (!body) return;
    const rawName = (pasteTitle.trim() || '手写资料片段').replace(/\.md$/i, '') + '.md';
    const cls = classifyIntakeFile(rawName, 'text/markdown');
    setQueue((prev) => [
      ...prev,
      {
        localId: `q_paste_${Date.now().toString(36)}`,
        fileName: rawName,
        mimeType: 'text/markdown',
        fileSizeBytes: new Blob([body]).size,
        textContent: body,
        track: 'pipeline_canonical',
        autoReason: cls.reason,
        pipelineId: cls.suggestedPipelineId,
      },
    ]);
    setPasteTitle('');
    setPasteBody('');
    setPasteOpen(false);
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
            mimeType: entry.mimeType,
            fileSizeBytes: entry.fileSizeBytes,
            previewDataUrl: entry.previewDataUrl,
            width: entry.width,
            height: entry.height,
            isSvg: entry.isSvg,
            clusterId,
          });
          cloudItems.push(item);
        } else {
          const res = gscActions.submitFileToCanonicalPipeline({
            fileName: entry.fileName,
            fileSizeBytes: entry.fileSizeBytes,
            rawText: entry.textContent,
            pipelineId: entry.pipelineId,
            clusterId,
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

  const handleCopyUri = (uri: string) => {
    navigator.clipboard?.writeText(uri).catch(() => {});
    setCopiedUri(uri);
    emitTactileToast('云端引用地址已复制到剪贴板', 'success');
    window.setTimeout(() => setCopiedUri((c) => (c === uri ? null : c)), 1600);
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[3px] px-4 py-6 transition-opacity duration-[340ms] [transition-timing-function:var(--ease-glide)] ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={() => {
          if (phase !== 'processing') gscActions.closeAddMaterialModal();
        }}
        role="dialog"
        aria-modal="true"
        aria-label="全局添加资料"
      >
        <div
          className={`cf-card flex max-h-[88vh] w-full max-w-[800px] flex-col overflow-hidden transition-all duration-[460ms] [transition-timing-function:var(--ease-glide-lag)] will-change-transform ${
            visible
              ? 'opacity-100 translate-y-0 scale-100'
              : 'opacity-0 translate-y-7 scale-[0.96]'
          }`}
          style={{ boxShadow: 'var(--shadow-overlay)' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* 弹窗顶栏 */}
          <div className="flex items-start justify-between gap-4 border-b border-[var(--gsc-border)] px-6 py-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-[17px] font-semibold tracking-tight text-[var(--gsc-ink-primary)]">
                  添加资料
                </h2>
                <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                  · 双轨智能分流
                </span>
              </div>
              <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
                Logo 与必须保留视觉保真度的元素将托管为云端文件；文稿与数据经 Pipeline 统一口径后，在裁决采纳时销毁原始文档。
              </p>
            </div>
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

          {/* 弹窗主体 */}
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {phase === 'done' && completedBatch ? (
              <div className="space-y-5">
                <div className="cf-panel p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                      本批资料已分流处理完成
                    </div>
                    <p className="text-[12px] text-[var(--gsc-ink-secondary)] tabular-nums">
                      已托管 {completedBatch.cloudItems.length} 份云端视觉文件 · 已生成{' '}
                      {completedBatch.pipelineResults.length} 份待裁决口径化文档提案
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <ActionButton
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setQueue([]);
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
                        navigate(targetClusterId ? `/clusters/${targetClusterId}` : '/overview');
                      }}
                    >
                      <span>{targetClusterId ? '前往所属项目' : '去概览裁决'}</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </ActionButton>
                  </div>
                </div>

                {completedBatch.cloudItems.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                      <Cloud className="h-3.5 w-3.5 text-[var(--cf-blue)]" strokeWidth={1.6} />
                      <span>已写入云端视觉资产（高保真保留）</span>
                    </div>
                    <ul className="divide-y divide-[var(--gsc-border)] rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]">
                      {completedBatch.cloudItems.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div
                              className="h-10 w-10 shrink-0 rounded-[6px] border border-[var(--gsc-border)] flex items-center justify-center overflow-hidden p-1"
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
                            <div className="min-w-0 flex-1">
                              <div className="text-[13px] font-medium text-[var(--gsc-ink-primary)] truncate">
                                {item.title}
                              </div>
                              <div className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] truncate">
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
                                  {copiedUri === item.cloudAsset.uri ? '已复制链接' : '复制云端地址'}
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
                              在资料库查看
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
                      <span>已由 Pipeline 生成待裁决提案（采用后销毁原文档）</span>
                    </div>
                    <ul className="space-y-2">
                      {completedBatch.pipelineResults.map(({ proposal, pipelineName }) => {
                        const liveProp =
                          store.proposals.find((p) => p.id === proposal.id) ?? proposal;
                        const isResolved = liveProp.status !== 'pending';
                        return (
                          <li
                            key={proposal.id}
                            className="rounded-[8px] border border-[var(--gsc-tau)]/45 bg-[var(--gsc-surface)] p-3.5 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                                <span>{pipelineName}</span>
                                <span aria-hidden="true">·</span>
                                {liveProp.status === 'pending' ? (
                                  <PendingMarker />
                                ) : liveProp.status === 'accepted' ? (
                                  <span className="text-[var(--cf-orange)] font-medium">
                                    已采纳（原文档已销毁）
                                  </span>
                                ) : (
                                  <span>已跳过并清理暂存原件</span>
                                )}
                              </div>
                              {!isResolved && (
                                <div className="flex items-center gap-2">
                                  <ActionButton
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setVerdictTarget(liveProp)}
                                  >
                                    查看统一模板并裁决
                                  </ActionButton>
                                  <ActionButton
                                    size="sm"
                                    variant="tau"
                                    onClick={() =>
                                      gscActions.adjudicateProposal(liveProp.id, 'accepted')
                                    }
                                  >
                                    <Check className="h-3 w-3" strokeWidth={1.6} />
                                    <span>直接采用并丢弃原件</span>
                                  </ActionButton>
                                </div>
                              )}
                            </div>
                            <div className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)]">
                              {liveProp.title}
                            </div>
                            <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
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
              <div className="py-10 px-4 max-w-[520px] mx-auto space-y-5">
                <div className="text-center space-y-1.5">
                  <div className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                    正在执行双轨分流与口径归一化流水线…
                  </div>
                  <p className="text-[12.5px] text-[var(--gsc-ink-muted)]">
                    视觉文件正在写入云端存储；文档类文件正在统一模板字段，原始文档将等待你裁决后丢弃。
                  </p>
                </div>

                <div className="cf-panel p-4 space-y-3">
                  {['文件特征核验与编码归一', '噪声剥离与标准口径映射', '封装结构化提案与销毁清单'].map(
                    (stepLabel, idx) => {
                      const done = idx < activeStageIdx;
                      const current = idx === activeStageIdx;
                      return (
                        <div
                          key={stepLabel}
                          className="flex items-center justify-between text-[13px]"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-mono-tabular border ${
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
                          <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                            {done ? '完成' : current ? '处理中' : '排队'}
                          </span>
                        </div>
                      );
                    }
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* 归属项目 & 快捷操作条 */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <label
                      htmlFor="add-mat-cluster"
                      className="text-[12px] font-medium text-[var(--gsc-ink-muted)] whitespace-nowrap"
                    >
                      归属项目
                    </label>
                    <select
                      id="add-mat-cluster"
                      value={targetClusterId}
                      onChange={(e) => setTargetClusterId(e.target.value)}
                      className="cf-input-well h-8 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                    >
                      <option value="">暂不指定项目（全局资料库）</option>
                      {store.clusters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setPasteOpen((v) => !v)}
                    >
                      <FileText className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{pasteOpen ? '收起文本输入' : '粘贴文本片段'}</span>
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="outline"
                      onClick={handleLoadDemoSamples}
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[var(--gsc-tau)]" strokeWidth={1.5} />
                      <span>载入双轨演示样本</span>
                    </ActionButton>
                  </div>
                </div>

                {/* 拖拽上传主域 */}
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
                  className={`rounded-[8px] border border-dashed px-5 py-6 text-center transition-colors duration-150 ${
                    dragActive
                      ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)]'
                      : 'border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)]/60 hover:bg-[var(--gsc-surface-muted)]'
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
                  <div className="mx-auto flex max-w-[460px] flex-col items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-card)]">
                      <FileUp className="h-4 w-4" strokeWidth={1.6} />
                    </div>
                    <div className="space-y-1">
                      <div className="text-[13.5px] font-medium text-[var(--gsc-ink-primary)]">
                        拖拽多个文件到此，或从本机批量选取
                      </div>
                      <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                        支持 SVG / PNG / JPG 等视觉元素与 Markdown / TXT / CSV / JSON 等文档同批上传
                      </p>
                    </div>
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <span>选取本机文件</span>
                    </ActionButton>
                  </div>
                </div>

                {/* 可选纯文本粘贴抽屉 */}
                {pasteOpen && (
                  <div className="cf-panel p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-[var(--gsc-ink-primary)]">
                        快速追加文本段落（自动进入口径化流水线）
                      </span>
                      <button
                        type="button"
                        onClick={() => setPasteOpen(false)}
                        className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                        aria-label="关闭文本粘贴"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={pasteTitle}
                      onChange={(e) => setPasteTitle(e.target.value)}
                      placeholder="文档标题（如：周会产品评审纪要）"
                      className="cf-input-well w-full h-8 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                    <textarea
                      rows={3}
                      value={pasteBody}
                      onChange={(e) => setPasteBody(e.target.value)}
                      placeholder="粘贴凌乱的会议原话、零散记录或草稿内容…"
                      className="cf-input-well w-full rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-2 text-[12.5px] resize-y focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                    <div className="flex justify-end">
                      <ActionButton
                        size="sm"
                        variant="outline"
                        disabled={!pasteBody.trim()}
                        onClick={handleAddPastedText}
                      >
                        加入待处理队列
                      </ActionButton>
                    </div>
                  </div>
                )}

                {readError && (
                  <div className="rounded-[6px] border border-[var(--gsc-crimson)]/40 bg-[var(--gsc-crimson-soft)] px-3 py-2 text-[12px] text-[var(--gsc-crimson)]">
                    {readError}
                  </div>
                )}

                {/* 待处理队列：支持单文件轨道切换与 Pipeline 选型 */}
                {queue.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                      <span className="font-medium text-[var(--gsc-ink-primary)] tabular-nums">
                        待分流队列（{queue.length} 份）
                      </span>
                      <span className="text-[var(--gsc-ink-muted)] tabular-nums">
                        云端视觉原件 {cloudCount} 份 · Pipeline 口径化 {pipelineCount} 份
                      </span>
                    </div>

                    <ul className="divide-y divide-[var(--gsc-border)] rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]">
                      {queue.map((item) => {
                        const isCloud = item.track === 'cloud_visual';
                        return (
                          <li key={item.localId} className="p-3.5 space-y-2.5">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="flex items-start gap-3 min-w-0 flex-1">
                                <div
                                  className="h-10 w-10 shrink-0 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] flex items-center justify-center overflow-hidden p-1"
                                  style={
                                    isCloud && item.previewDataUrl
                                      ? {
                                          backgroundImage:
                                            'repeating-conic-gradient(var(--gsc-surface-muted) 0% 25%, transparent 0% 50%)',
                                          backgroundSize: '10px 10px',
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
                                    <FileText className="h-4 w-4 text-[var(--gsc-ink-muted)]" />
                                  )}
                                </div>

                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="text-[13px] font-medium text-[var(--gsc-ink-primary)] truncate">
                                      {item.fileName}
                                    </span>
                                    <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                                      {formatBytes(item.fileSizeBytes)}
                                    </span>
                                  </div>
                                  <p className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                                    {item.autoReason}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {/* 手动覆写分流轨道 */}
                                <div
                                  className="inline-flex items-center gap-0.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 text-[11px]"
                                  role="group"
                                  aria-label={`切换 ${item.fileName} 处理轨道`}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setQueue((prev) =>
                                        prev.map((q) =>
                                          q.localId === item.localId
                                            ? { ...q, track: 'cloud_visual' }
                                            : q
                                        )
                                      )
                                    }
                                    className={`inline-flex items-center gap-1 px-2.5 h-6 rounded-[4px] border whitespace-nowrap transition-all duration-75 cursor-pointer ${
                                      isCloud
                                        ? 'bg-[var(--gsc-surface)] border-[var(--cf-blue)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                                        : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                                    }`}
                                  >
                                    <Cloud className="h-3 w-3" strokeWidth={1.5} />
                                    <span>云端原件</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setQueue((prev) =>
                                        prev.map((q) =>
                                          q.localId === item.localId
                                            ? { ...q, track: 'pipeline_canonical' }
                                            : q
                                        )
                                      )
                                    }
                                    className={`inline-flex items-center gap-1 px-2.5 h-6 rounded-[4px] border whitespace-nowrap transition-all duration-75 cursor-pointer ${
                                      !isCloud
                                        ? 'bg-[var(--gsc-surface)] border-[var(--gsc-tau)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                                        : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                                    }`}
                                  >
                                    <GitBranch className="h-3 w-3" strokeWidth={1.5} />
                                    <span>口径化流水线</span>
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setQueue((prev) =>
                                      prev.filter((q) => q.localId !== item.localId)
                                    )
                                  }
                                  className="rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                                  aria-label={`移除 ${item.fileName}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                                </button>
                              </div>
                            </div>

                            {!isCloud ? (
                              <div className="flex flex-wrap items-center justify-between gap-2 pl-[52px]">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                                    选用 Pipeline
                                  </span>
                                  <select
                                    value={item.pipelineId}
                                    onChange={(e) => {
                                      const pid = e.target.value as PipelinePresetId;
                                      setQueue((prev) =>
                                        prev.map((q) =>
                                          q.localId === item.localId
                                            ? { ...q, pipelineId: pid }
                                            : q
                                        )
                                      );
                                    }}
                                    className="cf-input-well h-7 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2 text-[12px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                                  >
                                    {PIPELINE_PRESETS.map((preset) => (
                                      <option key={preset.id} value={preset.id}>
                                        {preset.name}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--gsc-tau)]">
                                  <Flame className="h-3 w-3" strokeWidth={1.5} />
                                  <span>提炼为标准文档后，待裁决采纳即销毁原件</span>
                                </span>
                              </div>
                            ) : (
                              <div className="pl-[52px] text-[11px] text-[var(--cf-blue)]">
                                将原样托管为云端视觉文件，生成缩略图与持久引用地址（不销毁原件）
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>

          {/* 弹窗底栏 */}
          {phase === 'staging' && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-6 py-3.5">
              <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                {queue.length === 0
                  ? '请先拖入文件、粘贴文本，或点击右上角载入演示样本'
                  : `已就绪 ${queue.length} 份资料：${cloudCount} 份云端托管，${pipelineCount} 份送入口径化流水线`}
              </span>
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
