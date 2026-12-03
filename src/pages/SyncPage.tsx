import React, { useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, FileUp, Plus, RefreshCw, X } from 'lucide-react';
import syncArtwork from '../assets/images/sync_topology_hero_1796205014535.jpg';
import { CfCornerTicks, CfFramedArtwork } from '../components/brand/CloudflareArt';
import { ActionButton } from '../components/ui/Primitives';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import { buildContextPassport } from '../utils/passport';
import { formatRelativeTime } from '../utils/time';

export const SyncPage: React.FC = () => {
  const store = useGscStore();

  // 本地导入面板状态
  const [importOpen, setImportOpen] = useState(false);
  const [sourceName, setSourceName] = useState('本地研究文件夹 (~/Research)');
  const [itemTitle, setItemTitle] = useState('');
  const [itemContent, setItemContent] = useState('');
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 导出与实时预览状态
  const [exportClusterId, setExportClusterId] = useState<string>('all');
  const [exportFormat, setExportFormat] = useState<'markdown' | 'json' | 'passport'>('markdown');
  const [copied, setCopied] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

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
          scope: exportClusterId === 'all' ? '全部项目' : visibleClusters[0]?.name ?? '单项目',
          clusters: visibleClusters,
          pendingProposalsExcluded: store.proposals.filter((p) => p.status === 'pending').length,
        },
        null,
        2
      );
    }

    return [
      `# GSC 当前视图导出摘要（${exportClusterId === 'all' ? '全部项目' : visibleClusters[0]?.name ?? ''}）`,
      '',
      ...visibleClusters.map(
        (c) =>
          `## ${c.name}\n- 定义：${c.definition}\n- 材料：${c.itemCount} 份 · 能力问题：已答 ${c.answeredQuestions} / ${c.totalQuestions}\n- 已勾选材料：${c.selectedMaterials.join('、') || '暂无'}\n`
      ),
    ].join('\n');
  }, [store, scopedClusters, exportFormat, exportClusterId]);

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
    gscActions.addSyncSourceWithContent({
      sourceName,
      sourceType: '本地 Markdown / 文本',
      itemTitle: itemTitle.trim() || '本地同步材料',
      content: itemContent.trim() || '由本地接入导入的原始片段。',
    });
    setImportNotice(`已将「${itemTitle.trim() || '本地同步材料'}」写入「${sourceName}」并同步至材料库。`);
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
      setExportNotice('剪贴板权限受限，请直接点击下方“下载文件”。');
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

    setExportNotice(
      `已生成 ${
        exportFormat === 'json'
          ? 'JSON'
          : exportFormat === 'passport'
          ? 'Context Passport'
          : 'Markdown'
      } 导出文件（共 ${scopedClusters.length} 个项目）。`
    );
  };

  return (
    <div className="gsc-page-enter max-w-[920px] space-y-8 pb-12">
      <div className="cf-card relative overflow-hidden p-5 sm:p-6">
        <CfCornerTicks />
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-3 min-w-0 flex-1">
            <div>
              <h1 className="text-[28px] font-semibold tracking-tight">同步与导出</h1>
              <p className="mt-1 text-[13px] text-[var(--gsc-ink-muted)] leading-relaxed">
                检查外部来源连接状态，接入本地文件片段，或按当前视图导出可执行上下文。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ActionButton
                variant="cf-primary"
                size="sm"
                onClick={() => gscActions.openAddMaterialModal()}
              >
                <FileUp className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>打开添加资料（双轨分流）</span>
              </ActionButton>
              <ActionButton
                variant="outline"
                size="sm"
                onClick={() => setImportOpen((v) => !v)}
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>接入本地文本片段</span>
              </ActionButton>
            </div>
          </div>

          <CfFramedArtwork
            src={syncArtwork}
            alt="边缘同步与可携带上下文拓扑图"
            caption="EDGE CONNECTORS → GSC ROUTER → PORTABLE PASSPORT"
            fallbackVariant="sync"
            className="w-full md:w-[300px] aspect-[16/9] shrink-0"
          />
        </div>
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
            <div className="text-[14px] font-semibold">导入本地文件或文本片段</div>
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              aria-label="收起导入面板"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>

          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-dashed border-[var(--gsc-border-strong)] bg-[var(--gsc-surface-muted)] px-4 py-3 text-[12px] text-[var(--gsc-ink-secondary)]"
            style={{ boxShadow: 'var(--gsc-well-inset)' }}
          >
            <span>拖入 .md / .txt / .csv 文件到这里，或直接从本机选取</span>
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
              <span>选取本地文件</span>
            </ActionButton>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[12px] text-[var(--gsc-ink-muted)]">归属来源</label>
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
              <label className="text-[12px] text-[var(--gsc-ink-muted)]">材料标题</label>
              <input
                type="text"
                value={itemTitle}
                onChange={(e) => setItemTitle(e.target.value)}
                placeholder="例如：Q4 供应链复盘要点"
                className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[12px] text-[var(--gsc-ink-muted)]">材料正文</label>
            <textarea
              rows={4}
              value={itemContent}
              onChange={(e) => setItemContent(e.target.value)}
              placeholder="粘贴会议纪要、访谈摘录或研究正文…"
              className="cf-input-well w-full px-3 py-2 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] resize-y focus:outline-none focus:border-[var(--cf-orange)]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <ActionButton type="button" size="sm" variant="ghost" onClick={() => setImportOpen(false)}>
              放弃
            </ActionButton>
            <ActionButton
              type="submit"
              size="sm"
              variant="cf-primary"
              disabled={!itemTitle.trim() && !itemContent.trim()}
            >
              写入工作台材料库
            </ActionButton>
          </div>
        </form>
      )}

      {importNotice && (
        <div className="cf-card flex items-center justify-between gap-3 px-4 py-2.5 text-[12px]">
          <span className="text-[var(--gsc-ink-primary)]">{importNotice}</span>
          <ActionButton size="sm" variant="outline" onClick={() => navigate('/raw')}>
            前往材料库查看
          </ActionButton>
        </div>
      )}

      {/* 上半部：来源行 */}
      <section className="space-y-3">
        <h2 className="text-[16px] font-semibold">已接入来源</h2>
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
                ? '已连接'
                : src.status === 'syncing'
                ? '同步中'
                : '待同步';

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
                    {src.type} · {src.itemCount} 份材料 · 最后同步{' '}
                    {formatRelativeTime(src.lastSyncedAt)}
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
                    <span>立即同步</span>
                  </ActionButton>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 下半部：导出（范围筛选 + 实时预览 + 一键复制/下载） */}
      <section className="cf-card p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-[16px] font-semibold">导出项目上下文</h2>
            <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
              导出的是当前视图能看到的内容。未采纳的待确认提案不会混入正式导出物。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="选择导出范围"
              value={exportClusterId}
              onChange={(e) => setExportClusterId(e.target.value)}
              className="cf-input-well h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
            >
              <option value="all">全部项目（{store.clusters.length}）</option>
              {store.clusters.map((c) => (
                <option key={c.id} value={c.id}>
                  仅「{c.name}」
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
              下载{' '}
              {exportFormat === 'json'
                ? 'JSON'
                : exportFormat === 'passport'
                ? 'Context Passport'
                : 'Markdown'}{' '}
              文件
            </span>
          </ActionButton>
          <ActionButton variant="outline" onClick={handleCopyExport}>
            {copied ? (
              <Check className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Copy className="h-4 w-4" strokeWidth={1.5} />
            )}
            <span>{copied ? '已复制导出内容' : '一键复制全文'}</span>
          </ActionButton>
        </div>

        {exportNotice && (
          <p className="text-[12px] text-[var(--gsc-ink-primary)]">{exportNotice}</p>
        )}
      </section>
    </div>
  );
};
