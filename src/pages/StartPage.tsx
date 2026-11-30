import React, { useRef, useState } from 'react';
import { ArrowUp, Search } from 'lucide-react';
import { TauSpirit } from '../components/brand/BrandAssets';
import { MentionInputBar } from '../components/chat/MentionInputBar';
import { ActionButton } from '../components/ui/Primitives';
import { navigate } from '../router';
import { gscActions } from '../store/store';
import type { ChatMentionRef } from '../types/gsc';

const EXAMPLE_PROMPTS = [
  '把智能床垫三轮访谈里的价格顾虑整理成待裁决提案',
  '对比 Agent 架构研究里两份互相冲突的备忘结论',
  '梳理 Novbee 项目的只读协作者权限边界',
];

export const StartPage: React.FC = () => {
  const [mode, setMode] = useState<'agent' | 'ask'>('agent');
  const [input, setInput] = useState('');
  const [mentions, setMentions] = useState<ChatMentionRef[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = () => {
    const q = input.trim();
    if (!q && mentions.length === 0) return;

    if (mode === 'agent') {
      const chatId = gscActions.startChatFromPrompt(q, undefined, mentions);
      setInput('');
      setMentions([]);
      navigate(`/chat/${chatId}`);
      return;
    }

    // Ask 检索模式：若仅选中了单一实体且无额外文本，直接跳转到对应详情页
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

  const previewPhrase = input.trim()
    ? input.trim().slice(0, 12) + (input.trim().length > 12 ? '…' : '')
    : mentions.length > 0
    ? `@${mentions[0].label.slice(0, 10)}`
    : '＿＿＿＿＿';

  const modeHeaderSlot = (
    <div className="flex items-center justify-between gap-2 px-1">
      <div
        className="inline-flex rounded-[8px] bg-[var(--gsc-canvas)] p-0.5"
        role="tablist"
        aria-label="对话或检索模式"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'agent'}
          onClick={() => setMode('agent')}
          className={`px-3 h-7 rounded-[8px] text-[12px] transition-colors cursor-pointer ${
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
          onClick={() => setMode('ask')}
          className={`px-3 h-7 rounded-[8px] text-[12px] transition-colors cursor-pointer ${
            mode === 'ask'
              ? 'bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] font-medium'
              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
          }`}
        >
          Ask 检索
        </button>
      </div>
      <span className="text-[12px] text-[var(--gsc-ink-muted)]">
        {mode === 'agent'
          ? '将生成可见计划与待裁决提案 · 支持 @ 引用'
          : '直接筛选或跳转 @ 选中的上下文条目'}
      </span>
    </div>
  );

  return (
    <div className="gsc-page-enter relative flex h-[calc(100vh-100px)] flex-col items-center justify-between px-6">
      {/* 顶部留白 */}
      <div className="h-8" />

      {/* 中央只有一件事：一句可变的提示语（没有任何统计卡或引导卡抢焦点） */}
      <div className="flex flex-col items-center text-center max-w-[720px]">
        <div className="mb-5 opacity-90">
          <TauSpirit size={44} />
        </div>
        <h1
          onClick={() => inputRef.current?.focus()}
          className="text-[32px] font-semibold tracking-tight text-[var(--gsc-ink-primary)] cursor-text text-balance"
        >
          下一步我们{' '}
          <span className="border-b-2 border-[var(--gsc-tau)] px-2 pb-0.5 text-[var(--gsc-ink-primary)]">
            {previewPhrase}
          </span>{' '}
          ？
        </h1>
      </div>

      {/* 下方 1/4 处：Ask / Agent 切换 + 统一 @ 引用输入框 + 3 个点击填入的示例指令 */}
      <div className="w-full max-w-[680px] mb-[12vh] space-y-3">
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
          ariaLabel={mode === 'agent' ? 'Agent 指令输入框' : 'Ask 上下文检索输入框'}
          placeholder={
            mode === 'agent'
              ? '描述你想让 Tau 整理的事项，键入 @ 引用项目/材料/提案/伴灵…'
              : '输入关键词或键入 @ 定位特定项目与材料…'
          }
          submitSlot={
            <ActionButton
              type="submit"
              variant="primary"
              disabled={!input.trim() && mentions.length === 0}
              aria-label={mode === 'agent' ? '发起操作对话' : '直接检索'}
            >
              {mode === 'agent' ? (
                <>
                  <span>起会话</span>
                  <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                </>
              ) : (
                <>
                  <span>检索</span>
                  <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
                </>
              )}
            </ActionButton>
          }
        />

        {/* 3 个可点示例指令（点击填入输入框，不直接执行） */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {EXAMPLE_PROMPTS.map((example) => (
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
    </div>
  );
};
