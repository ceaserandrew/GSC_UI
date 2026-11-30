import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { ActionButton, EmptyState } from '../components/ui/Primitives';
import { TypeIcon, getKindLabel } from '../components/ui/TypeIcon';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';

export const LightupPage: React.FC = () => {
  const store = useGscStore();
  const candidates = store.items.filter((i) => i.category === 'raw');

  const [selectedItemId, setSelectedItemId] = useState<string>(candidates[0]?.id ?? '');
  const selectedItem = candidates.find((i) => i.id === selectedItemId) ?? candidates[0];

  const [customTitle, setCustomTitle] = useState<string>(selectedItem?.title ?? '');
  const [targetClusterId, setTargetClusterId] = useState<string>(
    store.clusters[0]?.id ?? ''
  );
  const [completedBanner, setCompletedBanner] = useState(false);

  const targetCluster = store.clusters.find((c) => c.id === targetClusterId);

  if (candidates.length === 0 || store.clusters.length === 0) {
    return (
      <div className="gsc-page-enter max-w-[960px]">
        <h1 className="text-[28px] font-semibold tracking-tight mb-6">手动点亮</h1>
        <EmptyState
          description="需要至少一条材料与一个项目才能执行手动归类。"
          actionLabel="前往项目列表"
          onAction={() => navigate('/clusters')}
        />
      </div>
    );
  }

  const handleSelectItem = (id: string) => {
    setSelectedItemId(id);
    const found = candidates.find((i) => i.id === id);
    if (found) setCustomTitle(found.title);
    setCompletedBanner(false);
  };

  const handleApply = () => {
    if (!selectedItem || !targetCluster) return;
    gscActions.lightupItem(selectedItem.id, customTitle, targetCluster.id);
    setCompletedBanner(true);
  };

  return (
    <div className="gsc-page-enter max-w-[1100px] space-y-6">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight">手动点亮</h1>
        <p className="mt-1 text-[13px] text-[var(--gsc-ink-muted)]">
          不经过机器推断，三步一屏由你直接命名并归类材料。
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* 左侧：三步一屏 */}
        <div className="space-y-6">
          {/* 第 1 步 */}
          <div className="space-y-2">
            <div className="text-[13px] font-semibold">1 · 选中条目</div>
            <div className="max-h-[220px] overflow-y-auto rounded-[12px] bg-[var(--gsc-surface)] p-2 space-y-1">
              {candidates.slice(0, 8).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectItem(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-[8px] px-3 h-10 text-left text-[13px] cursor-pointer ${
                    selectedItem?.id === item.id
                      ? 'bg-[var(--gsc-canvas)] font-medium text-[var(--gsc-ink-primary)]'
                      : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-canvas)]/60'
                  }`}
                >
                  <TypeIcon kind={item.kind} size={14} />
                  <span className="truncate">{item.title}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 第 2 步 */}
          <div className="space-y-2">
            <label htmlFor="lightup-title" className="block text-[13px] font-semibold">
              2 · 输入名称
            </label>
            <input
              id="lightup-title"
              type="text"
              value={customTitle}
              onChange={(e) => {
                setCustomTitle(e.target.value);
                setCompletedBanner(false);
              }}
              className="w-full h-10 px-3 rounded-[8px] bg-[var(--gsc-surface)] text-[14px]"
            />
          </div>

          {/* 第 3 步 */}
          <div className="space-y-2">
            <div className="text-[13px] font-semibold">3 · 确认归类</div>
            <div className="flex flex-wrap gap-2">
              {store.clusters.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setTargetClusterId(c.id);
                    setCompletedBanner(false);
                  }}
                  className={`px-3 h-9 rounded-[8px] text-[13px] cursor-pointer transition-colors ${
                    targetClusterId === c.id
                      ? 'bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] font-medium'
                      : 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 flex items-center gap-3">
            <ActionButton variant="primary" onClick={handleApply}>
              <Check className="h-4 w-4" strokeWidth={1.5} />
              <span>完成点亮归类</span>
            </ActionButton>
            {completedBanner && targetCluster && (
              <ActionButton
                variant="ghost"
                onClick={() => navigate(`/clusters/${targetCluster.id}`)}
              >
                打开「{targetCluster.name}」查看
              </ActionButton>
            )}
          </div>
        </div>

        {/* 右侧：实时结果预览 */}
        <aside className="rounded-[12px] bg-[var(--gsc-surface)] p-6 space-y-5 h-fit">
          <div className="text-[12px] text-[var(--gsc-ink-muted)]">
            实时预览 · 归类后将变成
          </div>

          {selectedItem && targetCluster && (
            <div className="rounded-[12px] bg-[var(--gsc-canvas)] p-5 space-y-4">
              <div className="flex items-center justify-between text-[12px] text-[var(--gsc-ink-muted)]">
                <span>目标项目：{targetCluster.name}</span>
                <span>{getKindLabel(selectedItem.kind)}</span>
              </div>
              <div className="text-[16px] font-semibold text-[var(--gsc-ink-primary)]">
                {customTitle.trim() || selectedItem.title}
              </div>
              <p className="text-[13px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                {selectedItem.summary}
              </p>
              <div className="pt-3 border-t border-[var(--gsc-border)] flex items-center justify-between text-[12px] text-[var(--gsc-ink-muted)]">
                <span>操作者：Ceaser（人工确认，无待确认标记）</span>
                <span className="tabular-nums">
                  项目材料将变为{' '}
                  {targetCluster.itemIds.includes(selectedItem.id)
                    ? targetCluster.itemIds.length
                    : targetCluster.itemIds.length + 1}{' '}
                  份
                </span>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
