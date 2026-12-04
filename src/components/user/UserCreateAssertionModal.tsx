import React, { useEffect, useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { gscActions, useGscStore } from '../../store/store';
import type { AxisType, PortraitFragmentKind } from '../../types/gsc';
import {
  ActionButton,
  emitTactileToast,
  SegmentedControl,
  useOverlayLifecycle,
} from '../ui/Primitives';

interface UserCreateAssertionModalProps {
  open: boolean;
  defaultKind?: PortraitFragmentKind;
  defaultClusterLabel?: string;
  onClose: () => void;
  onCreated?: (fragmentId: string) => void;
}

const AXES: AxisType[] = ['信息', '轨迹', '方向', '立场'];

export const UserCreateAssertionModal: React.FC<UserCreateAssertionModalProps> = ({
  open,
  defaultKind = 'trait',
  defaultClusterLabel,
  onClose,
  onCreated,
}) => {
  const store = useGscStore();
  const { mounted, visible } = useOverlayLifecycle(open, 240);

  const [kind, setKind] = useState<PortraitFragmentKind>(defaultKind);
  const [axis, setAxis] = useState<AxisType>('立场');
  const [clusterLabel, setClusterLabel] = useState(
    defaultClusterLabel || store.clusters[0]?.name || '个人工作原则'
  );
  const [assertion, setAssertion] = useState('');
  const [evidenceId, setEvidenceId] = useState('');

  useEffect(() => {
    if (open) {
      setKind(defaultKind);
      setAxis(defaultKind === 'rule' ? '立场' : '方向');
      setClusterLabel(defaultClusterLabel || store.clusters[0]?.name || '个人工作原则');
      setAssertion('');
      setEvidenceId('');
    }
  }, [open, defaultKind, defaultClusterLabel, store.clusters]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const evidenceOptions = useMemo(
    () =>
      store.items.filter(
        (i) => i.storageMode !== 'ephemeral_pending_purge'
      ),
    [store.items]
  );

  if (!mounted) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assertion.trim()) return;
    const newId = gscActions.addCanvasFragment({
      kind,
      axis,
      clusterLabel,
      assertion,
      evidenceItemId: evidenceId || undefined,
    });
    emitTactileToast(
      kind === 'rule' ? '已新增 AI 协作红线' : '已写入用户画像断言',
      'success'
    );
    if (newId && onCreated) {
      onCreated(newId);
    }
    onClose();
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[2px] px-4 py-6 transition-opacity duration-[260ms] [transition-timing-function:var(--ease-glide)] ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="新增用户画像条目"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className={`cf-card w-full max-w-[480px] p-5 space-y-4 transition-all duration-[360ms] [transition-timing-function:var(--ease-glide-lag)] will-change-transform ${
          visible
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 translate-y-5 scale-[0.96]'
        }`}
        style={{ boxShadow: 'var(--shadow-overlay)' }}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
            {kind === 'rule' ? '新增 AI 协作红线' : '新增用户画像断言'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="rounded-[6px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
            类型定位
          </label>
          <SegmentedControl<PortraitFragmentKind>
            ariaLabel="选择画像条目类型"
            value={kind}
            onChange={setKind}
            options={[
              { id: 'rule', label: 'AI 协作红线' },
              { id: 'trait', label: '已验证画像断言' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
              所属 Cluster / 领域
            </label>
            <input
              type="text"
              value={clusterLabel}
              onChange={(e) => setClusterLabel(e.target.value)}
              list="create-portrait-clusters"
              className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
            />
            <datalist id="create-portrait-clusters">
              {store.clusters.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
              四轴维度
            </label>
            <select
              value={axis}
              onChange={(e) => setAxis(e.target.value as AxisType)}
              className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
            >
              {AXES.map((ax) => (
                <option key={ax} value={ax}>
                  {ax}轴
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
            {kind === 'rule' ? '协作边界描述' : '画像断言正文'}
          </label>
          <textarea
            rows={3}
            value={assertion}
            onChange={(e) => setAssertion(e.target.value)}
            placeholder={
              kind === 'rule'
                ? '例如：高风险架构改动前必须先列出至少两个可逆回退方案…'
                : '例如：复盘渠道转化时优先核对退货与售后周期，不单看首日点击率…'
            }
            className="cf-input-well w-full px-3 py-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] leading-relaxed resize-none focus:outline-none focus:border-[var(--cf-orange)]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
            关联实证材料（可选）
          </label>
          <select
            value={evidenceId}
            onChange={(e) => setEvidenceId(e.target.value)}
            className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--cf-orange)]"
          >
            <option value="">暂不绑定材料</option>
            {evidenceOptions.map((it) => (
              <option key={it.id} value={it.id}>
                {it.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--gsc-border)]">
          <ActionButton type="button" variant="ghost" size="sm" onClick={onClose}>
            取消
          </ActionButton>
          <ActionButton
            type="submit"
            variant="cf-primary"
            size="sm"
            disabled={!assertion.trim()}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>确认写入</span>
          </ActionButton>
        </div>
      </form>
    </div>
  );
};
