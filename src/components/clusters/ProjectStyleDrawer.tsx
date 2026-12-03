import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Check, RotateCcw, Sparkles, X } from 'lucide-react';
import type {
  Cluster,
  Item,
  ProjectHomeAccent,
  ProjectHomeDensity,
  ProjectHomePreset,
  ProjectHomeSectionId,
  ProjectHomeStyle,
} from '../../types/gsc';
import {
  ACCENT_META,
  DEFAULT_HOME_STYLE,
  generateAgentHomeStyle,
  PRESET_META,
  SECTION_LABELS,
} from '../../utils/projectHomeStyle';
import { ActionButton } from '../ui/Primitives';

interface ProjectStyleDrawerProps {
  open: boolean;
  cluster: Cluster;
  clusterItems: Item[];
  clusterObjects: Item[];
  pendingCount: number;
  companionName: string;
  draftStyle: ProjectHomeStyle;
  isDirty: boolean;
  isDark: boolean;
  onDraftChange: (next: ProjectHomeStyle) => void;
  onApply: () => void;
  onResetDefault: () => void;
  onClose: () => void;
}

export const ProjectStyleDrawer: React.FC<ProjectStyleDrawerProps> = ({
  open,
  cluster,
  clusterItems,
  clusterObjects,
  pendingCount,
  companionName,
  draftStyle,
  isDirty,
  isDark,
  onDraftChange,
  onApply,
  onResetDefault,
  onClose,
}) => {
  const [promptText, setPromptText] = useState('');

  if (!open) return null;

  const handleAgentGenerate = (e?: React.FormEvent) => {
    e?.preventDefault();
    const generated = generateAgentHomeStyle(
      cluster,
      clusterItems,
      clusterObjects,
      pendingCount,
      promptText,
      companionName
    );
    onDraftChange(generated);
  };

  const moveSection = (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= draftStyle.sectionOrder.length) return;
    const nextOrder = [...draftStyle.sectionOrder];
    const [moved] = nextOrder.splice(idx, 1);
    nextOrder.splice(targetIdx, 0, moved);
    onDraftChange({ ...draftStyle, sectionOrder: nextOrder });
  };

  return (
    <div
      role="region"
      aria-label="伴灵定制 Cluster 主页视觉风格"
      className="shrink-0 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--shadow-card)] px-5 lg:px-7 py-4 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-[var(--gsc-ink-primary)]">
              定制「{cluster.name}」主页视觉风格
            </span>
            {isDirty && (
              <span className="text-[11px] font-medium text-[var(--cf-orange)]">
                实时预览中
              </span>
            )}
          </div>
          <p className="text-[12px] text-[var(--gsc-ink-muted)]">
            你可以直接用自然语言让 {companionName} 重新编排主页，或在下方实时微调并确认应用。
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ActionButton size="sm" variant="ghost" onClick={onResetDefault}>
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>恢复默认</span>
          </ActionButton>
          <ActionButton
            size="sm"
            variant="cf-primary"
            disabled={!isDirty}
            onClick={onApply}
          >
            <Check className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>应用到此 Cluster</span>
          </ActionButton>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[6px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors duration-75"
            aria-label="关闭视觉风格面板"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* 自然语言让 Agent 生成 */}
      <form onSubmit={handleAgentGenerate} className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          placeholder={`告诉 ${companionName} 你想要的主页气质（如：改成工程蓝图风，把已拍板共识置顶，用深海蓝点缀）…`}
          className="cf-input-well flex-1 min-w-[240px] h-9 px-3 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none"
        />
        <ActionButton
          type="submit"
          size="sm"
          variant="tau"
          disabled={!promptText.trim()}
        >
          <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>按指令生成</span>
        </ActionButton>
        <ActionButton
          size="sm"
          variant="outline"
          onClick={() => {
            setPromptText('');
            const auto = generateAgentHomeStyle(
              cluster,
              clusterItems,
              clusterObjects,
              pendingCount,
              '',
              companionName
            );
            onDraftChange(auto);
          }}
        >
          <span>由 {companionName} 自动推荐</span>
        </ActionButton>
      </form>

      {/* 手动四维实时微调 */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-1">
        {/* 气质模板 */}
        <div className="md:col-span-5 space-y-1.5">
          <div className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
            气质模板
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(PRESET_META) as ProjectHomePreset[]).map((pid) => {
              const meta = PRESET_META[pid];
              const active = draftStyle.preset === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => onDraftChange({ ...draftStyle, preset: pid })}
                  className={`rounded-[6px] border px-2.5 py-2 text-left cursor-pointer transition-all duration-75 ${
                    active
                      ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] shadow-[var(--shadow-card-hover)]'
                      : 'bg-[var(--gsc-surface-muted)]/75 border-[var(--gsc-border)] hover:bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)]'
                  }`}
                >
                  <div className="text-[12px] font-medium text-[var(--gsc-ink-primary)]">
                    {meta.label}
                  </div>
                  <div className="text-[11px] text-[var(--gsc-ink-muted)] line-clamp-1">
                    {meta.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 密度 & 强调色 */}
        <div className="md:col-span-3 space-y-3">
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
              阅读密度
            </div>
            <div
              className="grid grid-cols-2 gap-1 rounded-[6px] bg-[var(--gsc-surface-muted)] p-1 border border-[var(--gsc-border)]"
              style={{ boxShadow: 'var(--gsc-well-inset)' }}
            >
              {(
                [
                  { id: 'airy', label: '舒展阅读' },
                  { id: 'compact', label: '紧凑作业' },
                ] as Array<{ id: ProjectHomeDensity; label: string }>
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onDraftChange({ ...draftStyle, density: d.id })}
                  className={`h-7 rounded-[4px] text-[12px] cursor-pointer transition-all duration-75 ${
                    draftStyle.density === d.id
                      ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                      : 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
              克制强调色
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(ACCENT_META) as ProjectHomeAccent[]).map((aid) => {
                const a = ACCENT_META[aid];
                const hex = isDark ? a.darkColor : a.lightColor;
                const active = draftStyle.accent === aid;
                return (
                  <button
                    key={aid}
                    type="button"
                    onClick={() => onDraftChange({ ...draftStyle, accent: aid })}
                    title={a.label}
                    aria-label={`强调色 ${a.label}`}
                    className={`inline-flex items-center gap-1.5 px-2 h-7 rounded-[6px] border text-[11px] cursor-pointer transition-all duration-75 ${
                      active
                        ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] shadow-[var(--shadow-btn-secondary)] font-medium text-[var(--gsc-ink-primary)]'
                        : 'bg-[var(--gsc-surface-muted)]/75 border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)]'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: hex }}
                    />
                    <span>{a.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 板块优先级顺序 */}
        <div className="md:col-span-4 space-y-1.5">
          <div className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
            主页板块展示顺序
          </div>
          <ul className="space-y-1">
            {(draftStyle.sectionOrder.length === 4
              ? draftStyle.sectionOrder
              : DEFAULT_HOME_STYLE.sectionOrder
            ).map((secId: ProjectHomeSectionId, idx) => (
              <li
                key={secId}
                className="flex items-center justify-between gap-2 rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] px-2.5 py-1 text-[12px]"
              >
                <span className="text-[var(--gsc-ink-primary)]">
                  <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)] mr-1.5">
                    0{idx + 1}
                  </span>
                  {SECTION_LABELS[secId]}
                </span>
                <span className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveSection(idx, -1)}
                    className="p-1 rounded-[4px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] disabled:opacity-30 cursor-pointer"
                    aria-label={`上移 ${SECTION_LABELS[secId]}`}
                  >
                    <ArrowUp className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === 3}
                    onClick={() => moveSection(idx, 1)}
                    className="p-1 rounded-[4px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] disabled:opacity-30 cursor-pointer"
                    aria-label={`下移 ${SECTION_LABELS[secId]}`}
                  >
                    <ArrowDown className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
