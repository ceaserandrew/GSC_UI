import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  FileUp,
  FolderSync,
  Globe,
  PanelRight,
  Plus,
  RefreshCw,
  RotateCcw,
  Server,
  Terminal,
  X,
} from 'lucide-react';
import syncArtwork from '../assets/images/sync_topology_hero_1796205014535.jpg';
import { CfCornerTicks, CfFramedArtwork } from '../components/brand/CloudflareArt';
import { ExtensionSettingsView } from '../components/extension/ExtensionSettingsView';
import { ApiInterfacesPanel } from '../components/sync/ApiInterfacesPanel';
import { CliGatewayPanel } from '../components/sync/CliGatewayPanel';
import { McpGatewayPanel } from '../components/sync/McpGatewayPanel';
import { ActionButton, emitTactileToast } from '../components/ui/Primitives';
import { pickLang, useI18n } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import { buildContextPassport } from '../utils/passport';
import { formatLocalizedNumber, formatRelativeTime } from '../utils/time';

export type SyncTabId = 'sources' | 'extension' | 'mcp' | 'cli' | 'apis';

interface SyncPageProps {
  initialTab?: SyncTabId;
}

export const SyncPage: React.FC<SyncPageProps> = ({ initialTab = 'sources' }) => {
  const store = useGscStore();
  const { language, t } = useI18n();
  const L = (m: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, m);
  const [activeTab, setActiveTab] = useState<SyncTabId>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // 本地导入面板状态
  const [importOpen, setImportOpen] = useState(false);
  const [sourceName, setSourceName] = useState(() =>
    pickLang(language, {
      'zh-CN': '本地研究文件夹 (~/Research)',
      'zh-TW': '本地研究資料夾 (~/Research)',
      'en-US': 'Local Research Folder (~/Research)',
    })
  );
  const [itemTitle, setItemTitle] = useState('');
  const [itemContent, setItemContent] = useState('');
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 导出与实时预览状态
  const [exportClusterId, setExportClusterId] = useState<string>('all');
  const [exportFormat, setExportFormat] = useState<'markdown' | 'json' | 'passport'>('markdown');
  const [copied, setCopied] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const ext = store.extensionGateway;
  const gw = store.integrationsGateway;

  const activeMcpCount = gw.mcpServers.filter((s) => s.enabled).length;
  const activeTokenCount = gw.apiTokens.filter((t) => t.enabled).length;
  const activeConnectorCount = gw.connectors.filter((c) => c.enabled).length;

  const scopedClusters = useMemo(
    () =>
      exportClusterId === 'all'
        ? store.clusters
        : store.clusters.filter((c) => c.id === exportClusterId),
    [store.clusters, exportClusterId]
  );

  const exportContent = useMemo(() => {
    if (exportFormat === 'passport') {
      return buildContextPassport(store, {
        scopeClusterId: exportClusterId,
        format: 'prompt',
        language,
      }).content;
    }

    const visibleClusters = scopedClusters.map((c) => {
      const clusterItems = store.items.filter((i) => c.itemIds.includes(i.id));
      return {
        name: c.name,
        definition: c.definition,
        itemCount: c.itemIds.length,
        answeredQuestions: c.questions.filter((q) => q.supportingItemIds.length > 0).length,
        totalQuestions: c.questions.length,
        selectedMaterials: clusterItems
          .filter((i) => c.selectedSourceIds.includes(i.id))
          .map((i) => i.title),
      };
    });

    if (exportFormat === 'json') {
      return JSON.stringify(
        {
          scope:
            exportClusterId === 'all'
              ? pickLang(language, {
                  'zh-CN': '全部 Cluster',
                  'zh-TW': '全部 Cluster',
                  'en-US': 'All Clusters',
                })
              : visibleClusters[0]?.name ??
                pickLang(language, {
                  'zh-CN': '单个 Cluster',
                  'zh-TW': '單個 Cluster',
                  'en-US': 'Single Cluster',
                }),
          clusters: visibleClusters,
          pendingProposalsExcluded: store.proposals.filter((p) => p.status === 'pending').length,
        },
        null,
        2
      );
    }

    const scopeLabel =
      exportClusterId === 'all'
        ? pickLang(language, {
            'zh-CN': '全部 Cluster',
            'zh-TW': '全部 Cluster',
            'en-US': 'All Clusters',
          })
        : visibleClusters[0]?.name ?? '';
    const header = pickLang(language, {
      'zh-CN': `# GSC 当前视图导出摘要（${scopeLabel}）`,
      'zh-TW': `# GSC 當前視圖匯出摘要（${scopeLabel}）`,
      'en-US': `# GSC Current View Export Summary (${scopeLabel})`,
    });

    return [
      header,
      '',
      ...visibleClusters.map((c) =>
        pickLang(language, {
          'zh-CN': `## ${c.name}\n- 定义：${c.definition}\n- 材料：${c.itemCount} 份 · 能力问题：已答 ${c.answeredQuestions} / ${c.totalQuestions}\n- 已勾选材料：${c.selectedMaterials.join('、') || '暂无'}\n`,
          'zh-TW': `## ${c.name}\n- 定義：${c.definition}\n- 材料：${c.itemCount} 份 · 能力問題：已答 ${c.answeredQuestions} / ${c.totalQuestions}\n- 已勾選材料：${c.selectedMaterials.join('、') || '暫無'}\n`,
          'en-US': `## ${c.name}\n- Definition: ${c.definition}\n- Materials: ${c.itemCount} · Competency questions: ${c.answeredQuestions} / ${c.totalQuestions} answered\n- Selected materials: ${c.selectedMaterials.join(', ') || 'None'}\n`,
        })
      ),
    ].join('\n');
  }, [store, scopedClusters, exportFormat, exportClusterId, language]);

  const handleFilePick = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setItemTitle(file.name.replace(/\.[^/.]+$/, ''));
      setItemContent(text.slice(0, 6000));
      setImportOpen(true);
    };
    reader.readAsText(file);
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemTitle.trim() && !itemContent.trim()) return;
    const resolvedTitle =
      itemTitle.trim() ||
      L({
        'zh-CN': '本地同步材料',
        'zh-TW': '本地同步材料',
        'en-US': 'Local Sync Material',
      });
    gscActions.addSyncSourceWithContent({
      sourceName,
      sourceType: L({
        'zh-CN': '本地 Markdown / 文本',
        'zh-TW': '本地 Markdown / 文字',
        'en-US': 'Local Markdown / Text',
      }),
      itemTitle: resolvedTitle,
      content:
        itemContent.trim() ||
        L({
          'zh-CN': '由本地接入导入的原始片段。',
          'zh-TW': '由本地接入匯入的原始片段。',
          'en-US': 'Raw excerpt imported via local sync.',
        }),
    });
    setImportNotice(
      L({
        'zh-CN': `已将「${resolvedTitle}」写入「${sourceName}」并同步至材料库。`,
        'zh-TW': `已將「${resolvedTitle}」寫入「${sourceName}」並同步至材料庫。`,
        'en-US': `Saved "${resolvedTitle}" to "${sourceName}" and synced to the materials library.`,
      })
    );
    setItemTitle('');
    setItemContent('');
    setImportOpen(false);
  };

  const handleCopyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setExportNotice(
        L({
          'zh-CN': '剪贴板权限受限，请直接点击下方“下载文件”。',
          'zh-TW': '剪貼簿權限受限，請直接點擊下方「下載檔案」。',
          'en-US': 'Clipboard access restricted; please use the download button below.',
        })
      );
    }
  };

  const handleDownloadExport = () => {
    const blob = new Blob([exportContent], {
      type:
        exportFormat === 'json'
          ? 'application/json;charset=utf-8'
          : 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gsc-context-export.${exportFormat === 'json' ? 'json' : 'md'}`;
    a.click();
    URL.revokeObjectURL(url);

    const fmtLabel =
      exportFormat === 'json'
        ? 'JSON'
        : exportFormat === 'passport'
        ? 'Context Passport'
        : 'Markdown';
    setExportNotice(
      L({
        'zh-CN': `已生成 ${fmtLabel} 导出文件（共 ${scopedClusters.length} 个 Cluster）。`,
        'zh-TW': `已生成 ${fmtLabel} 匯出檔案（共 ${scopedClusters.length} 個 Cluster）。`,
        'en-US': `Generated ${fmtLabel} export (${scopedClusters.length} Clusters).`,
      })
    );
  };

  const selectTab = (tab: SyncTabId) => {
    setActiveTab(tab);
    navigate(tab === 'sources' ? '/sync' : `/sync/${tab}`);
  };

  const TABS: Array<{
    id: SyncTabId;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    summary?: string;
  }> = [
    {
      id: 'sources',
      label: L({
        'zh-CN': '数据源与导出',
        'zh-TW': '資料來源與匯出',
        'en-US': 'Sources & Export',
      }),
      icon: FolderSync,
      summary: `${formatLocalizedNumber(store.syncSources.length, language)}`,
    },
    {
      id: 'extension',
      label: L({
        'zh-CN': '浏览器拓展',
        'zh-TW': '瀏覽器擴充',
        'en-US': 'Browser Extension',
      }),
      icon: PanelRight,
      summary:
        ext.connectionStatus === 'connected'
          ? L({ 'zh-CN': '在线', 'zh-TW': '在線', 'en-US': 'Online' })
          : L({ 'zh-CN': '离线', 'zh-TW': '離線', 'en-US': 'Offline' }),
    },
    {
      id: 'mcp',
      label: L({
        'zh-CN': 'MCP 服务',
        'zh-TW': 'MCP 服務',
        'en-US': 'MCP Servers',
      }),
      icon: Server,
      summary: `${activeMcpCount}/${gw.mcpServers.length}`,
    },
    {
      id: 'cli',
      label: L({
        'zh-CN': 'CLI 命令行',
        'zh-TW': 'CLI 命令列',
        'en-US': 'CLI',
      }),
      icon: Terminal,
      summary: 'v2.4',
    },
    {
      id: 'apis',
      label: L({
        'zh-CN': '接口与凭据',
        'zh-TW': '介面與憑證',
        'en-US': 'APIs & Tokens',
      }),
      icon: Globe,
      summary: `${activeTokenCount + activeConnectorCount}`,
    },
  ];

  return (
    <div className="gsc-page-enter max-w-[980px] space-y-6 pb-12">
      {/* Top Gateway Hero Card */}
      <div className="cf-card relative overflow-hidden p-5 sm:p-6">
        <CfCornerTicks />
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-3 min-w-0 flex-1">
            <div className="space-y-1">
              <h1 className="text-[26px] sm:text-[28px] font-semibold tracking-tight text-[var(--gsc-ink-primary)]">
                {L({
                  'zh-CN': '同步与外部接入中心',
                  'zh-TW': '同步與外部接入中心',
                  'en-US': 'Sync & External Gateway',
                })}
              </h1>
              <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
                {L({
                  'zh-CN': '统一管理外部数据源、Chrome 浏览器拓展、MCP 协议端点、CLI 工具以及 REST / Webhook 接口。',
                  'zh-TW': '統一管理外部資料來源、Chrome 瀏覽器擴充、MCP 協議端點、CLI 工具以及 REST / Webhook 介面。',
                  'en-US': 'Manage external data sources, the Chrome extension, MCP endpoints, CLI tools, and REST / Webhook interfaces.',
                })}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-[var(--gsc-ink-muted)] font-mono-tabular">
              <span>
                {L({
                  'zh-CN': `${store.syncSources.length} 个数据源`,
                  'zh-TW': `${store.syncSources.length} 個資料來源`,
                  'en-US': `${store.syncSources.length} sources`,
                })}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {L({
                  'zh-CN': `浏览器拓展：${ext.connectionStatus === 'connected' ? '已连接' : '离线队列'}`,
                  'zh-TW': `瀏覽器擴充：${ext.connectionStatus === 'connected' ? '已連接' : '離線佇列'}`,
                  'en-US': `Extension: ${ext.connectionStatus === 'connected' ? 'Connected' : 'Offline queue'}`,
                })}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {L({
                  'zh-CN': `MCP：${activeMcpCount} 个启用`,
                  'zh-TW': `MCP：${activeMcpCount} 個啟用`,
                  'en-US': `MCP: ${activeMcpCount} active`,
                })}
              </span>
              <span aria-hidden="true">·</span>
              <span>{gw.cli.version}</span>
              <span aria-hidden="true">·</span>
              <span>
                {L({
                  'zh-CN': `${activeTokenCount} 枚活跃 Token`,
                  'zh-TW': `${activeTokenCount} 枚活躍 Token`,
                  'en-US': `${activeTokenCount} active tokens`,
                })}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <ActionButton
                variant="cf-primary"
                size="sm"
                onClick={() => gscActions.openAddMaterialModal()}
              >
                <FileUp className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>
                  {L({
                    'zh-CN': '添加资料（双轨分流）',
                    'zh-TW': '新增資料（雙軌分流）',
                    'en-US': 'Add Material (Dual-Track)',
                  })}
                </span>
              </ActionButton>
              <ActionButton
                variant="outline"
                size="sm"
                onClick={() => navigate('/extension')}
              >
                <PanelRight className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>
                  {L({
                    'zh-CN': '浏览器拓展 Side Panel 原型',
                    'zh-TW': '瀏覽器擴充 Side Panel 原型',
                    'en-US': 'Browser Extension Side Panel',
                  })}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.6} />
              </ActionButton>
            </div>
          </div>

          <CfFramedArtwork
            src={syncArtwork}
            alt={L({
              'zh-CN': '边缘同步与可携带上下文拓扑图',
              'zh-TW': '邊緣同步與可攜帶上下文拓樸圖',
              'en-US': 'Edge sync and portable context topology diagram',
            })}
            caption="EXTENSION · MCP · CLI · REST GATEWAY"
            fallbackVariant="sync"
            className="w-full md:w-[290px] aspect-[16/9] shrink-0"
          />
        </div>
      </div>

      {/* Unified Segmented Navigation Bar */}
      <nav
        aria-label={L({
          'zh-CN': '接入渠道与网关分类',
          'zh-TW': '接入管道與閘道分類',
          'en-US': 'Gateway channels',
        })}
        className="flex items-center gap-1 overflow-x-auto rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 p-1"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => selectTab(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex items-center gap-2 rounded-[8px] px-3.5 py-2 text-[13px] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 ${
                active
                  ? 'bg-[var(--gsc-surface)] font-semibold text-[var(--gsc-ink-primary)] shadow-[var(--shadow-card)]'
                  : 'font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
              }`}
            >
              <Icon
                className={`h-3.5 w-3.5 shrink-0 ${
                  active ? 'text-[var(--cf-orange)]' : 'text-[var(--gsc-ink-muted)]'
                }`}
                strokeWidth={1.8}
              />
              <span>{tab.label}</span>
              {tab.summary && (
                <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                  {tab.summary}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* ==================================================================== */}
      {/* Tab 1: 数据源与导出 */}
      {/* ==================================================================== */}
      {activeTab === 'sources' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-[13px] text-[var(--gsc-ink-secondary)]">
              {L({
                'zh-CN': '同步本地文档仓库与第三方笔记，或将当前已确认共识导出为便携式 Context Passport。',
                'zh-TW': '同步本地文件倉庫與第三方筆記，或將當前已確認共識匯出為可攜式 Context Passport。',
                'en-US': 'Sync local repositories and external notes, or export confirmed consensus as a portable Context Passport.',
              })}
            </div>
            <ActionButton
              variant="outline"
              size="sm"
              onClick={() => setImportOpen((v) => !v)}
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>
                {L({
                  'zh-CN': '接入本地文本片段',
                  'zh-TW': '接入本地文字片段',
                  'en-US': 'Import Local Text Snippet',
                })}
              </span>
            </ActionButton>
          </div>

          {/* 本地接入面板 */}
          {importOpen && (
            <form
              onSubmit={handleImportSubmit}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFilePick(e.dataTransfer.files?.[0]);
              }}
              className="cf-card p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="text-[14px] font-semibold">
                  {L({
                    'zh-CN': '导入本地文件或文本片段',
                    'zh-TW': '匯入本地檔案或文字片段',
                    'en-US': 'Import Local File or Text Snippet',
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  aria-label={L({
                    'zh-CN': '收起导入面板',
                    'zh-TW': '收起匯入面板',
                    'en-US': 'Collapse import panel',
                  })}
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-dashed border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)] px-4 py-3 text-[12px] text-[var(--gsc-ink-secondary)]"
                style={{ boxShadow: 'var(--gsc-well-inset)' }}
              >
                <span>
                  {L({
                    'zh-CN': '拖入 .md / .txt / .csv 文件到这里，或直接从本机选取',
                    'zh-TW': '拖入 .md / .txt / .csv 檔案到這裡，或直接從本機選取',
                    'en-US': 'Drop .md / .txt / .csv files here, or browse from disk',
                  })}
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".md,.txt,.csv,.json"
                  className="hidden"
                  onChange={(e) => handleFilePick(e.target.files?.[0])}
                />
                <ActionButton
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <FileUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>
                    {L({
                      'zh-CN': '选取本地文件',
                      'zh-TW': '選取本地檔案',
                      'en-US': 'Choose Local File',
                    })}
                  </span>
                </ActionButton>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[12px] text-[var(--gsc-ink-muted)]">
                    {L({
                      'zh-CN': '归属来源',
                      'zh-TW': '歸屬來源',
                      'en-US': 'Source Origin',
                    })}
                  </label>
                  <input
                    type="text"
                    value={sourceName}
                    onChange={(e) => setSourceName(e.target.value)}
                    list="sync-source-names"
                    className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
                  />
                  <datalist id="sync-source-names">
                    {store.syncSources.map((s) => (
                      <option key={s.id} value={s.name} />
                    ))}
                  </datalist>
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] text-[var(--gsc-ink-muted)]">
                    {L({
                      'zh-CN': '材料标题',
                      'zh-TW': '材料標題',
                      'en-US': 'Material Title',
                    })}
                  </label>
                  <input
                    type="text"
                    value={itemTitle}
                    onChange={(e) => setItemTitle(e.target.value)}
                    placeholder={L({
                      'zh-CN': '例如：Q4 供应链复盘要点',
                      'zh-TW': '例如：Q4 供應鏈覆盤要點',
                      'en-US': 'e.g., Q4 Supply Chain Review Notes',
                    })}
                    className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[12px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': '材料正文',
                    'zh-TW': '材料正文',
                    'en-US': 'Material Body',
                  })}
                </label>
                <textarea
                  rows={4}
                  value={itemContent}
                  onChange={(e) => setItemContent(e.target.value)}
                  placeholder={L({
                    'zh-CN': '粘贴会议纪要、访谈摘录或研究正文…',
                    'zh-TW': '貼上會議紀要、訪談摘錄或研究正文…',
                    'en-US': 'Paste meeting notes, interview excerpts, or research text…',
                  })}
                  className="cf-input-well w-full px-3 py-2 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] resize-y focus:outline-none focus:border-[var(--cf-orange)]"
                />
              </div>

              <div className="flex justify-end gap-2">
                <ActionButton
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setImportOpen(false)}
                >
                  {L({ 'zh-CN': '放弃', 'zh-TW': '放棄', 'en-US': 'Discard' })}
                </ActionButton>
                <ActionButton
                  type="submit"
                  size="sm"
                  variant="cf-primary"
                  disabled={!itemTitle.trim() && !itemContent.trim()}
                >
                  {L({
                    'zh-CN': '写入工作台材料库',
                    'zh-TW': '寫入工作台材料庫',
                    'en-US': 'Save to Materials Library',
                  })}
                </ActionButton>
              </div>
            </form>
          )}

          {importNotice && (
            <div className="cf-card flex items-center justify-between gap-3 px-4 py-2.5 text-[12px]">
              <span className="text-[var(--gsc-ink-primary)]">{importNotice}</span>
              <ActionButton size="sm" variant="outline" onClick={() => navigate('/raw')}>
                {L({
                  'zh-CN': '前往材料库查看',
                  'zh-TW': '前往材料庫查看',
                  'en-US': 'View in Library',
                })}
              </ActionButton>
            </div>
          )}

          {/* 已接入来源 */}
          <section className="space-y-3">
            <h2 className="text-[16px] font-semibold">
              {L({
                'zh-CN': '已接入来源',
                'zh-TW': '已接入來源',
                'en-US': 'Connected Sources',
              })}
            </h2>
            <div className="cf-card divide-y divide-[var(--gsc-border)] px-4">
              {store.syncSources.map((src) => {
                const dotColor =
                  src.status === 'connected'
                    ? 'var(--gsc-emerald)'
                    : src.status === 'syncing'
                    ? 'var(--gsc-tau)'
                    : 'var(--gsc-amber)';
                const statusText =
                  src.status === 'connected'
                    ? L({ 'zh-CN': '已连接', 'zh-TW': '已連接', 'en-US': 'Connected' })
                    : src.status === 'syncing'
                    ? L({ 'zh-CN': '同步中', 'zh-TW': '同步中', 'en-US': 'Syncing' })
                    : L({ 'zh-CN': '待同步', 'zh-TW': '待同步', 'en-US': 'Pending' });

                return (
                  <div
                    key={src.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {src.name}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                        {src.type} ·{' '}
                        {L({
                          'zh-CN': `${src.itemCount} 份材料 · 最后同步 `,
                          'zh-TW': `${src.itemCount} 份材料 · 最後同步 `,
                          'en-US': `${src.itemCount} materials · Last synced `,
                        })}
                        {formatRelativeTime(src.lastSyncedAt, language)}
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--gsc-ink-secondary)]">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: dotColor }}
                          aria-hidden="true"
                        />
                        <span>{statusText}</span>
                      </span>
                      <ActionButton
                        size="sm"
                        variant="outline"
                        disabled={src.status === 'syncing'}
                        onClick={() => gscActions.syncSourceNow(src.id)}
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${src.status === 'syncing' ? 'animate-spin' : ''}`}
                          strokeWidth={1.5}
                        />
                        <span>
                          {L({
                            'zh-CN': '立即同步',
                            'zh-TW': '立即同步',
                            'en-US': 'Sync Now',
                          })}
                        </span>
                      </ActionButton>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 导出 */}
          <section className="cf-card p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-[16px] font-semibold">
                  {L({
                    'zh-CN': '导出 Cluster 上下文',
                    'zh-TW': '匯出 Cluster 上下文',
                    'en-US': 'Export Cluster Context',
                  })}
                </h2>
                <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
                  {L({
                    'zh-CN': '导出的是当前视图能看到的内容。未采纳的待确认提案不会混入正式导出物。',
                    'zh-TW': '匯出的是當前視圖能看到的內容。未採納的待確認提案不會混入正式匯出物。',
                    'en-US': 'Exports only what is confirmed in your current view. Unresolved proposals are excluded.',
                  })}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={L({
                    'zh-CN': '选择导出范围',
                    'zh-TW': '選擇匯出範圍',
                    'en-US': 'Select export scope',
                  })}
                  value={exportClusterId}
                  onChange={(e) => setExportClusterId(e.target.value)}
                  className="cf-input-well h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                >
                  <option value="all">
                    {L({
                      'zh-CN': `全部 Cluster（${store.clusters.length}）`,
                      'zh-TW': `全部 Cluster（${store.clusters.length}）`,
                      'en-US': `All Clusters (${store.clusters.length})`,
                    })}
                  </option>
                  {store.clusters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {L({
                        'zh-CN': `仅「${c.name}」`,
                        'zh-TW': `僅「${c.name}」`,
                        'en-US': `Only "${c.name}"`,
                      })}
                    </option>
                  ))}
                </select>

                <div
                  className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 text-[12px]"
                  style={{ boxShadow: 'var(--gsc-well-inset)' }}
                >
                  {(
                    [
                      { id: 'markdown', label: 'Markdown' },
                      { id: 'json', label: 'JSON' },
                      { id: 'passport', label: 'Context Passport' },
                    ] as const
                  ).map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setExportFormat(fmt.id)}
                      className={`px-2.5 h-7 rounded-[4px] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-75 ${
                        exportFormat === fmt.id
                          ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                          : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <pre className="cf-panel cf-input-well max-h-[240px] overflow-auto p-4 text-[12px] font-mono-tabular text-[var(--gsc-ink-secondary)] whitespace-pre-wrap leading-relaxed">
              {exportContent}
            </pre>

            <div className="flex flex-wrap items-center gap-3">
              <ActionButton variant="cf-primary" onClick={handleDownloadExport}>
                <Download className="h-4 w-4" strokeWidth={1.5} />
                <span>
                  {L({
                    'zh-CN': `下载 ${
                      exportFormat === 'json'
                        ? 'JSON'
                        : exportFormat === 'passport'
                        ? 'Context Passport'
                        : 'Markdown'
                    } 文件`,
                    'zh-TW': `下載 ${
                      exportFormat === 'json'
                        ? 'JSON'
                        : exportFormat === 'passport'
                        ? 'Context Passport'
                        : 'Markdown'
                    } 檔案`,
                    'en-US': `Download ${
                      exportFormat === 'json'
                        ? 'JSON'
                        : exportFormat === 'passport'
                        ? 'Context Passport'
                        : 'Markdown'
                    }`,
                  })}
                </span>
              </ActionButton>
              <ActionButton variant="outline" onClick={handleCopyExport}>
                {copied ? (
                  <Check className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <Copy className="h-4 w-4" strokeWidth={1.5} />
                )}
                <span>
                  {copied
                    ? L({
                        'zh-CN': '已复制导出内容',
                        'zh-TW': '已複製匯出內容',
                        'en-US': 'Copied export',
                      })
                    : L({
                        'zh-CN': '一键复制全文',
                        'zh-TW': '一鍵複製全文',
                        'en-US': 'Copy Full Export',
                      })}
                </span>
              </ActionButton>
            </div>

            {exportNotice && (
              <p className="text-[12px] text-[var(--gsc-ink-primary)]">{exportNotice}</p>
            )}
          </section>
        </div>
      )}

      {/* ==================================================================== */}
      {/* Tab 2: 浏览器拓展管理 */}
      {/* ==================================================================== */}
      {activeTab === 'extension' && (
        <div className="space-y-6">
          <ExtensionSettingsView embeddedInSync />

          {/* Recent Captures Log */}
          <section className="cf-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                  {L({
                    'zh-CN': '最近浏览器拓展捕获记录',
                    'zh-TW': '最近瀏覽器擴充捕獲記錄',
                    'en-US': 'Recent Browser Extension Captures',
                  })}
                </h3>
                <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                  {L({
                    'zh-CN': `共 ${ext.recentCaptures.length} 条记录 · 支持直接查看原件或撤回误采集网页。`,
                    'zh-TW': `共 ${ext.recentCaptures.length} 條記錄 · 支援直接查看原件或撤回誤採集網頁。`,
                    'en-US': `${ext.recentCaptures.length} records · View original items or undo accidental captures.`,
                  })}
                </p>
              </div>
              <ActionButton
                size="sm"
                variant="outline"
                onClick={() => navigate('/raw')}
              >
                {L({
                  'zh-CN': '打开资料库',
                  'zh-TW': '打開資料庫',
                  'en-US': 'Open Library',
                })}
              </ActionButton>
            </div>

            <div className="divide-y divide-[var(--gsc-border)]">
              {ext.recentCaptures.map((rec) => (
                <div
                  key={rec.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="text-[13.5px] font-medium text-[var(--gsc-ink-primary)] truncate">
                      {rec.title}
                    </div>
                    <div className="text-[11.5px] font-mono-tabular text-[var(--gsc-ink-muted)] truncate">
                      {rec.domain} ·{' '}
                      {L({
                        'zh-CN': `模式 ${rec.mode}`,
                        'zh-TW': `模式 ${rec.mode}`,
                        'en-US': `Mode ${rec.mode}`,
                      })}{' '}
                      ·{' '}
                      {rec.status === 'promoted'
                        ? L({
                            'zh-CN': '已写入资料库',
                            'zh-TW': '已寫入資料庫',
                            'en-US': 'Saved to library',
                          })
                        : rec.status === 'queued_offline'
                        ? L({
                            'zh-CN': '离线待同步',
                            'zh-TW': '離線待同步',
                            'en-US': 'Queued offline',
                          })
                        : rec.status === 'dedup_skipped'
                        ? L({
                            'zh-CN': '去重跳过',
                            'zh-TW': '去重跳過',
                            'en-US': 'Deduplicated',
                          })
                        : L({
                            'zh-CN': '已捕获',
                            'zh-TW': '已捕獲',
                            'en-US': 'Captured',
                          })}
                      {' · '}
                      {formatRelativeTime(rec.createdAt, language)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {rec.itemId && (
                      <ActionButton
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/raw/${rec.itemId}`)}
                      >
                        {L({
                          'zh-CN': '查看条目',
                          'zh-TW': '檢視條目',
                          'en-US': 'View Item',
                        })}
                      </ActionButton>
                    )}
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        gscActions.undoExtensionCapture(rec.id);
                        emitTactileToast(
                          L({
                            'zh-CN': '已撤回该条拓展捕获记录',
                            'zh-TW': '已撤回該條擴充捕獲記錄',
                            'en-US': 'Undid extension capture record',
                          }),
                          'info'
                        );
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{t.common.undo}</span>
                    </ActionButton>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ==================================================================== */}
      {/* Tab 3: MCP 服务管理 */}
      {/* ==================================================================== */}
      {activeTab === 'mcp' && <McpGatewayPanel />}

      {/* ==================================================================== */}
      {/* Tab 4: CLI 命令行管理 */}
      {/* ==================================================================== */}
      {activeTab === 'cli' && <CliGatewayPanel />}

      {/* ==================================================================== */}
      {/* Tab 5: 接口与凭据管理 */}
      {/* ==================================================================== */}
      {activeTab === 'apis' && <ApiInterfacesPanel />}
    </div>
  );
};
