import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  ExternalLink,
  FileText,
  History,
  Info,
  ListChecks,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type {
  ChatSourceRef,
  UiFlowEvent,
  UiFlowNode,
  UiFlowSpec,
} from '../../types/gsc';
import { renderSpecToLineDsl, sanitizeUiValue } from '../../utils/uiflow';
import { ActionButton } from '../ui/Primitives';
import { IrreversibleGuardModal } from './IrreversibleGuardModal';

interface CatalogUiFlowBlockProps {
  chatId: string;
  blockId: string;
  spec: UiFlowSpec;
  events?: UiFlowEvent[];
  onPreviewSource?: (src: ChatSourceRef) => void;
  onFocusPlanCard?: () => void;
}

export const CatalogUiFlowBlock: React.FC<CatalogUiFlowBlockProps> = ({
  chatId,
  blockId,
  spec,
  events = [],
  onPreviewSource,
  onFocusPlanCard,
}) => {
  const store = useGscStore();
  const [showDsl, setShowDsl] = useState(false);
  const [showEvents, setShowEvents] = useState(false);
  const [editingCellKey, setEditingCellKey] = useState<string | null>(null);
  const [cellDraft, setCellDraft] = useState('');
  const [guardPendingNodeKey, setGuardPendingNodeKey] = useState<string | null>(null);

  const isCheckInNote =
    spec.nodes.length === 1 &&
    spec.nodes[0].component === 'callout.note' &&
    spec.nodes[0].props.tone === 'checkin';

  const commitReviewRow = (nodeKey: string, rowKey: string, nextRawValue: string) => {
    const clean = sanitizeUiValue(nextRawValue).clean;
    gscActions.updateUiFlowReviewCell(chatId, blockId, nodeKey, rowKey, clean);
    setEditingCellKey(null);
  };

  const handleConfirmSubmit = (
    nodeKey: string,
    node: Extract<UiFlowNode, { component: 'confirm.write' }>
  ) => {
    if (node.props.reversible === false) {
      setGuardPendingNodeKey(nodeKey);
      return;
    }
    gscActions.submitUiFlowConfirm(chatId, blockId, nodeKey);
  };

  // Compact dedicated styling when this block is a V3.3 mixed-initiative check-in note
  if (isCheckInNote) {
    const checkInNode = spec.nodes[0] as Extract<UiFlowNode, { component: 'callout.note' }>;
    const resolved = checkInNode.props.resolvedAction;
    return (
      <div className="cf-card p-4 space-y-3 border-[var(--gsc-tau)]/40 bg-[var(--gsc-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-tau)] font-medium">
            <Info className="h-3.5 w-3.5 shrink-0" />
            <span>可选进度提醒 · 仅在长时间无操作时轻提示（绝不自动写入）</span>
          </div>
          {resolved && (
            <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)]">
              已选择：
              {resolved === 'continue'
                ? '继续执行'
                : resolved === 'review'
                ? '先审阅计划'
                : '停止本轮提醒'}
            </span>
          )}
        </div>

        <p className="text-[13px] leading-relaxed text-[var(--gsc-ink-primary)]">
          {checkInNode.props.text}
        </p>

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {(checkInNode.props.actions ?? [
            { id: 'continue', label: '继续' },
            { id: 'review', label: '先审阅' },
            { id: 'stop', label: '停止' },
          ]).map((act) => {
            const isSelected = resolved === act.id;
            return (
              <ActionButton
                key={act.id}
                size="sm"
                variant={
                  isSelected
                    ? 'cf-primary'
                    : act.id === 'continue'
                    ? 'secondary'
                    : 'outline'
                }
                disabled={Boolean(resolved)}
                onClick={() => {
                  gscActions.handleCheckInAction(chatId, blockId, act.id);
                  if (act.id === 'review') {
                    onFocusPlanCard?.();
                  }
                }}
              >
                {act.label}
              </ActionButton>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="cf-card overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/55 px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <SlidersHorizontal
            className="h-3.5 w-3.5 shrink-0 text-[var(--cf-orange)]"
            strokeWidth={1.8}
          />
          <h4 className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
            {spec.title}
          </h4>
          <span className="hidden sm:inline text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)] whitespace-nowrap">
            · {spec.catalogVersion}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)] whitespace-nowrap">
            {spec.status === 'done'
              ? '已确认'
              : spec.status === 'abandoned'
              ? '已放弃'
              : '等待操作'}
          </span>

          {events.length > 0 && (
            <button
              type="button"
              onClick={() => setShowEvents((v) => !v)}
              className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[11.5px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] cursor-pointer whitespace-nowrap shrink-0"
              title="查看操作回流记录"
            >
              <History className="h-3 w-3" />
              <span className="font-mono-tabular">{events.length} 次回流</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowDsl((v) => !v)}
            className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[11.5px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] cursor-pointer whitespace-nowrap shrink-0"
            title="切换行式 DSL 序列化快照"
          >
            <Code2 className="h-3 w-3" />
            <span>DSL</span>
          </button>
        </div>
      </div>

      {/* Explicit Degraded Banner (E2 D1-D3 Honest Fallback) */}
      {spec.degraded && spec.degradeReasons.length > 0 && (
        <div className="border-b border-[var(--gsc-amber)]/30 bg-[var(--gsc-amber-soft)]/50 px-4 py-2.5 space-y-1 text-[12px]">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--gsc-amber)]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>已触发安全降级与边界保护（拒绝静默截断与非法注入）</span>
          </div>
          <ul className="pl-5 list-disc space-y-0.5 text-[var(--gsc-ink-secondary)]">
            {spec.degradeReasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Optional DSL inspection drawer */}
      {showDsl && (
        <div className="border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/40 px-4 py-2.5">
          <div className="flex items-center justify-between text-[11px] text-[var(--gsc-ink-muted)] mb-1.5">
            <span>行式 DSL 序列化快照（只读兼容层 · renderFlow）</span>
            <span className="font-mono-tabular">{spec.specVersion}</span>
          </div>
          <pre className="overflow-x-auto text-[11.5px] leading-relaxed font-mono-tabular text-[var(--gsc-ink-secondary)]">
            <code>{renderSpecToLineDsl(spec)}</code>
          </pre>
        </div>
      )}

      {/* Catalog Nodes */}
      <div className="divide-y divide-[var(--gsc-border-subtle)]">
        {spec.nodes.map((node) => {
          if (node.component === 'form.fields') {
            return (
              <div key={node.key} className="p-4 space-y-3">
                <div className="text-[11.5px] font-medium text-[var(--gsc-ink-muted)]">
                  信息收集 · form.fields
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {node.props.fields.map((field) => (
                    <div
                      key={field.name}
                      className={field.type === 'textarea' ? 'sm:col-span-2 space-y-1.5' : 'space-y-1.5'}
                    >
                      <label className="flex items-center justify-between text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                        <span>
                          {field.label}
                          {field.required && (
                            <span className="ml-1 text-[var(--gsc-crimson)]">*</span>
                          )}
                        </span>
                      </label>

                      {field.type === 'toggle' ? (
                        <button
                          type="button"
                          onClick={() =>
                            gscActions.updateUiFlowFormField(
                              chatId,
                              blockId,
                              node.key,
                              field.name,
                              !Boolean(field.value)
                            )
                          }
                          className="flex h-9 w-full items-center justify-between rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-3 text-[12.5px] cursor-pointer"
                        >
                          <span className="text-[var(--gsc-ink-primary)]">
                            {Boolean(field.value) ? '已开启' : '未开启'}
                          </span>
                          <span
                            className={`h-4 w-7 rounded-full p-0.5 transition-colors ${
                              Boolean(field.value)
                                ? 'bg-[var(--cf-orange)]'
                                : 'bg-[var(--gsc-border-strong)]'
                            }`}
                          >
                            <span
                              className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                                Boolean(field.value) ? 'translate-x-3' : 'translate-x-0'
                              }`}
                            />
                          </span>
                        </button>
                      ) : field.type === 'select' && field.options ? (
                        <select
                          value={String(field.value ?? '')}
                          onChange={(e) =>
                            gscActions.updateUiFlowFormField(
                              chatId,
                              blockId,
                              node.key,
                              field.name,
                              e.target.value
                            )
                          }
                          className="cf-input-well h-9 w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)]"
                        >
                          {field.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : field.type === 'textarea' ? (
                        <textarea
                          rows={2}
                          value={String(field.value ?? '')}
                          placeholder={field.placeholder ?? `输入 ${field.label}`}
                          onChange={(e) =>
                            gscActions.updateUiFlowFormField(
                              chatId,
                              blockId,
                              node.key,
                              field.name,
                              e.target.value
                            )
                          }
                          className="cf-input-well w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-3 py-2 text-[12.5px] text-[var(--gsc-ink-primary)]"
                        />
                      ) : (
                        <input
                          type={field.type === 'number' ? 'number' : 'text'}
                          value={String(field.value ?? '')}
                          placeholder={field.placeholder ?? `输入 ${field.label}`}
                          onChange={(e) =>
                            gscActions.updateUiFlowFormField(
                              chatId,
                              blockId,
                              node.key,
                              field.name,
                              e.target.value
                            )
                          }
                          className="cf-input-well h-9 w-full rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-3 text-[12.5px] text-[var(--gsc-ink-primary)]"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          }

          if (node.component === 'table.review') {
            return (
              <div key={node.key} className="p-4 space-y-2.5">
                <div className="flex items-center justify-between text-[11.5px] text-[var(--gsc-ink-muted)]">
                  <span className="font-medium">关键信息审阅与改写 · table.review</span>
                  <span>点击「修改」即可原地改写并回流到当前计划</span>
                </div>
                <div className="gsc-inner-well rounded-[10px] divide-y divide-[var(--gsc-border-subtle)] overflow-hidden">
                  {node.props.rows.map((row) => {
                    const cellId = `${node.key}:${row.key}`;
                    const isEditing = editingCellKey === cellId;
                    const changed = row.previous !== undefined && row.previous !== row.value;

                    return (
                      <div
                        key={row.key}
                        className="grid grid-cols-1 sm:grid-cols-[136px_1fr_auto] items-center gap-2 px-3 py-2.5 text-[12.5px]"
                      >
                        <div className="font-medium text-[var(--gsc-ink-muted)] flex items-center gap-1.5">
                          <span>{row.label}</span>
                          {changed && (
                            <span className="text-[11px] font-medium text-[var(--cf-orange)]">
                              · 已改
                            </span>
                          )}
                        </div>

                        <div className="min-w-0">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                autoFocus
                                value={cellDraft}
                                onChange={(e) => setCellDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    commitReviewRow(node.key, row.key, cellDraft);
                                  } else if (e.key === 'Escape') {
                                    setEditingCellKey(null);
                                  }
                                }}
                                className="cf-input-well h-8 flex-1 rounded-[6px] border border-[var(--cf-orange)] bg-[var(--gsc-surface)] px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)]"
                              />
                              <ActionButton
                                size="sm"
                                variant="cf-primary"
                                onClick={() => commitReviewRow(node.key, row.key, cellDraft)}
                              >
                                保存
                              </ActionButton>
                              <ActionButton
                                size="sm"
                                variant="ghost"
                                onClick={() => setEditingCellKey(null)}
                              >
                                取消
                              </ActionButton>
                            </div>
                          ) : (
                            <div className="space-y-0.5">
                              {changed && row.previous && (
                                <div className="text-[11.5px] text-[var(--gsc-ink-muted)] line-through font-mono-tabular">
                                  {row.previous}
                                </div>
                              )}
                              <div className="flex items-center gap-1.5 font-medium text-[var(--gsc-ink-primary)] font-mono-tabular">
                                {changed && (
                                  <ArrowRight className="h-3 w-3 shrink-0 text-[var(--cf-orange)]" />
                                )}
                                <span className="break-words">{row.value}</span>
                              </div>
                            </div>
                          )}
                        </div>

                        {!isEditing && row.editable && spec.status !== 'done' && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCellKey(cellId);
                              setCellDraft(row.value);
                            }}
                            className="justify-self-start sm:justify-self-end rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:border-[var(--cf-orange)] hover:text-[var(--gsc-ink-primary)] cursor-pointer whitespace-nowrap shrink-0"
                          >
                            修改
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          }

          if (node.component === 'choice.single' || node.component === 'choice.multi') {
            const isMulti = node.component === 'choice.multi';
            return (
              <div key={node.key} className="p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                  <span className="font-medium">
                    候选路径选择 · {node.component}（{isMulti ? '多选' : '单选'}）
                  </span>
                  {node.props.truncatedCount && node.props.truncatedCount > 0 && (
                    <span className="text-[var(--gsc-amber)] font-medium font-mono-tabular">
                      · 超出 12 项上限，已截断 {node.props.truncatedCount} 项
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {node.props.options.map((opt) => {
                    const selected = node.props.selectedIds.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={spec.status === 'done'}
                        onClick={() =>
                          gscActions.toggleUiFlowChoice(
                            chatId,
                            blockId,
                            node.key,
                            opt.id,
                            isMulti
                          )
                        }
                        className={`flex items-start gap-2.5 rounded-[9px] border px-3 py-2.5 text-left transition-colors cursor-pointer disabled:cursor-default ${
                          selected
                            ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)]/55'
                            : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)]'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border ${
                            isMulti ? 'rounded-[4px]' : 'rounded-full'
                          } ${
                            selected
                              ? 'border-[var(--cf-orange)] bg-[var(--cf-orange)] text-white'
                              : 'border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)]'
                          }`}
                        >
                          {selected && <Check className="h-2.5 w-2.5" strokeWidth={2.5} />}
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                            {opt.label}
                          </div>
                          {opt.detail && (
                            <div className="text-[11.5px] text-[var(--gsc-ink-muted)] leading-snug">
                              {opt.detail}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          }

          if (node.component === 'confirm.write') {
            const isSubmitted = Boolean(node.props.submitted);
            return (
              <div key={node.key} className="p-4 space-y-3 bg-[var(--gsc-surface-muted)]/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--gsc-ink-primary)]">
                    <ShieldCheck className="h-4 w-4 text-[var(--gsc-tau)]" />
                    <span>写前最终确认 · confirm.write</span>
                  </div>
                  {node.props.reversible === false && (
                    <span className="text-[11.5px] font-medium text-[var(--gsc-crimson)]">
                      包含不可逆操作（需二次确认）
                    </span>
                  )}
                </div>

                {node.props.diffSummary && (
                  <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                    {node.props.diffSummary}
                  </p>
                )}

                <div className="gsc-inner-well rounded-[10px] divide-y divide-[var(--gsc-border-subtle)] overflow-hidden">
                  {node.props.proposals.map((p, idx) => (
                    <div key={`${p.kind}-${idx}`} className="px-3 py-2 text-[12px] space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-[var(--gsc-ink-primary)]">
                          {p.label}
                        </span>
                        <code className="font-mono-tabular text-[11px] text-[var(--cf-blue)]">
                          {p.kind}({p.arg})
                        </code>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
                        {p.before && (
                          <>
                            <span className="rounded-[4px] bg-[var(--gsc-crimson-soft)] px-1.5 py-0.5 text-[var(--gsc-crimson)] line-through">
                              - {p.before}
                            </span>
                            <ArrowRight className="h-3 w-3 text-[var(--gsc-ink-muted)]" />
                          </>
                        )}
                        <span className="rounded-[4px] bg-[var(--gsc-emerald-soft)] px-1.5 py-0.5 text-[var(--gsc-emerald)] font-medium">
                          + {p.after}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {!isSubmitted ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-[12px] text-[var(--gsc-ink-primary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={node.props.acknowledged}
                        onChange={(e) =>
                          gscActions.toggleUiFlowConfirmAck(
                            chatId,
                            blockId,
                            node.key,
                            e.target.checked
                          )
                        }
                        className="h-4 w-4 accent-[var(--cf-orange)] cursor-pointer"
                      />
                      <span>我已核对上方写入 Diff，确认提交提案或落库</span>
                    </label>

                    <div className="flex items-center gap-2">
                      <ActionButton
                        size="sm"
                        variant="outline"
                        onClick={() => gscActions.cancelUiFlow(chatId, blockId, node.key)}
                      >
                        暂不写入
                      </ActionButton>
                      <ActionButton
                        size="sm"
                        variant={node.props.reversible === false ? 'danger' : 'tau'}
                        disabled={!node.props.acknowledged}
                        onClick={() => handleConfirmSubmit(node.key, node)}
                      >
                        <ListChecks className="h-3.5 w-3.5" />
                        <span>确认并提交裁决</span>
                      </ActionButton>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--gsc-emerald)]">
                    <Check className="h-3.5 w-3.5" />
                    <span>已提交结构化提案并同步更新当前计划节点状态</span>
                  </div>
                )}

                <IrreversibleGuardModal
                  open={guardPendingNodeKey === node.key}
                  title="确认不可逆写入动作"
                  targetLabel={node.props.proposals.map((p) => p.label).join('、')}
                  impactDescription="该阶段包含不可逆写入或覆盖动作，提交后将按提案状态锁生成最终写入操作。"
                  onCancel={() => setGuardPendingNodeKey(null)}
                  onConfirm={() => {
                    setGuardPendingNodeKey(null);
                    gscActions.submitUiFlowConfirm(chatId, blockId, node.key);
                  }}
                />
              </div>
            );
          }

          if (node.component === 'callout.note') {
            const toneStyle =
              node.props.tone === 'error'
                ? 'border-[var(--gsc-crimson)]/35 bg-[var(--gsc-crimson-soft)]/50 text-[var(--gsc-crimson)]'
                : node.props.tone === 'warn'
                ? 'border-[var(--gsc-amber)]/35 bg-[var(--gsc-amber-soft)]/45 text-[var(--gsc-amber)]'
                : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/55 text-[var(--gsc-ink-primary)]';

            return (
              <div key={node.key} className="p-4">
                <div className={`rounded-[10px] border p-3 text-[12.5px] leading-relaxed ${toneStyle}`}>
                  {node.props.text}
                </div>
              </div>
            );
          }

          if (node.component === 'chips.refs') {
            return (
              <div key={node.key} className="p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                  <span className="font-medium">关联条目引用 · chips.refs（已按可见性过滤）</span>
                  {node.props.filteredOutCount && node.props.filteredOutCount > 0 && (
                    <span className="font-mono-tabular">
                      已拦截 {node.props.filteredOutCount} 项未授权引用
                    </span>
                  )}
                </div>

                {node.props.itemIds.length === 0 ? (
                  <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                    当前无可见关联材料引用。
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {node.props.itemIds.map((itemId) => {
                      const item = store.items.find((i) => i.id === itemId);
                      if (!item) return null;
                      return (
                        <button
                          key={itemId}
                          type="button"
                          onClick={() => {
                            if (onPreviewSource) {
                              onPreviewSource({
                                itemId: item.id,
                                title: item.title,
                                excerpt: item.summary,
                              });
                            } else {
                              navigate(
                                item.category === 'object'
                                  ? `/knowledge/objects/${item.id}`
                                  : `/raw/${item.id}`
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-1.5 text-[12px] text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)] transition-colors cursor-pointer"
                        >
                          <FileText className="h-3 w-3 shrink-0 text-[var(--cf-blue)]" />
                          <span className="max-w-[220px] truncate">{item.title}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 text-[var(--gsc-ink-muted)]" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          return null;
        })}
      </div>

      {/* Expandable Bidirectional Event History Footer (DuetUI P4) */}
      {showEvents && events.length > 0 && (
        <div className="border-t border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/45 px-4 py-3 space-y-2">
          <div className="flex items-center justify-between text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]">
            <span>双向操作回流日志（uiflow_events · 已同步至当前计划上下文）</span>
            <button
              type="button"
              onClick={() => setShowEvents(false)}
              className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            >
              收起
            </button>
          </div>
          <ul className="space-y-1 max-h-36 overflow-y-auto text-[11.5px] font-mono-tabular">
            {events.slice(-8).reverse().map((ev) => (
              <li
                key={ev.id}
                className="flex items-center justify-between gap-3 text-[var(--gsc-ink-secondary)]"
              >
                <span className="truncate">
                  [{ev.eventKind}] {ev.nodeKey} → {ev.value}
                </span>
                <span className="text-[var(--gsc-ink-muted)] shrink-0">
                  {new Date(ev.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Subtle footer when closed */}
      {!showEvents && events.length > 0 && (
        <button
          type="button"
          onClick={() => setShowEvents(true)}
          className="flex w-full items-center justify-between border-t border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface-muted)]/30 px-4 py-1.5 text-[11px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
        >
          <span>已捕获 {events.length} 次直接操作并回流更新当前上下文</span>
          <span className="inline-flex items-center gap-0.5">
            查看轨迹 {showEvents ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </span>
        </button>
      )}
    </div>
  );
};
