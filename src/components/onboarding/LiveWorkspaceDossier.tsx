import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileCode2,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { getModelTierMeta } from '../../data/plans';
import type { ModelTierId } from '../../types/gsc';
import { GammaSpirit, TauSpirit } from '../brand/BrandAssets';
import type {
  OnboardingGuardrails,
  OnboardingInference,
  OnboardingStepId,
  PlatformId,
  RoleArchetype,
} from './onboardingConfig';

interface ConnectedEntry {
  id: PlatformId;
  label: string;
  handle: string;
}

interface LiveWorkspaceDossierProps {
  userName: string;
  companionName: string;
  activeStep: OnboardingStepId;
  isSynthesizing: boolean;
  role: RoleArchetype;
  goalNote: string;
  connectedEntries: ConnectedEntry[];
  coordinates: string;
  selectedTier: ModelTierId;
  tierQuota: { used: number; limit: number };
  guardrails: OnboardingGuardrails;
  inferences: OnboardingInference[];
  verdicts: Record<string, 'accepted' | 'rejected'>;
  selectedMetaTags: string[];
  copiedPassport: boolean;
  onCopyPassport: () => void;
}

export const LiveWorkspaceDossier: React.FC<LiveWorkspaceDossierProps> = ({
  userName,
  companionName,
  activeStep,
  isSynthesizing,
  role,
  goalNote,
  connectedEntries,
  coordinates,
  selectedTier,
  tierQuota,
  guardrails,
  inferences,
  verdicts,
  selectedMetaTags,
  copiedPassport,
  onCopyPassport,
}) => {
  const [showPassportRaw, setShowPassportRaw] = useState(false);

  const tierMeta = getModelTierMeta(selectedTier);
  const remainingQuota = Math.max(0, tierQuota.limit - tierQuota.used);
  const cleanCompanion = companionName.trim() || 'Tau';

  const acceptedCount = useMemo(
    () => inferences.filter((inf) => verdicts[inf.id] === 'accepted').length,
    [inferences, verdicts]
  );
  const rejectedCount = useMemo(
    () => inferences.filter((inf) => verdicts[inf.id] === 'rejected').length,
    [inferences, verdicts]
  );

  const livePassportSnippet = useMemo(() => {
    const activeLocks = [
      guardrails.proposalLock ? '提案写回锁' : null,
      guardrails.gammaContrast ? '@Gamma反方对照' : null,
      guardrails.strictBoundary ? '严格上下文边界' : null,
    ]
      .filter(Boolean)
      .join(' · ');

    const sourceList =
      connectedEntries.length > 0
        ? connectedEntries.map((e) => `${e.label} (${e.handle})`).join('\n  - ')
        : '暂无外部渠道（仅基于会话与本地边界运行）';

    const confirmedLines = inferences
      .filter((inf) => verdicts[inf.id] !== 'rejected')
      .map(
        (inf) =>
          `- [${verdicts[inf.id] === 'accepted' ? '已确认' : '待裁决'}] ${inf.text}`
      )
      .join('\n');

    return [
      `# GSC Workspace Passport · ${userName}`,
      `身份场景: ${role.title}`,
      `伴灵配置: ${cleanCompanion} (主沉淀) + Gamma (反方对照)`,
      goalNote.trim() ? `聚焦目标: ${goalNote.trim()}` : null,
      `推理引擎: Default · ${tierMeta.label} (${tierMeta.shortTag})`,
      `共治护栏: ${activeLocks || '基础安全边界'}`,
      `关注维度: ${selectedMetaTags.join(' / ') || '未指定'}`,
      `思考来源:\n  - ${sourceList}`,
      coordinates.trim() ? `补充坐标: ${coordinates.trim()}` : null,
      `初始画像状态:\n${confirmedLines}`,
    ]
      .filter(Boolean)
      .join('\n');
  }, [
    userName,
    role.title,
    cleanCompanion,
    goalNote,
    tierMeta.label,
    tierMeta.shortTag,
    guardrails,
    connectedEntries,
    coordinates,
    inferences,
    verdicts,
    selectedMetaTags,
  ]);

  return (
    <aside
      aria-label="实时工作台档案预览"
      className="gsc-dossier-glass relative overflow-hidden p-6 sm:p-7 flex flex-col justify-between gap-6"
    >
      {/* Subtle optical synthesis shimmer when transitioning into Step 04 */}
      {isSynthesizing && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-[20px]"
        >
          <div
            className="gsc-synth-beam absolute inset-y-0 w-1/2"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(2,133,255,0.16) 48%, rgba(227,93,148,0.12) 72%, transparent 100%)',
            }}
          />
        </div>
      )}

      <div className="space-y-5">
        {/* Dossier Kicker + Live Step Sync Label (zero pill sandwiches) */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--gsc-border-subtle)] pb-4">
          <div className="flex items-center gap-2 text-[11.5px] font-medium text-[var(--gsc-ink-muted)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={2} />
            <span>实时工作台档案 · Workspace Dossier</span>
          </div>
          <span className="font-mono-tabular tabular-nums text-[11px] font-medium text-[var(--cf-blue)]">
            {isSynthesizing
              ? '正在合成上下文…'
              : activeStep === 'verdict'
              ? `${acceptedCount}/${inferences.length} 已确认`
              : '实时联动'}
          </span>
        </div>

        {/* Section 1: Companion & Identity Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative flex h-13 w-13 shrink-0 items-center justify-center rounded-[14px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/80 shadow-[var(--shadow-btn-secondary)]">
              <TauSpirit size={40} />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 text-[15px] font-bold text-[var(--gsc-ink-primary)] truncate">
                <span>{userName}</span>
                <span className="text-[var(--gsc-ink-muted)] font-normal">/</span>
                <span className="text-[var(--gsc-tau)]">{cleanCompanion}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--gsc-ink-secondary)]">
                <span className="font-medium text-[var(--gsc-ink-primary)]">
                  {role.title}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{role.workflowFocus}</span>
              </div>
            </div>
          </div>

          <div
            className="hidden sm:flex items-center gap-1.5 shrink-0 opacity-85"
            title="反方对照伴灵 Gamma"
          >
            <GammaSpirit size={28} />
          </div>
        </div>

        {goalNote.trim() && (
          <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/65 px-3.5 py-2.5 text-[12.5px] text-[var(--gsc-ink-primary)] leading-relaxed">
            <span className="text-[11px] font-medium text-[var(--gsc-ink-muted)] mr-2">
              聚焦目标
            </span>
            <span>{goalNote.trim()}</span>
          </div>
        )}

        {/* Section 2: Connected Source Topology */}
        <div className="border-t border-[var(--gsc-border-subtle)] pt-4 space-y-2.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-semibold text-[var(--gsc-ink-secondary)]">
              已挂载思考通道
            </span>
            <span className="font-mono-tabular tabular-nums text-[var(--gsc-ink-muted)]">
              {connectedEntries.length} 处来源
              {coordinates.trim() ? ' + 1 初始坐标' : ''}
            </span>
          </div>

          {connectedEntries.length === 0 && !coordinates.trim() ? (
            <p className="text-[12px] text-[var(--gsc-ink-muted)] leading-relaxed">
              暂未绑定外部通道，进入工作台后仅基于本地会话边界运行，可随时在「同步」页挂载。
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
              {connectedEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 py-1 text-[12px] border-b border-[var(--gsc-border-subtle)]/70"
                >
                  <span className="flex items-center gap-1.5 font-medium text-[var(--gsc-ink-primary)] truncate">
                    <Check
                      className="h-3 w-3 text-[var(--gsc-emerald)] shrink-0"
                      strokeWidth={2.4}
                    />
                    <span className="truncate">{entry.label}</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] truncate max-w-[120px]">
                    {entry.handle}
                  </span>
                </div>
              ))}
              {coordinates.trim() && (
                <div className="sm:col-span-2 flex items-center justify-between gap-2 py-1 text-[12px] border-b border-[var(--gsc-border-subtle)]/70">
                  <span className="font-medium text-[var(--cf-orange)] shrink-0">
                    补充坐标
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-secondary)] truncate">
                    {coordinates.trim()}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Section 3: Engine Tier & Human-in-the-Loop Guardrails */}
        <div className="border-t border-[var(--gsc-border-subtle)] pt-4 space-y-2.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-semibold text-[var(--gsc-ink-secondary)]">
              推理引擎与共治边界
            </span>
            <span className="font-mono-tabular tabular-nums text-[11.5px] text-[var(--gsc-ink-muted)]">
              可用额度 {remainingQuota}/{tierQuota.limit}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/70 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <Layers
                className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0"
                strokeWidth={2.2}
              />
              <span className="text-[12.5px] font-bold text-[var(--gsc-ink-primary)]">
                Default · {tierMeta.label}
              </span>
              <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                {tierMeta.shortTag} · {tierMeta.latencyHint}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--gsc-emerald)]">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} />
              <span>
                {[
                  guardrails.proposalLock,
                  guardrails.gammaContrast,
                  guardrails.strictBoundary,
                ].filter(Boolean).length}
                /3 护栏开启
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[var(--gsc-ink-muted)]">
            <span className={guardrails.proposalLock ? 'text-[var(--gsc-ink-secondary)]' : ''}>
              {guardrails.proposalLock ? '✓ 提案写回隔离锁' : '○ 自动提案锁关闭'}
            </span>
            <span aria-hidden="true">·</span>
            <span className={guardrails.gammaContrast ? 'text-[var(--gsc-ink-secondary)]' : ''}>
              {guardrails.gammaContrast ? '✓ @Gamma 反方对照' : '○ 反方对照仅手动'}
            </span>
            <span aria-hidden="true">·</span>
            <span className={guardrails.strictBoundary ? 'text-[var(--gsc-ink-secondary)]' : ''}>
              {guardrails.strictBoundary ? '✓ 严格引用边界' : '○ 宽松检索边界'}
            </span>
          </div>
        </div>

        {/* Section 4: Initial Personal Model Ledger */}
        <div className="border-t border-[var(--gsc-border-subtle)] pt-4 space-y-2.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-semibold text-[var(--gsc-ink-secondary)]">
              Personal Model 初始清单
            </span>
            <span className="font-mono-tabular tabular-nums text-[11px] text-[var(--gsc-ink-muted)]">
              {activeStep === 'verdict'
                ? `${acceptedCount} 采用 · ${rejectedCount} 跳过`
                : '待第 04 步人类裁决'}
            </span>
          </div>

          <div className="space-y-2">
            {inferences.map((inf, idx) => {
              const v = verdicts[inf.id];
              return (
                <div
                  key={inf.id}
                  className={`flex items-start justify-between gap-3 py-1.5 text-[12px] transition-opacity duration-200 ${
                    v === 'rejected' ? 'opacity-45 line-through' : 'opacity-100'
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="font-mono-tabular tabular-nums text-[11px] text-[var(--gsc-ink-muted)] mt-0.5 shrink-0">
                      0{idx + 1}
                    </span>
                    <span className="text-[var(--gsc-ink-primary)] leading-snug">
                      {inf.title}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 text-[11px] font-medium whitespace-nowrap ${
                      v === 'accepted'
                        ? 'text-[var(--gsc-emerald)]'
                        : v === 'rejected'
                        ? 'text-[var(--gsc-ink-muted)]'
                        : 'text-[var(--gsc-tau)]'
                    }`}
                  >
                    {v === 'accepted'
                      ? '已确认'
                      : v === 'rejected'
                      ? '已跳过'
                      : '待裁决'}
                  </span>
                </div>
              );
            })}
          </div>

          {selectedMetaTags.length > 0 && (
            <div className="pt-1 text-[11.5px] text-[var(--gsc-ink-muted)] leading-relaxed">
              <span className="mr-1.5">关注领域：</span>
              <span className="text-[var(--gsc-ink-secondary)]">
                {selectedMetaTags.join(' · ')}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Footer: Optional Context Passport Raw Inspection + Copy */}
      <div className="border-t border-[var(--gsc-border-subtle)] pt-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowPassportRaw((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
          >
            <FileCode2 className="h-3.5 w-3.5 text-[var(--cf-blue)]" strokeWidth={2} />
            <span>{showPassportRaw ? '收起 Passport 快照' : '预览 Context Passport'}</span>
          </button>

          <button
            type="button"
            onClick={onCopyPassport}
            className="gsc-machined-keycap inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2.5 text-[11.5px] font-semibold text-[var(--gsc-ink-primary)] cursor-pointer whitespace-nowrap"
          >
            {copiedPassport ? (
              <Check className="h-3 w-3 text-[var(--gsc-emerald)]" strokeWidth={2.4} />
            ) : (
              <Copy className="h-3 w-3 text-[var(--gsc-ink-muted)]" strokeWidth={2} />
            )}
            <span>{copiedPassport ? '已复制' : '复制 Passport'}</span>
          </button>
        </div>

        {showPassportRaw && (
          <pre className="gsc-row-drop-in max-h-[168px] overflow-y-auto rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)]/90 p-3 font-mono-tabular text-[11px] leading-[1.55] text-[var(--gsc-ink-secondary)] whitespace-pre-wrap">
            {livePassportSnippet}
          </pre>
        )}

        <div className="flex items-center gap-1.5 text-[11px] text-[var(--gsc-ink-muted)]">
          <Lock className="h-3 w-3 shrink-0" strokeWidth={1.9} />
          <span>人类确认写入前，所有初始推断仅停留在沙盒预览态</span>
        </div>
      </div>
    </aside>
  );
};
