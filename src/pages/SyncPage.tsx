import React, { useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { ActionButton } from '../components/ui/Primitives';
import { gscActions, useGscStore } from '../store/store';
import { formatRelativeTime } from '../utils/time';

export const SyncPage: React.FC = () => {
  const store = useGscStore();
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const handleExport = (format: 'markdown' | 'json') => {
    const visibleClusters = store.clusters.map((c) => ({
      name: c.name,
      definition: c.definition,
      itemCount: c.itemIds.length,
      answeredQuestions: c.questions.filter((q) => q.supportingItemIds.length > 0).length,
      totalQuestions: c.questions.length,
    }));

    const content =
      format === 'json'
        ? JSON.stringify(
            {
              exportedAt: new Date().toISOString(),
              clusters: visibleClusters,
              pendingProposals: store.proposals.filter((p) => p.status === 'pending').length,
            },
            null,
            2
          )
        : [
            '# GSC 当前视图导出摘要',
            '',
            ...visibleClusters.map(
              (c) =>
                `## ${c.name}\n- 定义：${c.definition}\n- 材料：${c.itemCount} 份 · 能力问题：已答 ${c.answeredQuestions} / ${c.totalQuestions}\n`
            ),
          ].join('\n');

    const blob = new Blob([content], {
      type: format === 'json' ? 'application/json;charset=utf-8' : 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gsc-context-export.${format === 'json' ? 'json' : 'md'}`;
    a.click();
    URL.revokeObjectURL(url);

    setExportNotice(
      `已生成 ${format === 'json' ? 'JSON' : 'Markdown'} 导出文件（共 ${visibleClusters.length} 个项目）。`
    );
  };

  return (
    <div className="gsc-page-enter max-w-[920px] space-y-8">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight">同步与导出</h1>
        <p className="mt-1 text-[13px] text-[var(--gsc-ink-muted)]">
          检查外部来源连接状态，并按当前视图导出可执行上下文。
        </p>
      </div>

      {/* 上半部：来源行 */}
      <section className="space-y-3">
        <h2 className="text-[16px] font-semibold">已接入来源</h2>
        <div className="divide-y divide-[var(--gsc-border)] rounded-[12px] bg-[var(--gsc-surface)] px-4">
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
                    variant="secondary"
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

      {/* 下半部：导出（Markdown / JSON） */}
      <section className="rounded-[12px] bg-[var(--gsc-surface)] p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-[16px] font-semibold">导出项目上下文</h2>
          <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
            导出的是当前视图能看到的内容。未采纳的待确认提案不会混入正式导出物。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ActionButton variant="primary" onClick={() => handleExport('markdown')}>
            <Download className="h-4 w-4" strokeWidth={1.5} />
            <span>导出 Markdown</span>
          </ActionButton>
          <ActionButton variant="secondary" onClick={() => handleExport('json')}>
            <Download className="h-4 w-4" strokeWidth={1.5} />
            <span>导出 JSON</span>
          </ActionButton>
        </div>

        {exportNotice && (
          <p className="text-[12px] text-[var(--gsc-ink-primary)]">{exportNotice}</p>
        )}
      </section>
    </div>
  );
};
