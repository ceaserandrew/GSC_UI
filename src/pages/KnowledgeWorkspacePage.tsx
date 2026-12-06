import React, { useEffect, useState } from 'react';
import { Filter, Sparkles, Wand2 } from 'lucide-react';
import { SegmentedControl } from '../components/ui/Primitives';
import { navigate } from '../router';
import { useGscStore } from '../store/store';
import { ContextsPage } from './ContextsPage';
import { LightupPage } from './LightupPage';
import { ObjectsPage } from './ObjectsPage';

export type KnowledgeViewId = 'objects' | 'contexts' | 'lightup';

interface KnowledgeWorkspacePageProps {
  initialView?: KnowledgeViewId;
  selectedObjectId?: string;
  initialQuery?: string;
}

export const KnowledgeWorkspacePage: React.FC<KnowledgeWorkspacePageProps> = ({
  initialView = 'objects',
  selectedObjectId,
  initialQuery = '',
}) => {
  const store = useGscStore();
  const [activeView, setActiveView] = useState<KnowledgeViewId>(initialView);

  useEffect(() => {
    setActiveView(initialView);
  }, [initialView]);

  const objectCount = store.items.filter((i) => i.category === 'object').length;
  const pendingObjectProposals = store.proposals.filter(
    (p) =>
      p.status === 'pending' &&
      p.targetItemId &&
      store.items.some((i) => i.id === p.targetItemId && i.category === 'object')
  ).length;

  const handleViewChange = (next: KnowledgeViewId) => {
    setActiveView(next);
    if (next === 'objects') {
      navigate(
        selectedObjectId
          ? `/knowledge/objects/${selectedObjectId}`
          : '/knowledge/objects'
      );
    } else if (next === 'contexts') {
      navigate(
        initialQuery
          ? `/knowledge/contexts?q=${encodeURIComponent(initialQuery)}`
          : '/knowledge/contexts'
      );
    } else {
      navigate('/knowledge/lightup');
    }
  };

  return (
    <div className="gsc-page-enter flex h-full w-full flex-col overflow-hidden bg-[var(--gsc-canvas)]">
      <header className="cf-glass-bar shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-5 py-2.5">
        <div className="flex items-baseline gap-3 min-w-0">
          <h1 className="text-[16px] font-semibold tracking-tight text-[var(--gsc-ink-primary)]">
            知识台
          </h1>
          <span className="hidden sm:inline text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)] truncate">
            {objectCount} 个结构化对象
            {pendingObjectProposals > 0
              ? ` · ${pendingObjectProposals} 项待裁决字段建议`
              : ' · 结构完整'}
          </span>
        </div>

        <SegmentedControl<KnowledgeViewId>
          ariaLabel="知识台视角切换"
          tone="orange"
          value={activeView}
          onChange={handleViewChange}
          options={[
            {
              id: 'objects',
              label: '结构化对象',
              icon: <Sparkles className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />,
            },
            {
              id: 'contexts',
              label: '上下文集合',
              icon: <Filter className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />,
            },
            {
              id: 'lightup',
              label: '手动点亮',
              icon: <Wand2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />,
            },
          ]}
        />
      </header>

      <div key={activeView} className="gsc-tab-glide flex-1 min-h-0 overflow-hidden">
        {activeView === 'objects' && (
          <ObjectsPage
            embedded
            selectedId={selectedObjectId}
            onSelectObject={(id) => navigate(`/knowledge/objects/${id}`)}
          />
        )}
        {activeView === 'contexts' && (
          <ContextsPage embedded initialQuery={initialQuery} />
        )}
        {activeView === 'lightup' && (
          <div className="h-full overflow-y-auto px-5 py-6 sm:px-8">
            <div className="mx-auto max-w-[1120px]">
              <LightupPage embedded />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
