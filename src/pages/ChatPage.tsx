import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  MoreHorizontal,
  Plus,
  RefreshCw,
  RotateCcw,
  Square,
  X,
} from 'lucide-react';
import { GammaSpirit, TauSpirit, ThinkingOrbs } from '../components/brand/BrandAssets';
import {
  ArtifactBlock,
  ChecklistBlock,
  ComparisonMatrixBlock,
  ObjectPreviewBlock,
  ToolTraceBlock,
} from '../components/chat/ChatArtifactBlocks';
import { MentionChipBadge, MentionInputBar } from '../components/chat/MentionInputBar';
import { InlineTierSwitcher } from '../components/model/InlineTierSwitcher';
import { ActionButton, EmptyState, PendingMarker } from '../components/ui/Primitives';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { ChatBlock, ChatMentionRef, ChatSourceRef } from '../types/gsc';

interface ChatPageProps {
  chatId?: string;
}

type RenderTurn =
  | { kind: 'user'; key: string; block: ChatBlock }
  | {
      kind: 'companion';
      key: string;
      userBlockId?: string;
      companionId: 'comp_tau' | 'comp_gamma';
      blocks: ChatBlock[];
    };

function renderInlineFormatting(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--gsc-ink-primary)]">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="rounded-[4px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-1.5 py-0.5 font-mono-tabular text-[12.5px] text-[var(--gsc-ink-primary)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

function renderProseBlocks(text: string, showCaret: boolean): React.ReactNode {
  const sections = text.split(/\n{2,}/).filter((s) => s.length > 0);
  if (sections.length === 0) {
    return showCaret ? <span className="gsc-caret" aria-hidden="true" /> : null;
  }

  return (
    <div className="space-y-3 text-[15px] leading-[1.7] text-[var(--gsc-ink-primary)]">
      {sections.map((section, sIdx) => {
        const isLastSection = sIdx === sections.length - 1;
        const lines = section.split('\n').filter((l) => l.length > 0);
        const isOrderedList =
          lines.length > 0 && lines.every((l) => /^\d+\.\s+/.test(l.trim()));
        const isBulletList =
          lines.length > 0 && lines.every((l) => /^[-*•]\s+/.test(l.trim()));

        if (isOrderedList) {
          return (
            <ol key={sIdx} className="list-decimal pl-5 space-y-1.5">
              {lines.map((line, lIdx) => {
                const isVeryLast = isLastSection && lIdx === lines.length - 1;
                const clean = line.trim().replace(/^\d+\.\s+/, '');
                return (
                  <li key={lIdx} className="pl-1">
                    {renderInlineFormatting(clean)}
                    {isVeryLast && showCaret && (
                      <span className="gsc-caret" aria-hidden="true" />
                    )}
                  </li>
                );
              })}
            </ol>
          );
        }

        if (isBulletList) {
          return (
            <ul key={sIdx} className="list-disc pl-5 space-y-1.5">
              {lines.map((line, lIdx) => {
                const isVeryLast = isLastSection && lIdx === lines.length - 1;
                const clean = line.trim().replace(/^[-*•]\s+/, '');
                return (
                  <li key={lIdx} className="pl-1">
                    {renderInlineFormatting(clean)}
                    {isVeryLast && showCaret && (
                      <span className="gsc-caret" aria-hidden="true" />
                    )}
                  </li>
                );
              })}
            </ul>
          );
        }

        return (
          <p key={sIdx} className="whitespace-pre-wrap">
            {lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {lIdx > 0 && <br />}
                {renderInlineFormatting(line)}
              </React.Fragment>
            ))}
            {isLastSection && showCaret && (
              <span className="gsc-caret" aria-hidden="true" />
            )}
          </p>
        );
      })}
    </div>
  );
}

function groupBlocksIntoTurns(blocks: ChatBlock[]): RenderTurn[] {
  const turns: RenderTurn[] = [];
  let lastUserBlockId: string | undefined;
  let currentCompanionBlocks: ChatBlock[] = [];

  const flushCompanion = () => {
    if (currentCompanionBlocks.length === 0) return;
    const compBlock = currentCompanionBlocks.find((b) => b.companionId);
    turns.push({
      kind: 'companion',
      key: `turn-${currentCompanionBlocks[0].id}`,
      userBlockId: lastUserBlockId,
      companionId: compBlock?.companionId ?? 'comp_tau',
      blocks: currentCompanionBlocks,
    });
    currentCompanionBlocks = [];
  };

  for (const blk of blocks) {
    if (blk.type === 'user') {
      flushCompanion();
      lastUserBlockId = blk.id;
      turns.push({ kind: 'user', key: blk.id, block: blk });
    } else {
      currentCompanionBlocks.push(blk);
    }
  }
  flushCompanion();

  return turns;
}

const STARTER_PROMPTS = [
  {
    title: '对照近期访谈提取共识与分歧',
    prompt: '基于当前 Cluster 的原始访谈，梳理可采信的事实共识并标记需要复核的冲突点',
  },
  {
    title: '请 @Gamma 做一次反方边界检查',
    prompt: '请帮我从反方视角检查当前假设，找出最容易被忽略的反证材料',
  },
  {
    title: '提炼结构化对象并起草提案',
    prompt: '把当前 Cluster 的零散笔记提炼为可复用的结构化对象建议，先由我裁决',
  },
];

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
  const [showSessionSwitcher, setShowSessionSwitcher] = useState(false);
  const [streamCounts, setStreamCounts] = useState<Record<string, number>>({});
  const [copiedTurnKey, setCopiedTurnKey] = useState<string | null>(null);
  const [isNearBottom, setIsNearBottom] = useState(true);

  const scrollRef = useRef<HTMLDivElement>(null);
  const headerMenuRef = useRef<HTMLDivElement>(null);
  const switcherRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isGenerating =
    activeChat?.status === 'thinking' || activeChat?.status === 'streaming';

  // 查找当前正在流式输出的区块
  const activeStreamingBlock = useMemo(
    () => activeChat?.blocks.find((b) => b.isStreaming && b.assistantText),
    [activeChat?.blocks]
  );

  // 点击外部关闭右上角会话菜单或切换浮层
  useEffect(() => {
    if (!showHeaderMenu && !showSessionSwitcher) return;
    const handleOutside = (e: MouseEvent) => {
      if (!headerMenuRef.current?.contains(e.target as Node)) {
        setShowHeaderMenu(false);
      }
      if (!switcherRef.current?.contains(e.target as Node)) {
        setShowSessionSwitcher(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showHeaderMenu, showSessionSwitcher]);

  // 逐字/逐小块打字机流式输出驱动
  useEffect(() => {
    if (!activeChat || !activeStreamingBlock?.assistantText) return;
    const blockId = activeStreamingBlock.id;
    const fullText = activeStreamingBlock.assistantText;

    if (store.settings.reduceMotion) {
      setStreamCounts((prev) => ({ ...prev, [blockId]: fullText.length }));
      gscActions.finishChatStreaming(activeChat.id);
      return;
    }

    setStreamCounts((prev) =>
      prev[blockId] !== undefined ? prev : { ...prev, [blockId]: 0 }
    );

    const stepSize = Math.min(4, Math.max(2, Math.ceil(fullText.length / 90)));
    const intervalId = window.setInterval(() => {
      setStreamCounts((prev) => {
        const current = prev[blockId] ?? 0;
        const next = Math.min(fullText.length, current + stepSize);
        if (next >= fullText.length) {
          window.clearInterval(intervalId);
          window.setTimeout(() => {
            gscActions.finishChatStreaming(activeChat.id);
          }, 80);
        }
        return { ...prev, [blockId]: next };
      });
    }, 18);

    return () => window.clearInterval(intervalId);
  }, [
    activeChat?.id,
    activeStreamingBlock?.id,
    activeStreamingBlock?.assistantText,
    store.settings.reduceMotion,
  ]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    setIsNearBottom(true);
  }, []);

  // 切换会话时定位到底部
  useEffect(() => {
    setIsNearBottom(true);
    setActiveSourcePreview(null);
    requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }, [activeChat?.id]);

  // 内容更新或流式输出时，仅当用户在底部附近才自动跟滚
  const activeStreamProgress = activeStreamingBlock
    ? streamCounts[activeStreamingBlock.id] ?? 0
    : 0;

  useEffect(() => {
    if (!isNearBottom) return;
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [
    activeChat?.blocks.length,
    activeChat?.status,
    activeStreamProgress,
    isNearBottom,
  ]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    setIsNearBottom(distance < 72);
  };

  const orderedChats = useMemo(
    () => [...store.chats].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [store.chats]
  );

  const turns = useMemo(
    () => (activeChat ? groupBlocksIntoTurns(activeChat.blocks) : []),
    [activeChat?.blocks]
  );

  const handleSend = () => {
    if (!activeChat || isGenerating || (!input.trim() && mentions.length === 0)) return;
    setIsNearBottom(true);
    gscActions.sendChatMessage(activeChat.id, input, mentions);
    setInput('');
    setMentions([]);
  };

  const handleStop = () => {
    if (!activeChat) return;
    const truncated =
      activeStreamingBlock?.assistantText &&
      streamCounts[activeStreamingBlock.id] !== undefined
        ? activeStreamingBlock.assistantText.slice(
            0,
            streamCounts[activeStreamingBlock.id]
          )
        : undefined;
    gscActions.stopChatStreaming(activeChat.id, truncated);
  };

  const handleMentionClick = (m: ChatMentionRef) => {
    if (m.kind === 'cluster') {
      navigate(`/clusters/${m.id}`);
      return;
    }
    if (m.kind === 'object') {
      navigate(`/knowledge/objects/${m.id}`);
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

  const handleCopyTurn = (turn: Extract<RenderTurn, { kind: 'companion' }>) => {
    const parts: string[] = [];
    turn.blocks.forEach((blk) => {
      if (blk.assistantText) parts.push(blk.assistantText);
      if (blk.type === 'comparison' && blk.comparison) {
        const cmpRows = blk.comparison.rows
          .map((r) => `- ${r.metric}: ${r.leftValue} vs ${r.rightValue}`)
          .join('\n');
        parts.push(`${blk.comparison.title}\n${cmpRows}`);
      }
      if (blk.type === 'object_preview' && blk.objectPreview) {
        parts.push(`${blk.objectPreview.title}\n${blk.objectPreview.summary}`);
      }
      if (blk.type === 'artifact' && blk.artifact) {
        parts.push(`${blk.artifact.title}\n${blk.artifact.body}`);
      }
      if (blk.type === 'proposal' && blk.proposalId) {
        const prop = store.proposals.find((p) => p.id === blk.proposalId);
        if (prop) parts.push(`提案：${prop.title}\n理由：${prop.reason}`);
      }
      if (blk.type === 'result' && blk.resultTitle) {
        parts.push(`${blk.resultTitle}\n${blk.resultDetail ?? ''}`);
      }
      if (blk.type === 'error' && blk.errorReason) {
        parts.push(`中断原因：${blk.errorReason}`);
      }
    });
    const textToCopy = parts.join('\n\n').trim();
    if (!textToCopy) return;
    navigator.clipboard?.writeText(textToCopy).catch(() => {});
    setCopiedTurnKey(turn.key);
    window.setTimeout(() => {
      setCopiedTurnKey((curr) => (curr === turn.key ? null : curr));
    }, 1600);
  };

  const renderSourcesBar = (sources?: ChatSourceRef[], noSourceReason?: boolean) => {
    if (noSourceReason || !sources || sources.length === 0) {
      return null;
    }
    return (
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="text-[var(--gsc-ink-muted)]">依据</span>
        {sources.map((src) => {
          const isSelected = activeSourcePreview?.itemId === src.itemId;
          return (
            <button
              key={src.itemId}
              type="button"
              onClick={() =>
                setActiveSourcePreview(isSelected ? null : src)
              }
              className={`inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-[11px] cursor-pointer border transition-colors duration-75 ${
                isSelected
                  ? 'bg-[var(--gsc-surface)] border-[var(--cf-blue)] text-[var(--gsc-ink-primary)]'
                  : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)]'
              }`}
            >
              <span className="max-w-[200px] truncate">{src.title}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const handleCreateBlankChat = () => {
    const newId = gscActions.createBlankChatSession(activeChat?.clusterId);
    setShowSessionSwitcher(false);
    navigate(`/chat/${newId}`);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleDeleteChat = (id: string) => {
    gscActions.deleteChatSession(id);
    if (activeChat?.id === id) {
      const next = store.chats.find((c) => c.id !== id);
      navigate(next ? `/chat/${next.id}` : '/chat');
    }
  };

  const activeCluster = activeChat?.clusterId
    ? store.clusters.find((c) => c.id === activeChat.clusterId)
    : undefined;

  return (
    <div className="gsc-page-enter relative flex h-full w-full overflow-hidden">
      {/* 主对话舞台 */}
      <section className="relative flex flex-1 min-w-0 flex-col bg-[var(--gsc-canvas)]">
        {!activeChat ? (
          <div className="p-8">
            <EmptyState
              description="当前没有进行中的对话。"
              actionLabel="新建对话"
              onAction={handleCreateBlankChat}
              secondaryLabel="前往开始页"
              onSecondaryAction={() => navigate('/')}
            />
          </div>
        ) : (
          <>
            {/* 极简会话顶栏 */}
            <header className="shrink-0 flex items-center justify-between gap-3 border-b border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-4 sm:px-6 h-13">
              <div className="flex items-center gap-2.5 min-w-0">
                <div ref={switcherRef} className="relative min-w-0">
                  <button
                    type="button"
                    onClick={() => setShowSessionSwitcher((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1 -ml-2 text-[14px] font-semibold tracking-tight text-[var(--gsc-ink-primary)] hover:bg-[var(--gsc-surface-muted)] transition-colors cursor-pointer max-w-full"
                    title="切换对话"
                  >
                    <span className="truncate">{activeChat.title}</span>
                    <ChevronDown
                      className="h-3.5 w-3.5 shrink-0 text-[var(--gsc-ink-muted)]"
                      strokeWidth={1.7}
                    />
                  </button>
                  {showSessionSwitcher && (
                    <div
                      className="cf-card absolute left-0 top-9 z-30 w-64 max-h-72 overflow-y-auto p-1 space-y-0.5"
                      style={{ boxShadow: 'var(--shadow-overlay)' }}
                    >
                      {orderedChats.map((c) => {
                        const selected = c.id === activeChat.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setShowSessionSwitcher(false);
                              navigate(`/chat/${c.id}`);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-[6px] px-2.5 h-8 text-[12px] cursor-pointer text-left ${
                              selected
                                ? 'bg-[var(--gsc-surface-muted)] font-medium text-[var(--gsc-ink-primary)]'
                                : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/70 hover:text-[var(--gsc-ink-primary)]'
                            }`}
                          >
                            <span className="truncate">{c.title}</span>
                            {selected && (
                              <Check className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0" strokeWidth={1.8} />
                            )}
                          </button>
                        );
                      })}
                      <div className="mt-1 border-t border-[var(--gsc-border)] pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setShowSessionSwitcher(false);
                            navigate('/chat');
                          }}
                          className="flex w-full items-center justify-between rounded-[6px] px-2.5 h-8 text-[12px] font-medium text-[var(--cf-orange)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
                        >
                          <span>全部对话与搜索</span>
                          <span aria-hidden="true">→</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {activeChat.clusterId && (
                  <button
                    type="button"
                    onClick={() => navigate(`/clusters/${activeChat.clusterId}`)}
                    className="hidden sm:inline-flex items-center gap-1 text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>{activeCluster?.name ?? activeChat.clusterId}</span>
                    <span aria-hidden="true">→</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={handleCreateBlankChat}
                  title="新建对话"
                >
                  <Plus className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={1.7} />
                  <span>新对话</span>
                </ActionButton>

                <div ref={headerMenuRef} className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowHeaderMenu((v) => !v)}
                    className="rounded-[8px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
                    aria-label="更多会话操作"
                  >
                    <MoreHorizontal className="h-4 w-4" strokeWidth={1.6} />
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
                          打开所属 Cluster
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowHeaderMenu(false);
                          gscActions.triggerFailureDemo(activeChat.id);
                        }}
                        className="flex w-full items-center rounded-[6px] px-2.5 h-8 text-[12px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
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
            </header>

            {/* 可撤销裁决提示（居中窄栏对齐） */}
            {store.lastVerdict && (
              <div className="shrink-0 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-4 sm:px-6 py-2">
                <div className="mx-auto flex max-w-[760px] items-center justify-between gap-3 text-[12px]">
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
              </div>
            )}

            {/* 原文来源预览条（居中窄栏对齐） */}
            {activeSourcePreview && (
              <div className="shrink-0 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-4 sm:px-6 py-3">
                <div className="mx-auto flex max-w-[760px] items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="text-[12px] font-medium text-[var(--gsc-ink-primary)]">
                      原文摘录 · {activeSourcePreview.title}
                    </div>
                    <p className="text-[12px] text-[var(--gsc-ink-secondary)] leading-relaxed">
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
              </div>
            )}

            {/* 居中窄栏对话阅读流 */}
            <div
              ref={scrollRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto px-4 sm:px-6 pt-6 pb-8"
            >
              <div className="mx-auto max-w-[760px] space-y-7">
                {activeChat.blocks.length === 0 && !isGenerating && (
                  <div className="pt-10 pb-6 flex flex-col items-center text-center space-y-5">
                    <div className="h-12 w-12 rounded-full border border-[var(--gsc-border)] bg-[var(--gsc-surface)] flex items-center justify-center shadow-[var(--shadow-card)]">
                      <TauSpirit size={30} />
                    </div>
                    <div className="space-y-1.5 max-w-[460px]">
                      <h2 className="text-[18px] font-semibold tracking-tight text-[var(--gsc-ink-primary)]">
                        从一条指令开始
                      </h2>
                      <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
                        输入问题或 <code className="font-mono-tabular px-1 rounded bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)]">@</code> 引用材料、对象与伴灵。
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full pt-2 text-left">
                      {STARTER_PROMPTS.map((item) => (
                        <button
                          key={item.title}
                          type="button"
                          onClick={() => {
                            setInput(item.prompt);
                            requestAnimationFrame(() => textareaRef.current?.focus());
                          }}
                          className="cf-card-interactive p-3.5 text-left space-y-1 cursor-pointer"
                        >
                          <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)] leading-snug">
                            {item.title}
                          </div>
                          <div className="text-[11.5px] text-[var(--gsc-ink-muted)] line-clamp-2">
                            {item.prompt}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {turns.map((turn, turnIndex) => {
                  const isLastTurn = turnIndex === turns.length - 1;

                  if (turn.kind === 'user') {
                    const blk = turn.block;
                    return (
                      <div key={turn.key} className="flex justify-end">
                        <div className="max-w-[84%] sm:max-w-[74%] rounded-[18px] rounded-tr-[4px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-4 py-2.5 space-y-2">
                          <p className="text-[14.5px] leading-[1.6] text-[var(--gsc-ink-primary)] whitespace-pre-wrap break-words">
                            {blk.text}
                          </p>
                          {blk.mentions && blk.mentions.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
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

                  const turnHasStreaming = turn.blocks.some((b) => b.isStreaming);
                  const isGamma = turn.companionId === 'comp_gamma';
                  const companionDisplayName = isGamma
                    ? 'Gamma'
                    : store.settings.companionName || 'Tau';

                  // 如果该轮仍在流式输出正文，先暂缓显示后面的待裁决提案卡，待打字收尾后再顺滑呈现
                  const streamingIndexInTurn = turn.blocks.findIndex(
                    (b) => b.isStreaming
                  );

                  return (
                    <div key={turn.key} className="group flex items-start gap-3.5">
                      <div
                        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--shadow-card)]"
                        title={`${companionDisplayName} · 仅提案，不越权`}
                      >
                        {isGamma ? (
                          <GammaSpirit size={19} />
                        ) : (
                          <TauSpirit size={19} />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-3">
                        <div className="flex items-center gap-2 text-[12px]">
                          <span className="font-semibold text-[var(--gsc-ink-primary)]">
                            {companionDisplayName}
                          </span>
                          <span className="text-[var(--gsc-ink-muted)]">
                            {isGamma ? '跨视角对照' : '共享上下文伴灵'}
                          </span>
                        </div>

                        {turn.blocks.map((blk, blkIdx) => {
                          if (
                            streamingIndexInTurn !== -1 &&
                            blkIdx > streamingIndexInTurn &&
                            (blk.type === 'proposal' ||
                              blk.type === 'comparison' ||
                              blk.type === 'object_preview' ||
                              blk.type === 'checklist' ||
                              blk.type === 'artifact')
                          ) {
                            return null;
                          }

                          if (blk.type === 'tool_trace' && blk.toolCalls && blk.toolCalls.length > 0) {
                            return <ToolTraceBlock key={blk.id} calls={blk.toolCalls} />;
                          }

                          if (blk.type === 'comparison' && blk.comparison) {
                            return <ComparisonMatrixBlock key={blk.id} comparison={blk.comparison} />;
                          }

                          if (blk.type === 'object_preview' && blk.objectPreview) {
                            return <ObjectPreviewBlock key={blk.id} preview={blk.objectPreview} />;
                          }

                          if (blk.type === 'checklist' && blk.checklist) {
                            return (
                              <ChecklistBlock
                                key={blk.id}
                                chatId={activeChat.id}
                                blockId={blk.id}
                                checklist={blk.checklist}
                              />
                            );
                          }

                          if (blk.type === 'artifact' && blk.artifact) {
                            return (
                              <ArtifactBlock
                                key={blk.id}
                                chatId={activeChat.id}
                                blockId={blk.id}
                                clusterId={activeChat.clusterId}
                                artifact={blk.artifact}
                              />
                            );
                          }

                          if (blk.type === 'plan') {
                            const steps = blk.steps ?? [];
                            const expanded =
                              expandedPlanIds[blk.id] ??
                              store.settings.expandPlanByDefault;
                            const fullText = blk.assistantText ?? '';
                            const revealedCount = blk.isStreaming
                              ? streamCounts[blk.id] ?? 0
                              : fullText.length;
                            const visibleProse = fullText.slice(0, revealedCount);

                            return (
                              <div key={blk.id} className="space-y-3">
                                {/* 可折叠推理与检索步骤（CSS Grid 丝滑手风琴） */}
                                {steps.length > 0 && (
                                  <div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedPlanIds((prev) => ({
                                          ...prev,
                                          [blk.id]: !expanded,
                                        }))
                                      }
                                      aria-expanded={expanded}
                                      className="inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1 text-[12px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
                                    >
                                      <ChevronRight
                                        className={`h-3.5 w-3.5 shrink-0 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                          expanded ? 'rotate-90' : 'rotate-0'
                                        }`}
                                        strokeWidth={1.6}
                                      />
                                      <span>
                                        已思考并梳理 {steps.length} 步依据 · {blk.planTitle}
                                      </span>
                                    </button>

                                    <div
                                      className={`grid transition-[grid-template-rows,opacity,transform,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                        expanded
                                          ? 'grid-rows-[1fr] opacity-100 translate-y-0 mt-2'
                                          : 'grid-rows-[0fr] opacity-0 -translate-y-1 mt-0 pointer-events-none'
                                      }`}
                                      aria-hidden={!expanded}
                                    >
                                      <div className="overflow-hidden min-h-0">
                                        <div className="cf-panel p-3 space-y-2.5">
                                          <div className="flex gap-1">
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

                                          <ul className="space-y-1.5">
                                            {steps.map((s, idx) => (
                                              <li
                                                key={s.id}
                                                className={`flex items-start justify-between gap-3 rounded-[6px] px-2.5 py-2 text-[12.5px] ${
                                                  s.status === 'active'
                                                    ? 'bg-[var(--gsc-surface)] border border-[var(--gsc-border)]'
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
                                                      gscActions.undoPlanStep(
                                                        activeChat.id,
                                                        blk.id,
                                                        s.id
                                                      )
                                                    }
                                                  >
                                                    <RotateCcw
                                                      className="h-3 w-3"
                                                      strokeWidth={1.5}
                                                    />
                                                    <span>撤销</span>
                                                  </ActionButton>
                                                )}
                                              </li>
                                            ))}
                                          </ul>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                )}

                                {/* 无边框自然语言正文（对标 ChatGPT 阅读质感） */}
                                {fullText && (
                                  <div>
                                    {renderProseBlocks(visibleProse, Boolean(blk.isStreaming))}
                                    {blk.stopped && (
                                      <p className="mt-1.5 text-[11.5px] text-[var(--gsc-ink-muted)]">
                                        已手动停止生成 · 仅保留已输出片段
                                      </p>
                                    )}
                                  </div>
                                )}

                                {/* 引用材料索引条 */}
                                {!blk.isStreaming &&
                                  renderSourcesBar(blk.sources, blk.noSourceReason)}
                              </div>
                            );
                          }

                          if (blk.type === 'proposal' && blk.proposalId) {
                            const prop = store.proposals.find(
                              (p) => p.id === blk.proposalId
                            );
                            if (!prop) return null;

                            return (
                              <div
                                key={blk.id}
                                className="cf-card p-4 sm:p-5 border-[var(--gsc-tau)]/55 space-y-3"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                                    <span>提案卡 · {prop.typeLabel}</span>
                                    {prop.qualityNote === 'low_confidence' &&
                                      store.settings.lowConfidenceGuard && (
                                        <span className="text-[var(--gsc-amber)]">
                                          · 低置信度建议
                                        </span>
                                      )}
                                  </div>
                                  <PendingMarker />
                                </div>

                                <h3 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                                  {prop.title}
                                </h3>

                                <div className="cf-panel p-3 space-y-1 text-[12px]">
                                  <div className="text-[var(--gsc-ink-secondary)]">
                                    <span className="text-[var(--gsc-ink-muted)] mr-1.5">
                                      理由：
                                    </span>
                                    {prop.reason}
                                  </div>
                                  <div className="text-[var(--gsc-ink-secondary)]">
                                    <span className="text-[var(--gsc-ink-muted)] mr-1.5">
                                      影响范围：
                                    </span>
                                    {prop.impactScope}
                                  </div>
                                </div>

                                {renderSourcesBar(blk.sources, blk.noSourceReason)}

                                <div className="flex items-center gap-2 pt-0.5">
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
                                className={`p-4 space-y-2 ${
                                  isSkipped ? 'cf-panel opacity-85' : 'cf-card'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-4">
                                  <div className="space-y-1">
                                    <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                                      {isSkipped
                                        ? '结果卡 · 已跳过'
                                        : '结果卡 · 已写入事实库'}
                                    </div>
                                    <div className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                                      {blk.resultTitle}
                                    </div>
                                    <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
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
                                      <ExternalLink
                                        className="h-3 w-3"
                                        strokeWidth={1.5}
                                      />
                                    </ActionButton>
                                  )}
                                </div>
                                {renderSourcesBar(blk.sources, blk.noSourceReason)}
                              </div>
                            );
                          }

                          if (blk.type === 'undo') {
                            return (
                              <div
                                key={blk.id}
                                className="cf-panel px-3.5 py-2.5 text-[12px] text-[var(--gsc-ink-secondary)] flex items-center gap-2"
                              >
                                <RotateCcw
                                  className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] shrink-0"
                                  strokeWidth={1.5}
                                />
                                <span>{blk.text}</span>
                              </div>
                            );
                          }

                          if (blk.type === 'error') {
                            return (
                              <div
                                key={blk.id}
                                className="rounded-[8px] bg-[var(--gsc-crimson-soft)] p-4 space-y-2 border border-[var(--gsc-crimson)]/45 shadow-[var(--shadow-card)]"
                              >
                                <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--gsc-crimson)]">
                                  <AlertTriangle
                                    className="h-4 w-4 shrink-0"
                                    strokeWidth={1.5}
                                  />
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

                        {/* 推荐追问动作条（仅在当前轮次结束且为最新一轮时呈现） */}
                        {!turnHasStreaming &&
                          !isGenerating &&
                          isLastTurn &&
                          (() => {
                            const followUpList = turn.blocks.flatMap((b) => b.followUps ?? []);
                            if (followUpList.length === 0) return null;
                            return (
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                                  继续推进
                                </span>
                                {followUpList.slice(0, 3).map((q) => (
                                  <button
                                    key={q}
                                    type="button"
                                    onClick={() => {
                                      setIsNearBottom(true);
                                      gscActions.sendChatMessage(activeChat.id, q, []);
                                    }}
                                    className="cf-keycap inline-flex items-center gap-1 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:border-[var(--cf-orange)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer text-left"
                                  >
                                    <span>{q}</span>
                                  </button>
                                ))}
                              </div>
                            );
                          })()}

                        {/* 悬停轻操作条：复制 + 重新生成 */}
                        {!turnHasStreaming && (
                          <div
                            className={`flex items-center gap-1 pt-0.5 transition-opacity duration-150 ${
                              isLastTurn
                                ? 'opacity-80 group-hover:opacity-100'
                                : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleCopyTurn(turn)}
                              className="inline-flex items-center gap-1 rounded-[6px] px-2 h-7 text-[11.5px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
                              aria-label="复制本轮回复"
                            >
                              {copiedTurnKey === turn.key ? (
                                <>
                                  <Check
                                    className="h-3.5 w-3.5 text-[var(--cf-orange)]"
                                    strokeWidth={1.7}
                                  />
                                  <span className="text-[var(--cf-orange)]">已复制</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                                  <span>复制</span>
                                </>
                              )}
                            </button>

                            {turn.userBlockId && !isGenerating && (
                              <button
                                type="button"
                                onClick={() =>
                                  gscActions.regenerateChatTurn(
                                    activeChat.id,
                                    turn.userBlockId!
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-[6px] px-2 h-7 text-[11.5px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
                                aria-label="重新生成"
                              >
                                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
                                <span>重新生成</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {activeChat.status === 'thinking' && (
                  <div className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--shadow-card)]">
                      <TauSpirit size={19} />
                    </div>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <ThinkingOrbs
                        label={`${store.settings.companionName || 'Tau'} 正在检索边界并组织思路…`}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 悬浮回到底部按钮 + 悬浮圆角底座输入框 */}
            <div className="shrink-0 bg-gradient-to-t from-[var(--gsc-canvas)] via-[var(--gsc-canvas)]/95 to-transparent px-4 sm:px-6 pt-2 pb-3">
              <div className="relative mx-auto max-w-[760px]">
                <button
                  type="button"
                  onClick={() => scrollToBottom('smooth')}
                  className={`cf-card absolute bottom-full left-1/2 -translate-x-1/2 mb-3 flex h-8 w-8 items-center justify-center rounded-full text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] hover:border-[var(--gsc-border-strong)] transition-[opacity,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    !isNearBottom && activeChat.blocks.length > 0
                      ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto cursor-pointer'
                      : 'opacity-0 translate-y-2 scale-90 pointer-events-none'
                  }`}
                  style={{ boxShadow: 'var(--shadow-overlay)' }}
                  aria-label="回到底部"
                  title="回到底部"
                  tabIndex={!isNearBottom && activeChat.blocks.length > 0 ? 0 : -1}
                >
                  <ArrowDown className="h-4 w-4" strokeWidth={1.75} />
                </button>

                <MentionInputBar
                  variant="dock"
                  multiline
                  textareaRef={textareaRef}
                  value={input}
                  onChange={setInput}
                  mentions={mentions}
                  onMentionsChange={setMentions}
                  onSubmit={handleSend}
                  isGenerating={isGenerating}
                  preferredClusterId={activeChat.clusterId}
                  placeholder="发送消息给 Tau，键入 @ 引用 Cluster、材料、对象、提案或 @Gamma…"
                  ariaLabel="对话指令输入框"
                  hintText="Enter 发送 · Shift+Enter 换行"
                  rightSlot={<InlineTierSwitcher compact />}
                  submitSlot={
                    isGenerating ? (
                      <button
                        type="button"
                        onClick={handleStop}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--gsc-ink-primary)] text-[var(--gsc-surface)] hover:opacity-85 transition-opacity cursor-pointer"
                        aria-label="停止生成"
                        title="停止生成"
                      >
                        <Square className="h-3.5 w-3.5 fill-current" strokeWidth={1.5} />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={!input.trim() && mentions.length === 0}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--cf-orange)] text-white hover:bg-[var(--cf-orange-hover)] disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
                        aria-label="发送指令"
                        title="发送指令"
                      >
                        <ArrowUp className="h-4 w-4" strokeWidth={2} />
                      </button>
                    )
                  }
                />
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
