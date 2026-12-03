import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  IdCard,
  Palette,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { navigate } from '../../router';
import { gscActions } from '../../store/store';
import type { Cluster, ProjectHomeStyle, User } from '../../types/gsc';
import { ACCENT_META, PRESET_META } from '../../utils/projectHomeStyle';
import { formatRelativeTime } from '../../utils/time';
import { ActionButton, MemberDots } from '../ui/Primitives';
import { ClusterSymbol } from '../ui/TypeIcon';

interface ProjectTopBarProps {
  cluster: Cluster;
  allClusters: Cluster[];
  users: User[];
  itemCount: number;
  objectCount: number;
  pendingCount: number;
  draftCount: number;
  activeHomeStyle: ProjectHomeStyle;
  isDark: boolean;
  recomputing: boolean;
  styleDrawerOpen: boolean;
  onToggleStyleDrawer: () => void;
  onRecompute: () => void;
  onOpenPassport: () => void;
  onFilterDrafts: () => void;
  onScrollToMembers: () => void;
}

export const ProjectTopBar: React.FC<ProjectTopBarProps> = ({
  cluster,
  allClusters,
  users,
  itemCount,
  objectCount,
  pendingCount,
  draftCount,
  activeHomeStyle,
  isDark,
  recomputing,
  styleDrawerOpen,
  onToggleStyleDrawer,
  onRecompute,
  onOpenPassport,
  onFilterDrafts,
  onScrollToMembers,
}) => {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSwitcherOpen(false);
  }, [cluster.id]);

  useEffect(() => {
    if (!switcherOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [switcherOpen]);

  const answeredCount = cluster.questions.filter(
    (q) => q.supportingItemIds.length > 0
  ).length;

  const accentMeta = ACCENT_META[activeHomeStyle.accent];
  const accentHex = isDark ? accentMeta.darkColor : accentMeta.lightColor;
  const presetLabel = PRESET_META[activeHomeStyle.preset].label;

  return (
    <header
      aria-label="Cluster 识别顶栏"
      className="cf-glass-bar shrink-0 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--gsc-border)] px-5 lg:px-7 py-2.5"
    >
      {/* 左：徽标 + Cluster 切换 + 紧凑无胶囊元数据 */}
      <div className="flex flex-wrap items-center gap-3 min-w-0">
        <span style={{ color: accentHex }} className="shrink-0">
          <ClusterSymbol symbol={cluster.symbol} size={20} />
        </span>

        <div className="relative min-w-0" ref={switcherRef}>
          <button
            type="button"
            onClick={() => setSwitcherOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-left group cursor-pointer max-w-full"
            aria-expanded={switcherOpen}
            title="切换其他 Cluster"
          >
            <h1 className="text-[17px] font-semibold tracking-tight text-[var(--gsc-ink-primary)] truncate">
              {cluster.name}
            </h1>
            <ChevronDown
              className="h-4 w-4 text-[var(--gsc-ink-muted)] group-hover:text-[var(--gsc-ink-primary)] shrink-0"
              strokeWidth={1.5}
            />
          </button>

          {switcherOpen && (
            <div
              className="cf-card absolute left-0 top-full mt-1.5 z-40 w-[260px] py-1.5"
              style={{ boxShadow: 'var(--shadow-overlay)' }}
            >
              <div className="px-3 py-1 text-[11px] font-medium text-[var(--gsc-ink-muted)]">
                切换 Cluster 工作台
              </div>
              <div className="max-h-60 overflow-y-auto">
                {allClusters.map((c) => {
                  const active = c.id === cluster.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSwitcherOpen(false);
                        navigate(`/clusters/${c.id}`);
                      }}
                      className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] cursor-pointer transition-colors duration-75 ${
                        active
                          ? 'bg-[var(--gsc-surface-muted)] font-medium text-[var(--gsc-ink-primary)]'
                          : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/60 hover:text-[var(--gsc-ink-primary)]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <ClusterSymbol symbol={c.symbol} size={15} />
                        <span className="truncate">{c.name}</span>
                      </span>
                      {active && (
                        <Check
                          className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0"
                          strokeWidth={1.6}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onScrollToMembers}
          className="hidden sm:inline-flex items-center gap-1.5 cursor-pointer"
          title="查看 Cluster 成员与权限"
        >
          <MemberDots members={cluster.members} users={users} maxVisible={4} />
        </button>

        <div className="hidden xl:flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
          <span>{itemCount} 材料</span>
          <span aria-hidden="true">·</span>
          <span>
            {answeredCount}/{cluster.questions.length} 问题
          </span>
          <span aria-hidden="true">·</span>
          <span>{objectCount} 对象</span>
          {pendingCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[var(--gsc-tau)]">
                {pendingCount} 待裁决
              </span>
            </>
          )}
          {draftCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onFilterDrafts}
                className="font-medium text-[var(--gsc-tau)] hover:underline cursor-pointer"
              >
                {draftCount} 草稿
              </button>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{formatRelativeTime(cluster.lastTouchedAt)}</span>
        </div>
      </div>

      {/* 右：风格定制 + 携带卡 + 起草 + 重算 */}
      <div className="flex items-center gap-2 shrink-0">
        <ActionButton
          size="sm"
          variant={styleDrawerOpen ? 'cf-primary' : 'outline'}
          onClick={onToggleStyleDrawer}
        >
          <Palette
            className="h-3.5 w-3.5 shrink-0"
            style={styleDrawerOpen ? undefined : { color: accentHex }}
            strokeWidth={1.5}
          />
          <span>{presetLabel}</span>
        </ActionButton>
        <ActionButton size="sm" variant="outline" onClick={onOpenPassport}>
          <IdCard className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={1.6} />
          <span>携带卡</span>
        </ActionButton>
        <ActionButton
          size="sm"
          variant="outline"
          onClick={() => gscActions.draftClusterDefinition(cluster.id)}
        >
          <Sparkles className="h-3.5 w-3.5 text-[var(--gsc-tau)]" strokeWidth={1.5} />
          <span>用材料起草</span>
        </ActionButton>
        <ActionButton
          size="sm"
          variant={cluster.needsRecompute ? 'tau' : 'ghost'}
          disabled={recomputing}
          onClick={onRecompute}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${recomputing ? 'animate-spin' : ''}`}
            strokeWidth={1.5}
          />
          <span>{recomputing ? '重算中…' : cluster.needsRecompute ? '需重算' : '重算'}</span>
        </ActionButton>
      </div>
    </header>
  );
};
