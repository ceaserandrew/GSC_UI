import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronRight,
  Cloud,
  FilePlus2,
  FileText,
  FolderKanban,
  MessageSquarePlus,
  NotebookPen,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type { ChatMentionRef, Proposal } from '../../types/gsc';
import {
  answerOverviewQueryInline,
  type InlineTauAnswer,
} from '../../utils/overviewAnalytics';
import { TauSpirit } from '../brand/BrandAssets';
import { MentionInputBar } from '../chat/MentionInputBar';
import {
  ActionButton,
  emitTactileToast,
  PendingMarker,
  SegmentedControl,
} from '../ui/Primitives';
import { ClusterSymbol, TypeIcon } from '../ui/TypeIcon';

type DockMode = 'ask_tau' | 'search' | 'quick_draft';

interface OverviewCommandDockProps {
  externalTauPrompt?: { text: string; mentions?: ChatMentionRef[]; nonce: number } | null;
  onOpenCluster: (clusterId: string) => void;
  onOpenItem: (itemId: string) => void;
  onOpenVerdict: (proposal: Proposal) => void;
}

export const OverviewCommandDock: React.FC<OverviewCommandDockProps> = ({
  externalTauPrompt,
  onOpenCluster,
  onOpenItem,
  onOpenVerdict,
}) => {
  const store = useGscStore();
  const [mode, setMode] = useState<DockMode>('ask_tau');
  const [tauInput, setTauInput] = useState('');
  const [tauMentions, setTauMentions] = useState<ChatMentionRef[]>([]);
  const [inlineAnswer, setInlineAnswer] = useState<InlineTauAnswer | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [draftText, setDraftText] = useState('');
  const [draftClusterId, setDraftClusterId] = useState<string>('');
  const [draftToast, setDraftToast] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const tauInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const draftInputRef = useRef<HTMLInputElement>(null);

  const companionName = store.settings.companionName || 'Tau';

  // Respond when user triggers "就地问 Tau 本项目" from inside Drawer
  useEffect(() => {
    if (!externalTauPrompt) return;
    setMode('ask_tau');
    const nextMentions = externalTauPrompt.mentions ?? [];
    setTauInput(externalTauPrompt.text);
    setTauMentions(nextMentions);
    const answer = answerOverviewQueryInline(
      store,
      externalTauPrompt.text,
      nextMentions
    );
    setInlineAnswer(answer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalTauPrompt?.nonce]);

  // Global keyboard shortcuts: / or Cmd/Ctrl+K focuses command dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setMode('search');
        requestAnimationFrame(() => searchInputRef.current?.focus());
        return;
      }
      if (e.key === '/') {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        e.preventDefault();
        if (mode === 'ask_tau') tauInputRef.current?.focus();
        else if (mode === 'search') searchInputRef.current?.focus();
        else draftInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode]);

  const activeItems = useMemo(
    () => store.items.filter((i) => i.storageMode !== 'ephemeral_pending_purge'),
    [store.items]
  );

  // Instant workspace search results
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;

    const matchedClusters = store.clusters
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.definition.toLowerCase().includes(q)
      )
      .slice(0, 4);

    const matchedItems = activeItems
      .filter((i) => {
        const hay = `${i.title} ${i.summary} ${i.domain} ${i.tags.join(' ')}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 6);

    return { matchedClusters, matchedItems };
  }, [searchQuery, store.clusters, activeItems]);

  const handleTauSubmit = () => {
    const clean = tauInput.trim();
    if (!clean && tauMentions.length === 0) return;
    const answer = answerOverviewQueryInline(store, clean, tauMentions);
    setInlineAnswer(answer);
  };

  const handleContinueInFullChat = () => {
    if (!inlineAnswer) return;
    const chatId = gscActions.startChatFromPrompt(
      inlineAnswer.query || '请基于以上上下文继续梳理',
      inlineAnswer.matchedClusters[0]?.id,
      inlineAnswer.mentions
    );
    navigate(`/chat/${chatId}`);
  };

  const handleSaveQuickDraft = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draftText.trim();
    if (!clean) return;
    const res = gscActions.quickFeedDrop(clean, draftClusterId || undefined);
    if (res) {
      setDraftText('');
      setDraftToast(`已存入「${res.item.title}」，可在下方草稿收件箱查看或转正`);
      emitTactileToast(`已存入草稿「${res.item.title}」`, 'success');
      window.setTimeout(() => setDraftToast(null), 3600);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length > 0) {
      gscActions.openAddMaterialModal(undefined, files);
    }
  };

  const headerSlot = (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
      <SegmentedControl<DockMode>
        ariaLabel="指令栏模式切换"
        tone="orange"
        value={mode}
        onChange={(next) => {
          setMode(next);
          requestAnimationFrame(() => {
            if (next === 'ask_tau') tauInputRef.current?.focus();
            else if (next === 'search') searchInputRef.current?.focus();
            else draftInputRef.current?.focus();
          });
        }}
        options={[
          {
            id: 'ask_tau',
            label: `快问 ${companionName}`,
            icon: <Sparkles className="h-3 w-3 shrink-0" strokeWidth={1.7} />,
          },
          {
            id: 'search',
            label: '搜工作台',
            icon: <Search className="h-3 w-3 shrink-0" strokeWidth={1.7} />,
          },
          {
            id: 'quick_draft',
            label: '随手记草稿',
            icon: <NotebookPen className="h-3 w-3 shrink-0" strokeWidth={1.7} />,
          },
        ]}
      />

      <div className="flex items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
        <span className="hidden sm:inline">支持拖入文件直传 · 快捷键 ⌘K 检索</span>
        <button
          type="button"
          onClick={() => gscActions.openAddMaterialModal()}
          className="cf-keycap cf-keycap-secondary inline-flex items-center gap-1 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 h-7 text-[11.5px] font-medium text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)] hover:text-[var(--cf-orange)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FilePlus2 className="h-3 w-3 text-[var(--cf-orange)]" strokeWidth={1.7} />
          <span>传文件 / 视觉原件</span>
        </button>
      </div>
    </div>
  );

  return (
    <section
      aria-label="工作台合一指令栏"
      onDragOver={(e) => {
        e.preventDefault();
        if (!dragActive) setDragActive(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setDragActive(false);
        }
      }}
      onDrop={handleDrop}
      className="relative space-y-2.5"
    >
      {/* Drag-and-drop overlay indicator */}
      {dragActive && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center gap-2.5 rounded-[8px] border-2 border-dashed border-[var(--cf-orange)] bg-[var(--cf-orange-soft)]/90 backdrop-blur-[2px] text-[13px] font-medium text-[var(--gsc-ink-primary)]">
          <Upload className="h-4 w-4 text-[var(--cf-orange)]" strokeWidth={1.8} />
          <span>松开文件即可进入双轨上传（视觉原件保留 / 文档标准化）</span>
        </div>
      )}

      <div className="cf-card cf-input-well p-3 space-y-2">
        {headerSlot}

        {mode === 'ask_tau' && (
          <div key="mode-ask-tau" className="gsc-tab-glide">
            <MentionInputBar
              value={tauInput}
              onChange={setTauInput}
              mentions={tauMentions}
              onMentionsChange={setTauMentions}
              onSubmit={handleTauSubmit}
              inputRef={tauInputRef}
              formClassName="space-y-2"
              inputClassName="h-9 px-1 text-[13.5px]"
              ariaLabel={`向 ${companionName} 提问并页内作答`}
              placeholder={`直接问 ${companionName}（例如：智能床垫还缺什么证据？或输入 @ 引用 Cluster/资料）`}
              submitSlot={
                <ActionButton
                  type="submit"
                  variant="cf-primary"
                  disabled={!tauInput.trim() && tauMentions.length === 0}
                  aria-label="页内提问"
                >
                  <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.8} />
                  <span className="hidden sm:inline">就地提问</span>
                </ActionButton>
              }
            />
          </div>
        )}

        {mode === 'search' && (
          <div key="mode-search" className="gsc-tab-glide space-y-2">
            <div className="flex items-center gap-2">
              <Search
                className="h-4 w-4 text-[var(--gsc-ink-muted)] shrink-0 ml-1"
                strokeWidth={1.7}
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="输入关键词检索 Cluster、云端视觉资产、标准文档或原始材料（点击结果直接在右侧抽屉打开）…"
                className="w-full h-9 bg-transparent text-[13.5px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  aria-label="清空检索词"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.6} />
                </button>
              )}
            </div>

            {searchResults && (
              <div className="border-t border-[var(--gsc-border)] pt-2.5 space-y-2">
                {searchResults.matchedClusters.length === 0 &&
                searchResults.matchedItems.length === 0 ? (
                  <div className="flex items-center justify-between py-2 px-1 text-[12px] text-[var(--gsc-ink-muted)]">
                    <span>没有找到与「{searchQuery.trim()}」匹配的 Cluster 或资料。</span>
                    <button
                      type="button"
                      onClick={() => {
                        const q = searchQuery.trim();
                        setMode('ask_tau');
                        setTauInput(q);
                        setInlineAnswer(answerOverviewQueryInline(store, q, []));
                      }}
                      className="text-[var(--cf-blue)] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      改为问 {companionName} →
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {searchResults.matchedClusters.map((c, idx) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onOpenCluster(c.id)}
                        style={{ '--stagger-idx': idx } as React.CSSProperties}
                        className="gsc-stagger-item gsc-row-glide flex items-center justify-between gap-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/70 px-3 py-2 text-left hover:border-[var(--cf-orange)] cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ClusterSymbol symbol={c.symbol} size={15} />
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-medium truncate text-[var(--gsc-ink-primary)]">
                              {c.name}
                            </div>
                            <div className="text-[11px] text-[var(--gsc-ink-muted)] truncate">
                              Cluster · {c.definition}
                            </div>
                          </div>
                        </div>
                        <ChevronRight
                          className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] shrink-0"
                          strokeWidth={1.6}
                        />
                      </button>
                    ))}
                    {searchResults.matchedItems.map((item, idx) => {
                      const trackLabel =
                        item.storageMode === 'cloud_visual'
                          ? '云端视觉'
                          : item.storageMode === 'canonical_doc'
                          ? '标准文档'
                          : item.category === 'object'
                          ? '结构结论'
                          : '原始材料';
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onOpenItem(item.id)}
                          style={{ '--stagger-idx': idx + 2 } as React.CSSProperties}
                          className="gsc-stagger-item gsc-row-glide flex items-center justify-between gap-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/70 px-3 py-2 text-left hover:border-[var(--cf-blue)] cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {item.cloudAsset?.previewDataUrl ? (
                              <img
                                src={item.cloudAsset.previewDataUrl}
                                alt={item.title}
                                className="h-6 w-6 rounded-[4px] border border-[var(--gsc-border)] object-contain bg-[var(--gsc-surface)] shrink-0"
                              />
                            ) : (
                              <TypeIcon
                                kind={item.kind}
                                size={14}
                                className="text-[var(--gsc-ink-muted)] shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="text-[12.5px] font-medium truncate text-[var(--gsc-ink-primary)]">
                                {item.title}
                              </div>
                              <div className="text-[11px] text-[var(--gsc-ink-muted)] truncate">
                                {trackLabel} · {item.domain}
                              </div>
                            </div>
                          </div>
                          <ChevronRight
                            className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] shrink-0"
                            strokeWidth={1.6}
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {mode === 'quick_draft' && (
          <form
            key="mode-quick-draft"
            onSubmit={handleSaveQuickDraft}
            className="gsc-tab-glide space-y-2"
          >
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <input
                ref={draftInputRef}
                type="text"
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder="随手写一句会议纪要、灵感或粘贴一条 URL，直接存入草稿箱…"
                className="flex-1 min-w-[200px] h-9 px-1.5 bg-transparent text-[13.5px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none"
              />
              <select
                value={draftClusterId}
                onChange={(e) => setDraftClusterId(e.target.value)}
                aria-label="选择草稿关联 Cluster"
                className="h-8 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2 text-[12px] text-[var(--gsc-ink-secondary)] focus:outline-none"
              >
                <option value="">暂不指定 Cluster</option>
                {store.clusters.map((c) => (
                  <option key={c.id} value={c.id}>
                    归入：{c.name}
                  </option>
                ))}
              </select>
              <ActionButton
                type="submit"
                variant="cf-primary"
                size="sm"
                disabled={!draftText.trim()}
              >
                <span>存入草稿</span>
              </ActionButton>
            </div>
            {draftToast && (
              <div className="text-[12px] text-[var(--gsc-emerald)] px-1">{draftToast}</div>
            )}
          </form>
        )}
      </div>

      {/* Inline Tau Q&A Response Panel (keeps ordinary users on Overview!) */}
      {inlineAnswer && (
        <div
          key={`${inlineAnswer.query}-${inlineAnswer.headline}`}
          className="gsc-page-enter cf-card p-4 space-y-3 border-[var(--cf-orange)]/40"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <TauSpirit size={22} />
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                  {inlineAnswer.headline}
                </div>
                {inlineAnswer.query && (
                  <div className="text-[11.5px] text-[var(--gsc-ink-muted)] truncate">
                    提问：「{inlineAnswer.query}」
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setInlineAnswer(null)}
              className="p-1 rounded-[5px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer shrink-0"
              aria-label="收起页内回答"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>
          </div>

          {inlineAnswer.bullets.length > 0 ? (
            <ul className="space-y-1.5 text-[13px] text-[var(--gsc-ink-secondary)] pl-1">
              {inlineAnswer.bullets.map((b, idx) => (
                <li key={idx} className="flex items-start gap-2 leading-relaxed">
                  <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[var(--cf-orange)] shrink-0" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[12.5px] text-[var(--gsc-ink-muted)]">
              {inlineAnswer.unansweredHint}
            </p>
          )}

          {/* Grounded clickable citations opening Drawer right in Overview */}
          {(inlineAnswer.matchedClusters.length > 0 ||
            inlineAnswer.matchedItems.length > 0 ||
            inlineAnswer.matchedProposals.length > 0) && (
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--gsc-border)]">
              <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                点击来源就地查看：
              </span>
              {inlineAnswer.matchedClusters.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onOpenCluster(c.id)}
                  className="inline-flex items-center gap-1.5 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2 py-1 text-[11.5px] text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)] transition-colors duration-75 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FolderKanban className="h-3 w-3 text-[var(--cf-orange)]" strokeWidth={1.6} />
                  <span>{c.name}</span>
                </button>
              ))}
              {inlineAnswer.matchedItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenItem(item.id)}
                  className="inline-flex items-center gap-1.5 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2 py-1 text-[11.5px] text-[var(--gsc-ink-primary)] hover:border-[var(--cf-blue)] transition-colors duration-75 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {item.storageMode === 'cloud_visual' ? (
                    <Cloud className="h-3 w-3 text-[var(--cf-blue)]" strokeWidth={1.6} />
                  ) : (
                    <FileText className="h-3 w-3 text-[var(--gsc-ink-muted)]" strokeWidth={1.6} />
                  )}
                  <span className="max-w-[160px] truncate">{item.title}</span>
                </button>
              ))}
              {inlineAnswer.matchedProposals.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenVerdict(p)}
                  className="inline-flex items-center gap-1.5 rounded-[5px] border border-[var(--gsc-tau)]/40 bg-[var(--gsc-tau-soft)] px-2 py-1 text-[11.5px] text-[var(--gsc-tau)] hover:border-[var(--gsc-tau)] transition-colors duration-75 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PendingMarker label="审阅提案" />
                  <span className="max-w-[160px] truncate">{p.title}</span>
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12px]">
            <span className="text-[var(--gsc-ink-muted)]">
              以上结论仅基于已确认事实与公开材料整理，未自动改写任何 Cluster 边界。
            </span>
            <button
              type="button"
              onClick={handleContinueInFullChat}
              className="inline-flex items-center gap-1 font-medium text-[var(--cf-blue)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>进入完整对话深聊 →</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
