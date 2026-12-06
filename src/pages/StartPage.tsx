import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArrowUp,
  Check,
  Cloud,
  Plus,
  Sparkles,
  User,
} from 'lucide-react';
import {
  CompassIllustration,
  HandoffTrayIllustration,
  MicroscopeIllustration,
} from '../components/brand/StartIllustrations';
import { MentionInputBar } from '../components/chat/MentionInputBar';
import { ClusterSymbol } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { ChatMentionRef } from '../types/gsc';

const EFFORT_LEVELS = ['xhigh', 'high', 'balanced'] as const;

export const StartPage: React.FC = () => {
  const store = useGscStore();
  const isDark = store.settings.theme === 'dark';

  const activeUser =
    store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];
  const displayName =
    activeUser?.name === 'Ceaser'
      ? 'CeaserZhao'
      : activeUser?.name ?? 'CeaserZhao';

  const [scopeMode, setScopeMode] = useState<'team' | 'personal'>('team');
  const [selectedClusterId, setSelectedClusterId] = useState<string | undefined>(
    undefined
  );
  const [clusterMenuOpen, setClusterMenuOpen] = useState(false);
  const [effortIdx, setEffortIdx] = useState(0);

  const [input, setInput] = useState('');
  const [mentions, setMentions] = useState<ChatMentionRef[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const clusterMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!clusterMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (
        clusterMenuRef.current &&
        !clusterMenuRef.current.contains(e.target as Node)
      ) {
        setClusterMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [clusterMenuOpen]);

  const selectedCluster = selectedClusterId
    ? store.clusters.find((c) => c.id === selectedClusterId)
    : undefined;

  const canSubmit = Boolean(input.trim() || mentions.length > 0);

  const handleSubmit = () => {
    const q = input.trim();
    if (!q && mentions.length === 0) return;
    const chatId = gscActions.startChatFromPrompt(
      q,
      selectedClusterId,
      mentions
    );
    setInput('');
    setMentions([]);
    navigate(`/chat/${chatId}`);
  };

  return (
    <div className="gsc-page-enter relative flex min-h-full w-full flex-col items-center justify-center px-5 sm:px-8 py-8 lg:py-10">
      <div className="w-full max-w-[780px] flex flex-col gap-7">
        {/* 1. Greeting Header */}
        <header className="space-y-1.5 px-0.5">
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-[var(--gsc-ink-primary)] leading-tight">
            早上好, {displayName}
          </h1>
          <p className="text-[14px] sm:text-[15px] font-bold text-[var(--gsc-ink-primary)]/90 leading-relaxed">
            这里是GSC，我们致力于成为人类和Agent共同的思考基础设施
          </p>
        </header>

        {/* 2. 3-Card Bento Grid (执行 / 探索 / 交接) */}
        <section
          aria-label="核心工作区入口"
          className="grid grid-cols-1 md:grid-cols-12 gap-4"
        >
          {/* Left Tall Card: 执行 */}
          <button
            type="button"
            onClick={() => navigate('/clusters')}
            className="group relative md:col-span-6 md:row-span-2 flex flex-col justify-between rounded-[20px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-6 text-left shadow-[var(--shadow-card)] hover:border-[var(--gsc-border-strong)] hover:shadow-[var(--shadow-card-hover)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer min-h-[290px] sm:min-h-[344px] overflow-hidden"
          >
            <div className="space-y-2 relative z-10 max-w-[260px]">
              <h2 className="text-[22px] font-bold tracking-tight text-[var(--gsc-ink-primary)]">
                执行
              </h2>
              <p className="text-[13px] font-medium leading-[1.6] text-[var(--gsc-ink-secondary)]">
                创建新Cluster，或是更改规则？休息一会，然后我们开始头脑风暴吧！
              </p>
            </div>

            <div className="mt-4 flex items-center justify-center pt-2">
              <MicroscopeIllustration
                isDark={isDark}
                className="w-full max-w-[240px] h-auto transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
          </button>

          {/* Right Top Card: 探索 */}
          <button
            type="button"
            onClick={() => navigate('/user')}
            className="group relative md:col-span-6 flex items-stretch justify-between gap-2 rounded-[20px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-6 text-left shadow-[var(--shadow-card)] hover:border-[var(--gsc-border-strong)] hover:shadow-[var(--shadow-card-hover)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer min-h-[164px] overflow-hidden"
          >
            <div className="space-y-2 relative z-10 max-w-[168px]">
              <h2 className="text-[22px] font-bold tracking-tight text-[var(--gsc-ink-primary)]">
                探索
              </h2>
              <p className="text-[13px] font-medium leading-[1.6] text-[var(--gsc-ink-secondary)]">
                探索你的画像，思维方式，和更多:3
              </p>
            </div>

            <div className="flex items-end justify-end shrink-0 self-end -mr-1 -mb-1">
              <CompassIllustration
                isDark={isDark}
                className="w-[152px] sm:w-[168px] h-auto transition-transform duration-300 group-hover:scale-[1.04]"
              />
            </div>
          </button>

          {/* Right Bottom Card: 交接 */}
          <button
            type="button"
            onClick={() => navigate('/overview')}
            className="group relative md:col-span-6 flex items-stretch justify-between gap-2 rounded-[20px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-6 text-left shadow-[var(--shadow-card)] hover:border-[var(--gsc-border-strong)] hover:shadow-[var(--shadow-card-hover)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer min-h-[164px] overflow-hidden"
          >
            <div className="space-y-2 relative z-10 max-w-[168px]">
              <h2 className="text-[22px] font-bold tracking-tight text-[var(--gsc-ink-primary)]">
                交接
              </h2>
              <p className="text-[13px] font-medium leading-[1.6] text-[var(--gsc-ink-secondary)]">
                继续您的工作，并优化GSC的内容编排
              </p>
            </div>

            <div className="flex items-end justify-end shrink-0 self-end -mr-1 -mb-1">
              <HandoffTrayIllustration
                isDark={isDark}
                className="w-[152px] sm:w-[168px] h-auto transition-transform duration-300 group-hover:scale-[1.04]"
              />
            </div>
          </button>
        </section>

        {/* 3. Two-Tier Matte Composer Dock */}
        <section
          aria-label="伴灵上下文指令台"
          className="mt-1 rounded-[20px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 p-2 shadow-[var(--shadow-card)]"
        >
          {/* Top Scope & Cluster Selector Strip */}
          <div className="flex items-center gap-4 px-3 pt-1 pb-2 text-[12px] font-bold text-[var(--gsc-ink-secondary)]">
            <button
              type="button"
              onClick={() =>
                setScopeMode((prev) => (prev === 'team' ? 'personal' : 'team'))
              }
              className="inline-flex items-center gap-1.5 rounded-[7px] px-1.5 py-0.5 hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
              title="切换协作可见范围（团队 / 个人）"
            >
              {scopeMode === 'team' ? (
                <Cloud className="h-3.5 w-3.5 text-[var(--gsc-ink-secondary)]" strokeWidth={2.2} />
              ) : (
                <User className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={2.2} />
              )}
              <span>{scopeMode === 'team' ? '团队' : '个人'}</span>
            </button>

            <div className="relative" ref={clusterMenuRef}>
              <button
                type="button"
                onClick={() => setClusterMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-[7px] px-1.5 py-0.5 cursor-pointer transition-colors ${
                  selectedCluster
                    ? 'text-[var(--gsc-ink-primary)]'
                    : 'hover:text-[var(--gsc-ink-primary)]'
                }`}
                aria-expanded={clusterMenuOpen}
                title="指定上下文 Cluster"
              >
                {selectedCluster ? (
                  <ClusterSymbol symbol={selectedCluster.symbol} size={13} />
                ) : (
                  <Archive className="h-3.5 w-3.5 text-[var(--gsc-ink-secondary)]" strokeWidth={2.2} />
                )}
                <span className="truncate max-w-[180px]">
                  {selectedCluster ? selectedCluster.name : '选择 Cluster'}
                </span>
              </button>

              {clusterMenuOpen && (
                <div
                  className="cf-card absolute left-0 bottom-full mb-2 z-50 w-[240px] py-1.5"
                  style={{ boxShadow: 'var(--shadow-overlay)' }}
                >
                  <div className="px-3 py-1 text-[11px] font-bold text-[var(--gsc-ink-muted)]">
                    限定当前思考范围
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClusterId(undefined);
                      setClusterMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[12.5px] cursor-pointer hover:bg-[var(--gsc-surface-muted)] ${
                      !selectedClusterId
                        ? 'font-bold text-[var(--gsc-ink-primary)]'
                        : 'text-[var(--gsc-ink-secondary)]'
                    }`}
                  >
                    <span>全部全局上下文</span>
                    {!selectedClusterId && (
                      <Check className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={2.2} />
                    )}
                  </button>
                  <div className="max-h-52 overflow-y-auto">
                    {store.clusters.map((c) => {
                      const active = c.id === selectedClusterId;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedClusterId(c.id);
                            setClusterMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[12.5px] cursor-pointer hover:bg-[var(--gsc-surface-muted)] ${
                            active
                              ? 'font-bold text-[var(--gsc-ink-primary)] bg-[var(--gsc-surface-muted)]/60'
                              : 'text-[var(--gsc-ink-secondary)]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <ClusterSymbol symbol={c.symbol} size={14} />
                            <span className="truncate">{c.name}</span>
                          </span>
                          {active && (
                            <Check className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0" strokeWidth={2.2} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Inner Recessed Composer Input Well */}
          <MentionInputBar
            value={input}
            onChange={setInput}
            mentions={mentions}
            onMentionsChange={setMentions}
            onSubmit={handleSubmit}
            preferredClusterId={selectedClusterId}
            inputRef={inputRef}
            variant="dock"
            formClassName="rounded-[15px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)]/75 px-4 pt-3.5 pb-2.5 space-y-3 focus-within:border-[var(--gsc-border-strong)] transition-colors"
            inputClassName="h-9 text-[13.5px]"
            ariaLabel="GSC 上下文指令输入框"
            placeholder="按@调出子菜单，可调用GSC里的任何素材"
            dockFooterLeftSlot={
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => gscActions.openAddMaterialModal(selectedClusterId)}
                  className="flex h-7 w-7 items-center justify-center rounded-[8px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
                  title="导入材料到 GSC"
                  aria-label="导入材料"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEffortIdx((i) => (i + 1) % EFFORT_LEVELS.length)
                  }
                  className="inline-flex items-center gap-1.5 rounded-[8px] px-2 py-1 text-[11.5px] font-semibold text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors"
                  title="点击切换推理深度（也可前往模型设置页配置）"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)]" strokeWidth={2.2} />
                  <span>Gemini 4 Neon</span>
                  <span className="font-mono-tabular text-[var(--gsc-ink-muted)]">
                    {EFFORT_LEVELS[effortIdx]}
                  </span>
                </button>
              </div>
            }
            submitSlot={
              <button
                type="submit"
                disabled={!canSubmit}
                aria-label="发送指令"
                className={`cf-keycap inline-flex h-8 w-8 items-center justify-center rounded-full transition-all duration-150 cursor-pointer disabled:cursor-not-allowed ${
                  canSubmit
                    ? 'bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] hover:opacity-90 shadow-[var(--shadow-btn-secondary)]'
                    : 'bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-muted)] opacity-75'
                }`}
              >
                <ArrowUp className="h-4 w-4" strokeWidth={2.3} />
              </button>
            }
          />
        </section>
      </div>
    </div>
  );
};

