import React, { useMemo, useState } from 'react';
import { BookOpen, Copy, Network, Plus } from 'lucide-react';
import { VerdictModal } from '../components/proposals/VerdictModal';
import {
  ActionButton,
  AnimatedNumber,
  emitTactileToast,
  SegmentedControl,
} from '../components/ui/Primitives';
import {
  PersonalArchiveView,
  type ArchiveSectionId,
} from '../components/user/PersonalArchiveView';
import { PersonalCanvasStage } from '../components/user/PersonalCanvasStage';
import { PersonalInspectorPanel } from '../components/user/PersonalInspectorPanel';
import { UserCreateAssertionModal } from '../components/user/UserCreateAssertionModal';
import { resolveFragmentStatus } from '../components/user/personalModelHelpers';
import { gscActions, useGscStore } from '../store/store';
import type {
  PersonalTopicCategory,
  PortraitFragmentKind,
  Proposal,
} from '../types/gsc';
import { buildContextPassport } from '../utils/passport';

type ProfileViewMode = 'archive' | 'canvas';

export const UserCanvasPage: React.FC = () => {
  const store = useGscStore();

  const [viewMode, setViewMode] = useState<ProfileViewMode>('archive');
  const [activeSection, setActiveSection] = useState<ArchiveSectionId>('overview');
  const [selectedFragmentId, setSelectedFragmentId] = useState<string | null>(
    () => store.canvasFragments[0]?.id ?? null
  );
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createDefaultKind, setCreateDefaultKind] =
    useState<PortraitFragmentKind>('trait');
  const [createDefaultTopic, setCreateDefaultTopic] =
    useState<PersonalTopicCategory>('interests');
  const [verdictTarget, setVerdictTarget] = useState<Proposal | null>(null);

  const visibleFragments = useMemo(
    () =>
      store.canvasFragments.filter(
        (f) => resolveFragmentStatus(f) !== 'rejected'
      ),
    [store.canvasFragments]
  );

  const selectedFragment = useMemo(
    () =>
      selectedFragmentId
        ? visibleFragments.find((f) => f.id === selectedFragmentId) ?? null
        : null,
    [selectedFragmentId, visibleFragments]
  );

  const confirmedCount = useMemo(
    () =>
      visibleFragments.filter(
        (f) => !f.isPlaceholder && resolveFragmentStatus(f) === 'confirmed'
      ).length,
    [visibleFragments]
  );

  const proposedCount = useMemo(
    () =>
      visibleFragments.filter((f) => resolveFragmentStatus(f) === 'proposed')
        .length +
      store.proposals.filter((p) => p.type === 'portrait' && p.status === 'pending')
        .length,
    [visibleFragments, store.proposals]
  );

  const handleCopyPersonalCard = async () => {
    const { content } = buildContextPassport(store, { format: 'prompt' });
    try {
      await navigator.clipboard.writeText(content);
      emitTactileToast('已复制 Personal Model Context Passport，可粘贴给任意 Agent', 'success');
    } catch {
      emitTactileToast('Context Passport 已就绪', 'info');
    }
  };

  const handleOpenCreate = (
    kind: PortraitFragmentKind = 'trait',
    category: PersonalTopicCategory = 'interests'
  ) => {
    setCreateDefaultKind(kind);
    setCreateDefaultTopic(category);
    setCreateModalOpen(true);
  };

  return (
    <div className="gsc-page-enter flex flex-col h-full w-full overflow-hidden">
      {/* Editorial Header with Archive <-> Canvas Toggle */}
      <header className="cf-glass-bar shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-6 py-3">
        <div className="flex flex-wrap items-baseline gap-3 min-w-0">
          <h1 className="text-[16px] font-bold tracking-tight text-[var(--gsc-ink-primary)] whitespace-nowrap">
            Your Personal Model
          </h1>
          <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums hidden sm:inline">
            <span className="font-semibold text-[var(--gsc-emerald)]">Evolving</span>
            {' · '}
            <AnimatedNumber value={confirmedCount} /> 条已确认理解
            {proposedCount > 0 && (
              <>
                {' · '}
                <span className="text-[var(--gsc-tau)] font-medium">
                  <AnimatedNumber value={proposedCount} /> 条待确认
                </span>
              </>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl<ProfileViewMode>
            ariaLabel="切换 Archive 与 Canvas 视图"
            value={viewMode}
            onChange={setViewMode}
            options={[
              {
                id: 'archive',
                label: 'Archive 档案',
                icon: <BookOpen className="h-3.5 w-3.5" />,
              },
              {
                id: 'canvas',
                label: 'Canvas 画布',
                icon: <Network className="h-3.5 w-3.5" />,
              },
            ]}
          />

          <ActionButton
            size="sm"
            variant="outline"
            onClick={handleCopyPersonalCard}
          >
            <Copy className="h-3.5 w-3.5" />
            <span className="hidden md:inline">导出 Context Passport</span>
            <span className="md:hidden">导出</span>
          </ActionButton>

          <ActionButton
            size="sm"
            variant="cf-primary"
            onClick={() => handleOpenCreate('trait', 'interests')}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>新增理解</span>
          </ActionButton>
        </div>
      </header>

      {/* Main Split Workspace: Unified Archive / Canvas Stage + Persistent Right Contextual Inspector */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        {/* Left/Center Primary View */}
        <div className="flex-1 min-w-0 flex overflow-hidden">
          {viewMode === 'archive' ? (
            <PersonalArchiveView
              activeSection={activeSection}
              onChangeSection={setActiveSection}
              selectedFragmentId={selectedFragmentId}
              onSelectFragment={(id) => setSelectedFragmentId(id)}
              onOpenCreate={handleOpenCreate}
              onOpenVerdictModal={(prop) => setVerdictTarget(prop)}
            />
          ) : (
            <PersonalCanvasStage
              selectedFragmentId={selectedFragmentId}
              onSelectFragment={setSelectedFragmentId}
              focusCategory={activeSection}
            />
          )}
        </div>

        {/* Desktop Docked Contextual Inspector (356px) */}
        <div className="hidden xl:block w-[356px] shrink-0 h-full overflow-hidden">
          <PersonalInspectorPanel
            fragment={selectedFragment}
            allFragments={visibleFragments}
            onClose={() => setSelectedFragmentId(null)}
            onSelectFragment={(id) => setSelectedFragmentId(id)}
            variant="docked"
          />
        </div>

        {/* Responsive Slide-over Contextual Inspector for < xl screens */}
        {selectedFragment && (
          <div
            onClick={() => setSelectedFragmentId(null)}
            className="xl:hidden fixed inset-0 z-40 flex justify-end bg-black/25 backdrop-blur-[1.5px]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[380px] h-full border-l border-[var(--gsc-border)] bg-[var(--gsc-surface)]"
              style={{ boxShadow: 'var(--shadow-overlay)' }}
            >
              <PersonalInspectorPanel
                fragment={selectedFragment}
                allFragments={visibleFragments}
                onClose={() => setSelectedFragmentId(null)}
                onSelectFragment={(id) => setSelectedFragmentId(id)}
                variant="drawer"
              />
            </div>
          </div>
        )}
      </div>

      {/* Create Understanding Modal */}
      <UserCreateAssertionModal
        open={createModalOpen}
        defaultKind={createDefaultKind}
        defaultTopicCategory={createDefaultTopic}
        onClose={() => setCreateModalOpen(false)}
        onCreated={(newId) => setSelectedFragmentId(newId)}
      />

      {/* Proposal Verdict Modal */}
      <VerdictModal
        proposal={verdictTarget}
        onClose={() => setVerdictTarget(null)}
        onAdjudicate={(id, decision) =>
          gscActions.adjudicateProposal(id, decision)
        }
      />
    </div>
  );
};
