import React from 'react';
import { Check, Highlighter, PanelRight, X } from 'lucide-react';

export interface FloatingSelectionAnchor {
  x: number;
  y: number;
  text: string;
}

interface FloatingSelectionPopoverProps {
  anchor: FloatingSelectionAnchor | null;
  justSaved: boolean;
  activeContextLabel: string;
  onQuickSave: () => void;
  onSendToPanel: () => void;
  onDismiss: () => void;
}

export const FloatingSelectionPopover: React.FC<FloatingSelectionPopoverProps> = ({
  anchor,
  justSaved,
  activeContextLabel,
  onQuickSave,
  onSendToPanel,
  onDismiss,
}) => {
  if (!anchor) return null;

  return (
    <div
      role="toolbar"
      aria-label="网页划词快捷采集浮窗"
      onMouseDown={(e) => e.preventDefault()}
      style={{
        left: `${anchor.x}px`,
        top: `${anchor.y}px`,
      }}
      className="gsc-glass-popover gsc-popover-enter fixed z-50 flex items-center gap-1 rounded-[10px] border border-[var(--gsc-border)] px-1.5 py-1 text-[12px]"
    >
      <span className="px-2 font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] whitespace-nowrap">
        {anchor.text.length} 字
      </span>

      <span className="h-3.5 w-[1px] bg-[var(--gsc-border)]" aria-hidden="true" />

      {justSaved ? (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-medium text-[var(--gsc-emerald)] whitespace-nowrap">
          <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
          <span>已摘录至 {activeContextLabel}</span>
        </span>
      ) : (
        <>
          <button
            type="button"
            onClick={onQuickSave}
            className="cf-keycap inline-flex items-center gap-1.5 rounded-[7px] bg-gradient-to-b from-[#ff8f33] to-[var(--cf-orange)] px-2.5 py-1 text-[11.5px] font-medium text-white shadow-[var(--shadow-btn-primary)] hover:brightness-[1.05] cursor-pointer whitespace-nowrap"
          >
            <Highlighter className="h-3 w-3 shrink-0" strokeWidth={2} />
            <span>直接摘录</span>
          </button>

          <button
            type="button"
            onClick={onSendToPanel}
            className="cf-keycap inline-flex items-center gap-1.5 rounded-[7px] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)]/80 cursor-pointer whitespace-nowrap"
          >
            <PanelRight className="h-3 w-3 text-[var(--gsc-ink-secondary)]" strokeWidth={1.8} />
            <span>送入面板</span>
          </button>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="关闭划词浮窗"
            className="rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)]/70 hover:text-[var(--gsc-ink-primary)] cursor-pointer"
          >
            <X className="h-3 w-3" strokeWidth={1.8} />
          </button>
        </>
      )}
    </div>
  );
};
