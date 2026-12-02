import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  MoreHorizontal,
  PanelLeft,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { ThinkingOrbs } from '../components/brand/BrandAssets';
import { MentionChipBadge, MentionInputBar } from '../components/chat/MentionInputBar';
import { ActionButton, EmptyState, PendingMarker } from '../components/ui/Primitives';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { ChatMentionRef, ChatSourceRef } from '../types/gsc';
import { formatRelativeTime } from '../utils/time';

interface ChatPageProps {
  chatId?: string;
}

type SessionFilter = 'all' | 'awaiting_verdict' | 'error';

export const ChatPage: React.FC<ChatPageProps> = ({ chatId }) => {
  const store = useGscStore();
  const activeChat =
    store.chats.find((c) => c.id === chatId) ??
    store.chats.find((c) => c.id === 'chat_002') ??
    store.chats[0];

  const [input, setInput] = useState('');
  const [mentions, setMentions] = useState<ChatMentionRef[]>([]);
  const [expandedPlanIds, setExpandedPlanIds] = useState<Record<string, boolean>>({});
  const [activeSourcePreview, setActiveSourcePreview] = useState<ChatSourceRef | null>(null);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [showSessionsMobile, setShowSessionsMobile] = useState(false);
  const [sessionFilter, setSessionFilter] = useState<SessionFilter>('all');

  const currentUser =
    store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];

  // 按项目分组会话列表（支持状态过滤）
  const groupedChats = useMemo(() => {
    const groups: Array<{ clusterId: string; clusterName: string; chats: typeof store.chats }> = [];
    const byCluster = new Map<string, typeof store.chats>();

    store.chats
      .filter((c) => (sessionFilter === 'all' ? true : c.status === sessionFilter))
      .forEach((c) => {
        const key = c.clusterId ?? 'unassigned';
        const arr = byCluster.get(key) ?? [];
        arr.push(c);
        byCluster.set(key, arr);
      });

    byCluster.forEach((chats, cid) => {
      const cluster = store.clusters.find((cl) => cl.id === cid);
      groups.push({
        clusterId: cid,
        clusterName: cluster?.name ?? '未归属项目的对话',
        chats,
      });
    });

    return groups;
  }, [store.chats, store.clusters, sessionFilter]);

  const handleSend = () => {
    if (!activeChat || (!input.trim() && mentions.length === 0)) return;
    gscActions.sendChatMessage(activeChat.id, input, mentions);
    setInput('');
    setMentions([]);
  };

  const handleMentionClick = (m: ChatMentionRef) => {
    if (m.kind === 'cluster') {
      navigate(`/clusters/${m.id}`);
      return;
    }
    if (m.kind === 'object') {
      navigate(`/objects/${m.id}`);
      return;
    }
    if (m.kind === 'raw' || m.kind === 'item') {
      const targetItem = store.items.find((i) => i.id === m.id);
      if (targetItem) {
        setActiveSourcePreview({
          itemId: targetItem.id,
          title: targetItem.title,
          excerpt: targetItem.summary,
        });
      } else {
        navigate(`/raw/${m.id}`);
      }
      return;
    }
    if (m.kind === 'proposal') {
      const targetClusterId =
        m.clusterId ?? store.proposals.find((p) => p.id === m.id)?.targetClusterId;
      if (targetClusterId) {
        navigate(`/clusters/${targetClusterId}`);
      } else {
        navigate('/overview');
      }
      return;
    }
    if (m.kind === 'companion') {
      navigate('/settings');
    }
  };

  const renderSourcesBar = (sources?: ChatSourceRef[], noSourceReason?: boolean) => {
    if (noSourceReason || !sources || sources.length === 0) {
      return (
        <div className="mb-2 text-[11px] text-[var(--gsc-ink-muted)]">
          引用来源：<span className="font-medium text-[var(--gsc-ink-secondary)]">无依据（纯上下文规则推演）</span>
        </div>
      );
    }
    return (
      <div className="mb-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="text-[var(--gsc-ink-muted)]">引用来源：</span>
        {sources.map((src) => (
          <button
            key={src.itemId}
            type="button"
            onClick={() =>
              setActiveSourcePreview(
                activeSourcePreview?.itemId === src.itemId ? null : src
              )
            }
            className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--gsc-surface-muted)] px-2 py-0.5 text-[11px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)] cursor-pointer border border-[var(--gsc-border)] transition-colors duration-75"
          >
            <span className="max-w-[180px] truncate">{src.title}</span>
          </button>
        ))}
      </div>
    );
  };

  const handleCreateBlankChat = () => {
    const newId = gscActions.createBlankChatSession(activeChat?.clusterId);
    setShowSessionsMobile(false);
    navigate(`/chat/${newId}`);
  };

  const handleDeleteChat = (id: string) => {
    gscActions.deleteChatSession(id);
    if (activeChat?.id === id) {
      const next = store.chats.find((c) => c.id !== id);
      navigate(next ? `/chat/${next.id}` : '/chat');
    }
  };

  const renderSessionsBody = () => (
    <>
      <div className="p-4 space-y-2.5 border-b border-[var(--gsc-border)]">
        <div className="flex items-center justify-between">
          <h1 className="text-[15px] font-semibold">操作对话</h1>
          <ActionButton
            size="sm"
            variant="ghost"
            onClick={handleCreateBlankChat}
            title="在对话页原地新建空白会话"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>新会话</span>
          </ActionButton>
        </div>
        <div
          className="inline-flex items-center gap-0.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 text-[11px]"
          style={{ boxShadow: 'var(--gsc-well-inset)' }}
        >
          {[
            { id: 'all', label: '全部' },
            { id: 'awaiting_verdict', label: '待裁决' },
            { id: 'error', label: '已中断' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSessionFilter(tab.id as SessionFilter)}
              className={`px-2.5 h-6 rounded-[4px] border transition-all duration-75 cursor-pointer ${
                sessionFilter === tab.id
                  ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                  : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-5">
        {groupedChats.length === 0 ? (
          <div className="px-2 py-4 text-[12px] text-[var(--gsc-ink-muted)]">
            当前筛选条件下没有会话。
          </div>
        ) : (
          groupedChats.map((grp) => (
            <div key={grp.clusterId} className="space-y-1.5">
              <div className="px-2 text-[11px] font-medium text-[var(--gsc-ink-muted)] truncate">
                {grp.clusterName}
              </div>
              <ul className="space-y-1">
                {grp.chats.map((chat) => {
                  const isActive = activeChat?.id === chat.id;
                  return (
                    <li key={chat.id} className="group relative">
                      <button
                        type="button"
                        onClick={() => {
                          setShowSessionsMobile(false);
                          navigate(`/chat/${chat.id}`);
                        }}
                        className={`w-full rounded-[6px] border px-2.5 pr-8 py-2 text-left transition-all duration-75 cursor-pointer ${
                          isActive
                            ? 'bg-[var(--gsc-surface-muted)] border-[var(--cf-orange)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-card)]'
                            : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/70'
                        }`}
                      >
                        <div className="text-[13px] font-medium line-clamp-1">
                          {chat.title}
                        </div>
                        <div className="mt-0.5 flex items-center justify-between text-[11px] text-[var(--gsc-ink-muted)]">
                          <span>
                            {chat.status === 'awaiting_verdict' ? (
                              <span className="text-[var(--gsc-tau)]">待裁决</span>
                            ) : chat.status === 'error' ? (
                              <span className="text-[var(--gsc-crimson)]">已中断</span>
                            ) : (
                              '已完成'
                            )}
                          </span>
                          <span className="tabular-nums">
                            {formatRelativeTime(chat.updatedAt)}
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteChat(chat.id);
                        }}
                        className="absolute right-1.5 top-2 rounded-[6px] p-1 text-[var(--gsc-ink-muted)] opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-crimson)] transition-opacity cursor-pointer"
                        aria-label={`删除会话 ${chat.title}`}
                        title="删除会话"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </div>
    </>
  );

  return (
    <div className="gsc-page-enter relative flex h-[calc(100vh-52px)] w-full overflow-hidden">
      {/* 左栏：按项目分组的会话列表（桌面固定 + 窄屏抽屉） */}
      <aside className="hidden lg:flex w-[264px] shrink-0 border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)] flex-col">
        {renderSessionsBody()}
      </aside>

      {showSessionsMobile && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden bg-black/35 backdrop-blur-[2px]"
          onClick={() => setShowSessionsMobile(false)}
        >
          <aside
            className="flex w-[272px] h-full flex-col border-r border-[var(--gsc-border)] bg-[var(--gsc-surface)]"
            style={{ boxShadow: 'var(--shadow-overlay)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {renderSessionsBody()}
          </aside>
        </div>
      )}

      {/* 右栏：可见的操作过程流 + 常驻输入框 */}
      <section className="flex flex-1 min-w-0 flex-col bg-[var(--gsc-canvas)]">
        {!activeChat ? (
          <div className="p-8">
            <EmptyState
              description="当前没有进行中的操作对话。"
              actionLabel="新建空白操作会话"
              onAction={handleCreateBlankChat}
              secondaryLabel="前往开始页"
              onSecondaryAction={() => navigate('/')}
            />
          </div>
        ) : (
          <>
            {/* 会话顶部条 */}
            <div className="cf-glass-bar shrink-0 flex items-center justify-between gap-4 border-b border-[var(--gsc-border)] px-5 lg:px-6 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setShowSessionsMobile(true)}
                  className="lg:hidden rounded-[8px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer shrink-0"
                  aria-label="展开会话列表"
                >
                  <PanelLeft className="h-4 w-4" strokeWidth={1.5} />
                </button>
                <div className="min-w-0">
                  <div className="text-[15px] font-semibold truncate">{activeChat.title}</div>
                  {activeChat.clusterId && (
                    <button
                      type="button"
                      onClick={() => navigate(`/clusters/${activeChat.clusterId}`)}
                      className="text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      所属项目：
                      {store.clusters.find((c) => c.id === activeChat.clusterId)?.name ??
                        activeChat.clusterId}{' '}
                      →
                    </button>
                  )}
                </div>
              </div>

              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setShowHeaderMenu((v) => !v)}
                  className="rounded-[6px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
                  aria-label="更多会话操作"
                >
                  <MoreHorizontal className="h-4 w-4" strokeWidth={1.5} />
                </button>
                {showHeaderMenu && (
                  <div
                    className="cf-card absolute right-0 top-9 z-30 w-44 p-1 space-y-0.5"
                    style={{ boxShadow: 'var(--shadow-overlay)' }}
                  >
                    {activeChat.clusterId && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowHeaderMenu(false);
                          navigate(`/clusters/${activeChat.clusterId}`);
                        }}
                        className="flex w-full items-center rounded-[6px] px-2.5 h-8 text-[12px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
                      >
                        打开所属项目
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowHeaderMenu(false);
                        gscActions.triggerFailureDemo(activeChat.id);
                      }}
                      className="flex w-full items-center rounded-[6px] px-2.5 h-8 text-[12px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
                    >
                      演示失败中断态
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowHeaderMenu(false);
                        handleDeleteChat(activeChat.id);
                      }}
                      className="flex w-full items-center rounded-[6px] px-2.5 h-8 text-[12px] text-[var(--gsc-crimson)] hover:bg-[var(--gsc-crimson-soft)] transition-colors duration-75 cursor-pointer"
                    >
                      删除当前会话
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* 可撤销裁决提示 */}
            {store.lastVerdict && (
              <div className="shrink-0 flex items-center justify-between gap-3 bg-[var(--gsc-surface)]/80 px-6 py-2 border-b border-[var(--gsc-border)] text-[12px]">
                <span className="text-[var(--gsc-ink-secondary)] truncate">
                  刚刚已{store.lastVerdict.decision === 'accepted' ? '采纳' : '跳过'}「
                  {store.lastVerdict.proposalTitle}」
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() => gscActions.undoLastVerdict()}
                  >
                    <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                    <span>撤回裁决</span>
                  </ActionButton>
                  <button
                    type="button"
                    onClick={() => gscActions.dismissLastVerdict()}
                    className="p-1 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    aria-label="关闭撤回提示"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            )}

            {/* 原文来源预览条（点开看原文） */}
            {activeSourcePreview && (
              <div className="shrink-0 flex items-start justify-between gap-4 bg-[var(--gsc-surface)] px-6 py-3 border-b border-[var(--gsc-border)]">
                <div className="space-y-1 min-w-0">
                  <div className="text-[12px] font-medium text-[var(--gsc-ink-primary)]">
                    原文摘录 · {activeSourcePreview.title}
                  </div>
                  <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                    {activeSourcePreview.excerpt}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate(`/raw/${activeSourcePreview.itemId}`)}
                  >
                    看全文
                  </ActionButton>
                  <button
                    type="button"
                    onClick={() => setActiveSourcePreview(null)}
                    className="p-1 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    aria-label="关闭来源预览"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            )}

            {/* 操作过程流 */}
            <div className="flex-1 overflow-y-auto px-5 lg:px-7 py-6 space-y-5">
              {activeChat.blocks.length === 0 && activeChat.status !== 'thinking' && (
                <div className="max-w-[560px] mx-auto pt-10 text-center space-y-3">
                  <p className="text-[15px] font-medium text-[var(--gsc-ink-primary)]">
                    空白操作会话已就绪
                  </p>
                  <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
                    在下方输入指令，或键入 `@` 引用项目、原始材料、结构化对象、提案与伴灵（如 `@Gamma`）。
                  </p>
                </div>
              )}

              {activeChat.blocks.map((blk) => {
                if (blk.type === 'user') {
                  return (
                    <div key={blk.id} className="flex justify-end">
                      <div className="cf-panel max-w-[78%] lg:max-w-[72%] px-4 py-3 space-y-2">
                        <div className="flex items-center justify-between gap-4 text-[11px] text-[var(--gsc-ink-muted)]">
                          <span>{currentUser?.name ?? 'Ceaser'} 的指令</span>
                          <span className="tabular-nums">{formatRelativeTime(blk.createdAt)}</span>
                        </div>
                        <p className="text-[14px] text-[var(--gsc-ink-primary)] leading-relaxed">
                          {blk.text}
                        </p>
                        {blk.mentions && blk.mentions.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {blk.mentions.map((m) => (
                              <MentionChipBadge
                                key={m.id}
                                mention={m}
                                clusters={store.clusters}
                                variant="message"
                                onClick={() => handleMentionClick(m)}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }

                if (blk.type === 'plan') {
                  const steps = blk.steps ?? [];
                  const expanded =
                    expandedPlanIds[blk.id] ?? store.settings.expandPlanByDefault;
                  return (
                    <div
                      key={blk.id}
                      className="cf-card max-w-[680px] p-4"
                    >
                      {renderSourcesBar(blk.sources, blk.noSourceReason)}

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPlanIds((prev) => ({
                            ...prev,
                            [blk.id]: !expanded,
                          }))
                        }
                        className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                            计划卡
                          </span>
                          <span className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                            {blk.planTitle}
                          </span>
                        </div>
                        {expanded ? (
                          <ChevronDown className="h-4 w-4 text-[var(--gsc-ink-muted)]" strokeWidth={1.5} />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-[var(--gsc-ink-muted)]" strokeWidth={1.5} />
                        )}
                      </button>

                      <div className="mt-3 flex gap-1.5">
                        {steps.map((s) => (
                          <div
                            key={s.id}
                            className="h-1 flex-1 rounded-[2px] transition-colors"
                            style={{
                              backgroundColor:
                                s.status === 'active'
                                  ? 'var(--gsc-tau)'
                                  : s.status === 'done'
                                  ? 'var(--cf-orange)'
                                  : 'var(--gsc-border)',
                            }}
                          />
                        ))}
                      </div>

                      {expanded && (
                        <ul className="mt-3 space-y-2">
                          {steps.map((s, idx) => (
                            <li
                              key={s.id}
                              className={`flex items-start justify-between gap-3 rounded-[6px] px-3 py-2 text-[13px] ${
                                s.status === 'active'
                                  ? 'bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)]'
                                  : 'bg-transparent'
                              }`}
                            >
                              <div className="space-y-0.5 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                                    0{idx + 1}
                                  </span>
                                  <span
                                    className={
                                      s.status === 'undone'
                                        ? 'line-through text-[var(--gsc-ink-muted)]'
                                        : s.status === 'active'
                                        ? 'font-semibold text-[var(--gsc-tau)]'
                                        : 'font-medium text-[var(--gsc-ink-primary)]'
                                    }
                                  >
                                    {s.title}
                                  </span>
                                </div>
                                <p className="pl-6 text-[12px] text-[var(--gsc-ink-secondary)]">
                                  {s.detail}
                                </p>
                              </div>

                              {s.canUndo && s.status !== 'undone' && (
                                <ActionButton
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    gscActions.undoPlanStep(activeChat.id, blk.id, s.id)
                                  }
                                >
                                  <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                                  <span>撤销</span>
                                </ActionButton>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                }

                if (blk.type === 'proposal' && blk.proposalId) {
                  const prop = store.proposals.find((p) => p.id === blk.proposalId);
                  if (!prop) return null;

                  return (
                    <div
                      key={blk.id}
                      className="cf-card max-w-[680px] p-5 border-[var(--gsc-tau)]/60 space-y-3"
                    >
                      {renderSourcesBar(blk.sources, blk.noSourceReason)}

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                          <span>提案卡 · {prop.typeLabel}</span>
                          {prop.qualityNote === 'low_confidence' &&
                            store.settings.lowConfidenceGuard && (
                              <span className="text-[var(--gsc-amber)]">· 低置信度建议</span>
                            )}
                        </div>
                        <PendingMarker />
                      </div>

                      <h3 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                        {prop.title}
                      </h3>

                      <div className="cf-panel p-3 space-y-1 text-[12px]">
                        <div className="text-[var(--gsc-ink-secondary)]">
                          <span className="text-[var(--gsc-ink-muted)] mr-1.5">理由：</span>
                          {prop.reason}
                        </div>
                        <div className="text-[var(--gsc-ink-secondary)]">
                          <span className="text-[var(--gsc-ink-muted)] mr-1.5">影响范围：</span>
                          {prop.impactScope}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <ActionButton
                          size="sm"
                          variant="tau"
                          onClick={() =>
                            gscActions.adjudicateProposal(prop.id, 'accepted', {
                              chatId: activeChat.id,
                              blockId: blk.id,
                            })
                          }
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>采用</span>
                        </ActionButton>
                        <ActionButton
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            gscActions.adjudicateProposal(prop.id, 'rejected', {
                              chatId: activeChat.id,
                              blockId: blk.id,
                            })
                          }
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>不用</span>
                        </ActionButton>
                      </div>
                    </div>
                  );
                }

                if (blk.type === 'result') {
                  const isSkipped = blk.resultStatus === 'skipped';
                  return (
                    <div
                      key={blk.id}
                      className={`max-w-[680px] p-4 ${
                        isSkipped ? 'cf-panel opacity-85' : 'cf-card'
                      }`}
                    >
                      {renderSourcesBar(blk.sources, blk.noSourceReason)}

                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                            {isSkipped ? '结果卡 · 已跳过' : '结果卡 · 已写入事实库'}
                          </div>
                          <div className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                            {blk.resultTitle}
                          </div>
                          <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                            {blk.resultDetail}
                          </p>
                        </div>
                        {blk.targetRoute && !isSkipped && (
                          <ActionButton
                            size="sm"
                            variant="outline"
                            onClick={() => navigate(blk.targetRoute!)}
                          >
                            <span>打开对象</span>
                            <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                          </ActionButton>
                        )}
                      </div>
                    </div>
                  );
                }

                if (blk.type === 'undo') {
                  return (
                    <div
                      key={blk.id}
                      className="cf-panel max-w-[680px] px-4 py-2.5 text-[12px] text-[var(--gsc-ink-secondary)] flex items-center gap-2"
                    >
                      <RotateCcw className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)]" strokeWidth={1.5} />
                      <span>{blk.text}</span>
                    </div>
                  );
                }

                if (blk.type === 'error') {
                  return (
                    <div
                      key={blk.id}
                      className="max-w-[680px] rounded-[8px] bg-[var(--gsc-crimson-soft)] p-4 space-y-2 border border-[var(--gsc-crimson)]/45 shadow-[var(--shadow-card)]"
                    >
                      <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--gsc-crimson)]">
                        <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
                        <span>执行中断（未写入任何变更）</span>
                      </div>
                      <p className="text-[13px] text-[var(--gsc-ink-primary)]">
                        原因：{blk.errorReason}
                      </p>
                      <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                        建议下一步：{blk.errorSuggestion}
                      </p>
                      <div className="pt-1 flex gap-2">
                        <ActionButton
                          size="sm"
                          variant="outline"
                          onClick={() => navigate('/settings')}
                        >
                          检查模型设置
                        </ActionButton>
                        <ActionButton
                          size="sm"
                          variant="ghost"
                          onClick={() => navigate('/sync')}
                        >
                          前往同步来源
                        </ActionButton>
                      </div>
                    </div>
                  );
                }

                return null;
              })}

              {activeChat.status === 'thinking' && (
                <div className="cf-card max-w-[680px] px-4 py-3">
                  <ThinkingOrbs />
                </div>
              )}
            </div>

            <div className="cf-glass-bar shrink-0 border-t border-[var(--gsc-border)] px-5 lg:px-7 py-3.5">
              <MentionInputBar
                value={input}
                onChange={setInput}
                mentions={mentions}
                onMentionsChange={setMentions}
                onSubmit={handleSend}
                preferredClusterId={activeChat.clusterId}
                placeholder="输入后续指令，键入 @ 引用项目、材料、对象、提案或伴灵…"
                ariaLabel="操作对话后续指令输入框"
                submitSlot={
                  <ActionButton
                    type="submit"
                    size="sm"
                    variant="cf-primary"
                    disabled={!input.trim() && mentions.length === 0}
                    aria-label="发送指令"
                  >
                    <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </ActionButton>
                }
              />
            </div>
          </>
        )}
      </section>
    </div>
  );
};
