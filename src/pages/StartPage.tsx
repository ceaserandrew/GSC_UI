import React, { useMemo, useRef, useState } from 'react';
import { ArrowUp, Check, IdCard, Inbox, RotateCcw, Search } from 'lucide-react';
import { TauSpirit } from '../components/brand/BrandAssets';
import { MentionInputBar } from '../components/chat/MentionInputBar';
import { ContextPassportModal } from '../components/passport/ContextPassportModal';
import { ActionButton } from '../components/ui/Primitives';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { ChatMentionRef } from '../types/gsc';

const PROMPT_GROUPS = [
  {
    id: 'organize',
    label: '梳理归档',
    prompts: [
      '把智能床垫三轮访谈里的价格顾虑整理成待裁决提案',
      '帮我检查未归组的原始材料并提出归类建议',
    ],
  },
  {
    id: 'contrast',
    label: '冲突对照',
    prompts: [
      '对比 Agent 架构研究里两份互相冲突的备忘结论',
      '核查当前项目中尚未解答的能力问题缺少哪类证据',
    ],
  },
  {
    id: 'governance',
    label: '协作权限',
    prompts: [
      '梳理 Novbee 项目的只读协作者权限边界',
      '总结本周已采纳的关键决策与依据来源',
    ],
  },
] as const;

export const StartPage: React.FC = () => {
  const store = useGscStore();
  const [mode, setMode] = useState<'agent' | 'ask' | 'feed'>('agent');
  const [input, setInput] = useState('');
  const [mentions, setMentions] = useState<ChatMentionRef[]>([]);
  const [promptTab, setPromptTab] = useState<'organize' | 'contrast' | 'governance'>('organize');
  const [passportOpen, setPassportOpen] = useState(false);
  const [lastFedInfo, setLastFedInfo] = useState<{
    itemId: string;
    title: string;
    isDraft: boolean;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const companionName = store.settings.companionName || 'Tau';
  const draftCount = useMemo(
    () => store.items.filter((i) => i.isDraft).length,
    [store.items]
  );

  // Ask 检索模式下实时统计匹配上下文条数
  const askMatchCount = useMemo(() => {
    if (mode !== 'ask') return 0;
    const q = input.trim().toLowerCase();
    const clusterIds = mentions.filter((m) => m.kind === 'cluster').map((m) => m.id);
    const itemIds = mentions
      .filter((m) => m.kind === 'raw' || m.kind === 'object' || m.kind === 'item')
      .map((m) => m.id);
    if (!q && clusterIds.length === 0 && itemIds.length === 0) {
      return store.items.length;
    }
    return store.items.filter((item) => {
      if (itemIds.length > 0 && itemIds.includes(item.id)) return true;
      if (clusterIds.length > 0 && item.clusterIds.some((cid) => clusterIds.includes(cid))) {
        if (!q) return true;
      } else if (clusterIds.length > 0 && itemIds.length === 0) {
        return false;
      }
      if (!q) return itemIds.length === 0;
      const hay = `${item.title} ${item.summary} ${item.content} ${item.tags.join(' ')}`.toLowerCase();
      return hay.includes(q);
    }).length;
  }, [mode, input, mentions, store.items]);

  const handleSubmit = () => {
    const q = input.trim();
    if (!q && mentions.length === 0) return;

    if (mode === 'feed') {
      const targetClusterId = mentions.find((m) => m.kind === 'cluster')?.id;
      const res = gscActions.quickFeedDrop(q, targetClusterId);
      if (res) {
        setLastFedInfo({
          itemId: res.item.id,
          title: res.item.title,
          isDraft: res.isDraft,
        });
        setInput('');
      }
      return;
    }

    if (mode === 'agent') {
      const chatId = gscActions.startChatFromPrompt(q, undefined, mentions);
      setInput('');
      setMentions([]);
      navigate(`/chat/${chatId}`);
      return;
    }

    if (!q && mentions.length === 1) {
      const target = mentions[0];
      if (target.kind === 'cluster') {
        navigate(`/clusters/${target.id}`);
        return;
      }
      if (target.kind === 'raw' || target.kind === 'item') {
        navigate(`/raw/${target.id}`);
        return;
      }
      if (target.kind === 'object') {
        navigate(`/objects/${target.id}`);
        return;
      }
    }

    const searchQuery = [q, ...mentions.map((m) => m.label)]
      .filter(Boolean)
      .join(' ');
    navigate(`/contexts?q=${encodeURIComponent(searchQuery)}`);
  };

  const fillExample = (text: string) => {
    setInput(text);
    inputRef.current?.focus();
  };

  const toggleClusterMention = (clusterId: string, clusterName: string, itemCount: number) => {
    const exists = mentions.some((m) => m.id === clusterId);
    if (exists) {
      setMentions(mentions.filter((m) => m.id !== clusterId));
    } else {
      setMentions([
        ...mentions,
        {
          id: clusterId,
          label: clusterName,
          kind: 'cluster',
          subLabel: `${itemCount} 份材料`,
          clusterId,
        },
      ]);
    }
    inputRef.current?.focus();
  };

  const previewPhrase = input.trim()
    ? input.trim().slice(0, 12) + (input.trim().length > 12 ? '…' : '')
    : mentions.length > 0
    ? `@${mentions[0].label.slice(0, 10)}`
    : mode === 'feed'
    ? '先丢进来存着'
    : '＿＿＿＿＿';

  const activePromptGroup =
    PROMPT_GROUPS.find((g) => g.id === promptTab) ?? PROMPT_GROUPS[0];

  const modeHeaderSlot = (
    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
      <div
        className="inline-flex rounded-[8px] bg-[var(--gsc-canvas)] p-0.5"
        role="tablist"
        aria-label="对话、检索或投喂模式"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'agent'}
          onClick={() => {
            setMode('agent');
            setLastFedInfo(null);
          }}
          className={`px-3 h-7 rounded-[8px] text-[12px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            mode === 'agent'
              ? 'bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] font-medium'
              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
          }`}
        >
          Agent 操作
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'ask'}
          onClick={() => {
            setMode('ask');
            setLastFedInfo(null);
          }}
          className={`px-3 h-7 rounded-[8px] text-[12px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            mode === 'ask'
              ? 'bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] font-medium'
              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
          }`}
        >
          Ask 检索
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'feed'}
          onClick={() => setMode('feed')}
          className={`px-3 h-7 rounded-[8px] text-[12px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            mode === 'feed'
              ? 'bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] font-medium'
              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
          }`}
        >
          投喂碎片
        </button>
      </div>
      <span className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
        {mode === 'agent'
          ? `由 ${companionName} 生成计划与待裁决提案 · 支持 @ 引用`
          : mode === 'ask'
          ? `即时匹配 ${askMatchCount} 条上下文 · 回车直达结果`
          : store.settings.governanceMode === 'tiered'
          ? '免分类随手丢入，默认存为可撤回草稿'
          : '严格模式：投喂后进入待裁决队列'}
      </span>
    </div>
  );

  return (
    <div className="gsc-page-enter relative flex min-h-[calc(100vh-100px)] flex-col items-center justify-between px-4 sm:px-6 py-4">
      <div className="w-full max-w-[920px] flex items-center justify-end gap-3">
        {draftCount > 0 && (
          <button
            type="button"
            onClick={() => navigate('/overview')}
            className="text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer tabular-nums"
          >
            {draftCount} 条投喂草稿待整理
          </button>
        )}
        <ActionButton
          size="sm"
          variant="secondary"
          onClick={() => setPassportOpen(true)}
        >
          <IdCard className="h-3.5 w-3.5 text-[var(--gsc-tau)]" strokeWidth={1.6} />
          <span>带走 Context Passport</span>
        </ActionButton>
      </div>

      <div className="flex flex-col items-center text-center max-w-[720px] my-4">
        <div className="mb-5 opacity-90">
          <TauSpirit size={44} />
        </div>
        <h1
          onClick={() => inputRef.current?.focus()}
          className="text-[28px] sm:text-[32px] font-semibold tracking-tight text-[var(--gsc-ink-primary)] cursor-text text-balance"
        >
          下一步我们{' '}
          <span className="border-b-2 border-[var(--gsc-tau)] px-2 pb-0.5 text-[var(--gsc-ink-primary)]">
            {previewPhrase}
          </span>{' '}
          ？
        </h1>
      </div>

      <div className="w-full max-w-[680px] mb-[8vh] space-y-3">
        {/* 快捷 @ 项目上下文挂接栏 */}
        {store.clusters.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
            <span className="text-[var(--gsc-ink-muted)] mr-1">
              {mode === 'feed' ? '可选顺手归入：' : '快捷引用项目：'}
            </span>
            {store.clusters.slice(0, 4).map((cl) => {
              const selected = mentions.some((m) => m.id === cl.id);
              return (
                <button
                  key={cl.id}
                  type="button"
                  onClick={() => toggleClusterMention(cl.id, cl.name, cl.itemIds.length)}
                  className={`rounded-[8px] px-2.5 h-6 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--gsc-tau-soft)] text-[var(--gsc-tau)] font-medium'
                      : 'bg-[var(--gsc-surface)]/75 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  @{cl.name}
                </button>
              );
            })}
          </div>
        )}

        <MentionInputBar
          value={input}
          onChange={setInput}
          mentions={mentions}
          onMentionsChange={setMentions}
          onSubmit={handleSubmit}
          inputRef={inputRef}
          headerSlot={modeHeaderSlot}
          formClassName="rounded-[12px] bg-[var(--gsc-surface)] p-3 space-y-2.5"
          inputClassName="h-10 px-1 text-[14px]"
          ariaLabel={
            mode === 'agent'
              ? 'Agent 指令输入框'
              : mode === 'ask'
              ? 'Ask 上下文检索输入框'
              : '碎片快速投喂输入框'
          }
          placeholder={
            mode === 'agent'
              ? `描述你想让 ${companionName} 整理的事项，键入 @ 引用项目/材料/提案/伴灵…`
              : mode === 'ask'
              ? '输入关键词或键入 @ 定位特定项目与材料…'
              : '随手贴入网址、零散笔记或一段访谈原话，不用选分类直接存着…'
          }
          submitSlot={
            <ActionButton
              type="submit"
              variant="primary"
              disabled={mode === 'feed' ? !input.trim() : !input.trim() && mentions.length === 0}
              aria-label={
                mode === 'agent' ? '发起操作对话' : mode === 'ask' ? '直接检索' : '暂存碎片'
              }
            >
              {mode === 'agent' ? (
                <>
                  <span>起会话</span>
                  <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                </>
              ) : mode === 'ask' ? (
                <>
                  <span>检索</span>
                  <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
                </>
              ) : (
                <>
                  <Inbox className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>先存着</span>
                </>
              )}
            </ActionButton>
          }
        />

        {/* 投喂反馈撤销条 */}
        {lastFedInfo && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[var(--gsc-surface)] px-4 py-2.5 text-[12px]">
            <span className="text-[var(--gsc-ink-primary)] truncate">
              {lastFedInfo.isDraft ? '已存入草稿上下文：' : '已提交至待确认队列：'}「
              {lastFedInfo.title}」
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {lastFedInfo.isDraft && (
                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    gscActions.confirmDraftItem(lastFedInfo.itemId);
                    setLastFedInfo((prev) => (prev ? { ...prev, isDraft: false } : null));
                  }}
                >
                  <Check className="h-3 w-3" strokeWidth={1.5} />
                  <span>直接转正</span>
                </ActionButton>
              )}
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  gscActions.discardDraftItem(lastFedInfo.itemId);
                  setLastFedInfo(null);
                }}
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                <span>撤回</span>
              </ActionButton>
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={() => navigate(`/raw/${lastFedInfo.itemId}`)}
              >
                查看
              </ActionButton>
            </div>
          </div>
        )}

        {/* 场景分类示例指令 */}
        {mode !== 'feed' && (
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-center gap-1 text-[11px]">
              {PROMPT_GROUPS.map((grp) => (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setPromptTab(grp.id)}
                  className={`px-2.5 h-6 rounded-[8px] transition-colors cursor-pointer ${
                    promptTab === grp.id
                      ? 'bg-[var(--gsc-surface)] font-medium text-[var(--gsc-ink-primary)]'
                      : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {grp.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {activePromptGroup.prompts.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => fillExample(example)}
                  className="rounded-[8px] bg-[var(--gsc-surface)]/75 px-3 py-1.5 text-[12px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <ContextPassportModal
        open={passportOpen}
        onClose={() => setPassportOpen(false)}
      />
    </div>
  );
};
