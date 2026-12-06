import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Database,
  ExternalLink,
  FileCode2,
  ListChecks,
  Scale,
  Terminal,
} from 'lucide-react';
import { navigate } from '../../router';
import { gscActions } from '../../store/store';
import type {
  ChatChecklistCard,
  ChatCodeArtifact,
  ChatComparisonMatrix,
  ChatObjectPreview,
  ChatToolCall,
} from '../../types/gsc';
import { ActionButton, emitTactileToast } from '../ui/Primitives';
import { TypeIcon, getKindLabel } from '../ui/TypeIcon';

/* 1. 工具与边界检索轨迹卡片 */
export const ToolTraceBlock: React.FC<{
  calls: ChatToolCall[];
}> = ({ calls }) => {
  const [expanded, setExpanded] = useState(false);
  const totalMs = calls.reduce((acc, c) => acc + c.latencyMs, 0);
  const warnCount = calls.filter((c) => c.status === 'warn').length;

  return (
    <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[var(--gsc-surface-muted)] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Terminal className="h-3.5 w-3.5 shrink-0 text-[var(--cf-blue)]" strokeWidth={1.8} />
          <span className="text-[12px] font-medium text-[var(--gsc-ink-primary)] truncate">
            上下文边界检索与校验 · 已调用 {calls.length} 项工具
          </span>
          {warnCount > 0 && (
            <span className="text-[11px] font-medium text-[var(--cf-orange)] shrink-0">
              · {warnCount} 项发现冲突/提醒
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
            {totalMs}ms
          </span>
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)]" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)]" />
          )}
        </div>
      </button>

      <div
        className={`grid transition-[grid-template-rows,opacity] duration-260 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        }`}
      >
        <div className="overflow-hidden min-h-0">
          <div className="border-t border-[var(--gsc-border)] divide-y divide-[var(--gsc-border-subtle)] bg-[var(--gsc-surface)]/75">
            {calls.map((call) => (
              <div
                key={call.id}
                className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-[12px]"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="font-mono-tabular text-[11.5px] font-semibold text-[var(--cf-blue)]">
                      {call.tool}()
                    </code>
                    <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                      边界：{call.scope}
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                    {call.resultSummary}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-0.5 shrink-0 font-mono-tabular text-[11px]">
                  <span
                    className={
                      call.status === 'warn'
                        ? 'font-medium text-[var(--cf-orange)]'
                        : 'text-[var(--gsc-emerald)]'
                    }
                  >
                    {call.status === 'warn' ? '需留意' : '通过'}
                    {call.hitCount !== undefined ? ` · ${call.hitCount} 命中` : ''}
                  </span>
                  <span className="text-[var(--gsc-ink-muted)]">{call.latencyMs}ms</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* 2. 跨方案与证据分歧对照矩阵 */
export const ComparisonMatrixBlock: React.FC<{
  comparison: ChatComparisonMatrix;
}> = ({ comparison }) => {
  return (
    <div className="cf-card overflow-hidden">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/55 px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <Scale className="h-3.5 w-3.5 shrink-0 text-[var(--cf-orange)]" strokeWidth={1.8} />
          <h4 className="text-[13px] font-semibold text-[var(--gsc-ink-primary)] truncate">
            {comparison.title}
          </h4>
        </div>
        {comparison.subtitle && (
          <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
            {comparison.subtitle}
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[12.5px]">
          <thead>
            <tr className="border-b border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface-muted)]/30 text-[11.5px] text-[var(--gsc-ink-muted)]">
              <th className="py-2 pl-4 pr-3 font-medium w-[24%]">对比维度</th>
              <th className="py-2 px-3 font-semibold text-[var(--gsc-ink-primary)] w-[38%]">
                {comparison.columns[0]}
              </th>
              <th className="py-2 pl-3 pr-4 font-semibold text-[var(--gsc-ink-primary)] w-[38%]">
                {comparison.columns[1]}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--gsc-border-subtle)]">
            {comparison.rows.map((row, idx) => (
              <tr key={idx} className="align-top">
                <td className="py-2.5 pl-4 pr-3 font-medium text-[var(--gsc-ink-secondary)]">
                  <div>{row.metric}</div>
                  {row.note && (
                    <div className="mt-0.5 text-[11px] font-normal text-[var(--gsc-ink-muted)]">
                      {row.note}
                    </div>
                  )}
                </td>
                <td
                  className={`py-2.5 px-3 font-mono-tabular ${
                    row.winner === 'left'
                      ? 'bg-[var(--gsc-emerald-soft)]/45 font-medium text-[var(--gsc-ink-primary)]'
                      : 'text-[var(--gsc-ink-secondary)]'
                  }`}
                >
                  {row.leftValue}
                </td>
                <td
                  className={`py-2.5 pl-3 pr-4 font-mono-tabular ${
                    row.winner === 'right'
                      ? 'bg-[var(--gsc-emerald-soft)]/45 font-medium text-[var(--gsc-ink-primary)]'
                      : 'text-[var(--gsc-ink-secondary)]'
                  }`}
                >
                  {row.rightValue}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {comparison.verdictSummary && (
        <div className="border-t border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface-muted)]/40 px-4 py-2.5 text-[12px] text-[var(--gsc-ink-secondary)]">
          <span className="font-semibold text-[var(--gsc-ink-primary)] mr-1.5">裁决参考：</span>
          {comparison.verdictSummary}
        </div>
      )}
    </div>
  );
};

/* 3. 结构化对象与字段 Diff 预览卡 */
export const ObjectPreviewBlock: React.FC<{
  preview: ChatObjectPreview;
}> = ({ preview }) => {
  return (
    <div className="cf-card p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
          <TypeIcon kind={preview.kind} size={14} />
          <span>结构化对象映射 · {getKindLabel(preview.kind)}</span>
          {preview.axis && (
            <>
              <span aria-hidden="true">·</span>
              <span>{preview.axis}轴</span>
            </>
          )}
          {preview.relationsCount !== undefined && preview.relationsCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{preview.relationsCount} 条证据关联</span>
            </>
          )}
        </div>

        {preview.itemId && (
          <button
            type="button"
            onClick={() => navigate(`/knowledge/objects/${preview.itemId}`)}
            className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
          >
            <span>查看对象详情</span>
            <ExternalLink className="h-3 w-3" />
          </button>
        )}
      </div>

      <div className="space-y-1">
        <h4 className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
          {preview.title}
        </h4>
        <p className="text-[12.5px] leading-relaxed text-[var(--gsc-ink-secondary)]">
          {preview.summary}
        </p>
      </div>

      {preview.fields.length > 0 && (
        <div className="gsc-inner-well rounded-[10px] divide-y divide-[var(--gsc-border-subtle)] overflow-hidden">
          {preview.fields.map((f, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-1.5 sm:gap-3 px-3 py-2 text-[12px]"
            >
              <div className="font-medium text-[var(--gsc-ink-muted)] flex items-center gap-1.5">
                <span>{f.key}</span>
                {f.changed && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--cf-orange)]" title="拟更新字段" />
                )}
              </div>
              <div className="min-w-0 space-y-0.5">
                {f.previous && (
                  <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--gsc-ink-muted)] line-through">
                    <span>{f.previous}</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5 font-medium text-[var(--gsc-ink-primary)]">
                  {f.previous && (
                    <ArrowRight className="h-3 w-3 shrink-0 text-[var(--cf-orange)]" />
                  )}
                  <span>{f.value}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* 4. 交互式人工核验清单卡 */
export const ChecklistBlock: React.FC<{
  chatId: string;
  blockId: string;
  checklist: ChatChecklistCard;
}> = ({ chatId, blockId, checklist }) => {
  const doneCount = checklist.items.filter((i) => i.checked).length;
  const totalCount = checklist.items.length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  return (
    <div className="cf-card p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ListChecks className="h-4 w-4 shrink-0 text-[var(--cf-blue)]" strokeWidth={1.7} />
          <div className="min-w-0">
            <h4 className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
              {checklist.title}
            </h4>
            {checklist.subtitle && (
              <p className="text-[11.5px] text-[var(--gsc-ink-muted)]">{checklist.subtitle}</p>
            )}
          </div>
        </div>
        <span className="font-mono-tabular text-[12px] font-medium text-[var(--gsc-ink-primary)] shrink-0">
          {doneCount}/{totalCount} 已核验
        </span>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)]">
        <div
          className="h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            width: `${pct}%`,
            backgroundColor: doneCount === totalCount ? 'var(--gsc-emerald)' : 'var(--cf-orange)',
          }}
        />
      </div>

      <div className="space-y-1.5">
        {checklist.items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => gscActions.toggleChatChecklistItem(chatId, blockId, item.id)}
            className={`flex w-full items-start gap-3 rounded-[8px] border px-3 py-2 text-left transition-colors cursor-pointer ${
              item.checked
                ? 'border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface-muted)]/45'
                : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)]'
            }`}
          >
            <span
              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors ${
                item.checked
                  ? 'border-[var(--gsc-emerald)] bg-[var(--gsc-emerald)] text-white'
                  : 'border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)]'
              }`}
            >
              {item.checked && <Check className="h-3 w-3" strokeWidth={2.5} />}
            </span>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-2">
                <span
                  className={`text-[12.5px] font-medium ${
                    item.checked
                      ? 'line-through text-[var(--gsc-ink-muted)]'
                      : 'text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {item.label}
                </span>
                {item.priority === 'required' && !item.checked && (
                  <span className="text-[11px] font-medium text-[var(--cf-orange)] shrink-0">
                    · 必检项
                  </span>
                )}
              </div>
              {item.detail && (
                <p className="text-[11.5px] text-[var(--gsc-ink-muted)] leading-relaxed">
                  {item.detail}
                </p>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

/* 5. 可复制与沉淀的交付片段（Markdown / JSON / Rule Spec） */
export const ArtifactBlock: React.FC<{
  chatId: string;
  blockId: string;
  clusterId?: string;
  artifact: ChatCodeArtifact;
}> = ({ chatId, blockId, clusterId, artifact }) => {
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(true);

  const handleCopy = () => {
    navigator.clipboard?.writeText(artifact.body).catch(() => {});
    setCopied(true);
    emitTactileToast(`已复制「${artifact.title}」内容`, 'success');
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleSaveAsRaw = () => {
    if (artifact.savedItemId) {
      navigate(`/raw/${artifact.savedItemId}`);
      return;
    }
    const newItemId = gscActions.saveChatArtifactAsRaw({
      chatId,
      blockId,
      title: artifact.title,
      body: artifact.body,
      clusterId,
    });
    if (newItemId) {
      emitTactileToast('已沉淀为原始材料，可在资料库随时查阅', 'success');
    }
  };

  return (
    <div className="cf-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
        >
          <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[var(--cf-orange)]" strokeWidth={1.8} />
          <span className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
            {artifact.title}
          </span>
          {artifact.filename && (
            <span className="hidden sm:inline font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
              · {artifact.filename}
            </span>
          )}
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="cf-keycap inline-flex h-7 items-center gap-1 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
          >
            {copied ? (
              <Check className="h-3 w-3 text-[var(--gsc-emerald)]" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            <span>{copied ? '已复制' : '复制'}</span>
          </button>

          <ActionButton
            size="sm"
            variant={artifact.savedItemId ? 'outline' : 'secondary'}
            onClick={handleSaveAsRaw}
          >
            <Database className="h-3 w-3 text-[var(--cf-blue)]" />
            <span>{artifact.savedItemId ? '查看已存材料' : '沉淀为材料'}</span>
          </ActionButton>
        </div>
      </div>

      {expanded && (
        <pre className="overflow-x-auto bg-[var(--gsc-surface)]/80 px-4 py-3 text-[12px] leading-[1.65] font-mono-tabular text-[var(--gsc-ink-primary)] max-h-[260px]">
          <code>{artifact.body}</code>
        </pre>
      )}
    </div>
  );
};
