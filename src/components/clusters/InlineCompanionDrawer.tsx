import React from 'react';
import { ArrowUpRight, Check, FileText, X } from 'lucide-react';
import { ThinkingOrbs } from '../brand/BrandAssets';
import { navigate } from '../../router';
import type { ChatSession, ProjectHomeStyle, Proposal } from '../../types/gsc';
import { ActionButton, PendingMarker } from '../ui/Primitives';

interface InlineCompanionDrawerProps {
  chat: ChatSession | undefined;
  proposals: Proposal[];
  companionName: string;
  onClose: () => void;
  onInspectProposal: (proposal: Proposal) => void;
  onQuickAdjudicate: (proposalId: string, decision: 'accepted' | 'rejected') => void;
  onOpenSourceItem: (itemId: string) => void;
  onPreviewHomeStyle?: (style: ProjectHomeStyle) => void;
}

export const InlineCompanionDrawer: React.FC<InlineCompanionDrawerProps> = ({
  chat,
  proposals,
  companionName,
  onClose,
  onInspectProposal,
  onQuickAdjudicate,
  onOpenSourceItem,
  onPreviewHomeStyle,
}) => {
  if (!chat) return null;

  const userBlock = chat.blocks.find((b) => b.type === 'user');
  const planBlock = chat.blocks.find((b) => b.type === 'plan');
  const proposalBlock = chat.blocks.find((b) => b.type === 'proposal');
  const resultBlock = chat.blocks.find((b) => b.type === 'result');

  const linkedProposal = proposalBlock?.proposalId
    ? proposals.find((p) => p.id === proposalBlock.proposalId)
    : undefined;

  return (
    <div
      role="region"
      aria-label="伴灵即时回应抽屉"
      className="shrink-0 border-t border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[0_-4px_16px_rgba(15,23,42,0.06)] px-5 lg:px-7 py-3.5 space-y-3 max-h-[300px] overflow-y-auto"
    >
      {/* 抽屉顶栏 */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[12px] font-semibold text-[var(--gsc-ink-primary)] shrink-0">
            {companionName} 即时回应
          </span>
          {userBlock?.text && (
            <>
              <span className="text-[var(--gsc-ink-muted)]" aria-hidden="true">
                ·
              </span>
              <span className="text-[12px] text-[var(--gsc-ink-secondary)] truncate">
                {userBlock.text}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => navigate(`/chat/${chat.id}`)}
            className="inline-flex items-center gap-1 rounded-[6px] px-2.5 h-7 text-[12px] font-medium text-[var(--cf-blue)] hover:bg-[var(--gsc-surface-muted)] transition-colors duration-75 cursor-pointer whitespace-nowrap"
          >
            <span>转入完整对话页</span>
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[6px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors duration-75"
            title="收起即时回应"
            aria-label="收起即时回应"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* 思考态 */}
      {chat.status === 'thinking' && (
        <div className="py-1 text-[12px] text-[var(--gsc-ink-secondary)]">
          <ThinkingOrbs label={`${companionName} 正在沿已勾选材料边界检索依据并组织建议…`} />
        </div>
      )}

      {/* 计划与来源依据 */}
      {chat.status !== 'thinking' && planBlock && (
        <div className="space-y-2.5">
          <div className="cf-panel p-3 space-y-2">
            <div className="text-[12px] font-medium text-[var(--gsc-ink-primary)]">
              {planBlock.planTitle}
            </div>
            {planBlock.steps && planBlock.steps.length > 0 && (
              <ul className="space-y-1">
                {planBlock.steps.slice(0, 3).map((step, idx) => (
                  <li
                    key={step.id}
                    className="flex items-baseline gap-2 text-[12px] text-[var(--gsc-ink-secondary)]"
                  >
                    <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                      0{idx + 1}.
                    </span>
                    <span className="font-medium text-[var(--gsc-ink-primary)] shrink-0">
                      {step.title}
                    </span>
                    <span className="truncate text-[var(--gsc-ink-muted)]">
                      {step.detail}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {planBlock.sources && planBlock.sources.length > 0 && (
              <div className="pt-2 border-t border-[var(--gsc-border)] flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                  引用依据：
                </span>
                {planBlock.sources.map((src) => (
                  <button
                    key={src.itemId}
                    type="button"
                    onClick={() => onOpenSourceItem(src.itemId)}
                    className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--shadow-btn-secondary)] px-2 py-0.5 text-[11px] text-[var(--gsc-ink-secondary)] hover:border-[var(--cf-orange)] hover:text-[var(--gsc-ink-primary)] transition-all duration-75 cursor-pointer"
                  >
                    <FileText className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                    <span className="max-w-[160px] truncate">{src.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 生成提案：就地裁决 */}
          {linkedProposal && (
            <div className="cf-card border-[var(--gsc-tau)]/55 p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-medium text-[var(--gsc-ink-primary)] truncate">
                    {linkedProposal.title}
                  </span>
                  {linkedProposal.status === 'pending' ? (
                    <PendingMarker label="待确认" />
                  ) : (
                    <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                      {linkedProposal.status === 'accepted' ? '已采纳' : '已不用'}
                    </span>
                  )}
                </div>
                <p className="text-[12px] text-[var(--gsc-ink-muted)] line-clamp-1">
                  {linkedProposal.reason}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {linkedProposal.status === 'pending' ? (
                  <>
                    {linkedProposal.proposedHomeStyle && onPreviewHomeStyle && (
                      <ActionButton
                        size="sm"
                        variant="outline"
                        onClick={() => onPreviewHomeStyle(linkedProposal.proposedHomeStyle!)}
                      >
                        <span>先预览</span>
                      </ActionButton>
                    )}
                    <ActionButton
                      size="sm"
                      variant="tau"
                      onClick={() => onQuickAdjudicate(linkedProposal.id, 'accepted')}
                    >
                      <Check className="h-3 w-3" strokeWidth={1.6} />
                      <span>采用</span>
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="outline"
                      onClick={() => onQuickAdjudicate(linkedProposal.id, 'rejected')}
                    >
                      <span>不用</span>
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="outline"
                      onClick={() => onInspectProposal(linkedProposal)}
                    >
                      <span>详情</span>
                    </ActionButton>
                  </>
                ) : (
                  <ActionButton
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/chat/${chat.id}`)}
                  >
                    <span>继续追问</span>
                  </ActionButton>
                )}
              </div>
            </div>
          )}

          {!linkedProposal && resultBlock && (
            <div className="cf-panel p-3 text-[12px] text-[var(--gsc-ink-secondary)]">
              <span className="font-medium text-[var(--gsc-ink-primary)]">
                {resultBlock.resultTitle}：
              </span>
              {resultBlock.resultDetail}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
