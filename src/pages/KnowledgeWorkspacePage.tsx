import React, { useEffect, useState } from 'react';
import { Filter, Sparkles, Wand2 } from 'lucide-react';
import { SegmentedControl } from '../components/ui/Primitives';
import { navigate } from '../router';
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
  const [activeView, setActiveView] = useState<KnowledgeViewId>(initialView);

  useEffect(() => {
    setActiveView(initialView);
  }, [initialView]);

  const handleViewChange = (next: KnowledgeViewId) => {
    setActiveView(next);
    if (next === 'objects') {
      navigate(selectedObjectId ? `/knowledge/objects/${selectedObjectId}` : '/knowledge/objects');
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
    <div className="gsc-page-enter space-y-6 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--gsc-border)] pb-4">
        <h1 className="text-[28px] font-semibold tracking-tight">知识台</h1>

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

      <div key={activeView} className="gsc-tab-glide">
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
        {activeView === 'lightup' && <LightupPage embedded />}
      </div>
    </div>
  );
};
