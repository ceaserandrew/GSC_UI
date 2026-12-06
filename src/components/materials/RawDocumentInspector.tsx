import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Cloud,
  Copy,
  ExternalLink,
  FolderPlus,
  Globe,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  PanelRightClose,
  Pencil,
  Quote,
  Sparkles,
  StickyNote,
} from 'lucide-react';
import { ActionButton, emitTactileToast } from '../ui/Primitives';
import { MaterialFormatLogo } from '../ui/MaterialFormatLogo';
import { getKindLabel } from '../ui/TypeIcon';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type { Item } from '../../types/gsc';
import { formatBytes } from '../../utils/materialPipeline';
import { formatRelativeTime } from '../../utils/time';

interface RawDocumentInspectorProps {
  item?: Item;
  isFocusMode: boolean;
  onToggleFocusMode: () => void;
  onCollapseRight: () => void;
}

export type DocBlock =
  | { type: 'section'; title: string }
  | { type: 'excerpt'; text: string }
  | { type: 'note'; text: string }
  | { type: 'conclusion'; label: string; text: string }
  | { type: 'dialogue'; speaker: string; text: string }
  | { type: 'ordered'; items: { num: string; text: string }[] }
  | { type: 'bullet'; items: string[] }
  | { type: 'paragraph'; text: string };

export interface ParsedDocumentContent {
  extractedSourceUrl?: string;
  extractedCaptureMode?: string;
  blocks: DocBlock[];
}

export function parseStructuredContent(item: Item): ParsedDocumentContent {
  const raw = (item.content || '').trim();
  if (!raw) return { blocks: [] };

  let extractedSourceUrl = item.sourceUrl;
  let extractedCaptureMode: string | undefined;

  const paragraphs = raw.split(/\n{2,}/);
  const blocks: DocBlock[] = [];

  for (let idx = 0; idx < paragraphs.length; idx++) {
    const chunk = paragraphs[idx].trim();
    if (!chunk) continue;

    // 1. 提取浏览拓展元数据行，升格至顶部 Provenance Well，不在正文重复堆砌
    if (/^来源地址：/.test(chunk)) {
      const urlVal = chunk.replace(/^来源地址：/, '').trim();
      if (!extractedSourceUrl && urlVal) extractedSourceUrl = urlVal;
      continue;
    }
    if (/^采集模式：/.test(chunk)) {
      extractedCaptureMode = chunk.replace(/^采集模式：/, '').trim();
      continue;
    }

    // 2. 划选核心摘录
    if (/^划选核心摘录：\n?/.test(chunk)) {
      const excerptBody = chunk
        .replace(/^划选核心摘录：\n?/, '')
        .replace(/^「/, '')
        .replace(/」$/, '')
        .trim();
      if (excerptBody) {
        blocks.push({ type: 'excerpt', text: excerptBody });
      }
      continue;
    }

    // 3. 附言备忘
    if (/^附言备忘：/.test(chunk)) {
      const noteBody = chunk.replace(/^附言备忘：/, '').trim();
      if (noteBody) {
        blocks.push({ type: 'note', text: noteBody });
      }
      continue;
    }

    // 4. 逐行解析块内结构（小标题、编号列表、无序列表、说话人轮次、结论）
    const lines = chunk
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    let i = 0;
    while (i < lines.length) {
      const line = lines[i];

      // 「正文摘要：」如果后面紧跟正文，转为小节标题
      if (/^(正文摘要|核心发现|关键原话摘录|原话归类统计|BOM 关键对比[^：]*|会议共识|要点梳理)：$/.test(line)) {
        blocks.push({ type: 'section', title: line.replace(/：$/, '') });
        i++;
        continue;
      }

      // 任意短小节标题（末尾是中文冒号，且后面还有同块内容）
      if (line.length <= 28 && line.endsWith('：') && i < lines.length - 1) {
        blocks.push({ type: 'section', title: line.replace(/：$/, '') });
        i++;
        continue;
      }

      // 结论 / 启示高亮块
      const conclusionMatch = line.match(/^(结论指向|结论|启示|最终结论|核心判断)：\s*(.+)$/);
      if (conclusionMatch) {
        blocks.push({
          type: 'conclusion',
          label: conclusionMatch[1],
          text: conclusionMatch[2],
        });
        i++;
        continue;
      }

      // 有序列表聚集
      if (/^\d+[.、]\s+/.test(line)) {
        const listItems: { num: string; text: string }[] = [];
        while (i < lines.length) {
          const m = lines[i].match(/^(\d+)[.、]\s+(.+)$/);
          if (!m) break;
          listItems.push({ num: m[1].padStart(2, '0'), text: m[2] });
          i++;
        }
        blocks.push({ type: 'ordered', items: listItems });
        continue;
      }

      // 无序列表聚集
      if (/^[-•·]\s+/.test(line)) {
        const bulletItems: string[] = [];
        while (i < lines.length) {
          const m = lines[i].match(/^[-•·]\s+(.+)$/);
          if (!m) break;
          bulletItems.push(m[1]);
          i++;
        }
        blocks.push({ type: 'bullet', items: bulletItems });
        continue;
      }

      // 对话说话人轮次（如 Ceaser：... / Moelink：... / CHORD：...）
      const speakerMatch = line.match(/^([A-Za-z\u4e00-\u9fa5·_\-]{2,18})：\s*(.+)$/);
      if (
        speakerMatch &&
        (item.kind === 'conversation' ||
          ['Ceaser', 'Moelink', 'CHORD', '用户', '受访者', '主持人'].includes(
            speakerMatch[1]
          ))
      ) {
        blocks.push({
          type: 'dialogue',
          speaker: speakerMatch[1],
          text: speakerMatch[2],
        });
        i++;
        continue;
      }

      // 普通段落：若上一行也是普通段落且未触发其他规则，单独成段保持呼吸感
      blocks.push({ type: 'paragraph', text: line });
      i++;
    }
  }

  return {
    extractedSourceUrl,
    extractedCaptureMode,
    blocks,
  };
}

export const RawDocumentInspector: React.FC<RawDocumentInspectorProps> = ({
  item,
  isFocusMode,
  onToggleFocusMode,
  onCollapseRight,
}) => {
  const store = useGscStore();
  const [previewSurfaceDark, setPreviewSurfaceDark] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'uri' | 'url' | 'body' | null>(null);
  const [clusterPickerOpen, setClusterPickerOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');

  const author = useMemo(
    () => (item ? store.users.find((u) => u.id === item.authorId) : undefined),
    [item, store.users]
  );

  const parsed = useMemo(
    () => (item ? parseStructuredContent(item) : { blocks: [] }),
    [item]
  );

  const copyWithFeedback = (text: string, key: 'uri' | 'url' | 'body', toastLabel: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    emitTactileToast(toastLabel, 'success');
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1600);
  };

  if (!item) {
    return (
      <div className="gsc-doc-stage flex h-full flex-col">
        <div className="cf-glass-bar flex h-12 shrink-0 items-center justify-between border-b border-[var(--gsc-border)] px-5">
          <span className="text-[12.5px] font-medium text-[var(--gsc-ink-muted)]">
            文档阅读器
          </span>
          <button
            type="button"
            onClick={onCollapseRight}
            className="cf-keycap rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
            title="收起文档面板"
            aria-label="收起文档面板"
          >
            <PanelRightClose className="h-4 w-4" strokeWidth={1.7} />
          </button>
        </div>
        <div className="flex flex-1 items-center justify-center p-8 text-center">
          <p className="text-[13.5px] text-[var(--gsc-ink-muted)]">
            从左侧材料列表中选择任意条目，即可在此阅读完整结构化正文与来源脉络。
          </p>
        </div>
      </div>
    );
  }

  const showSummaryCallout =
    Boolean(item.summary?.trim()) &&
    !item.content.trim().startsWith(item.summary.trim().slice(0, 28));

  const linkedClusters = item.clusterIds
    .map((cid) => store.clusters.find((c) => c.id === cid))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const unlinkedClusters = store.clusters.filter(
    (c) => !item.clusterIds.includes(c.id)
  );

  return (
    <div className="gsc-doc-stage flex h-full min-w-0 flex-col overflow-hidden">
      {/* 顶部磨砂玻璃工具栏 */}
      <header className="cf-glass-bar flex h-12 shrink-0 items-center justify-between gap-4 border-b border-[var(--gsc-border)] px-5">
        <div className="flex items-center gap-2.5 min-w-0 text-[12px] text-[var(--gsc-ink-secondary)]">
          {item.storageMode === 'cloud_visual' ? (
            <Cloud className="h-3.5 w-3.5 text-[var(--cf-blue)] shrink-0" strokeWidth={1.7} />
          ) : (
            <MaterialFormatLogo item={item} size={18} />
          )}
          <span className="font-medium text-[var(--gsc-ink-primary)] shrink-0">
            {item.storageMode === 'cloud_visual'
              ? '云端视觉资产'
              : getKindLabel(item.kind)}
          </span>
          <span aria-hidden="true" className="text-[var(--gsc-border-strong)]">
            ·
          </span>
          <span className="truncate">{item.domain}</span>
          {item.axis && (
            <>
              <span aria-hidden="true" className="text-[var(--gsc-border-strong)]">
                ·
              </span>
              <span className="shrink-0 text-[var(--gsc-ink-muted)]">
                {item.axis}轴
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              copyWithFeedback(
                `${item.title}\n\n${item.content}`,
                'body',
                '已复制完整材料文本'
              )
            }
            className="cf-keycap inline-flex h-7 items-center gap-1.5 rounded-[6px] border border-transparent px-2 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            title="复制正文"
          >
            {copiedKey === 'body' ? (
              <Check className="h-3.5 w-3.5 text-[var(--gsc-emerald)]" />
            ) : (
              <Copy className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
            <span className="hidden sm:inline">
              {copiedKey === 'body' ? '已复制' : '复制全文'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleFocusMode}
            className={`cf-keycap inline-flex h-7 items-center gap-1.5 rounded-[6px] border px-2 text-[11.5px] font-medium transition-colors cursor-pointer ${
              isFocusMode
                ? 'border-[var(--cf-orange)]/45 bg-[var(--cf-orange-soft)] text-[var(--gsc-ink-primary)]'
                : 'border-transparent text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)]'
            }`}
            title={isFocusMode ? '还原三栏工作台' : '专注阅读（收起左侧筛选与列表）'}
          >
            {isFocusMode ? (
              <Minimize2 className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={1.7} />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
            <span className="hidden xl:inline">
              {isFocusMode ? '退出专注' : '专注阅读'}
            </span>
          </button>

          <button
            type="button"
            onClick={onCollapseRight}
            className="cf-keycap inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            title="收起文档子页"
            aria-label="收起文档子页"
          >
            <PanelRightClose className="h-4 w-4" strokeWidth={1.7} />
          </button>
        </div>
      </header>

      {/* 可独立滚动的精致阅读画布 */}
      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8 sm:py-8">
        <article className="gsc-doc-sheet mx-auto max-w-[740px] p-6 sm:p-9 space-y-6">
          {/* 1. Editorial Masthead */}
          <header className="space-y-4 border-b border-[var(--gsc-border-subtle)] pb-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                {author && (
                  <span className="inline-flex items-center gap-1.5 text-[var(--gsc-ink-secondary)] font-medium">
                    <span
                      className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[9.5px] font-semibold text-white"
                      style={{ backgroundColor: author.color }}
                    >
                      {author.initial}
                    </span>
                    <span>{author.name}</span>
                  </span>
                )}
                {author && <span aria-hidden="true">·</span>}
                <span className="truncate">{item.sourceName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {formatRelativeTime(item.lastTouchedAt)}
                </span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {item.isDraft && (
                  <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--gsc-tau)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-tau)]" />
                    <span>草稿上下文</span>
                  </span>
                )}
                {item.pipelineMeta && (
                  <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--gsc-emerald)]">
                    <Sparkles className="h-3 w-3" />
                    <span>{item.pipelineMeta.pipelineName}</span>
                  </span>
                )}
              </div>
            </div>

            {editingTitle ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && titleDraft.trim()) {
                      gscActions.renameItem(item.id, titleDraft.trim());
                      setEditingTitle(false);
                      emitTactileToast('已更新材料标题', 'success');
                    } else if (e.key === 'Escape') {
                      setEditingTitle(false);
                    }
                  }}
                  autoFocus
                  className="cf-input-well flex-1 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-3 py-1.5 text-[18px] font-semibold text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                />
                <ActionButton
                  size="sm"
                  variant="cf-primary"
                  onClick={() => {
                    if (titleDraft.trim()) {
                      gscActions.renameItem(item.id, titleDraft.trim());
                      emitTactileToast('已更新材料标题', 'success');
                    }
                    setEditingTitle(false);
                  }}
                >
                  保存
                </ActionButton>
              </div>
            ) : (
              <div className="group/title flex items-start justify-between gap-3">
                <h1 className="text-[23px] sm:text-[26px] font-semibold leading-[1.28] tracking-[-0.015em] text-[var(--gsc-ink-primary)] [text-wrap:balance]">
                  {item.title}
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    setTitleDraft(item.title);
                    setEditingTitle(true);
                  }}
                  className="mt-1 shrink-0 rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] opacity-0 group-hover/title:opacity-100 focus-visible:opacity-100 hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-opacity cursor-pointer"
                  title="重命名标题"
                  aria-label="重命名标题"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* 网页来源地址条（消除原文里生硬的“来源地址：https://...”纯文本行） */}
            {(parsed.extractedSourceUrl || parsed.extractedCaptureMode) && (
              <div className="gsc-inner-well rounded-[10px] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--cf-blue)]" strokeWidth={1.7} />
                  {parsed.extractedSourceUrl ? (
                    <a
                      href={parsed.extractedSourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono-tabular text-[12px] text-[var(--cf-blue)] hover:underline truncate inline-flex items-center gap-1"
                    >
                      <span className="truncate">{parsed.extractedSourceUrl}</span>
                      <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
                    </a>
                  ) : (
                    <span className="text-[12px] text-[var(--gsc-ink-secondary)]">
                      {item.sourceName}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {parsed.extractedCaptureMode && (
                    <span className="text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]">
                      {parsed.extractedCaptureMode}
                    </span>
                  )}
                  {parsed.extractedSourceUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        copyWithFeedback(
                          parsed.extractedSourceUrl!,
                          'url',
                          '已复制来源网址'
                        )
                      }
                      className="rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/80 px-2 py-0.5 text-[11px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      {copiedKey === 'url' ? '已复制' : '复制链接'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 核心摘要导语卡 */}
            {showSummaryCallout && (
              <div className="rounded-[12px] border border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface-muted)]/65 px-4 py-3.5 space-y-1.5">
                <div className="text-[11px] font-semibold tracking-wider text-[var(--gsc-ink-muted)]">
                  核心摘要
                </div>
                <p className="text-[14px] leading-[1.7] text-[var(--gsc-ink-secondary)]">
                  {item.summary}
                </p>
              </div>
            )}
          </header>

          {/* 2. 云端视觉资产高保真预览舞台 */}
          {item.cloudAsset && (
            <section aria-label="视觉预览" className="space-y-2.5">
              <div className="flex items-center justify-between text-[12px] text-[var(--gsc-ink-muted)]">
                <span className="font-medium">视觉高保真预览</span>
                <button
                  type="button"
                  onClick={() => setPreviewSurfaceDark((v) => !v)}
                  className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                >
                  {previewSurfaceDark ? '切换浅色底板' : '切换深色底板'}
                </button>
              </div>

              {item.cloudAsset.previewDataUrl && (
                <div
                  className={`flex min-h-[200px] max-h-[290px] items-center justify-center rounded-[12px] border border-[var(--gsc-border)] p-6 overflow-hidden ${
                    previewSurfaceDark ? 'bg-[#09090B]' : 'bg-[#F8FAFC]'
                  }`}
                  style={{
                    backgroundImage: previewSurfaceDark
                      ? 'radial-gradient(rgba(244,244,245,0.09) 1px, transparent 1px)'
                      : 'radial-gradient(rgba(15,23,42,0.08) 1px, transparent 1px)',
                    backgroundSize: '16px 16px',
                  }}
                >
                  <img
                    src={item.cloudAsset.previewDataUrl}
                    alt={item.title}
                    className="max-h-[240px] max-w-full object-contain drop-shadow-sm"
                  />
                </div>
              )}

              <div className="gsc-inner-well rounded-[10px] px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-secondary)] truncate">
                  {item.cloudAsset.uri}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    copyWithFeedback(
                      item.cloudAsset!.uri,
                      'uri',
                      '已复制云端资产 URI'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 h-6 text-[11px] font-medium text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)] shrink-0 cursor-pointer"
                >
                  {copiedKey === 'uri' ? (
                    <Check className="h-3 w-3 text-[var(--gsc-emerald)]" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>{copiedKey === 'uri' ? '已复制' : '复制 URI'}</span>
                </button>
              </div>
            </section>
          )}

          {/* 3. 结构化排版正文阅读区 */}
          <section aria-label="文档正文" className="space-y-4">
            {parsed.blocks.map((block, bIdx) => {
              if (block.type === 'section') {
                return (
                  <h2
                    key={bIdx}
                    className="pt-2 text-[12.5px] font-semibold tracking-wide text-[var(--gsc-ink-muted)] uppercase"
                  >
                    {block.title}
                  </h2>
                );
              }

              if (block.type === 'excerpt') {
                return (
                  <blockquote
                    key={bIdx}
                    className="rounded-[12px] border border-[rgba(0,81,195,0.16)] bg-[var(--cf-blue-soft)]/55 px-4 py-3.5 space-y-1.5"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--cf-blue)]">
                      <Quote className="h-3.5 w-3.5" />
                      <span>划选核心摘录</span>
                    </div>
                    <p className="text-[14.5px] leading-[1.78] text-[var(--gsc-ink-primary)]">
                      “{block.text}”
                    </p>
                  </blockquote>
                );
              }

              if (block.type === 'note') {
                return (
                  <div
                    key={bIdx}
                    className="rounded-[12px] border border-[rgba(243,128,32,0.22)] bg-[var(--cf-orange-soft)]/60 px-4 py-3 space-y-1"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--cf-orange)]">
                      <StickyNote className="h-3.5 w-3.5" />
                      <span>采集附言备忘</span>
                    </div>
                    <p className="text-[14px] leading-[1.7] text-[var(--gsc-ink-primary)]">
                      {block.text}
                    </p>
                  </div>
                );
              }

              if (block.type === 'conclusion') {
                return (
                  <div
                    key={bIdx}
                    className="rounded-[12px] border border-[rgba(5,150,105,0.2)] bg-[var(--gsc-emerald-soft)]/55 px-4 py-3.5 space-y-1"
                  >
                    <div className="text-[11px] font-semibold text-[var(--gsc-emerald)]">
                      {block.label}
                    </div>
                    <p className="text-[14.5px] font-medium leading-[1.75] text-[var(--gsc-ink-primary)]">
                      {block.text}
                    </p>
                  </div>
                );
              }

              if (block.type === 'dialogue') {
                const matchedUser = store.users.find(
                  (u) => u.name.toLowerCase() === block.speaker.toLowerCase()
                );
                return (
                  <div
                    key={bIdx}
                    className="gsc-inner-well rounded-[10px] px-4 py-3 flex items-start gap-3"
                  >
                    <span
                      className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                      style={{
                        backgroundColor: matchedUser?.color ?? '#475569',
                      }}
                    >
                      {block.speaker.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]">
                        {block.speaker}
                      </div>
                      <p className="text-[14.5px] leading-[1.75] text-[var(--gsc-ink-secondary)]">
                        {block.text}
                      </p>
                    </div>
                  </div>
                );
              }

              if (block.type === 'ordered') {
                return (
                  <ol key={bIdx} className="space-y-2.5 pl-0.5">
                    {block.items.map((li, lIdx) => (
                      <li
                        key={lIdx}
                        className="flex items-start gap-3 text-[14.5px] leading-[1.78] text-[var(--gsc-ink-primary)]"
                      >
                        <span className="mt-1 font-mono-tabular text-[12px] font-semibold text-[var(--cf-orange)] shrink-0">
                          {li.num}
                        </span>
                        <span className="min-w-0">{li.text}</span>
                      </li>
                    ))}
                  </ol>
                );
              }

              if (block.type === 'bullet') {
                return (
                  <ul key={bIdx} className="space-y-2 pl-1">
                    {block.items.map((li, lIdx) => (
                      <li
                        key={lIdx}
                        className="flex items-start gap-2.5 text-[14.5px] leading-[1.78] text-[var(--gsc-ink-primary)]"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-[10px] h-1.5 w-1.5 rounded-[2px] bg-[var(--cf-blue)] shrink-0"
                        />
                        <span className="min-w-0">{li}</span>
                      </li>
                    ))}
                  </ul>
                );
              }

              return (
                <p
                  key={bIdx}
                  className="text-[15px] leading-[1.85] text-[var(--gsc-ink-primary)]"
                >
                  {block.text}
                </p>
              );
            })}
          </section>

          {/* 4. 归属元数据账本 & 标签 */}
          <section
            aria-label="来源属性"
            className="border-t border-[var(--gsc-border-subtle)] pt-5 space-y-4"
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-[9px] bg-[var(--gsc-surface-muted)]/60 px-3 py-2 space-y-0.5">
                <div className="text-[11px] text-[var(--gsc-ink-muted)]">来源渠道</div>
                <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)] truncate">
                  {item.sourceName}
                </div>
              </div>

              <div className="rounded-[9px] bg-[var(--gsc-surface-muted)]/60 px-3 py-2 space-y-0.5">
                <div className="text-[11px] text-[var(--gsc-ink-muted)]">所属领域</div>
                <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)] truncate">
                  {item.domain}
                </div>
              </div>

              <div className="rounded-[9px] bg-[var(--gsc-surface-muted)]/60 px-3 py-2 space-y-0.5">
                <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                  {item.cloudAsset ? '规格与体积' : '信息轴'}
                </div>
                <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)] truncate font-mono-tabular">
                  {item.cloudAsset
                    ? `${
                        item.cloudAsset.width && item.cloudAsset.height
                          ? `${item.cloudAsset.width}×${item.cloudAsset.height} · `
                          : ''
                      }${formatBytes(item.cloudAsset.fileSizeBytes)}`
                    : item.axis
                    ? `${item.axis}轴`
                    : '未指定'}
                </div>
              </div>

              <div className="rounded-[9px] bg-[var(--gsc-surface-muted)]/60 px-3 py-2 space-y-0.5">
                <div className="text-[11px] text-[var(--gsc-ink-muted)]">最后更新</div>
                <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)] font-mono-tabular">
                  {formatRelativeTime(item.lastTouchedAt)}
                </div>
              </div>
            </div>

            {item.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11.5px] text-[var(--gsc-ink-muted)] mr-1">
                  标签
                </span>
                {item.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/80 px-2 py-0.5 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* 5. 所属 Context Cluster & 底部动作栏 */}
          <footer className="border-t border-[var(--gsc-border-subtle)] pt-5 space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                  所属 Context Cluster
                </span>
                {unlinkedClusters.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setClusterPickerOpen((v) => !v)}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    <span>{clusterPickerOpen ? '收起选择' : '归入 Cluster'}</span>
                  </button>
                )}
              </div>

              {linkedClusters.length === 0 ? (
                <div className="gsc-inner-well rounded-[10px] px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
                    尚未归入任何项目上下文 Cluster
                  </span>
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate('/knowledge/lightup')}
                  >
                    去知识台点亮
                  </ActionButton>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {linkedClusters.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => navigate(`/clusters/${c.id}`)}
                      className="cf-keycap gsc-inner-well inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[12.5px] font-medium text-[var(--gsc-ink-primary)] hover:border-[var(--cf-blue)]/45 hover:text-[var(--cf-blue)] cursor-pointer"
                    >
                      <span>{c.name}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
                    </button>
                  ))}
                </div>
              )}

              {clusterPickerOpen && unlinkedClusters.length > 0 && (
                <div className="gsc-inner-well rounded-[10px] p-3 flex flex-wrap gap-2">
                  {unlinkedClusters.map((c) => (
                    <ActionButton
                      key={c.id}
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        gscActions.addMaterialToCluster(c.id, {
                          existingItemId: item.id,
                        });
                        setClusterPickerOpen(false);
                        emitTactileToast(`已将材料收入「${c.name}」`, 'success');
                      }}
                    >
                      + {c.name}
                    </ActionButton>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <ActionButton
                size="md"
                variant="cf-primary"
                onClick={() => {
                  const chatId = gscActions.startChatFromPrompt(
                    `围绕「${item.title}」梳理关键依据`,
                    item.clusterIds[0],
                    [
                      {
                        id: item.id,
                        label: item.title,
                        kind: 'raw',
                        itemKind: item.kind,
                        clusterId: item.clusterIds[0],
                      },
                    ]
                  );
                  navigate(`/chat/${chatId}`);
                }}
              >
                <MessageSquarePlus className="h-4 w-4" strokeWidth={1.6} />
                <span>带着此材料起对话</span>
              </ActionButton>

              {item.isDraft && (
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => navigate('/knowledge/lightup')}
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--gsc-tau)]" />
                  <span>前往手动点亮</span>
                </ActionButton>
              )}
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
};
