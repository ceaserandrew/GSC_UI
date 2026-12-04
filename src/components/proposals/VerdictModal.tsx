import React, { useEffect, useState } from 'react';
import { Check, Flame, X } from 'lucide-react';
import type { Proposal } from '../../types/gsc';
import { formatBytes } from '../../utils/materialPipeline';
import {
  ACCENT_META,
  PRESET_META,
  SECTION_LABELS,
} from '../../utils/projectHomeStyle';
import {
  ActionButton,
  emitTactileToast,
  PendingMarker,
  useOverlayLifecycle,
} from '../ui/Primitives';

interface VerdictModalProps {
  proposal: Proposal | null;
  onClose: () => void;
  onAdjudicate: (id: string, decision: 'accepted' | 'rejected') => void;
}

/**
 * 提案就地裁决浮层：阻尼进退场、Esc 关闭、点击裁决后短暂定格印章确认再平滑收起
 */
export const VerdictModal: React.FC<VerdictModalProps> = ({
  proposal,
  onClose,
  onAdjudicate,
}) => {
  const { mounted, visible } = useOverlayLifecycle(Boolean(proposal), 280);
  const [cachedProposal, setCachedProposal] = useState<Proposal | null>(proposal);
  const [settledDecision, setSettledDecision] = useState<
    'accepted' | 'rejected' | null
  >(null);

  useEffect(() => {
    if (proposal) {
      setCachedProposal(proposal);
      setSettledDecision(null);
    }
  }, [proposal]);

  useEffect(() => {
    if (!proposal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !settledDecision) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [proposal, settledDecision, onClose]);

  if (!mounted || !cachedProposal) return null;

  const handleVerdict = (decision: 'accepted' | 'rejected') => {
    if (settledDecision) return;
    setSettledDecision(decision);
    window.setTimeout(() => {
      onAdjudicate(cachedProposal.id, decision);
      emitTactileToast(
        decision === 'accepted'
          ? `已采纳「${cachedProposal.title}」`
          : `已归档跳过「${cachedProposal.title}」`,
        decision === 'accepted' ? 'tau' : 'info'
      );
      onClose();
    }, 260);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] px-4 py-6 transition-opacity duration-[340ms] [transition-timing-function:var(--ease-glide)] ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      onClick={() => {
        if (!settledDecision) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="裁决机器提案"
    >
      <div
        className={`cf-card max-h-[88vh] overflow-y-auto w-full max-w-[580px] p-6 transition-all duration-[460ms] [transition-timing-function:var(--ease-glide-lag)] will-change-transform ${
          visible
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 translate-y-7 scale-[0.96]'
        } ${
          settledDecision === 'accepted'
            ? 'border-[var(--gsc-tau)] ring-2 ring-[var(--gsc-tau-soft)]'
            : settledDecision === 'rejected'
            ? 'border-[var(--gsc-border-strong)] opacity-90'
            : ''
        }`}
        style={{ boxShadow: 'var(--shadow-overlay)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
            <span>{cachedProposal.typeLabel}建议</span>
            <span aria-hidden="true">·</span>
            {settledDecision ? (
              <span
                className={`text-[12px] font-semibold ${
                  settledDecision === 'accepted'
                    ? 'text-[var(--gsc-tau)]'
                    : 'text-[var(--gsc-ink-secondary)]'
                }`}
              >
                {settledDecision === 'accepted' ? '✓ 已采纳落定' : '已归档不用'}
              </span>
            ) : (
              <PendingMarker />
            )}
          </div>
          <button
            type="button"
            disabled={Boolean(settledDecision)}
            onClick={onClose}
            className="rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] disabled:opacity-40 cursor-pointer"
            aria-label="关闭浮层"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <h3 className="mt-3 text-[16px] font-semibold text-[var(--gsc-ink-primary)] text-balance">
          {cachedProposal.title}
        </h3>

        <div
          className={`cf-panel mt-4 space-y-3 p-4 transition-all duration-[460ms] [transition-timing-function:var(--ease-glide-lag)] ${
            visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
          }`}
          style={{ transitionDelay: visible ? '70ms' : '0ms' }}
        >
          <div>
            <div className="text-[12px] text-[var(--gsc-ink-muted)]">提议理由</div>
            <p className="mt-1 text-[13px] text-[var(--gsc-ink-secondary)]">
              {cachedProposal.reason}
            </p>
          </div>
          <div>
            <div className="text-[12px] text-[var(--gsc-ink-muted)]">影响范围</div>
            <p className="mt-1 text-[13px] text-[var(--gsc-ink-primary)]">
              {cachedProposal.impactScope}
            </p>
          </div>

          {cachedProposal.proposedCanonicalDoc && (
            <div className="pt-2 border-t border-[var(--gsc-border)] space-y-2.5">
              <div className="flex items-start gap-2 rounded-[6px] border border-[var(--gsc-tau)]/45 bg-[var(--gsc-tau-soft)]/55 px-3 py-2 text-[12px] text-[var(--gsc-ink-primary)]">
                <Flame
                  className="h-3.5 w-3.5 text-[var(--gsc-tau)] shrink-0 mt-0.5"
                  strokeWidth={1.6}
                />
                <span>
                  原始文档处置声明：点击<strong>采用</strong>后，将写入下方统一口径文档并永久销毁原始文件「
                  {cachedProposal.proposedCanonicalDoc.originalFileName}」（
                  {formatBytes(
                    cachedProposal.proposedCanonicalDoc.originalSizeBytes
                  )}
                  ）。
                </span>
              </div>

              <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                统一模板预览 · {cachedProposal.proposedCanonicalDoc.canonicalTemplate}
              </div>

              <div className="max-h-48 overflow-y-auto rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-3 text-[12.5px] leading-relaxed text-[var(--gsc-ink-secondary)] whitespace-pre-line">
                {cachedProposal.proposedCanonicalDoc.content}
              </div>
            </div>
          )}

          {cachedProposal.proposedQuestions &&
            cachedProposal.proposedQuestions.length > 0 && (
              <div>
                <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                  采用后将同步写入的能力问题（
                  {cachedProposal.proposedQuestions.length} 条）
                </div>
                <ul className="mt-1.5 space-y-1 text-[13px] text-[var(--gsc-ink-secondary)]">
                  {cachedProposal.proposedQuestions.map((q) => (
                    <li key={q.id}>
                      <span className="text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)] mr-1.5">
                        [{q.axis}]
                      </span>
                      {q.prompt}
                    </li>
                  ))}
                </ul>
              </div>
            )}

          {cachedProposal.proposedHomeStyle && (
            <div>
              <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                拟应用的主页视觉规格
              </div>
              <div className="mt-1.5 space-y-1 text-[13px] text-[var(--gsc-ink-secondary)]">
                <div>
                  模板：{PRESET_META[cachedProposal.proposedHomeStyle.preset].label} ·
                  密度：
                  {cachedProposal.proposedHomeStyle.density === 'compact'
                    ? '紧凑作业'
                    : '舒展阅读'}{' '}
                  · 强调色：
                  {ACCENT_META[cachedProposal.proposedHomeStyle.accent].label}
                </div>
                <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                  板块顺序：
                  {cachedProposal.proposedHomeStyle.sectionOrder
                    .map((s) => SECTION_LABELS[s])
                    .join(' → ')}
                </div>
              </div>
            </div>
          )}

          {cachedProposal.proposedPortrait && (
            <div className="pt-2 border-t border-[var(--gsc-border)] space-y-1.5">
              <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                {cachedProposal.proposedPortrait.kind === 'rule'
                  ? '拟写入 AI 协作边界红线'
                  : '拟写入已验证画像断言'}{' '}
                · {cachedProposal.proposedPortrait.clusterLabel}
                {cachedProposal.proposedPortrait.axis
                  ? ` · ${cachedProposal.proposedPortrait.axis}轴`
                  : ''}
              </div>
              <div className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 py-2 text-[13px] font-medium text-[var(--gsc-ink-primary)]">
                {cachedProposal.proposedPortrait.assertion}
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="text-[12px] text-[var(--gsc-ink-muted)]">
            {settledDecision ? '正在落定写入…' : '按 Esc 暂不裁决'}
          </span>
          <div className="flex items-center gap-2">
            <ActionButton
              variant="outline"
              disabled={Boolean(settledDecision)}
              onClick={() => handleVerdict('rejected')}
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{settledDecision === 'rejected' ? '已跳过' : '不用'}</span>
            </ActionButton>
            <ActionButton
              variant="tau"
              disabled={Boolean(settledDecision)}
              onClick={() => handleVerdict('accepted')}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{settledDecision === 'accepted' ? '已落定' : '采用'}</span>
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
};
