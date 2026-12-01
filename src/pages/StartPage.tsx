import React, { useRef, useState } from 'react';
import { ArrowUp, IdCard, Search } from 'lucide-react';
import { TauSpirit } from '../components/brand/BrandAssets';
import { MentionInputBar } from '../components/chat/MentionInputBar';
import { ContextPassportModal } from '../components/passport/ContextPassportModal';
import { ActionButton } from '../components/ui/Primitives';
import { navigate } from '../router';
import { gscActions } from '../store/store';
import type { ChatMentionRef } from '../types/gsc';

const SCROLL_CUES = [
  '把智能床垫三轮访谈里的价格顾虑整理成待裁决提案',
  '帮我检查未归组的原始材料并提出归类建议',
  '对比 Agent 架构研究里两份互相冲突的备忘结论',
  '核查当前项目中尚未解答的能力问题缺少哪类证据',
  '梳理 Novbee 项目的只读协作者权限边界',
  '总结本周已采纳的关键决策与依据来源',
] as const;

export const StartPage: React.FC = () => {
  const [mode, setMode] = useState<'agent' | 'ask'>('agent');
  const [input, setInput] = useState('');
  const [mentions, setMentions] = useState<ChatMentionRef[]>([]);
  const [passportOpen, setPassportOpen] = useState(false);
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
    <div className="flex items-center px-1">
      <div
        className="inline-flex rounded-[8px] bg-[var(--gsc-canvas)] p-0.5"
        role="tablist"
        aria-label="Agent 或 Ask 模式"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'agent'}
          onClick={() => setMode('agent')}
          className={`px-3 h-7 rounded-[8px] text-[12px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            mode === 'agent'
              ? 'bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] font-medium'
              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
          }`}
        >
          Agent
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'ask'}
          onClick={() => setMode('ask')}
          className={`px-3 h-7 rounded-[8px] text-[12px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            mode === 'ask'
              ? 'bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] font-medium'
              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
          }`}
        >
          Ask
        </button>
      </div>
    </div>
  );

  return (
    <div className="gsc-page-enter relative flex min-h-[calc(100vh-100px)] flex-col items-center justify-between px-4 sm:px-6 py-4">
      <div className="w-full max-w-[920px] flex items-center justify-end">
        <ActionButton
          size="sm"
          variant="secondary"
          onClick={() => setPassportOpen(true)}
        >
          <IdCard className="h-3.5 w-3.5 text-[var(--gsc-tau)]" strokeWidth={1.6} />
          <span>Context Passport</span>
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

      <div className="w-full max-w-[680px] mb-[8vh] space-y-4">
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
          ariaLabel={mode === 'agent' ? 'Agent 指令输入框' : 'Ask 检索输入框'}
          placeholder={mode === 'agent' ? '键入指令或 @ 引用…' : '检索上下文或 @ 引用…'}
          submitSlot={
            <ActionButton
              type="submit"
              variant="primary"
              disabled={!input.trim() && mentions.length === 0}
              aria-label={mode === 'agent' ? '发起对话' : '检索'}
            >
              {mode === 'agent' ? (
                <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.6} />
              ) : (
                <Search className="h-3.5 w-3.5" strokeWidth={1.6} />
              )}
            </ActionButton>
          }
        />

        {/* 水平滚动 Cue 提示条（悬停暂停） */}
        <div
          className="gsc-marquee-wrap relative w-full overflow-hidden py-1"
          style={{
            WebkitMaskImage:
              'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
            maskImage:
              'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
          }}
        >
          <div className="gsc-marquee-track gap-2.5">
            {SCROLL_CUES.map((example) => (
              <button
                key={`a-${example}`}
                type="button"
                onClick={() => fillExample(example)}
                className="rounded-[8px] bg-[var(--gsc-surface)]/75 px-3 py-1.5 text-[12px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {example}
              </button>
            ))}
            {SCROLL_CUES.map((example) => (
              <button
                key={`b-${example}`}
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                onClick={() => fillExample(example)}
                className="rounded-[8px] bg-[var(--gsc-surface)]/75 px-3 py-1.5 text-[12px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      </div>

      <ContextPassportModal
        open={passportOpen}
        onClose={() => setPassportOpen(false)}
      />
    </div>
  );
};
