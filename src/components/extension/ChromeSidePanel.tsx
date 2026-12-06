import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Ban,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  Highlighter,
  Keyboard,
  Link2,
  Pause,
  Play,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Undo2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  matchWildcardRule,
  normalizeUrlForDedup,
  type SimulatedWebPage,
} from '../../data/extensionPages';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type {
  ExtensionCaptureMode,
  ExtensionCaptureRecord,
  Item,
} from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';
import { GSCLogo } from '../brand/BrandAssets';
import { ActionButton, emitTactileToast, SegmentedControl } from '../ui/Primitives';
import { SiteFavicon } from './SiteFavicons';

export interface SavedCaptureFeedback {
  recordId: string;
  itemId?: string;
  url: string;
  label: string;
  timestamp: number;
}

interface ChromeSidePanelProps {
  page: SimulatedWebPage;
  selectedExcerpt: string;
  onClearExcerpt: () => void;
  onRequestSampleExcerpt: () => void;
  captureMode: ExtensionCaptureMode;
  onChangeCaptureMode: (mode: ExtensionCaptureMode) => void;
  autoCheckPhase: 'idle' | 'scanning';
  contextPickerOpen: boolean;
  onToggleContextPicker: (next?: boolean) => void;
  settingsOpen: boolean;
  onToggleSettings: (next?: boolean) => void;
  shortcutsOpen: boolean;
  onToggleShortcuts: (next?: boolean) => void;
  noteInputRef: React.RefObject<HTMLInputElement | null>;
  contextSearchInputRef: React.RefObject<HTMLInputElement | null>;
  captureSignalCount: number;
  lastSavedFeedback: SavedCaptureFeedback | null;
  onClearSavedFeedback: () => void;
  onRegisterCaptureHandler: (fn: (force?: boolean) => void) => void;
  onNotifyCaptureSuccess: (feedback: SavedCaptureFeedback) => void;
}

export const ChromeSidePanel: React.FC<ChromeSidePanelProps> = ({
  page,
  selectedExcerpt,
  onClearExcerpt,
  onRequestSampleExcerpt,
  captureMode,
  onChangeCaptureMode,
  autoCheckPhase,
  contextPickerOpen,
  onToggleContextPicker,
  settingsOpen,
  onToggleSettings,
  shortcutsOpen,
  onToggleShortcuts,
  noteInputRef,
  contextSearchInputRef,
  captureSignalCount,
  lastSavedFeedback,
  onClearSavedFeedback,
  onRegisterCaptureHandler,
  onNotifyCaptureSuccess,
}) => {
  const store = useGscStore();
  const ext = store.extensionGateway;

  const [noteInput, setNoteInput] = useState('');
  const [selectedContextIds, setSelectedContextIds] = useState<string[]>(() =>
    ext.rememberLastContext ? ext.lastContextIds : []
  );
  const [uncategorized, setUncategorized] = useState<boolean>(() =>
    ext.rememberLastContext ? ext.lastUncategorized : false
  );
  const [contextQuery, setContextQuery] = useState('');
  const [peekExpanded, setPeekExpanded] = useState(false);
  const [sweepKey, setSweepKey] = useState(0);
  const prevSignalRef = useRef(captureSignalCount);

  useEffect(() => {
    if (captureSignalCount !== prevSignalRef.current) {
      prevSignalRef.current = captureSignalCount;
      setSweepKey((k) => k + 1);
    }
  }, [captureSignalCount]);

  useEffect(() => {
    if (contextPickerOpen) {
      const timer = window.setTimeout(() => {
        contextSearchInputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(timer);
    } else {
      setContextQuery('');
    }
  }, [contextPickerOpen, contextSearchInputRef]);

  const isPaused = Boolean(
    ext.autoPausedUntilMs && ext.autoPausedUntilMs > Date.now()
  );

  const isExcluded = useMemo(
    () =>
      ext.excludedDomains.some((d) => {
        const clean = d.toLowerCase();
        return (
          page.domain.toLowerCase() === clean ||
          page.domain.toLowerCase().endsWith(`.${clean}`)
        );
      }),
    [ext.excludedDomains, page.domain]
  );

  const matchedRule = useMemo(
    () =>
      ext.autoRules.find(
        (r) => r.enabled && matchWildcardRule(page.domain, page.url, r.pattern)
      ),
    [ext.autoRules, page.domain, page.url]
  );

  const normalizedPageUrl = normalizeUrlForDedup(page.url);
  const existingItem: Item | undefined = useMemo(
    () =>
      store.items.find(
        (item) =>
          (item.sourceUrl &&
            normalizeUrlForDedup(item.sourceUrl) === normalizedPageUrl) ||
          item.title.trim().toLowerCase() === page.title.trim().toLowerCase()
      ),
    [store.items, normalizedPageUrl, page.title]
  );

  const queuedRecord = useMemo(
    () =>
      ext.recentCaptures.find(
        (r) =>
          r.status === 'queued_offline' &&
          normalizeUrlForDedup(r.url) === normalizedPageUrl
      ),
    [ext.recentCaptures, normalizedPageUrl]
  );

  const selectedClusters = useMemo(
    () =>
      uncategorized
        ? []
        : store.clusters.filter((c) => selectedContextIds.includes(c.id)),
    [store.clusters, selectedContextIds, uncategorized]
  );

  const filteredClusters = useMemo(() => {
    const q = contextQuery.trim().toLowerCase();
    if (!q) return store.clusters;
    return store.clusters.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.definition.toLowerCase().includes(q)
    );
  }, [store.clusters, contextQuery]);

  const activePeekCluster = selectedClusters[0];
  const activePeekAnswers = useMemo(() => {
    if (!activePeekCluster) return [];
    return activePeekCluster.questions
      .filter((q) => q.answerSummary && q.answerSummary.trim().length > 0)
      .slice(0, 2);
  }, [activePeekCluster]);

  const handleToggleConnection = () => {
    if (ext.connectionStatus === 'connected') {
      gscActions.setExtensionConnection('offline');
      emitTactileToast('已切换离线队列：新捕获将在重连后自动同步', 'info');
    } else {
      const { flushedCount } = gscActions.setExtensionConnection('connected');
      emitTactileToast(
        flushedCount > 0
          ? `已重连 GSC，自动同步 ${flushedCount} 条离线队列捕获`
          : '已恢复连接 GSC 本地工作台',
        'success'
      );
    }
  };

  const handleToggleContext = (clusterId: string) => {
    setUncategorized(false);
    setSelectedContextIds((prev) => {
      const next = prev.includes(clusterId)
        ? prev.filter((id) => id !== clusterId)
        : [...prev, clusterId];
      const nextUncat = next.length === 0;
      if (ext.rememberLastContext) {
        gscActions.setExtensionLastContexts(next, nextUncat);
      }
      if (nextUncat) setUncategorized(true);
      return next;
    });
  };

  const handleSelectUncategorized = () => {
    setUncategorized(true);
    setSelectedContextIds([]);
    if (ext.rememberLastContext) {
      gscActions.setExtensionLastContexts([], true);
    }
  };

  const handleCapture = (forceSaveDuplicate = false) => {
    if (captureMode === 'selection' && !selectedExcerpt.trim()) {
      emitTactileToast('请先在左侧网页正文划选需要捕获的文本片段', 'info');
      return;
    }

    const res = gscActions.captureFromExtension({
      title: page.title,
      url: page.url,
      domain: page.domain,
      mode: captureMode,
      content: page.paragraphs.join('\n\n'),
      excerpt: captureMode === 'selection' ? selectedExcerpt.trim() : undefined,
      note: noteInput.trim() || undefined,
      contextIds: uncategorized ? [] : selectedContextIds,
      uncategorized,
      isAuto: false,
      forceSaveDuplicate,
    });

    if (res.status === 'dedup_skipped') {
      emitTactileToast('检测到主库已有同源内容，已去重跳过', 'info');
      return;
    }

    setSweepKey((k) => k + 1);
    setNoteInput('');
    if (captureMode === 'selection') {
      onClearExcerpt();
    }

    if (res.status === 'queued_offline') {
      onNotifyCaptureSuccess({
        recordId: res.record.id,
        url: page.url,
        label: '已存入离线待同步队列',
        timestamp: Date.now(),
      });
      return;
    }

    const modeName =
      captureMode === 'selection'
        ? '选区摘录'
        : captureMode === 'link'
        ? '网页链接'
        : '整页快照';

    onNotifyCaptureSuccess({
      recordId: res.record.id,
      itemId: res.item?.id,
      url: page.url,
      label: `${modeName}已存入 GSC 草稿`,
      timestamp: Date.now(),
    });
  };

  // 注册给全局 ⌘+Enter 快捷键调用
  useEffect(() => {
    onRegisterCaptureHandler(handleCapture);
  });

  const resolveRecordDisplay = (rec: ExtensionCaptureRecord) => {
    const linkedItem = rec.itemId
      ? store.items.find((i) => i.id === rec.itemId)
      : undefined;

    let statusLabel = '已入库';
    let statusTone = 'text-[var(--gsc-ink-muted)]';

    if (rec.status === 'dedup_skipped') {
      statusLabel = '已去重跳过';
      statusTone = 'text-[var(--gsc-amber)]';
    } else if (rec.status === 'queued_offline') {
      statusLabel = '待同步队列';
      statusTone = 'text-[var(--gsc-amber)]';
    } else if (linkedItem) {
      if (linkedItem.isDraft) {
        statusLabel = '草稿待整理';
        statusTone = 'text-[var(--gsc-tau)]';
      } else {
        statusLabel = '已转正入库';
        statusTone = 'text-[var(--gsc-emerald)]';
      }
    }

    const contextNames =
      rec.contextIds.length > 0
        ? rec.contextIds
            .map((cid) => store.clusters.find((c) => c.id === cid)?.name)
            .filter(Boolean)
            .join('、')
        : '暂不归类';

    const modePrefix = rec.isAuto
      ? '自动'
      : rec.mode === 'selection'
      ? '选区'
      : rec.mode === 'link'
      ? '链接'
      : '整页';

    return { linkedItem, statusLabel, statusTone, contextNames, modePrefix };
  };

  const captureCtaLabel =
    captureMode === 'selection'
      ? '捕获选中文本'
      : captureMode === 'link'
      ? '保存网页链接'
      : '捕获整页到 GSC';

  const showInlineSaved =
    lastSavedFeedback &&
    normalizeUrlForDedup(lastSavedFeedback.url) === normalizedPageUrl;

  return (
    <aside
      aria-label="GSC 浏览器拓展 Side Panel"
      className="gsc-liquid-glass relative flex h-full w-full flex-col border-l border-[var(--gsc-border)] text-[var(--gsc-ink-primary)] select-none overflow-hidden"
    >
      {/* 捕获瞬时顶部光学微光扫掠 */}
      {sweepKey > 0 && (
        <div
          key={sweepKey}
          aria-hidden="true"
          className="gsc-capture-sweep pointer-events-none absolute top-0 left-0 right-0 h-[2px] z-30 bg-gradient-to-r from-transparent via-[var(--cf-orange)] to-transparent"
        />
      )}

      {/* 1. Header：GSC 标识、账户绑定状态、连接状态、快捷键与独立设置页入口 */}
      <header className="group/header flex shrink-0 items-center justify-between gap-2 border-b border-[var(--gsc-border-subtle)] px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <GSCLogo height={20} className="text-[var(--gsc-ink-primary)] shrink-0" />
          <span className="text-[12px] font-medium text-[var(--gsc-ink-muted)] truncate opacity-0 group-hover/header:opacity-100 group-focus-within/header:opacity-100 transition-opacity duration-200">
            Context Gateway
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* 已绑定账户徽标 / 未绑定提示（点击直达独立设置页） */}
          <button
            type="button"
            onClick={() => onToggleSettings(true)}
            title={
              ext.boundAccount.isBound
                ? `已绑定账户：${ext.boundAccount.accountName} (${ext.boundAccount.email}) · 点击管理`
                : '尚未绑定 GSC 账户 · 点击前往绑定'
            }
            className={`inline-flex items-center gap-1.5 rounded-[6px] px-1.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer ${
              ext.boundAccount.isBound
                ? 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/60'
                : 'text-[var(--gsc-amber)] hover:bg-[var(--gsc-amber-soft)]'
            }`}
          >
            {ext.boundAccount.isBound ? (
              <>
                <span
                  className="flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold text-white shrink-0"
                  style={{
                    backgroundColor:
                      store.users.find((u) => u.id === store.loggedInUserId)?.color ??
                      '#0051c3',
                  }}
                >
                  {ext.boundAccount.accountName.slice(0, 1).toUpperCase()}
                </span>
                <span className="max-w-0 overflow-hidden opacity-0 group-hover/header:max-w-[64px] group-hover/header:opacity-100 group-focus-within/header:max-w-[64px] group-focus-within/header:opacity-100 transition-all duration-200 truncate">
                  {ext.boundAccount.accountName}
                </span>
              </>
            ) : (
              <span>未绑定</span>
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleConnection}
            title={
              ext.connectionStatus === 'connected'
                ? '已连接本地 GSC 工作台（点击模拟离线）'
                : '当前处于离线队列模式（点击重连并同步）'
            }
            className="inline-flex items-center gap-1.5 rounded-[6px] px-1.5 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/60 transition-colors cursor-pointer whitespace-nowrap"
          >
            {ext.connectionStatus === 'connected' ? (
              <>
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-emerald)]"
                  aria-hidden="true"
                />
                <Wifi className="h-3 w-3 text-[var(--gsc-emerald)]" strokeWidth={1.8} />
                <span className="max-w-0 overflow-hidden opacity-0 group-hover/header:max-w-[52px] group-hover/header:opacity-100 group-focus-within/header:max-w-[52px] group-focus-within/header:opacity-100 transition-all duration-200">
                  已连接
                </span>
              </>
            ) : (
              <>
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-amber)]"
                  aria-hidden="true"
                />
                <WifiOff className="h-3 w-3 text-[var(--gsc-amber)]" strokeWidth={1.8} />
                <span className="text-[var(--gsc-amber)]">离线</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onToggleShortcuts()}
            aria-expanded={shortcutsOpen}
            aria-label="快捷键参考"
            title="快捷键工作流参考"
            className={`cf-keycap rounded-[6px] p-1.5 transition-colors cursor-pointer ${
              shortcutsOpen
                ? 'bg-[var(--cf-orange-soft)] text-[var(--cf-orange)]'
                : 'text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)]/60 hover:text-[var(--gsc-ink-primary)]'
            }`}
          >
            <Keyboard className="h-3.5 w-3.5" strokeWidth={1.7} />
          </button>

          <button
            type="button"
            onClick={() => onToggleSettings()}
            aria-pressed={settingsOpen}
            aria-label="打开拓展设置页面"
            title="打开拓展设置与账户绑定页面"
            className={`cf-keycap rounded-[6px] p-1.5 transition-colors cursor-pointer ${
              settingsOpen
                ? 'bg-[var(--cf-orange-soft)] text-[var(--cf-orange)]'
                : 'text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)]/60 hover:text-[var(--gsc-ink-primary)]'
            }`}
          >
            <Settings className="h-3.5 w-3.5" strokeWidth={1.7} />
          </button>
        </div>
      </header>

      {/* 可折叠快捷键参考面板 */}
      <div
        className="gsc-collapse-wrap shrink-0"
        data-collapsed={!shortcutsOpen ? 'true' : 'false'}
      >
        <div className="gsc-collapse-inner border-b border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface-muted)]/45 px-4 py-2.5 text-[11.5px]">
          <div className="flex items-center justify-between pb-1.5">
            <span className="font-semibold text-[var(--gsc-ink-primary)]">
              Side Panel 键盘工作流
            </span>
            <button
              type="button"
              onClick={() => onToggleShortcuts(false)}
              className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              aria-label="关闭快捷键提示"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[var(--gsc-ink-secondary)]">
            <div className="flex items-center justify-between">
              <span>切换捕获模式</span>
              <span className="flex items-center gap-0.5">
                <kbd className="gsc-kbd">1</kbd>
                <kbd className="gsc-kbd">2</kbd>
                <kbd className="gsc-kbd">3</kbd>
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>执行捕获</span>
              <kbd className="gsc-kbd">⌘ ⏎</kbd>
            </div>
            <div className="flex items-center justify-between">
              <span>搜索 Context</span>
              <kbd className="gsc-kbd">⌘ K</kbd>
            </div>
            <div className="flex items-center justify-between">
              <span>收起/展开面板</span>
              <kbd className="gsc-kbd">⌘ .</kbd>
            </div>
          </div>
        </div>
      </div>

      {/* 单列色块堆栈：Current Page → Capture → Context Selector → Auto Mode → Recent Captures */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {/* 2. Current Page（冷静珠光板岩色块）：去掉图标套盒，Hover 清晰显现时长与状态 */}
        <section aria-label="当前网页" className="group/page gsc-color-block gsc-block-page p-3.5">
          <div className="flex items-start gap-3">
            <div className="relative mt-0.5 shrink-0">
              <SiteFavicon domain={page.domain} size={26} />
              {(existingItem || queuedRecord) && (
                <span
                  aria-hidden="true"
                  className={`absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full ring-2 ring-white dark:ring-[#1c222e] ${
                    existingItem ? 'bg-[var(--gsc-emerald)]' : 'bg-[var(--gsc-amber)]'
                  }`}
                />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <h2 className="text-[13px] font-semibold leading-snug text-[var(--gsc-ink-primary)] line-clamp-2">
                {page.title}
              </h2>
              <div className="flex items-center gap-1.5 text-[11.5px] font-mono-tabular">
                <span className="truncate text-[var(--gsc-ink-secondary)]">{page.domain}</span>
                <span className="inline-flex items-center gap-1.5 text-[var(--gsc-ink-secondary)] opacity-0 group-hover/page:opacity-100 group-focus-within/page:opacity-100 transition-opacity duration-200 shrink-0">
                  <span aria-hidden="true">·</span>
                  <span>{page.readingMinutes} min</span>
                </span>
              </div>
            </div>
          </div>

          {/* 瞬时内联撤回反馈 / Hover 展开当前捕获态 */}
          {showInlineSaved && lastSavedFeedback ? (
            <div className="gsc-row-drop-in mt-2.5 flex items-center justify-between gap-2 rounded-[8px] bg-[var(--gsc-emerald-soft)] px-2.5 py-1.5 text-[11.5px]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--gsc-emerald)] min-w-0">
                <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
                <span className="truncate">{lastSavedFeedback.label}</span>
              </span>
              <div className="flex items-center gap-2.5 shrink-0">
                {lastSavedFeedback.itemId && (
                  <button
                    type="button"
                    onClick={() => navigate(`/raw/${lastSavedFeedback.itemId}`)}
                    className="font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
                  >
                    查看 ↗
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    gscActions.undoExtensionCapture(lastSavedFeedback.recordId);
                    onClearSavedFeedback();
                    emitTactileToast('已撤回本次浏览器捕获', 'info');
                  }}
                  className="inline-flex items-center gap-0.5 font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                >
                  <Undo2 className="h-3 w-3" />
                  <span>撤回</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-rows-[0fr] opacity-0 group-hover/page:grid-rows-[1fr] group-hover/page:opacity-100 group-focus-within/page:grid-rows-[1fr] group-focus-within/page:opacity-100 transition-[grid-template-rows,opacity] duration-200 ease-out">
              <div className="overflow-hidden">
                <div className="flex items-center justify-between gap-2 pt-2 text-[11.5px]">
                  {isExcluded ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--gsc-ink-muted)]">
                      <Ban className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                      <span>已排除此站点（Auto Mode 静默跳过）</span>
                    </span>
                  ) : existingItem ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--gsc-emerald)] min-w-0">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                      <span className="truncate">
                        {existingItem.isDraft
                          ? '已捕获 · 草稿待整理'
                          : '主库已存在（已去重）'}
                      </span>
                    </span>
                  ) : queuedRecord ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-[var(--gsc-amber)]">
                      <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
                      <span>已暂存离线同步队列</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[var(--gsc-ink-muted)]">
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-border-strong)]"
                        aria-hidden="true"
                      />
                      <span>未捕获 · 待采集</span>
                    </span>
                  )}

                  {existingItem && (
                    <button
                      type="button"
                      onClick={() => navigate(`/raw/${existingItem.id}`)}
                      className="inline-flex items-center gap-0.5 text-[11.5px] font-medium text-[var(--cf-blue)] hover:underline shrink-0 cursor-pointer"
                    >
                      <span>查看</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 3. Capture（暖琥珀橙主采集色块）：默认呈现模式切换、备忘输入与主按钮；Hover 展示标签、摘要预览与快捷键 */}
        <section aria-label="捕获操作" className="group/capture gsc-color-block gsc-block-capture p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 opacity-0 group-hover/capture:opacity-100 group-focus-within/capture:opacity-100 transition-opacity duration-200">
              <span className="text-[11.5px] font-medium text-[#b45309] dark:text-[#fdba74]">
                Capture
              </span>
              <span className="gsc-kbd hidden sm:inline-block" title="数字键 1 / 2 / 3 快速切换模式">
                1·2·3
              </span>
            </div>

            <SegmentedControl<ExtensionCaptureMode>
              size="xs"
              tone="orange"
              ariaLabel="选择捕获模式"
              value={captureMode}
              onChange={onChangeCaptureMode}
              options={[
                {
                  id: 'page',
                  label: 'Page',
                  icon: <FileText className="h-3 w-3" strokeWidth={1.8} />,
                },
                {
                  id: 'selection',
                  label: 'Selection',
                  icon: <Highlighter className="h-3 w-3" strokeWidth={1.8} />,
                },
                {
                  id: 'link',
                  label: 'Link',
                  icon: <Link2 className="h-3 w-3" strokeWidth={1.8} />,
                },
              ]}
            />
          </div>

          {captureMode === 'selection' && selectedExcerpt.trim() ? (
            <div className="gsc-inner-well rounded-[9px] px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[var(--gsc-ink-muted)]">
                <span className="font-mono-tabular">
                  已划选 {selectedExcerpt.trim().length} 字
                </span>
                <button
                  type="button"
                  onClick={onClearExcerpt}
                  className="hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                >
                  清除
                </button>
              </div>
              <p className="text-[12px] leading-relaxed text-[var(--gsc-ink-primary)] line-clamp-3">
                “{selectedExcerpt.trim()}”
              </p>
            </div>
          ) : (
            <div className="grid grid-rows-[0fr] opacity-0 group-hover/capture:grid-rows-[1fr] group-hover/capture:opacity-100 group-focus-within/capture:grid-rows-[1fr] group-focus-within/capture:opacity-100 transition-[grid-template-rows,opacity] duration-200 ease-out">
              <div className="overflow-hidden">
                <div className="pb-0.5">
                  {captureMode === 'selection' && (
                    <div className="gsc-inner-well rounded-[9px] px-3 py-2 flex items-center justify-between gap-2 text-[11.5px] text-[var(--gsc-ink-secondary)]">
                      <span>在左侧网页正文划词，或直接点击</span>
                      <button
                        type="button"
                        onClick={onRequestSampleExcerpt}
                        className="font-medium text-[var(--cf-blue)] hover:underline shrink-0 cursor-pointer"
                      >
                        试选金句
                      </button>
                    </div>
                  )}

                  {captureMode === 'page' && (
                    <p className="text-[11.5px] leading-relaxed text-[var(--gsc-ink-secondary)] line-clamp-2">
                      {page.summary}
                    </p>
                  )}

                  {captureMode === 'link' && (
                    <div className="truncate font-mono-tabular text-[11.5px] text-[var(--gsc-ink-secondary)]">
                      {page.url}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <input
            ref={noteInputRef}
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                handleCapture(false);
              }
            }}
            placeholder={
              page.noteHint
                ? `附言备忘（如：${page.noteHint}）…`
                : '补充一句上下文备忘（可选）…'
            }
            className="gsc-inner-well h-8 w-full rounded-[9px] px-2.5 text-[12px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none focus:border-[var(--cf-orange)]"
          />

          <div className="flex items-center gap-2">
            <ActionButton
              variant="cf-primary"
              size="md"
              className="flex-1 justify-between px-3.5"
              disabled={captureMode === 'selection' && !selectedExcerpt.trim()}
              onClick={() => handleCapture(false)}
            >
              <span>{captureCtaLabel}</span>
              <span className="rounded-[4px] bg-white/20 px-1.5 py-0.5 font-mono-tabular text-[10px] font-medium text-white/95 opacity-0 group-hover/capture:opacity-100 group-focus-within/capture:opacity-100 transition-opacity duration-200">
                ⌘⏎
              </span>
            </ActionButton>

            {existingItem && captureMode !== 'selection' && (
              <ActionButton
                variant="outline"
                size="md"
                onClick={() => handleCapture(true)}
                title="绕过去重校验，仍保留一份新快照"
              >
                仍保存
              </ActionButton>
            )}
          </div>
        </section>

        {/* 4. Context Selector（知性群青蓝块）：默认极简单行展示已选 Context；Hover 展开标签、快捷键与共识速览入口 */}
        <section aria-label="关联上下文" className="group/context gsc-color-block gsc-block-context p-3.5">
          <div
            className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
              contextPickerOpen
                ? 'grid-rows-[1fr] opacity-100'
                : 'grid-rows-[0fr] opacity-0 group-hover/context:grid-rows-[1fr] group-hover/context:opacity-100 group-focus-within/context:grid-rows-[1fr] group-focus-within/context:opacity-100'
            }`}
          >
            <div className="overflow-hidden">
              <div className="flex items-center justify-between gap-2 pb-1.5">
                <span className="text-[11.5px] font-medium text-[var(--cf-blue)]">
                  Context Selector
                </span>
                {ext.rememberLastContext && (
                  <span className="text-[11px] text-[var(--gsc-ink-secondary)]">
                    已记忆上次归属
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 默认折叠摘要触发器 */}
          <button
            type="button"
            onClick={() => onToggleContextPicker()}
            aria-expanded={contextPickerOpen}
            className="gsc-inner-well cf-keycap flex w-full items-center justify-between gap-2 rounded-[9px] px-2.5 py-2 text-left hover:border-[var(--cf-blue)]/40 cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{
                  backgroundColor:
                    uncategorized || selectedClusters.length === 0
                      ? 'var(--gsc-border-strong)'
                      : 'var(--cf-blue)',
                }}
                aria-hidden="true"
              />
              <span className="truncate text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                {uncategorized || selectedClusters.length === 0
                  ? '暂不归类（进入未归档草稿）'
                  : selectedClusters[0].name}
              </span>
              {selectedClusters.length > 1 && (
                <span className="font-mono-tabular text-[11px] font-medium text-[var(--cf-blue)] shrink-0">
                  +{selectedClusters.length - 1}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <kbd className="gsc-kbd opacity-0 group-hover/context:opacity-100 group-focus-within/context:opacity-100 transition-opacity duration-200">
                ⌘K
              </kbd>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[var(--gsc-ink-muted)] transition-transform duration-200 ${
                  contextPickerOpen ? 'rotate-180' : ''
                }`}
              />
            </div>
          </button>

          {/* 点开后平滑展开的搜索 + 多选抽屉 */}
          <div
            className="gsc-collapse-wrap"
            data-collapsed={!contextPickerOpen ? 'true' : 'false'}
          >
            <div className="gsc-collapse-inner">
              <div className="mt-2 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/95 shadow-[var(--shadow-card)] overflow-hidden">
                <div className="flex items-center gap-2 border-b border-[var(--gsc-border-subtle)] px-2.5 py-1.5">
                  <Search className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] shrink-0" />
                  <input
                    ref={contextSearchInputRef}
                    type="text"
                    value={contextQuery}
                    onChange={(e) => setContextQuery(e.target.value)}
                    placeholder="搜索并多选 Context…"
                    className="w-full min-w-0 bg-transparent text-[12px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none"
                  />
                  {contextQuery && (
                    <button
                      type="button"
                      onClick={() => setContextQuery('')}
                      className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                      aria-label="清空搜索"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <div className="divide-y divide-[var(--gsc-border-subtle)] max-h-[160px] overflow-y-auto">
                  {!contextQuery.trim() && (
                    <button
                      type="button"
                      onClick={handleSelectUncategorized}
                      className={`flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[12px] transition-colors cursor-pointer ${
                        uncategorized
                          ? 'bg-[var(--gsc-surface-muted)]/80 font-medium text-[var(--gsc-ink-primary)]'
                          : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/40'
                      }`}
                    >
                      <span>暂不归类（进入未归档草稿）</span>
                      {uncategorized && (
                        <Check className="h-3.5 w-3.5 text-[var(--cf-blue)] shrink-0" />
                      )}
                    </button>
                  )}

                  {filteredClusters.length === 0 ? (
                    <div className="px-3 py-3 text-center text-[11.5px] text-[var(--gsc-ink-muted)]">
                      未找到匹配的 Context
                    </div>
                  ) : (
                    filteredClusters.map((cluster) => {
                      const selected =
                        !uncategorized && selectedContextIds.includes(cluster.id);
                      return (
                        <button
                          key={cluster.id}
                          type="button"
                          onClick={() => handleToggleContext(cluster.id)}
                          className={`flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-[12px] transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[var(--cf-blue-soft)] font-medium text-[var(--gsc-ink-primary)]'
                              : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/40'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border transition-colors ${
                                selected
                                  ? 'bg-[var(--cf-blue)] border-[var(--cf-blue)] text-white'
                                  : 'border-[var(--gsc-border-strong)] bg-transparent'
                              }`}
                            >
                              {selected && (
                                <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                              )}
                            </span>
                            <span className="truncate">{cluster.name}</span>
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                            {cluster.itemIds.length}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface-muted)]/40 px-2.5 py-1.5 text-[11.5px]">
                  <button
                    type="button"
                    onClick={() =>
                      gscActions.updateExtensionPreferences({
                        rememberLastContext: !ext.rememberLastContext,
                      })
                    }
                    className="inline-flex items-center gap-1.5 text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  >
                    <span
                      className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border transition-colors ${
                        ext.rememberLastContext
                          ? 'bg-[var(--cf-blue)] border-[var(--cf-blue)] text-white'
                          : 'border-[var(--gsc-border-strong)] bg-transparent'
                      }`}
                    >
                      {ext.rememberLastContext && (
                        <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                      )}
                    </span>
                    <span>记住上次 Context</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleContextPicker(false)}
                    className="font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
                  >
                    完成
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* GSC → Web 轻量上下文速览：Hover 或已展开时显露 */}
          {activePeekCluster && (
            <div
              className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                peekExpanded || contextPickerOpen
                  ? 'grid-rows-[1fr] opacity-100'
                  : 'grid-rows-[0fr] opacity-0 group-hover/context:grid-rows-[1fr] group-hover/context:opacity-100 group-focus-within/context:grid-rows-[1fr] group-focus-within/context:opacity-100'
              }`}
            >
              <div className="overflow-hidden">
                <div className="pt-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setPeekExpanded((p) => !p)}
                      className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer min-w-0"
                    >
                      {peekExpanded ? (
                        <ChevronDown className="h-3 w-3 shrink-0" />
                      ) : (
                        <ChevronRight className="h-3 w-3 shrink-0" />
                      )}
                      <span className="truncate">
                        Context 共识速览 · {activePeekCluster.name}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/clusters/${activePeekCluster.id}`)}
                      className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--cf-blue)] hover:underline shrink-0 cursor-pointer"
                    >
                      <span>打开</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>

                  <div
                    className="gsc-collapse-wrap"
                    data-collapsed={!peekExpanded ? 'true' : 'false'}
                  >
                    <div className="gsc-collapse-inner">
                      <div className="gsc-inner-well mt-1.5 space-y-1.5 rounded-[8px] px-2.5 py-2 text-[11.5px]">
                        <p className="text-[var(--gsc-ink-secondary)] leading-relaxed">
                          {activePeekCluster.definition}
                        </p>
                        {activePeekAnswers.length > 0 && (
                          <ul className="space-y-1 text-[var(--gsc-ink-muted)]">
                            {activePeekAnswers.map((q) => (
                              <li key={q.id} className="leading-snug">
                                <span className="text-[var(--gsc-ink-primary)] font-medium">
                                  {q.axis}：
                                </span>
                                <span>{q.answerSummary}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 5. Auto Mode（Tau 玫瑰紫 / 关闭态灰石色块）：默认极简单行开关，Hover 展开规则说明与站点快捷操作 */}
        <section
          aria-label="自动捕获模式"
          className={`group/automode gsc-color-block p-3.5 ${
            ext.autoModeEnabled ? 'gsc-block-auto' : 'gsc-block-auto-off'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)] shrink-0">
                Auto Mode
              </span>
              <span
                className={`truncate text-[11.5px] font-medium ${
                  !ext.autoModeEnabled
                    ? 'text-[var(--gsc-ink-muted)]'
                    : isPaused
                    ? 'text-[var(--gsc-amber)]'
                    : isExcluded
                    ? 'text-[var(--gsc-ink-muted)]'
                    : 'text-[#be366f] dark:text-[#f28db6]'
                }`}
              >
                {!ext.autoModeEnabled
                  ? '已关闭'
                  : isPaused
                  ? '已暂停 30 分钟'
                  : autoCheckPhase === 'scanning'
                  ? '规则校验中…'
                  : isExcluded
                  ? '当前站点已排除'
                  : matchedRule
                  ? '监听中 · 规则命中'
                  : '监听中 · 待命中'}
              </span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={ext.autoModeEnabled}
              aria-label="切换 Auto Mode"
              onClick={() => gscActions.toggleExtensionAutoMode()}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                ext.autoModeEnabled
                  ? 'bg-[var(--gsc-tau)] border-[var(--gsc-tau)]'
                  : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border-strong)]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  ext.autoModeEnabled ? 'translate-x-[18px]' : 'translate-x-[2px]'
                }`}
              />
            </button>
          </div>

          <div className="grid grid-rows-[0fr] opacity-0 group-hover/automode:grid-rows-[1fr] group-hover/automode:opacity-100 group-focus-within/automode:grid-rows-[1fr] group-focus-within/automode:opacity-100 transition-[grid-template-rows,opacity] duration-200 ease-out">
            <div className="overflow-hidden">
              <div className="space-y-2 pt-2">
                <p className="text-[11.5px] leading-relaxed text-[var(--gsc-ink-secondary)]">
                  {isExcluded
                    ? `域名 ${page.domain} 位于排除名单，Auto Mode 绝不会自动采集此页。`
                    : matchedRule
                    ? `命中规则「${matchedRule.label}」(${matchedRule.pattern}) · 重复内容检测已启用。`
                    : `当前域名 ${page.domain} 未命中自动规则 · 重复内容检测已启用。`}
                </p>

                <div className="flex flex-wrap items-center gap-3 text-[11.5px]">
                  {ext.autoModeEnabled && (
                    <button
                      type="button"
                      onClick={() =>
                        gscActions.pauseExtensionAutoMode(isPaused ? null : 30)
                      }
                      className="inline-flex items-center gap-1 font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      {isPaused ? (
                        <>
                          <Play className="h-3 w-3" />
                          <span>立即恢复</span>
                        </>
                      ) : (
                        <>
                          <Pause className="h-3 w-3" />
                          <span>暂停 30 分钟</span>
                        </>
                      )}
                    </button>
                  )}

                  {isExcluded ? (
                    <button
                      type="button"
                      onClick={() => {
                        gscActions.removeExcludedExtensionDomain(page.domain);
                        emitTactileToast(`已将 ${page.domain} 移出排除名单`, 'info');
                      }}
                      className="inline-flex items-center gap-1 font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
                    >
                      <span>允许此网站</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        gscActions.excludeExtensionDomain(page.domain);
                        emitTactileToast(`已排除 ${page.domain}，不再自动捕获`, 'info');
                      }}
                      className="inline-flex items-center gap-1 font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                    >
                      <Ban className="h-3 w-3" />
                      <span>排除此网站</span>
                    </button>
                  )}

                  {!matchedRule && !isExcluded && (
                    <button
                      type="button"
                      onClick={() => {
                        gscActions.addExtensionAutoRule(page.domain, `${page.domain} 自动收录`);
                        emitTactileToast(`已新增自动捕获规则：${page.domain}`, 'success');
                      }}
                      className="inline-flex items-center gap-1 font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      <span>添加站点规则</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Recent Captures（清润鼠尾草绿归档色块）：默认仅展示单行标题，Hover 单条展开归属/时间/状态 */}
        <section aria-label="最近捕获记录" className="group/recent gsc-color-block gsc-block-recent p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-medium text-[var(--gsc-emerald)]">
              Recent Captures
            </span>
            <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] opacity-0 group-hover/recent:opacity-100 group-focus-within/recent:opacity-100 transition-opacity duration-200">
              {ext.recentCaptures.length} 条记录
            </span>
          </div>

          {ext.recentCaptures.length === 0 ? (
            <p className="py-1.5 text-[12px] text-[var(--gsc-ink-muted)]">
              暂无捕获记录，按 ⌘⏎ 即可采集当前网页。
            </p>
          ) : (
            <ul className="divide-y divide-[rgba(5,150,105,0.12)] dark:divide-white/[0.07]">
              {ext.recentCaptures.slice(0, 5).map((rec, idx) => {
                const {
                  linkedItem,
                  statusLabel,
                  statusTone,
                  contextNames,
                  modePrefix,
                } = resolveRecordDisplay(rec);
                const jumpId = linkedItem?.id ?? rec.matchedDuplicateItemId;
                const isJustInserted =
                  idx === 0 &&
                  lastSavedFeedback &&
                  lastSavedFeedback.recordId === rec.id;

                const statusDotColor =
                  rec.status === 'queued_offline'
                    ? 'bg-[var(--gsc-amber)]'
                    : rec.status === 'dedup_skipped'
                    ? 'bg-[var(--gsc-border-strong)]'
                    : linkedItem?.isDraft
                    ? 'bg-[var(--gsc-tau)]'
                    : 'bg-[var(--gsc-emerald)]';

                return (
                  <li
                    key={rec.id}
                    className={`py-2 first:pt-1 last:pb-1 ${
                      isJustInserted ? 'gsc-row-drop-in' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (jumpId) {
                          navigate(`/raw/${jumpId}`);
                        } else {
                          emitTactileToast('该条目仍在离线队列中，重连后即可查看详情', 'info');
                        }
                      }}
                      className="group/row flex w-full items-start justify-between gap-2 rounded-[7px] px-1.5 py-0.5 -mx-1.5 text-left hover:bg-white/60 dark:hover:bg-white/[0.045] transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[12px] text-[var(--gsc-ink-primary)]">
                          <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                            [{modePrefix}]
                          </span>
                          <span className="truncate font-medium group-hover/row:text-[var(--cf-blue)] transition-colors">
                            {rec.title}
                          </span>
                        </div>
                        <div className="grid grid-rows-[0fr] opacity-0 group-hover/row:grid-rows-[1fr] group-hover/row:opacity-100 group-focus-within/row:grid-rows-[1fr] group-focus-within/row:opacity-100 transition-[grid-template-rows,opacity] duration-200 ease-out">
                          <div className="overflow-hidden">
                            <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-[var(--gsc-ink-muted)]">
                              <span className="truncate max-w-[130px]">{contextNames}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular shrink-0">
                                {formatRelativeTime(rec.createdAt)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className={`font-medium shrink-0 ${statusTone}`}>
                                {statusLabel}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="relative mt-1.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full transition-opacity duration-150 group-hover/row:opacity-0 group-focus-within/row:opacity-0 ${statusDotColor}`}
                        />
                        <ArrowUpRight className="absolute inset-0 h-3.5 w-3.5 text-[var(--cf-blue)] opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100 transition-opacity duration-150" />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="grid grid-rows-[0fr] opacity-0 group-hover/recent:grid-rows-[1fr] group-hover/recent:opacity-100 group-focus-within/recent:grid-rows-[1fr] group-focus-within/recent:opacity-100 transition-[grid-template-rows,opacity] duration-200 ease-out">
            <div className="overflow-hidden">
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/raw')}
                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
                >
                  <span>在 GSC 主应用中管理全部材料</span>
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </aside>
  );
};
