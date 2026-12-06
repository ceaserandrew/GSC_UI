import React, { useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  History,
  MessageSquarePlus,
  Plus,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type {
  PersonalTopicCategory,
  PortraitFragmentKind,
  Proposal,
  UserCanvasFragment,
} from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';
import { MaterialFormatLogo } from '../ui/MaterialFormatLogo';
import { ActionButton, emitTactileToast, useInertialScroll } from '../ui/Primitives';
import {
  getFragmentEvidenceIds,
  getOriginLabel,
  getStatusLabel,
  PERSONAL_TOPIC_CATEGORIES,
  resolveFragmentCategory,
  resolveFragmentOrigin,
  resolveFragmentStatus,
} from './personalModelHelpers';

export type ArchiveSectionId = 'overview' | PersonalTopicCategory | 'evolution';

interface PersonalArchiveViewProps {
  activeSection: ArchiveSectionId;
  onChangeSection: (section: ArchiveSectionId) => void;
  selectedFragmentId: string | null;
  onSelectFragment: (id: string) => void;
  onOpenCreate: (kind?: PortraitFragmentKind, category?: PersonalTopicCategory) => void;
  onOpenVerdictModal: (proposal: Proposal) => void;
}

const OrbitalModelGraphic: React.FC = () => (
  <svg
    width="148"
    height="132"
    viewBox="0 0 148 132"
    fill="none"
    aria-hidden="true"
    className="shrink-0 opacity-85"
  >
    <circle
      cx="74"
      cy="66"
      r="50"
      stroke="var(--gsc-border-strong)"
      strokeWidth="1"
      strokeDasharray="3 4"
    />
    <ellipse
      cx="74"
      cy="66"
      rx="58"
      ry="24"
      transform="rotate(-24 74 66)"
      stroke="var(--gsc-ink-muted)"
      strokeWidth="1"
      strokeOpacity="0.45"
    />
    <ellipse
      cx="74"
      cy="66"
      rx="46"
      ry="20"
      transform="rotate(32 74 66)"
      stroke="var(--gsc-emerald)"
      strokeWidth="1.15"
      strokeOpacity="0.65"
    />
    <circle cx="74" cy="66" r="14" stroke="var(--gsc-border-strong)" strokeWidth="1" />
    <circle cx="74" cy="66" r="3.5" fill="var(--gsc-ink-primary)" />
    <circle cx="116" cy="45" r="3" fill="var(--gsc-emerald)" />
    <circle cx="34" cy="84" r="2.5" fill="var(--cf-blue)" />
    <circle cx="88" cy="20" r="2.5" fill="var(--gsc-tau)" />
    <line
      x1="74"
      y1="66"
      x2="116"
      y2="45"
      stroke="var(--gsc-ink-muted)"
      strokeWidth="0.9"
      strokeOpacity="0.4"
    />
    <line
      x1="74"
      y1="66"
      x2="34"
      y2="84"
      stroke="var(--gsc-ink-muted)"
      strokeWidth="0.9"
      strokeOpacity="0.4"
    />
  </svg>
);

export const PersonalArchiveView: React.FC<PersonalArchiveViewProps> = ({
  activeSection,
  onChangeSection,
  selectedFragmentId,
  onSelectFragment,
  onOpenCreate,
  onOpenVerdictModal,
}) => {
  const store = useGscStore();
  const scrollRef = useRef<HTMLDivElement>(null);
  useInertialScroll(scrollRef, { axis: 'y', damping: 4.8 });

  const [portraitEvidenceOpen, setPortraitEvidenceOpen] = useState(false);

  const currentUser = useMemo(
    () => store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0],
    [store.users, store.loggedInUserId]
  );

  const activeItems = useMemo(
    () => store.items.filter((i) => i.storageMode !== 'ephemeral_pending_purge'),
    [store.items]
  );

  const itemsById = useMemo(
    () => new Map(activeItems.map((it) => [it.id, it])),
    [activeItems]
  );

  const nonRejectedFragments = useMemo(
    () =>
      store.canvasFragments.filter(
        (f) => resolveFragmentStatus(f) !== 'rejected'
      ),
    [store.canvasFragments]
  );

  const confirmedFragments = useMemo(
    () =>
      nonRejectedFragments.filter(
        (f) => !f.isPlaceholder && resolveFragmentStatus(f) === 'confirmed'
      ),
    [nonRejectedFragments]
  );

  const proposedFragments = useMemo(
    () =>
      nonRejectedFragments.filter(
        (f) => resolveFragmentStatus(f) === 'proposed'
      ),
    [nonRejectedFragments]
  );

  const pendingPortraitProposals = useMemo(
    () =>
      store.proposals.filter(
        (p) => p.type === 'portrait' && p.status === 'pending'
      ),
    [store.proposals]
  );

  const categoryCounts = useMemo(() => {
    const map: Record<PersonalTopicCategory, number> = {
      interests: 0,
      goals: 0,
      preferences: 0,
      patterns: 0,
      background: 0,
    };
    nonRejectedFragments.forEach((f) => {
      map[resolveFragmentCategory(f)] += 1;
    });
    return map;
  }, [nonRejectedFragments]);

  // Synthesize dynamic editorial Personal Portrait prose from live confirmed fragments
  const portraitSynthesis = useMemo(() => {
    const interests = confirmedFragments.filter(
      (f) => resolveFragmentCategory(f) === 'interests'
    );
    const goals = confirmedFragments.filter(
      (f) => resolveFragmentCategory(f) === 'goals'
    );
    const prefs = confirmedFragments.filter(
      (f) => resolveFragmentCategory(f) === 'preferences'
    );
    const connectedAgents = new Set<string>();
    confirmedFragments.forEach((f) =>
      (f.agentAccess ?? []).forEach((a) => connectedAgents.add(a))
    );

    const interestPhrase =
      interests.length > 0
        ? interests
            .slice(0, 2)
            .map((f) => f.title || f.assertion.slice(0, 16))
            .join(' 与 ')
        : '知识工作流与上下文设计';
    const goalPhrase =
      goals.length > 0
        ? goals[0].title || goals[0].assertion.slice(0, 24)
        : '推动可验证的产品决策';
    const prefPhrase =
      prefs.length > 0
        ? prefs[0].title || prefs[0].assertion.slice(0, 22)
        : '所有变更均需人类显式裁决';

    return {
      lead: `${
        currentUser?.name ?? 'Ceaser'
      } 近期持续聚焦于「${interestPhrase}」，当前核心推进围绕「${goalPhrase}」展开。`,
      body: `在人机协作方式上，你明确要求遵守「${prefPhrase}」原则——偏好先看见原始依据与核心分歧点，再做决策。目前已有 ${confirmedFragments.length} 条已确认理解正在为 ${
        connectedAgents.size || 1
      } 个已授权 Agent 提供可追溯的上下文基线。`,
      supportingNodes: confirmedFragments.slice(0, 4),
    };
  }, [confirmedFragments, currentUser]);

  // Chronological Evolution History combining fragment logs and TraceEvents
  const timelineEvents = useMemo(() => {
    const rows: Array<{
      id: string;
      timestamp: string;
      title: string;
      detail: string;
      status: string;
      fragmentId?: string;
    }> = [];

    store.canvasFragments.forEach((f) => {
      (f.historyLog ?? []).forEach((h) => {
        rows.push({
          id: h.id,
          timestamp: h.timestamp,
          title: f.title || f.assertion.slice(0, 24),
          detail: h.event,
          status: h.status,
          fragmentId: f.id,
        });
      });
    });

    store.events
      .filter(
        (e) =>
          e.narrative.includes('画像') ||
          e.narrative.includes('Personal Model') ||
          e.narrative.includes('红线')
      )
      .slice(0, 8)
      .forEach((e) => {
        rows.push({
          id: e.id,
          timestamp: e.createdAt,
          title: e.actorName,
          detail: e.narrative,
          status: 'confirmed',
        });
      });

    return rows.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [store.canvasFragments, store.events]);

  const visibleCategories = useMemo(() => {
    if (activeSection === 'overview') return PERSONAL_TOPIC_CATEGORIES;
    if (activeSection === 'evolution') return [];
    return PERSONAL_TOPIC_CATEGORIES.filter((c) => c.id === activeSection);
  }, [activeSection]);

  const handleCalibrateWithCompanion = () => {
    const prompt = `对照我的 Personal Model（当前 ${confirmedFragments.length} 条已确认理解、${proposedFragments.length} 条候选理解），帮我检视是否有已过时的假设需要归档，或哪些兴趣之间存在未建立的新关联。`;
    const newId = gscActions.startChatFromPrompt(prompt);
    navigate(`/chat/${newId}`);
  };

  const renderFragmentRow = (frag: UserCanvasFragment) => {
    const status = resolveFragmentStatus(frag);
    const origin = resolveFragmentOrigin(frag);
    const evidenceIds = getFragmentEvidenceIds(frag);
    const primaryItem = evidenceIds[0] ? itemsById.get(evidenceIds[0]) : undefined;
    const isSelected = selectedFragmentId === frag.id;
    const agentCount = frag.agentAccess?.length ?? 0;

    return (
      <div
        key={frag.id}
        role="button"
        tabIndex={0}
        onClick={() => onSelectFragment(frag.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectFragment(frag.id);
          }
        }}
        className={`group flex flex-col sm:flex-row sm:items-start justify-between gap-3 px-5 py-4 transition-colors cursor-pointer ${
          isSelected
            ? 'bg-[var(--gsc-surface-muted)]/75'
            : 'hover:bg-[var(--gsc-surface-muted)]/40'
        } ${frag.isPlaceholder ? 'opacity-85' : ''}`}
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          {/* Quiet typographic kicker (no pills) */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[var(--gsc-ink-muted)]">
            <span
              className={`font-semibold ${
                status === 'confirmed'
                  ? 'text-[var(--gsc-emerald)]'
                  : status === 'proposed'
                  ? 'text-[var(--gsc-tau)]'
                  : 'text-[var(--gsc-amber)]'
              }`}
            >
              {getStatusLabel(status)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{getOriginLabel(origin)}</span>
            <span aria-hidden="true">·</span>
            <span>{frag.clusterLabel}</span>
            {frag.updatedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {formatRelativeTime(frag.updatedAt)}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {frag.kind === 'rule' && (
              <ShieldAlert className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0" />
            )}
            <h4 className="text-[14px] font-bold text-[var(--gsc-ink-primary)] leading-snug">
              {frag.title || frag.assertion.slice(0, 26)}
            </h4>
          </div>

          <p className="text-[13px] leading-relaxed text-[var(--gsc-ink-secondary)]">
            {frag.assertion}
          </p>
        </div>

        <div className="flex sm:flex-col sm:items-end justify-between gap-2 shrink-0 pt-0.5">
          <div className="flex items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
            {primaryItem ? (
              <span className="inline-flex items-center gap-1.5 max-w-[180px] text-[var(--gsc-ink-secondary)]">
                <MaterialFormatLogo item={primaryItem} size={16} />
                <span className="truncate">{primaryItem.title}</span>
              </span>
            ) : (
              <span>待挂实证</span>
            )}
            {evidenceIds.length > 1 && (
              <span className="font-mono-tabular">+{evidenceIds.length - 1}</span>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[var(--gsc-ink-muted)]">
            {agentCount > 0 && (
              <span className="inline-flex items-center gap-1 font-mono-tabular">
                <Bot className="h-3 w-3" />
                <span>{agentCount} Agents</span>
              </span>
            )}
            <ChevronRight
              className={`h-4 w-4 transition-transform ${
                isSelected
                  ? 'translate-x-0.5 text-[var(--gsc-ink-primary)]'
                  : 'group-hover:translate-x-0.5 group-hover:text-[var(--gsc-ink-primary)]'
              }`}
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto bg-[var(--gsc-canvas)]">
      <div className="mx-auto max-w-[1060px] px-6 py-7 grid grid-cols-1 md:grid-cols-[192px_1fr] gap-8 items-start">
        {/* Left Internal Topic Navigation Rail */}
        <nav
          aria-label="Personal Model 主题目录"
          className="md:sticky md:top-7 space-y-5"
        >
          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--gsc-ink-muted)]">
              Model Sections
            </div>

            <button
              type="button"
              onClick={() => onChangeSection('overview')}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[7px] text-[13px] transition-colors cursor-pointer ${
                activeSection === 'overview'
                  ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] font-semibold border border-[var(--gsc-border)]'
                  : 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)]/50'
              }`}
            >
              <span>Overview 总览</span>
              <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                {nonRejectedFragments.length}
              </span>
            </button>

            {PERSONAL_TOPIC_CATEGORIES.map((cat) => {
              const active = activeSection === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onChangeSection(cat.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[7px] text-[13px] transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] font-semibold border border-[var(--gsc-border)]'
                      : 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)]/50'
                  }`}
                >
                  <span className="truncate">{cat.label}</span>
                  <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                    {categoryCounts[cat.id]}
                  </span>
                </button>
              );
            })}

            <div className="pt-2 mt-2 border-t border-[var(--gsc-border)]">
              <button
                type="button"
                onClick={() => onChangeSection('evolution')}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[7px] text-[13px] transition-colors cursor-pointer ${
                  activeSection === 'evolution'
                    ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] font-semibold border border-[var(--gsc-border)]'
                    : 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)]/50'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5" />
                  <span>演化时间线</span>
                </span>
                <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                  {timelineEvents.length}
                </span>
              </button>
            </div>
          </div>

          <div className="border-t border-[var(--gsc-border)] pt-4 px-2 space-y-2.5">
            <div className="text-[11px] font-semibold text-[var(--gsc-ink-muted)]">
              模型协作校准
            </div>
            <p className="text-[11.5px] leading-relaxed text-[var(--gsc-ink-secondary)]">
              与 {store.settings.companionName || 'Tau'} 定期审视理解是否过时或存在认知盲区。
            </p>
            <ActionButton
              size="sm"
              variant="outline"
              className="w-full"
              onClick={handleCalibrateWithCompanion}
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              <span>校准个人模型</span>
            </ActionButton>
          </div>
        </nav>

        {/* Main Editorial Document Stream */}
        <div className="min-w-0 space-y-8 pb-10">
          {activeSection === 'overview' && (
            <>
              {/* Personal Portrait ("How GSC Sees You") */}
              <section
                aria-label="How GSC Sees You"
                className="rounded-[14px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div className="space-y-2.5 max-w-[54ch]">
                    <div className="flex items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                      <span className="font-semibold text-[var(--gsc-emerald)]">
                        Evolving
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>How GSC Sees You</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        Stage 04 模型持续演化中
                      </span>
                    </div>
                    <h2 className="text-[20px] font-bold tracking-tight text-[var(--gsc-ink-primary)] leading-snug">
                      一份基于实证、可随时修正的个人协作模型
                    </h2>
                    <p className="text-[13.5px] leading-[1.7] text-[var(--gsc-ink-primary)]">
                      {portraitSynthesis.lead}
                    </p>
                    <p className="text-[13px] leading-[1.7] text-[var(--gsc-ink-secondary)]">
                      {portraitSynthesis.body}
                    </p>
                  </div>

                  <div className="hidden sm:flex items-center justify-center pr-2">
                    <OrbitalModelGraphic />
                  </div>
                </div>

                {/* Expandable evidence anchor for the portrait */}
                <div className="border-t border-[var(--gsc-border)] pt-3">
                  <button
                    type="button"
                    onClick={() => setPortraitEvidenceOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
                  >
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-200 ${
                        portraitEvidenceOpen ? 'rotate-180' : ''
                      }`}
                    />
                    <span>
                      {portraitEvidenceOpen
                        ? '收起支持该总结的实证节点'
                        : `展开查看该段概述所依赖的 ${portraitSynthesis.supportingNodes.length} 条底层理解`}
                    </span>
                  </button>

                  {portraitEvidenceOpen && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {portraitSynthesis.supportingNodes.map((node) => (
                        <button
                          key={node.id}
                          type="button"
                          onClick={() => onSelectFragment(node.id)}
                          className="text-left rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/40 px-3 py-2.5 hover:border-[var(--gsc-border-strong)] transition-colors cursor-pointer"
                        >
                          <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                            {node.clusterLabel} · {getOriginLabel(resolveFragmentOrigin(node))}
                          </div>
                          <div className="mt-0.5 text-[12.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                            {node.title || node.assertion}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              {/* Model Evolution & Understanding Proposals ("Recently understood") */}
              {(proposedFragments.length > 0 || pendingPortraitProposals.length > 0) && (
                <section aria-label="近期新理解与演进提案" className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-[var(--gsc-tau)]" />
                        <h3 className="text-[14.5px] font-bold text-[var(--gsc-ink-primary)]">
                          近期新发现 · Your model has evolved
                        </h3>
                      </div>
                      <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                        GSC 仅在发现高价值或可能影响 Agent 行为的新线索时请您裁决，不打扰日常心流。
                      </p>
                    </div>
                  </div>

                  <div className="rounded-[12px] border border-dashed border-[var(--gsc-tau)]/40 bg-[var(--gsc-surface)] divide-y divide-[var(--gsc-border)]">
                    {proposedFragments.map((frag) => (
                      <div
                        key={frag.id}
                        className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--gsc-surface-muted)]/35 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectFragment(frag.id)}
                          className="min-w-0 flex-1 text-left space-y-1 cursor-pointer"
                        >
                          <div className="flex items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                            <span className="font-semibold text-[var(--gsc-tau)]">
                              Proposed · 候选理解
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{frag.clusterLabel}</span>
                          </div>
                          <div className="text-[13.5px] font-bold text-[var(--gsc-ink-primary)]">
                            {frag.title || frag.assertion}
                          </div>
                          <p className="text-[12.5px] text-[var(--gsc-ink-secondary)] line-clamp-1">
                            {frag.whyUnderstood || frag.assertion}
                          </p>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <ActionButton
                            size="sm"
                            variant="outline"
                            onClick={() => onSelectFragment(frag.id)}
                          >
                            检验依据
                          </ActionButton>
                          {!frag.isPlaceholder && (
                            <>
                              <ActionButton
                                size="sm"
                                variant="tau"
                                onClick={() => {
                                  gscActions.setPersonalFragmentStatus(
                                    frag.id,
                                    'confirmed',
                                    '从近期发现队列确认纳入'
                                  );
                                  emitTactileToast('已确认并纳入 Personal Model', 'tau');
                                }}
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>确认</span>
                              </ActionButton>
                              <ActionButton
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  gscActions.setPersonalFragmentStatus(
                                    frag.id,
                                    'rejected',
                                    '用户驳回候选理解'
                                  );
                                  emitTactileToast('已驳回该候选理解', 'info');
                                }}
                              >
                                <X className="h-3.5 w-3.5" />
                              </ActionButton>
                            </>
                          )}
                        </div>
                      </div>
                    ))}

                    {pendingPortraitProposals.map((prop) => (
                      <div
                        key={prop.id}
                        className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--gsc-surface-muted)]/35 transition-colors"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                            <span className="font-semibold text-[var(--gsc-tau)]">
                              伴灵提议 · {prop.proposedPortrait?.kind === 'rule' ? '协作边界' : '画像观察'}
                            </span>
                            {prop.proposedPortrait?.clusterLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{prop.proposedPortrait.clusterLabel}</span>
                              </>
                            )}
                          </div>
                          <div className="text-[13.5px] font-bold text-[var(--gsc-ink-primary)]">
                            {prop.title}
                          </div>
                          <p className="text-[12.5px] text-[var(--gsc-ink-secondary)] line-clamp-1">
                            {prop.reason}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <ActionButton
                            size="sm"
                            variant="outline"
                            onClick={() => onOpenVerdictModal(prop)}
                          >
                            详情
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            variant="tau"
                            onClick={() => {
                              gscActions.adjudicateProposal(prop.id, 'accepted');
                              emitTactileToast('已采纳并写入 Personal Model', 'tau');
                            }}
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>采用</span>
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              gscActions.adjudicateProposal(prop.id, 'rejected');
                              emitTactileToast('已跳过该建议', 'info');
                            }}
                          >
                            <X className="h-3.5 w-3.5" />
                          </ActionButton>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {/* Topic-Based Personal Model Sections */}
          {visibleCategories.map((cat) => {
            const list = nonRejectedFragments.filter(
              (f) => resolveFragmentCategory(f) === cat.id
            );
            return (
              <section key={cat.id} aria-label={cat.label} className="space-y-3">
                <div className="flex items-end justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-[12px] text-[var(--gsc-ink-muted)]">
                        {cat.index}
                      </span>
                      <h3 className="text-[15px] font-bold text-[var(--gsc-ink-primary)]">
                        {cat.label}
                      </h3>
                      <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {cat.english} · {list.length}
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                      {cat.subtitle}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onOpenCreate(cat.id === 'preferences' ? 'rule' : 'trait', cat.id)
                    }
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>新增条目</span>
                  </button>
                </div>

                {list.length === 0 ? (
                  <div className="rounded-[12px] border border-dashed border-[var(--gsc-border)] px-5 py-6 text-[12.5px] text-[var(--gsc-ink-muted)]">
                    当前分类尚未录入条目，可点击右侧「新增条目」或从近期对话沉淀理解。
                  </div>
                ) : (
                  <div className="rounded-[12px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] divide-y divide-[var(--gsc-border)] overflow-hidden">
                    {list.map(renderFragmentRow)}
                  </div>
                )}
              </section>
            );
          })}

          {/* Evolution History Timeline View */}
          {activeSection === 'evolution' && (
            <section aria-label="模型演化时间线" className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-[16px] font-bold text-[var(--gsc-ink-primary)]">
                  Personal Model Evolution History
                </h3>
                <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
                  追溯每一条兴趣、协作准则与认知假设是如何从首次观察、确认生效演变为当前状态或历史档案的。
                </p>
              </div>

              <div className="rounded-[12px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-6">
                {timelineEvents.length === 0 ? (
                  <div className="text-[12.5px] text-[var(--gsc-ink-muted)]">
                    暂无模型演化记录。
                  </div>
                ) : (
                  <div className="space-y-5 border-l border-[var(--gsc-border-strong)] pl-5">
                    {timelineEvents.map((ev) => (
                      <div key={ev.id} className="relative space-y-1">
                        <span
                          aria-hidden="true"
                          className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full border border-[var(--gsc-surface)] bg-[var(--gsc-ink-primary)]"
                        />
                        <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                          <span className="inline-flex items-center gap-1 font-mono-tabular">
                            <Clock className="h-3 w-3" />
                            <span>{formatRelativeTime(ev.timestamp)}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              ev.status === 'confirmed'
                                ? 'text-[var(--gsc-emerald)]'
                                : ev.status === 'proposed'
                                ? 'text-[var(--gsc-tau)]'
                                : 'text-[var(--gsc-amber)]'
                            }`}
                          >
                            {ev.status}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <div className="text-[13.5px] font-bold text-[var(--gsc-ink-primary)]">
                              {ev.title}
                            </div>
                            <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
                              {ev.detail}
                            </p>
                          </div>
                          {ev.fragmentId && (
                            <ActionButton
                              size="sm"
                              variant="ghost"
                              onClick={() => onSelectFragment(ev.fragmentId!)}
                            >
                              <FileText className="h-3.5 w-3.5" />
                              <span>查看节点</span>
                            </ActionButton>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
