import React, { useEffect } from 'react';
import { Check, X } from 'lucide-react';
import type { Proposal } from '../../types/gsc';
import {
  ACCENT_META,
  PRESET_META,
  SECTION_LABELS,
} from '../../utils/projectHomeStyle';
import { ActionButton, PendingMarker } from '../ui/Primitives';

interface VerdictModalProps {
  proposal: Proposal | null;
  onClose: () => void;
  onAdjudicate: (id: string, decision: 'accepted' | 'rejected') => void;
}

/**
 * 提案就地裁决浮层：Esc 关闭，明确展示理由、影响范围与动词裁决按钮（采用 / 不用）
 */
export const VerdictModal: React.FC<VerdictModalProps> = ({
  proposal,
  onClose,
  onAdjudicate,
}) => {
  useEffect(() => {
    if (!proposal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [proposal, onClose]);

  if (!proposal) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[2px] px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="裁决机器提案"
    >
      <div
        className="gsc-page-enter cf-card w-full max-w-[520px] p-6"
        style={{ boxShadow: 'var(--shadow-overlay)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
            <span>{proposal.typeLabel}建议</span>
            <span aria-hidden="true">·</span>
            <PendingMarker />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
            aria-label="关闭浮层"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <h3 className="mt-3 text-[16px] font-semibold text-[var(--gsc-ink-primary)] text-balance">
          {proposal.title}
        </h3>

        <div className="cf-panel mt-4 space-y-3 p-4">
          <div>
            <div className="text-[12px] text-[var(--gsc-ink-muted)]">提议理由</div>
            <p className="mt-1 text-[13px] text-[var(--gsc-ink-secondary)]">{proposal.reason}</p>
          </div>
          <div>
            <div className="text-[12px] text-[var(--gsc-ink-muted)]">影响范围</div>
            <p className="mt-1 text-[13px] text-[var(--gsc-ink-primary)]">{proposal.impactScope}</p>
          </div>
          {proposal.proposedQuestions && proposal.proposedQuestions.length > 0 && (
            <div>
              <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                采用后将同步写入的能力问题（{proposal.proposedQuestions.length} 条）
              </div>
              <ul className="mt-1.5 space-y-1 text-[13px] text-[var(--gsc-ink-secondary)]">
                {proposal.proposedQuestions.map((q) => (
                  <li key={q.id}>
                    <span className="text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)] mr-1.5">[{q.axis}]</span>
                    {q.prompt}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {proposal.proposedHomeStyle && (
            <div>
              <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                拟应用的主页视觉规格
              </div>
              <div className="mt-1.5 space-y-1 text-[13px] text-[var(--gsc-ink-secondary)]">
                <div>
                  模板：{PRESET_META[proposal.proposedHomeStyle.preset].label} · 密度：
                  {proposal.proposedHomeStyle.density === 'compact' ? '紧凑作业' : '舒展阅读'} · 强调色：
                  {ACCENT_META[proposal.proposedHomeStyle.accent].label}
                </div>
                <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                  板块顺序：{proposal.proposedHomeStyle.sectionOrder.map((s) => SECTION_LABELS[s]).join(' → ')}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="text-[12px] text-[var(--gsc-ink-muted)]">
            按 Esc 暂不裁决
          </span>
          <div className="flex items-center gap-2">
            <ActionButton
              variant="outline"
              onClick={() => {
                onAdjudicate(proposal.id, 'rejected');
                onClose();
              }}
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>不用</span>
            </ActionButton>
            <ActionButton
              variant="tau"
              onClick={() => {
                onAdjudicate(proposal.id, 'accepted');
                onClose();
              }}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>采用</span>
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
};
