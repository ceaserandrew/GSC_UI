import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  IdCard,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { navigate } from '../../router';
import { gscActions } from '../../store/store';
import type { Cluster, Proposal, TraceEvent, User } from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';
import { ActionButton, PendingMarker } from '../ui/Primitives';

export type GovernanceDrawerTab = 'proposals' | 'members' | 'traces';

interface GovernanceMembersDrawerProps {
  open: boolean;
  initialTab: GovernanceDrawerTab;
  cluster: Cluster;
  users: User[];
  pendingProposals: Proposal[];
  acceptedProposals: Proposal[];
  clusterEvents: TraceEvent[];
  answeredCount: number;
  objectCount: number;
  fadingAcceptedId: string | null;
  copiedHandoff: boolean;
  onClose: () => void;
  onInspectProposal: (p: Proposal) => void;
  onAdjudicate: (id: string, decision: 'accepted' | 'rejected') => void;
  onCopyHandoff: (e: React.MouseEvent) => void;
  onOpenPassport: () => void;
}

export const GovernanceMembersDrawer: React.FC<GovernanceMembersDrawerProps> = ({
  open,
  initialTab,
  cluster,
  users,
  pendingProposals,
  acceptedProposals,
  clusterEvents,
  answeredCount,
  objectCount,
  fadingAcceptedId,
  copiedHandoff,
  onClose,
  onInspectProposal,
  onAdjudicate,
  onCopyHandoff,
  onOpenPassport,
}) => {
  const [activeTab, setActiveTab] = useState<GovernanceDrawerTab>(initialTab);
  const [showAddMember, setShowAddMember] = useState(false);
  const [newMemberId, setNewMemberId] = useState('');
  const [newMemberRole, setNewMemberRole] = useState<'editor' | 'viewer'>('editor');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const ownerMember =
    cluster.members.find((m) => m.role === 'owner') ?? cluster.members[0];
  const ownerName =
    users.find((u) => u.id === ownerMember?.userId)?.name ?? 'Ceaser';

  const availableUsersToAdd = users.filter(
    (u) => !cluster.members.some((m) => m.userId === u.id)
  );

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      {/* Backdrop */}
      <button
        type="button"
        onClick={onClose}
        aria-label="关闭治理抽屉"
        className="flex-1 bg-black/45 backdrop-blur-[2px] cursor-pointer"
      />

      {/* Slide-over Panel */}
      <aside
        className="gsc-page-enter relative flex h-full w-full max-w-[400px] flex-col border-l border-[var(--gsc-border)] bg-[var(--gsc-canvas)] shadow-[var(--shadow-overlay)]"
        role="dialog"
        aria-modal="true"
        aria-label="Cluster 治理、成员与痕迹"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-5 py-4">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="h-4 w-4 text-[var(--gsc-tau)] shrink-0" strokeWidth={2.2} />
            <h2 className="text-[15px] font-bold text-[var(--gsc-ink-primary)] truncate">
              治理、成员与痕迹
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            aria-label="关闭"
          >
            <X className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>

        {/* Drawer Tabs */}
        <div className="px-5 pt-3">
          <div
            className="grid grid-cols-3 gap-0.5 rounded-[8px] bg-[var(--gsc-surface-muted)] p-0.5 border border-[var(--gsc-border)]"
            role="tablist"
          >
            {(
              [
                {
                  id: 'proposals',
                  label:
                    pendingProposals.length > 0
                      ? `待裁决 (${pendingProposals.length})`
                      : '提案与产出',
                },
                { id: 'members', label: `成员 (${cluster.members.length})` },
                { id: 'traces', label: `痕迹 (${clusterEvents.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={activeTab === t.id}
                onClick={() => setActiveTab(t.id)}
                className={`h-7 rounded-[6px] text-[11.5px] font-semibold whitespace-nowrap cursor-pointer transition-all ${
                  activeTab === t.id
                    ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] border border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)]'
                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] border border-transparent'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === 'proposals' && (
            <div className="space-y-4">
              {pendingProposals.length === 0 ? (
                <div className="cf-panel p-4 text-[12.5px] text-[var(--gsc-ink-secondary)]">
                  当前没有待裁决提案，所有结构化共识已对齐。
                </div>
              ) : (
                <div className="space-y-2.5">
                  {pendingProposals.map((p) => {
                    const isFading = fadingAcceptedId === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`cf-card border-[var(--gsc-tau)]/55 p-3.5 space-y-2 transition-all duration-150 ${
                          isFading ? 'opacity-30 scale-[0.98]' : 'opacity-100'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onInspectProposal(p)}
                          className="w-full text-left cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-bold text-[var(--gsc-ink-primary)] truncate group-hover:underline">
                              {p.type === 'definition'
                                ? 'Cluster 定义草案'
                                : `${p.typeLabel}建议`}
                            </span>
                            <PendingMarker label={isFading ? '已采纳' : '待确认'} />
                          </div>
                          <p className="mt-1 text-[12px] text-[var(--gsc-ink-secondary)] line-clamp-2">
                            {p.title}
                          </p>
                        </button>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onInspectProposal(p)}
                            className="text-[11px] font-semibold text-[var(--cf-blue)] hover:underline cursor-pointer"
                          >
                            查看影响范围
                          </button>
                          <div className="flex items-center gap-1.5">
                            <ActionButton
                              size="sm"
                              variant="outline"
                              onClick={() => onAdjudicate(p.id, 'rejected')}
                            >
                              不用
                            </ActionButton>
                            <ActionButton
                              size="sm"
                              variant="tau"
                              onClick={() => onAdjudicate(p.id, 'accepted')}
                            >
                              采用
                            </ActionButton>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {acceptedProposals.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[var(--gsc-border-subtle)]">
                  <div className="text-[11.5px] font-bold text-[var(--gsc-ink-muted)]">
                    近期已采纳提案
                  </div>
                  {acceptedProposals.slice(0, 3).map((p) => (
                    <div
                      key={p.id}
                      className="cf-panel px-3 py-2 flex items-center justify-between gap-2 opacity-85"
                    >
                      <span className="text-[12px] font-semibold text-[var(--gsc-ink-secondary)] truncate">
                        {p.title}
                      </span>
                      <span className="text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                        已采纳
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Export & Handoff */}
              <div className="cf-card p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold text-[var(--gsc-ink-primary)]">
                    导出与交接
                  </span>
                  <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                    实时同步
                  </span>
                </div>
                <p className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                  含 Cluster 定义、{answeredCount} 条已答问题及 {objectCount} 项结构化对象
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <ActionButton size="sm" variant="outline" onClick={onCopyHandoff}>
                    {copiedHandoff ? (
                      <>
                        <Check className="h-3 w-3" strokeWidth={2.2} />
                        <span>已复制</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" strokeWidth={2.2} />
                        <span>复制摘要</span>
                      </>
                    )}
                  </ActionButton>
                  <ActionButton size="sm" variant="outline" onClick={onOpenPassport}>
                    <IdCard className="h-3 w-3 text-[var(--cf-orange)]" strokeWidth={2.2} />
                    <span>携带卡</span>
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    onClick={() => navigate('/sync')}
                  >
                    完整导出
                  </ActionButton>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'members' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[13px] font-bold">
                  <Users className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)]" strokeWidth={2.2} />
                  <span>成员与共享权限</span>
                </span>
                <div className="flex items-center gap-1">
                  {availableUsersToAdd.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddMember((v) => !v);
                        if (!newMemberId && availableUsersToAdd[0]) {
                          setNewMemberId(availableUsersToAdd[0].id);
                        }
                      }}
                      className="p-1.5 rounded-[6px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                      title="添加协作者"
                      aria-label="添加协作者"
                    >
                      <UserPlus className="h-3.5 w-3.5" strokeWidth={2.2} />
                    </button>
                  )}
                  <ActionButton
                    size="sm"
                    variant="outline"
                    onClick={() => gscActions.toggleClusterShare(cluster.id)}
                  >
                    {cluster.sharedPublic ? '团队共享' : '仅自己'}
                  </ActionButton>
                </div>
              </div>

              {showAddMember && availableUsersToAdd.length > 0 && (
                <div className="cf-card p-3 space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="选择成员"
                      value={newMemberId || availableUsersToAdd[0]?.id}
                      onChange={(e) => setNewMemberId(e.target.value)}
                      className="cf-input-well flex-1 h-8 px-2 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)]"
                    >
                      {availableUsersToAdd.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="选择角色"
                      value={newMemberRole}
                      onChange={(e) =>
                        setNewMemberRole(e.target.value as 'editor' | 'viewer')
                      }
                      className="cf-input-well h-8 px-2 rounded-[6px] bg-[var(--gsc-surface-muted)] text-[12px] border border-[var(--gsc-border)] focus:outline-none focus:border-[var(--cf-orange)]"
                    >
                      <option value="editor">协作者</option>
                      <option value="viewer">只读</option>
                    </select>
                  </div>
                  <div className="flex justify-end gap-1.5">
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setShowAddMember(false)}
                    >
                      取消
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="cf-primary"
                      onClick={() => {
                        const targetId = newMemberId || availableUsersToAdd[0]?.id;
                        if (targetId) {
                          gscActions.addClusterMember(cluster.id, targetId, newMemberRole);
                        }
                        setShowAddMember(false);
                      }}
                    >
                      加入 Cluster
                    </ActionButton>
                  </div>
                </div>
              )}

              <ul className="divide-y divide-[var(--gsc-border-subtle)] rounded-[12px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3.5">
                {cluster.members.map((m, idx) => {
                  const u = users.find((user) => user.id === m.userId);
                  const isOwner = m.role === 'owner';
                  return (
                    <li
                      key={`${m.userId}-${idx}`}
                      className="flex items-center justify-between gap-2 text-[12.5px] py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                          style={{ backgroundColor: u?.color ?? '#6B7280' }}
                        >
                          {u?.initial ?? m.userId.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="truncate font-semibold text-[var(--gsc-ink-primary)]">
                          {u?.name ?? m.userId}
                        </span>
                      </div>

                      {isOwner ? (
                        <span className="text-[11px] font-semibold text-[var(--gsc-ink-muted)] shrink-0">
                          所有者
                        </span>
                      ) : (
                        <div className="flex items-center gap-1 shrink-0">
                          <select
                            aria-label={`${u?.name ?? m.userId} 角色权限`}
                            value={m.role}
                            onChange={(e) =>
                              gscActions.updateClusterMemberRole(
                                cluster.id,
                                m.userId,
                                e.target.value as 'editor' | 'viewer'
                              )
                            }
                            className="cf-input-well h-7 px-2 rounded-[6px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] text-[11px] text-[var(--gsc-ink-secondary)] cursor-pointer focus:outline-none focus:border-[var(--cf-orange)]"
                          >
                            <option value="editor">协作者</option>
                            <option value="viewer">只读</option>
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              gscActions.removeClusterMember(cluster.id, m.userId)
                            }
                            className="p-1 rounded-[6px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                            title="移出成员"
                            aria-label={`移出 ${u?.name ?? m.userId}`}
                          >
                            <X className="h-3.5 w-3.5" strokeWidth={2.2} />
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>

              <p className="text-[11.5px] text-[var(--gsc-ink-muted)] leading-relaxed">
                {cluster.sharedPublic
                  ? '只读成员可查看已采纳结论与导出物，不可裁决机器提案。'
                  : `当前设为私有，仅所有者 ${ownerName} 可见完整材料与提案。`}
              </p>
            </div>
          )}

          {activeTab === 'traces' && (
            <div className="space-y-3">
              {clusterEvents.length === 0 ? (
                <div className="cf-panel p-4 text-[12.5px] text-[var(--gsc-ink-muted)]">
                  暂无操作痕迹记录。
                </div>
              ) : (
                <ul className="divide-y divide-[var(--gsc-border-subtle)] rounded-[12px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3.5">
                  {clusterEvents.slice(0, 12).map((evt) => (
                    <li key={evt.id} className="py-3 space-y-1 text-[12px]">
                      <p className="font-semibold text-[var(--gsc-ink-primary)] leading-snug">
                        {evt.narrative}
                      </p>
                      <div className="text-[11px] text-[var(--gsc-ink-muted)] tabular-nums">
                        {evt.actorName} · {formatRelativeTime(evt.createdAt)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
