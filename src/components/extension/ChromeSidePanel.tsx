import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Ban,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  Globe,
  Highlighter,
  Link2,
  Moon,
  Pause,
  Play,
  Plus,
  Settings,
  ShieldCheck,
  Sun,
  Trash2,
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

interface ChromeSidePanelProps {
  page: SimulatedWebPage;
  selectedExcerpt: string;
  onClearExcerpt: () => void;
  onRequestSampleExcerpt: () => void;
  captureMode: ExtensionCaptureMode;
  onChangeCaptureMode: (mode: ExtensionCaptureMode) => void;
  autoCheckPhase: 'idle' | 'scanning';
}

export const ChromeSidePanel: React.FC<ChromeSidePanelProps> = ({
  page,
  selectedExcerpt,
  onClearExcerpt,
  onRequestSampleExcerpt,
  captureMode,
  onChangeCaptureMode,
  autoCheckPhase,
}) => {
  const store = useGscStore();
  const ext = store.extensionGateway;

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [selectedContextIds, setSelectedContextIds] = useState<string[]>(() =>
    ext.rememberLastContext ? ext.lastContextIds : []
  );
  const [uncategorized, setUncategorized] = useState<boolean>(() =>
    ext.rememberLastContext ? ext.lastUncategorized : false
  );
  const [peekExpanded, setPeekExpanded] = useState(true);
  const [newRulePattern, setNewRulePattern] = useState('');
  const [newRuleLabel, setNewRuleLabel] = useState('');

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

  // 检查当前网页是否已存在于 GSC 主库或已排队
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

  const activePeekCluster = useMemo(() => {
    if (uncategorized || selectedContextIds.length === 0) return undefined;
    return store.clusters.find((c) => c.id === selectedContextIds[0]);
  }, [store.clusters, selectedContextIds, uncategorized]);

  const activePeekAnswers = useMemo(() => {
    if (!activePeekCluster) return [];
    return activePeekCluster.questions
      .filter((q) => q.answerSummary && q.answerSummary.trim().length > 0)
      .slice(0, 2);
  }, [activePeekCluster]);

  const handleToggleConnection = () => {
    if (ext.connectionStatus === 'connected') {
      gscActions.setExtensionConnection('offline');
      emitTactileToast('已切换为离线模式：新捕获将暂存本地队列', 'info');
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
      if (ext.rememberLastContext) {
        gscActions.setExtensionLastContexts(next, next.length === 0);
      }
      if (next.length === 0) setUncategorized(true);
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
      emitTactileToast('检测到主库已有同源内容，已去重跳过（可点击“仍保存新快照”）', 'info');
      return;
    }

    if (res.status === 'queued_offline') {
      emitTactileToast('离线状态：已存入本地队列，恢复连接后自动同步', 'info');
      setNoteInput('');
      return;
    }

    const modeName =
      captureMode === 'selection'
        ? '选区摘录'
        : captureMode === 'link'
        ? '网页链接'
        : '整页快照';
    emitTactileToast(`已将${modeName}写入 GSC 草稿队列`, 'success');
    setNoteInput('');
    if (captureMode === 'selection') {
      onClearExcerpt();
    }
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRulePattern.trim()) return;
    gscActions.addExtensionAutoRule(newRulePattern, newRuleLabel || newRulePattern);
    setNewRulePattern('');
    setNewRuleLabel('');
    emitTactileToast('已添加 Auto Mode 规则', 'success');
  };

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
      ? '捕获选中文本到 GSC'
      : captureMode === 'link'
      ? '保存链接到 GSC'
      : '捕获整页到 GSC';

  return (
    <aside
      aria-label="GSC 浏览器拓展 Side Panel"
      className="flex h-full w-full flex-col bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] border-l border-[var(--gsc-border)] select-none"
    >
      {/* 1. Header：GSC 标识、连接状态、设置入口 */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--gsc-border)] px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <GSCLogo height={20} className="text-[var(--gsc-ink-primary)] shrink-0" />
          <span className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
            Context Gateway
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleToggleConnection}
            title={
              ext.connectionStatus === 'connected'
                ? '已连接本地 GSC 工作台（点击模拟离线）'
                : '当前处于离线队列模式（点击重连并同步）'
            }
            className="inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] transition-colors cursor-pointer whitespace-nowrap"
          >
            {ext.connectionStatus === 'connected' ? (
              <>
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-emerald)]"
                  aria-hidden="true"
                />
                <Wifi className="h-3 w-3 text-[var(--gsc-emerald)]" strokeWidth={1.8} />
                <span>已连接</span>
              </>
            ) : (
              <>
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[var(--gsc-amber)]"
                  aria-hidden="true"
                />
                <WifiOff className="h-3 w-3 text-[var(--gsc-amber)]" strokeWidth={1.8} />
                <span className="text-[var(--gsc-amber)]">离线待同步</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            aria-expanded={settingsOpen}
            aria-label="拓展设置"
            title="拓展设置与规则管理"
            className={`cf-keycap rounded-[6px] p-1.5 transition-colors cursor-pointer ${
              settingsOpen
                ? 'bg-[var(--cf-orange-soft)] text-[var(--cf-orange)]'
                : 'text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)]'
            }`}
          >
            <Settings className="h-3.5 w-3.5" strokeWidth={1.7} />
          </button>
        </div>
      </header>

      {/* 原位滑出设置抽屉（管理规则、排除站点、默认捕获方式与主应用跳转） */}
      {settingsOpen && (
        <div className="shrink-0 border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/65 px-4 py-3 space-y-3 text-[12px]">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[var(--gsc-ink-primary)]">
              Gateway 设置与规则
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => gscActions.toggleTheme()}
                className="inline-flex items-center gap-1 text-[11.5px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                title="切换明暗主题"
              >
                {store.settings.theme === 'light' ? (
                  <>
                    <Moon className="h-3 w-3" />
                    <span>深色</span>
                  </>
                ) : (
                  <>
                    <Sun className="h-3 w-3" />
                    <span>浅色</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="收起设置"
                className="rounded-[4px] p-0.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--gsc-ink-secondary)]">默认捕获模式</span>
            <SegmentedControl
              size="xs"
              ariaLabel="默认捕获模式"
              value={ext.defaultCaptureMode}
              onChange={(next) => {
                gscActions.updateExtensionPreferences({ defaultCaptureMode: next });
                onChangeCaptureMode(next);
              }}
              options={[
                { id: 'page', label: 'Page' },
                { id: 'selection', label: 'Selection' },
                { id: 'link', label: 'Link' },
              ]}
            />
          </div>

          <div className="space-y-1.5 pt-1 border-t border-[var(--gsc-border)]/70">
            <div className="flex items-center justify-between">
              <span className="font-medium text-[var(--gsc-ink-secondary)]">
                Auto Mode 网站规则
              </span>
              <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                {ext.autoRules.filter((r) => r.enabled).length} 条生效
              </span>
            </div>
            <ul className="space-y-1 max-h-28 overflow-y-auto pr-0.5">
              {ext.autoRules.map((rule) => (
                <li
                  key={rule.id}
                  className="flex items-center justify-between gap-2 rounded-[5px] bg-[var(--gsc-surface)] border border-[var(--gsc-border)] px-2 py-1"
                >
                  <button
                    type="button"
                    onClick={() => gscActions.toggleExtensionAutoRule(rule.id)}
                    className="flex items-center gap-1.5 min-w-0 text-left cursor-pointer"
                  >
                    <span
                      className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border ${
                        rule.enabled
                          ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white'
                          : 'border-[var(--gsc-border-strong)] bg-transparent'
                      }`}
                    >
                      {rule.enabled && <Check className="h-2.5 w-2.5" strokeWidth={2.5} />}
                    </span>
                    <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-primary)] truncate">
                      {rule.pattern}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => gscActions.removeExtensionAutoRule(rule.id)}
                    aria-label={`移除规则 ${rule.pattern}`}
                    className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
            <form onSubmit={handleAddRule} className="flex items-center gap-1.5 pt-0.5">
              <input
                type="text"
                value={newRulePattern}
                onChange={(e) => setNewRulePattern(e.target.value)}
                placeholder="新增域名规则，如 *.arxiv.org"
                className="cf-input-well h-7 flex-1 min-w-0 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2 text-[11.5px] font-mono-tabular text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none"
              />
              <button
                type="submit"
                className="cf-keycap cf-keycap-secondary h-7 px-2 rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[11.5px] font-medium text-[var(--gsc-ink-primary)] hover:border-[var(--cf-orange)] cursor-pointer shrink-0"
              >
                添加
              </button>
            </form>
          </div>

          {ext.excludedDomains.length > 0 && (
            <div className="space-y-1 pt-1 border-t border-[var(--gsc-border)]/70">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[var(--gsc-ink-secondary)]">
                  已排除站点（不自动捕获）
                </span>
                <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                  {ext.excludedDomains.length}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-[var(--gsc-ink-secondary)]">
                {ext.excludedDomains.map((dom) => (
                  <span key={dom} className="inline-flex items-center gap-1 font-mono-tabular">
                    <span>{dom}</span>
                    <button
                      type="button"
                      onClick={() => gscActions.removeExcludedExtensionDomain(dom)}
                      aria-label={`取消排除 ${dom}`}
                      className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="pt-1 border-t border-[var(--gsc-border)]/70 flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate('/overview')}
              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
            >
              <span>进入 GSC 主应用工作台</span>
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {/* 单列滚动体：Current Page → Capture → Context Selector → Auto Mode → Recent Captures */}
      <div className="flex-1 overflow-y-auto divide-y divide-[var(--gsc-border)]">
        {/* 2. Current Page：当前网页标题、域名及捕获状态 */}
        <section aria-label="当前网页" className="px-4 py-3.5 space-y-2">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-secondary)]">
              <Globe className="h-3.5 w-3.5" strokeWidth={1.7} />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <h2 className="text-[13px] font-semibold leading-snug text-[var(--gsc-ink-primary)] line-clamp-2">
                {page.title}
              </h2>
              <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--gsc-ink-muted)] font-mono-tabular">
                <span className="truncate">{page.domain}</span>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">{page.readingMinutes} min</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5 text-[11.5px]">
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
        </section>

        {/* 3. Capture：Page / Selection / Link 三种捕获方式 */}
        <section aria-label="捕获操作" className="px-4 py-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-medium text-[var(--gsc-ink-muted)]">
              Capture
            </span>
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

          {captureMode === 'selection' && (
            <div className="rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-2.5 py-2 space-y-1.5">
              {selectedExcerpt.trim() ? (
                <>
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
                </>
              ) : (
                <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                  <span>在左侧网页划选文本即可同步至此</span>
                  <button
                    type="button"
                    onClick={onRequestSampleExcerpt}
                    className="font-medium text-[var(--cf-blue)] hover:underline shrink-0 cursor-pointer"
                  >
                    试选金句
                  </button>
                </div>
              )}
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

          <input
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder={
              page.noteHint
                ? `附言备忘（例如：${page.noteHint}）`
                : '补充一句上下文备忘（可选）…'
            }
            className="cf-input-well h-8 w-full rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2.5 text-[12px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none"
          />

          <div className="flex items-center gap-2">
            <ActionButton
              variant="cf-primary"
              size="md"
              className="flex-1"
              disabled={captureMode === 'selection' && !selectedExcerpt.trim()}
              onClick={() => handleCapture(false)}
            >
              {captureCtaLabel}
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

        {/* 4. Context Selector：选择关联 Context（支持多选、暂不归类、记住上次与轻量速览） */}
        <section aria-label="关联上下文" className="px-4 py-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-medium text-[var(--gsc-ink-muted)]">
              Context Selector
            </span>
            <button
              type="button"
              onClick={() =>
                gscActions.updateExtensionPreferences({
                  rememberLastContext: !ext.rememberLastContext,
                })
              }
              className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            >
              <span
                className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border transition-colors ${
                  ext.rememberLastContext
                    ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white'
                    : 'border-[var(--gsc-border-strong)] bg-transparent'
                }`}
              >
                {ext.rememberLastContext && (
                  <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                )}
              </span>
              <span>记住上次 Context</span>
            </button>
          </div>

          <div className="divide-y divide-[var(--gsc-border)]/70 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] max-h-[164px] overflow-y-auto">
            <button
              type="button"
              onClick={handleSelectUncategorized}
              className={`flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[12px] transition-colors cursor-pointer ${
                uncategorized
                  ? 'bg-[var(--gsc-surface-muted)] font-medium text-[var(--gsc-ink-primary)]'
                  : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/50'
              }`}
            >
              <span>暂不归类（进入未归档草稿）</span>
              {uncategorized && (
                <Check className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0" />
              )}
            </button>

            {store.clusters.map((cluster) => {
              const selected = !uncategorized && selectedContextIds.includes(cluster.id);
              return (
                <button
                  key={cluster.id}
                  type="button"
                  onClick={() => handleToggleContext(cluster.id)}
                  className={`flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-[12px] transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--cf-orange-soft)]/60 font-medium text-[var(--gsc-ink-primary)]'
                      : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/50'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border transition-colors ${
                        selected
                          ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white'
                          : 'border-[var(--gsc-border-strong)] bg-transparent'
                      }`}
                    >
                      {selected && <Check className="h-2.5 w-2.5" strokeWidth={2.5} />}
                    </span>
                    <span className="truncate">{cluster.name}</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                    {cluster.itemIds.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* GSC → Web 轻量上下文速览（严格克制：仅展示 1 句定义 + 最多 2 条已确认共识 + 跳转） */}
          {activePeekCluster && (
            <div className="pt-1">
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
                    已有 Context 速览 · {activePeekCluster.name}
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

              {peekExpanded && (
                <div className="mt-1.5 space-y-1.5 rounded-[6px] bg-[var(--gsc-surface-muted)]/55 px-2.5 py-2 text-[11.5px]">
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
              )}
            </div>
          )}
        </section>

        {/* 5. Auto Mode：自动捕获开关及运行状态 */}
        <section aria-label="自动捕获模式" className="px-4 py-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)]">
                Auto Mode
              </span>
              <span
                className={`text-[11.5px] font-medium ${
                  !ext.autoModeEnabled
                    ? 'text-[var(--gsc-ink-muted)]'
                    : isPaused
                    ? 'text-[var(--gsc-amber)]'
                    : isExcluded
                    ? 'text-[var(--gsc-ink-muted)]'
                    : 'text-[var(--gsc-tau)]'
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
                  ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)]'
                  : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border-strong)]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${
                  ext.autoModeEnabled ? 'translate-x-[18px]' : 'translate-x-[2px]'
                }`}
              />
            </button>
          </div>

          <p className="text-[11.5px] leading-relaxed text-[var(--gsc-ink-secondary)]">
            {isExcluded
              ? `域名 ${page.domain} 位于排除名单，Auto Mode 绝不会自动读取或采集此页。`
              : matchedRule
              ? `命中规则「${matchedRule.label}」(${matchedRule.pattern}) · 重复内容检测已启用。`
              : `当前域名 ${page.domain} 未命中自动规则；支持重复内容检测避免重复入库。`}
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
        </section>

        {/* 6. Recent Captures：最近捕获的信息、处理状态及跳转入口 */}
        <section aria-label="最近捕获记录" className="px-4 py-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-medium text-[var(--gsc-ink-muted)]">
              Recent Captures
            </span>
            <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
              {ext.recentCaptures.length} 条记录
            </span>
          </div>

          {ext.recentCaptures.length === 0 ? (
            <p className="py-2 text-[12px] text-[var(--gsc-ink-muted)]">
              暂无浏览器捕获记录，点击上方按钮即可采集当前网页。
            </p>
          ) : (
            <ul className="divide-y divide-[var(--gsc-border)]/70">
              {ext.recentCaptures.slice(0, 5).map((rec) => {
                const {
                  linkedItem,
                  statusLabel,
                  statusTone,
                  contextNames,
                  modePrefix,
                } = resolveRecordDisplay(rec);
                const jumpId = linkedItem?.id ?? rec.matchedDuplicateItemId;

                return (
                  <li key={rec.id} className="py-2 first:pt-1 last:pb-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (jumpId) {
                          navigate(`/raw/${jumpId}`);
                        } else {
                          emitTactileToast('该条目仍在离线队列中，重连后即可查看详情', 'info');
                        }
                      }}
                      className="group flex w-full items-start justify-between gap-2 text-left cursor-pointer"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-[12px] text-[var(--gsc-ink-primary)]">
                          <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                            [{modePrefix}]
                          </span>
                          <span className="truncate font-medium group-hover:text-[var(--cf-blue)] transition-colors">
                            {rec.title}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--gsc-ink-muted)]">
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
                      <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--gsc-ink-muted)] group-hover:text-[var(--cf-blue)] transition-colors" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="pt-1.5">
            <button
              type="button"
              onClick={() => navigate('/raw')}
              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
            >
              <span>在 GSC 主应用中管理全部材料</span>
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
        </section>
      </div>
    </aside>
  );
};
