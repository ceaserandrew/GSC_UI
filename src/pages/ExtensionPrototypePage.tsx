import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Lock,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RotateCw,
  X,
} from 'lucide-react';
import { ChromeSidePanel } from '../components/extension/ChromeSidePanel';
import { GSCLogo } from '../components/brand/BrandAssets';
import {
  ActionButton,
  emitTactileToast,
  TactileToastHost,
} from '../components/ui/Primitives';
import {
  buildCustomSimulatedPage,
  matchWildcardRule,
  normalizeUrlForDedup,
  SIMULATED_WEB_PAGES,
  type SimulatedWebPage,
} from '../data/extensionPages';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { ExtensionCaptureMode } from '../types/gsc';

export const ExtensionPrototypePage: React.FC = () => {
  const store = useGscStore();
  const ext = store.extensionGateway;

  const [tabs, setTabs] = useState<SimulatedWebPage[]>(() => SIMULATED_WEB_PAGES);
  const [activeTabId, setActiveTabId] = useState<string>(SIMULATED_WEB_PAGES[0].id);
  const [addressInput, setAddressInput] = useState<string>(SIMULATED_WEB_PAGES[0].url);
  const [panelOpen, setPanelOpen] = useState(true);
  const [captureMode, setCaptureMode] = useState<ExtensionCaptureMode>(
    ext.defaultCaptureMode
  );
  const [selectedExcerpt, setSelectedExcerpt] = useState('');
  const [autoCheckPhase, setAutoCheckPhase] = useState<'idle' | 'scanning'>('idle');
  const articleRef = useRef<HTMLDivElement>(null);
  const lastAutoTriggeredKeyRef = useRef<string>('');

  const activePage = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0],
    [tabs, activeTabId]
  );

  // 切换标签页时同步地址栏并清理残留选区
  const handleSelectTab = (tab: SimulatedWebPage) => {
    setActiveTabId(tab.id);
    setAddressInput(tab.url);
    setSelectedExcerpt('');
    if (window.getSelection) {
      window.getSelection()?.removeAllRanges();
    }
  };

  // 监听正文划词选区并实时同步至 Side Panel 的 Selection 模式
  const handleArticleMouseUp = () => {
    const sel = window.getSelection();
    const text = sel?.toString().trim() ?? '';
    if (text.length >= 6) {
      setSelectedExcerpt(text);
      setCaptureMode('selection');
    }
  };

  // Auto Mode 规则匹配自动捕获（仅在用户主动开启、未暂停、未排除、连接正常时执行）
  useEffect(() => {
    const isPaused = Boolean(
      ext.autoPausedUntilMs && ext.autoPausedUntilMs > Date.now()
    );
    if (!ext.autoModeEnabled || isPaused || ext.connectionStatus !== 'connected') {
      setAutoCheckPhase('idle');
      return;
    }

    const excluded = ext.excludedDomains.some((d) => {
      const clean = d.toLowerCase();
      return (
        activePage.domain.toLowerCase() === clean ||
        activePage.domain.toLowerCase().endsWith(`.${clean}`)
      );
    });
    if (excluded) {
      setAutoCheckPhase('idle');
      return;
    }

    const matchedRule = ext.autoRules.find(
      (r) =>
        r.enabled &&
        matchWildcardRule(activePage.domain, activePage.url, r.pattern)
    );
    if (!matchedRule) {
      setAutoCheckPhase('idle');
      return;
    }

    const triggerKey = `${activePage.id}:${normalizeUrlForDedup(activePage.url)}`;
    if (lastAutoTriggeredKeyRef.current === triggerKey) {
      return;
    }

    setAutoCheckPhase('scanning');
    const timer = window.setTimeout(() => {
      setAutoCheckPhase('idle');
      lastAutoTriggeredKeyRef.current = triggerKey;

      const res = gscActions.captureFromExtension({
        title: activePage.title,
        url: activePage.url,
        domain: activePage.domain,
        mode: 'page',
        content: activePage.paragraphs.join('\n\n'),
        contextIds: ext.lastUncategorized ? [] : ext.lastContextIds,
        uncategorized: ext.lastUncategorized,
        isAuto: true,
      });

      if (res.status === 'dedup_skipped') {
        emitTactileToast('Auto Mode：主库已存在同源内容，已自动去重跳过', 'info');
      } else if (res.status === 'saved') {
        emitTactileToast(`Auto Mode 已自动捕获：${activePage.domain}`, 'tau');
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [
    activePage,
    ext.autoModeEnabled,
    ext.autoPausedUntilMs,
    ext.autoRules,
    ext.connectionStatus,
    ext.excludedDomains,
    ext.lastContextIds,
    ext.lastUncategorized,
  ]);

  const handleNavigateCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = addressInput.trim();
    if (!raw) return;
    const norm = normalizeUrlForDedup(raw);
    const existing = tabs.find((t) => normalizeUrlForDedup(t.url) === norm);
    if (existing) {
      handleSelectTab(existing);
      return;
    }
    const created = buildCustomSimulatedPage(raw);
    setTabs((prev) => [...prev, created]);
    handleSelectTab(created);
  };

  const handleNewBlankTestTab = () => {
    const sampleUrl = `https://github.com/context-lab/rfc-${tabs.length + 1}`;
    const created = buildCustomSimulatedPage(sampleUrl);
    setTabs((prev) => [...prev, created]);
    handleSelectTab(created);
  };

  const handleCloseCustomTab = (e: React.MouseEvent, tabId: string) => {
    e.stopPropagation();
    const nextTabs = tabs.filter((t) => t.id !== tabId);
    setTabs(nextTabs);
    if (activeTabId === tabId && nextTabs[0]) {
      handleSelectTab(nextTabs[0]);
    }
  };

  const handleReloadSimulation = () => {
    lastAutoTriggeredKeyRef.current = '';
    emitTactileToast('已刷新当前模拟网页视口', 'info');
  };

  const tabIndex = tabs.findIndex((t) => t.id === activePage.id);
  const currentNormUrl = normalizeUrlForDedup(activePage.url);
  const isCurrentPageInGsc = store.items.some(
    (item) =>
      (item.sourceUrl && normalizeUrlForDedup(item.sourceUrl) === currentNormUrl) ||
      item.title.trim().toLowerCase() === activePage.title.trim().toLowerCase()
  );

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-[var(--gsc-canvas)] text-[var(--gsc-ink-primary)]">
      {/* 严格遵守 3-Zone Top Bar Contract：品牌 — 导航链接 — 主动作 */}
      <header className="cf-glass-bar flex h-12 shrink-0 items-center justify-between gap-8 border-b border-[var(--gsc-border)] px-6">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex items-center text-[var(--gsc-ink-primary)] whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="GSC 首页"
        >
          <GSCLogo height={20} />
        </button>

        <nav
          aria-label="主应用快捷切换"
          className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[var(--gsc-ink-secondary)]"
        >
          <button
            type="button"
            onClick={() => navigate('/overview')}
            className="hover:text-[var(--gsc-ink-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            工作台概览
          </button>
          <button
            type="button"
            onClick={() => navigate('/raw')}
            className="hover:text-[var(--gsc-ink-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            原始材料
          </button>
          <button
            type="button"
            onClick={() => navigate('/knowledge')}
            className="hover:text-[var(--gsc-ink-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            知识台
          </button>
          <button
            type="button"
            onClick={() => navigate('/clusters')}
            className="hover:text-[var(--gsc-ink-primary)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cluster
          </button>
        </nav>

        <div className="shrink-0">
          <ActionButton
            variant="outline"
            size="sm"
            onClick={() => navigate('/overview')}
          >
            返回 GSC 工作台
          </ActionButton>
        </div>
      </header>

      {/* 原型主舞台：左侧真实比例模拟浏览器 + 右侧 380px Chrome Side Panel */}
      <div className="flex flex-1 min-h-0 flex-col lg:flex-row overflow-hidden">
        {/* 左侧：Chrome 浏览器模拟器 */}
        <div className="flex flex-1 min-w-0 flex-col bg-[var(--gsc-canvas)] overflow-hidden">
          {/* Chrome 标签栏 */}
          <div className="flex items-center gap-1 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-3 pt-2 overflow-x-auto">
            {tabs.map((tab) => {
              const active = tab.id === activePage.id;
              const isPreset = SIMULATED_WEB_PAGES.some((p) => p.id === tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab)}
                  className={`group flex h-8 max-w-[210px] items-center gap-2 rounded-t-[6px] border-t border-x px-3 text-[12px] transition-colors cursor-pointer shrink-0 ${
                    active
                      ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] font-medium text-[var(--gsc-ink-primary)]'
                      : 'bg-transparent border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/55'
                  }`}
                >
                  <span className="truncate">{tab.tabLabel}</span>
                  {!isPreset && (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => handleCloseCustomTab(e, tab.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          handleCloseCustomTab(
                            e as unknown as React.MouseEvent,
                            tab.id
                          );
                        }
                      }}
                      className="rounded-[3px] p-0.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)]"
                      aria-label={`关闭标签 ${tab.tabLabel}`}
                    >
                      <X className="h-3 w-3" />
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={handleNewBlankTestTab}
              title="新建 GitHub RFC 测试标签页"
              aria-label="新建测试标签页"
              className="mb-1 ml-1 inline-flex h-6 w-6 items-center justify-center rounded-[5px] text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] cursor-pointer shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Chrome 地址栏与拓展固定图标 */}
          <div className="flex items-center gap-2 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 py-2">
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={tabIndex <= 0}
                onClick={() => tabIndex > 0 && handleSelectTab(tabs[tabIndex - 1])}
                aria-label="上一个示例网页"
                className="rounded-[5px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] disabled:opacity-30 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={tabIndex >= tabs.length - 1}
                onClick={() =>
                  tabIndex < tabs.length - 1 && handleSelectTab(tabs[tabIndex + 1])
                }
                aria-label="下一个示例网页"
                className="rounded-[5px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] disabled:opacity-30 cursor-pointer"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleReloadSimulation}
                aria-label="刷新网页"
                className="rounded-[5px] p-1.5 text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] cursor-pointer"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
            </div>

            <form onSubmit={handleNavigateCustomUrl} className="flex flex-1 min-w-0">
              <div className="cf-input-well flex h-8 w-full items-center gap-2 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-3">
                <Lock className="h-3 w-3 shrink-0 text-[var(--gsc-ink-muted)]" />
                <input
                  type="text"
                  value={addressInput}
                  onChange={(e) => setAddressInput(e.target.value)}
                  aria-label="模拟浏览器地址栏"
                  className="w-full min-w-0 bg-transparent font-mono-tabular text-[12px] text-[var(--gsc-ink-primary)] focus:outline-none"
                />
              </div>
            </form>

            {/* Chrome 工具栏上的固定 GSC 拓展图标与 Side Panel 开关 */}
            <button
              type="button"
              onClick={() => setPanelOpen((prev) => !prev)}
              aria-pressed={panelOpen}
              title={panelOpen ? '收起 GSC Side Panel' : '打开 GSC Side Panel'}
              className={`cf-keycap relative inline-flex h-8 items-center gap-2 rounded-[6px] border px-2.5 text-[12px] font-medium transition-colors cursor-pointer shrink-0 ${
                panelOpen
                  ? 'border-[var(--cf-orange)]/45 bg-[var(--cf-orange-soft)] text-[var(--gsc-ink-primary)]'
                  : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
              }`}
            >
              <GSCLogo height={20} className="text-[var(--gsc-ink-primary)]" />
              {panelOpen ? (
                <PanelRightClose className="h-3.5 w-3.5 text-[var(--cf-orange)]" />
              ) : (
                <PanelRightOpen className="h-3.5 w-3.5" />
              )}
              {isCurrentPageInGsc && (
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-emerald)]"
                  title="当前页面已存在于 GSC"
                />
              )}
            </button>
          </div>

          {/* 模拟可交互网页阅读区 */}
          <div className="flex-1 overflow-y-auto px-6 py-8 md:px-12 lg:px-16">
            <article
              ref={articleRef}
              onMouseUp={handleArticleMouseUp}
              className="mx-auto max-w-[700px] space-y-6 select-text"
            >
              <div className="space-y-3 border-b border-[var(--gsc-border)] pb-5">
                <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                  <span className="font-medium text-[var(--gsc-ink-secondary)]">
                    {activePage.categoryLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{activePage.domain}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{activePage.publishedAt}</span>
                </div>

                <h1 className="text-[24px] md:text-[28px] font-semibold leading-tight tracking-tight text-[var(--gsc-ink-primary)] [text-wrap:balance]">
                  {activePage.title}
                </h1>

                <div className="flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-[var(--gsc-ink-secondary)]">
                  <span>作者：{activePage.author}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedExcerpt(activePage.highlightSample);
                      setCaptureMode('selection');
                      if (!panelOpen) setPanelOpen(true);
                    }}
                    className="text-[12px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
                  >
                    在正文划词，或点此试选一段关键论述 →
                  </button>
                </div>
              </div>

              <div className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-4 py-3 text-[13.5px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                {activePage.summary}
              </div>

              <div className="space-y-4 text-[15px] leading-[1.75] text-[var(--gsc-ink-primary)]">
                {activePage.paragraphs.map((para, idx) => (
                  <p key={idx} className="selection:bg-[var(--cf-orange-soft)]">
                    {para}
                  </p>
                ))}
              </div>
            </article>
          </div>
        </div>

        {/* 右侧：严格 380px 宽度的 Chrome Side Panel 单列极简面板 */}
        {panelOpen && (
          <div className="h-[460px] lg:h-full w-full lg:w-[380px] shrink-0 overflow-hidden border-t lg:border-t-0 border-[var(--gsc-border)]">
            <ChromeSidePanel
              page={activePage}
              selectedExcerpt={selectedExcerpt}
              onClearExcerpt={() => setSelectedExcerpt('')}
              onRequestSampleExcerpt={() => {
                setSelectedExcerpt(activePage.highlightSample);
                setCaptureMode('selection');
              }}
              captureMode={captureMode}
              onChangeCaptureMode={setCaptureMode}
              autoCheckPhase={autoCheckPhase}
            />
          </div>
        )}
      </div>

      <TactileToastHost />
    </div>
  );
};
