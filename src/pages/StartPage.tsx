import React, { useRef, useState } from 'react';
import { ArrowUp, Search } from 'lucide-react';
import { TauSpirit } from '../components/brand/BrandAssets';
import { ActionButton } from '../components/ui/Primitives';
import { navigate } from '../router';
import { gscActions } from '../store/store';

const EXAMPLE_PROMPTS = [
  '把智能床垫三轮访谈里的价格顾虑整理成待裁决提案',
  '对比 Agent 架构研究里两份互相冲突的备忘结论',
  '梳理 Novbee 项目的只读协作者权限边界',
];

export const StartPage: React.FC = () => {
  const [mode, setMode] = useState<'agent' | 'ask'>('agent');
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q) return;
    if (mode === 'agent') {
      const chatId = gscActions.startChatFromPrompt(q);
      navigate(`/chat/${chatId}`);
    } else {
      navigate(`/contexts?q=${encodeURIComponent(q)}`);
    }
  };

  const fillExample = (text: string) => {
    setInput(text);
    inputRef.current?.focus();
  };

  const previewPhrase = input.trim()
    ? input.trim().slice(0, 12) + (input.trim().length > 12 ? '…' : '')
    : '＿＿＿＿＿';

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

      {/* 下方 1/4 处：Ask / Agent 切换 + 输入框 + 3 个点击填入的示例指令 */}
      <div className="w-full max-w-[680px] mb-[12vh] space-y-3">
        <form
          onSubmit={handleSubmit}
          className="rounded-[12px] bg-[var(--gsc-surface)] p-3 space-y-2.5"
        >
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
                ? '将生成可见计划与待裁决提案'
                : '直接筛选匹配的上下文条目'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                mode === 'agent'
                  ? '描述你想让 Tau 整理的事项…'
                  : '输入关键词直接检索材料与对象…'
              }
              className="flex-1 h-10 bg-transparent px-2 text-[14px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none"
            />
            <ActionButton
              type="submit"
              variant="primary"
              disabled={!input.trim()}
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
          </div>
        </form>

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
