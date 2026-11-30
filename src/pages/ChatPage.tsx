import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Plus,
  RotateCcw,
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

  // 按项目分组会话列表
  const groupedChats = useMemo(() => {
    const groups: Array<{ clusterId: string; clusterName: string; chats: typeof store.chats }> = [];
    const byCluster = new Map<string, typeof store.chats>();

    store.chats.forEach((c) => {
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
  }, [store.chats, store.clusters]);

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
      navigate('/models');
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
            className="inline-flex items-center gap-1 rounded-[8px] bg-[var(--gsc-canvas)] px-2 py-0.5 text-[11px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer border border-[var(--gsc-border)]"
          >
            <span className="max-w-[180px] truncate">{src.title}</span>
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="gsc-page-enter flex h-[calc(100vh-52px)] w-full overflow-hidden">
      {/* 左栏：按项目分组的会话列表 */}
      <aside className="w-[264px] shrink-0 border-r border-[var(--gsc-border)] bg-[var(--gsc-canvas)] flex flex-col">
        <div className="p-4 flex items-center justify-between border-b border-[var(--gsc-border)]">
          <h1 className="text-[15px] font-semibold">操作对话</h1>
          <ActionButton
            size="sm"
            variant="ghost"
            onClick={() => navigate('/')}
            title="回到开始页新建对话"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>新会话</span>
          </ActionButton>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-5">
          {groupedChats.map((grp) => (
            <div key={grp.clusterId} className="space-y-1.5">
              <div className="px-2 text-[11px] font-medium text-[var(--gsc-ink-muted)] truncate">
                {grp.clusterName}
              </div>
              <ul className="space-y-1">
                {grp.chats.map((chat) => {
                  const isActive = activeChat?.id === chat.id;
                  return (
                    <li key={chat.id}>
                      <button
                        type="button"
                        onClick={() => navigate(`/chat/${chat.id}`)}
                        className={`w-full rounded-[8px] px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)]'
                            : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/60'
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
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </aside>

      {/* 右栏：可见的操作过程流 + 常驻输入框 */}
      <section className="flex flex-1 min-w-0 flex-col bg-[var(--gsc-canvas)]">
        {!activeChat ? (
          <div className="p-8">
            <EmptyState
              description="当前没有进行中的操作对话。"
              actionLabel="去开始页发起对话"
              onAction={() => navigate('/')}
            />
          </div>
        ) : (
          <>
            {/* 会话顶部条 */}
            <div className="shrink-0 flex items-center justify-between gap-4 border-b border-[var(--gsc-border)] px-6 py-3">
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
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={() => gscActions.triggerFailureDemo(activeChat.id)}
              >
                演示失败态
              </ActionButton>
            </div>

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

            {/* 操作过程流（4 类视觉可分的消息块：用户 / 计划 / 提案 / 结果 + 错误 / 撤销） */}
            <div className="flex-1 overflow-y-auto px-7 py-6 space-y-5">
              {activeChat.blocks.map((blk) => {
                // 1. 用户消息块（右对齐浅色意图块）
                if (blk.type === 'user') {
                  return (
                    <div key={blk.id} className="flex justify-end">
                      <div className="max-w-[72%] rounded-[12px] bg-[var(--gsc-surface)] px-4 py-3 space-y-2">
                        <div className="flex items-center justify-between gap-4 text-[11px] text-[var(--gsc-ink-muted)]">
                          <span>Ceaser 的指令</span>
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

                // 2. Agent 计划卡（左侧过程卡，步骤条 + 当前步高亮 + 可展开 + 撤销）
                if (blk.type === 'plan') {
                  const steps = blk.steps ?? [];
                  const expanded = expandedPlanIds[blk.id] ?? true;
                  return (
                    <div
                      key={blk.id}
                      className="max-w-[680px] rounded-[12px] bg-[var(--gsc-surface)]/75 p-4 border border-[var(--gsc-border)]"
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

                      {/* 迷你步骤进度条 */}
                      <div className="mt-3 flex gap-1.5">
                        {steps.map((s) => (
                          <div
                            key={s.id}
                            className="h-1 flex-1 rounded-full transition-colors"
                            style={{
                              backgroundColor:
                                s.status === 'active'
                                  ? 'var(--gsc-tau)'
                                  : s.status === 'done'
                                  ? 'var(--gsc-ink-primary)'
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
                              className={`flex items-start justify-between gap-3 rounded-[8px] px-3 py-2 text-[13px] ${
                                s.status === 'active'
                                  ? 'bg-[var(--gsc-canvas)]'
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

                // 3. 提案卡（伴灵粉待确认标记 + 理由 + 影响范围 + 就地 ✓/✗ 裁决）
                if (blk.type === 'proposal' && blk.proposalId) {
                  const prop = store.proposals.find((p) => p.id === blk.proposalId);
                  if (!prop) return null;

                  return (
                    <div
                      key={blk.id}
                      className="max-w-[680px] rounded-[12px] bg-[var(--gsc-canvas)] p-5 border border-[var(--gsc-tau)]/55 space-y-3"
                    >
                      {renderSourcesBar(blk.sources, blk.noSourceReason)}

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                          <span>提案卡 · {prop.typeLabel}</span>
                          {prop.qualityNote === 'low_confidence' && (
                            <span className="text-[var(--gsc-amber)]">· 低置信度建议</span>
                          )}
                        </div>
                        <PendingMarker />
                      </div>

                      <h3 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                        {prop.title}
                      </h3>

                      <div className="rounded-[8px] bg-[var(--gsc-surface)] p-3 space-y-1 text-[12px]">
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
                          variant="secondary"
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

                // 4. 结果卡（做完之后的对象 / 已跳过，可点开）
                if (blk.type === 'result') {
                  const isSkipped = blk.resultStatus === 'skipped';
                  return (
                    <div
                      key={blk.id}
                      className={`max-w-[680px] rounded-[12px] p-4 ${
                        isSkipped
                          ? 'bg-[var(--gsc-surface)]/50'
                          : 'bg-[var(--gsc-surface)]'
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
                            variant="secondary"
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

                // 5. 撤销记录消息
                if (blk.type === 'undo') {
                  return (
                    <div
                      key={blk.id}
                      className="max-w-[680px] rounded-[8px] bg-[var(--gsc-surface)] px-4 py-2.5 text-[12px] text-[var(--gsc-ink-secondary)] flex items-center gap-2"
                    >
                      <RotateCcw className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)]" strokeWidth={1.5} />
                      <span>{blk.text}</span>
                    </div>
                  );
                }

                // 6. 失败态：红标 + 原因 + 下一步建议，不允许静默重试
                if (blk.type === 'error') {
                  return (
                    <div
                      key={blk.id}
                      className="max-w-[680px] rounded-[12px] bg-[var(--gsc-crimson-soft)] p-4 space-y-2 border border-[var(--gsc-crimson)]/40"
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
                          variant="secondary"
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

              {/* 思考态：三枚渐变光球 */}
              {activeChat.status === 'thinking' && (
                <div className="max-w-[680px] rounded-[12px] bg-[var(--gsc-surface)]/50 px-4 py-3">
                  <ThinkingOrbs />
                </div>
              )}
            </div>

            {/* 底部常驻输入框：支持 @ 行内过滤引用项目/材料/对象/提案/伴灵 */}
            <div className="shrink-0 border-t border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-7 py-3.5">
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
                    variant="primary"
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
