import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { GammaSpirit, TauSpirit, ThinkingOrbs } from '../components/brand/BrandAssets';
import { PROVIDER_CATALOG, ProviderLogo } from '../components/brand/ProviderLogos';
import { ActionButton, EmptyState, PendingMarker } from '../components/ui/Primitives';
import { gscActions, useGscStore } from '../store/store';
import { navigate } from '../router';
import { DocsPage } from './DocsPage';
import type { ModelProviderId, TaskRouteConfig } from '../types/gsc';

export type SettingsSectionId =
  | 'model'
  | 'tags'
  | 'preferences'
  | 'account'
  | 'storage'
  | 'docs'
  | 'danger';

interface SettingsPageProps {
  initialSection?: SettingsSectionId;
}

const ALL_ROUTE_MODELS: Array<{ model: string; providerId: ModelProviderId; providerLabel: string }> =
  PROVIDER_CATALOG.flatMap((p) =>
    p.models.slice(0, 2).map((model) => ({
      model,
      providerId: p.id,
      providerLabel: p.label,
    }))
  );

function findProviderByModel(modelName: string): ModelProviderId {
  const found = PROVIDER_CATALOG.find((p) => p.models.includes(modelName));
  return found?.id ?? 'gemini';
}

const STANCE_OPTIONS: TaskRouteConfig['stance'][] = [
  '保守归纳',
  '均衡推理',
  '多视角对比',
];

const ToggleRow: React.FC<{
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}> = ({ title, description, checked, onToggle }) => (
  <div className="flex min-h-[44px] items-center justify-between gap-4 py-2.5">
    <div className="space-y-0.5 min-w-0">
      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">{title}</div>
      <div className="text-[12px] text-[var(--gsc-ink-muted)]">{description}</div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-all duration-75 cursor-pointer ${
        checked
          ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] shadow-[var(--shadow-btn-primary)]'
          : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border-strong)]'
      }`}
      style={!checked ? { boxShadow: 'var(--gsc-well-inset)' } : undefined}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-75 ${
          checked ? 'translate-x-6' : 'translate-x-0.5'
        }`}
      />
    </button>
  </div>
);

export const SettingsPage: React.FC<SettingsPageProps> = ({
  initialSection = 'model',
}) => {
  const store = useGscStore();
  const s = store.settings;

  const [activeSection, setActiveSection] = useState<SettingsSectionId>(initialSection);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  // Model section local form state
  const [draftProviderId, setDraftProviderId] = useState<ModelProviderId>(s.providerId);
  const [draftModelName, setDraftModelName] = useState(s.modelName);
  const [draftBaseUrl, setDraftBaseUrl] = useState(s.baseUrl);
  const [draftRawKey, setDraftRawKey] = useState('');
  const [showKeyText, setShowKeyText] = useState(false);
  const [editingCredentials, setEditingCredentials] = useState(false);

  useEffect(() => {
    setDraftProviderId(s.providerId);
    setDraftModelName(s.modelName);
    setDraftBaseUrl(s.baseUrl);
  }, [s.providerId, s.modelName, s.baseUrl]);

  // Tags section local state
  const [newTagInputs, setNewTagInputs] = useState<Record<string, string>>({});

  // Danger zone local state
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [snapshotNotice, setSnapshotNotice] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const flashSaved = (msg = '设置已即时应用') => {
    setSavedNotice(msg);
  };

  useEffect(() => {
    if (!savedNotice) return;
    const t = window.setTimeout(() => setSavedNotice(null), 2400);
    return () => window.clearTimeout(t);
  }, [savedNotice]);

  const activeProviderMeta =
    PROVIDER_CATALOG.find((p) => p.id === draftProviderId) ?? PROVIDER_CATALOG[0];

  const savedProviderMeta =
    PROVIDER_CATALOG.find((p) => p.id === s.providerId) ?? PROVIDER_CATALOG[0];

  const handleSelectProvider = (pid: ModelProviderId) => {
    const meta = PROVIDER_CATALOG.find((p) => p.id === pid) ?? PROVIDER_CATALOG[0];
    setDraftProviderId(pid);
    setDraftModelName(meta.models[0]);
    setDraftBaseUrl(meta.defaultUrl);
    gscActions.saveModelConfig({
      providerId: pid,
      provider: meta.label,
      modelName: meta.models[0],
      baseUrl: meta.defaultUrl,
    });
    flashSaved(`已切换至 ${meta.label}`);
  };

  const handleSaveCredentials = (e: React.FormEvent) => {
    e.preventDefault();
    gscActions.saveModelConfig({
      providerId: draftProviderId,
      provider: activeProviderMeta.label,
      modelName: draftModelName,
      baseUrl: draftBaseUrl,
      rawKey: draftRawKey.trim() || undefined,
    });
    setDraftRawKey('');
    setEditingCredentials(false);
    flashSaved('模型凭证与端点配置已更新');
  };

  const storageSizeKb = useMemo(() => {
    try {
      const raw = window.localStorage.getItem('gsc_workspace_demo_v1') ?? '';
      return Math.max(1, Math.round((raw.length * 2) / 1024));
    } catch {
      return 18;
    }
  }, [store]);

  const handleExportSettingsSnapshot = () => {
    const safeSettings = { ...s, apiKeyMasked: s.keyConfigured ? '[REDACTED]' : '' };
    const blob = new Blob([JSON.stringify(safeSettings, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gsc-settings-snapshot.json';
    a.click();
    URL.revokeObjectURL(url);
    setSnapshotNotice('已导出当前设置快照（密钥字段已脱敏）。');
  };

  const navItems: Array<{ id: SettingsSectionId; label: string }> = [
    { id: 'model', label: '模型与路由' },
    { id: 'tags', label: '标签体系' },
    { id: 'preferences', label: '工作台偏好' },
    { id: 'account', label: '账户与伴灵' },
    { id: 'storage', label: '快捷键与存储' },
    { id: 'docs', label: '产品自述' },
    { id: 'danger', label: '危险区' },
  ];

  const needsKey = savedProviderMeta.needsKey;
  const showEmptyModelState = needsKey && !s.keyConfigured && !editingCredentials;

  return (
    <div className="gsc-page-enter max-w-[1040px] space-y-6 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">设置</h1>
          <p className="mt-1 text-[13px] text-[var(--gsc-ink-muted)]">
            管理模型连接、任务路由、标签词表与本地工作台行为。
          </p>
        </div>
        {savedNotice && (
          <div className="cf-card inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[var(--gsc-ink-primary)]">
            <Check className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={1.75} />
            <span>{savedNotice}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-8">
        {/* 左侧分区导航 */}
        <nav aria-label="设置分区" className="space-y-1">
          {navItems.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => {
                setActiveSection(sec.id);
                navigate(`/settings/${sec.id}`);
              }}
              className={`block w-full text-left px-3 h-9 rounded-[6px] border text-[13px] transition-all duration-75 cursor-pointer ${
                activeSection === sec.id
                  ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] font-medium text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                  : 'border-transparent text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)]/70'
              }`}
            >
              {sec.label}
            </button>
          ))}
        </nav>

        {/* 右侧主体内容 */}
        <div className="space-y-6 min-w-0">
          {/* ============================================================== */}
          {/* 1. 模型与路由（完整执行规划的 4 段式 Tier 0 UI） */}
          {/* ============================================================== */}
          {activeSection === 'model' && (
            <div className="space-y-6">
              {/* ① 顶部状态总览带 */}
              <section className="cf-card px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]">
                    <ProviderLogo id={savedProviderMeta.id} size={22} />
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-[12px] text-[var(--gsc-ink-muted)]">当前主模型路由</div>
                    <div className="text-[15px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                      {savedProviderMeta.label} ·{' '}
                      <span className="font-mono-tabular text-[13px] font-medium">
                        {s.modelName}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 独立分离的双状态指示：已配置 vs 已验证 */}
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-3 text-[12px]">
                    <span className="text-[var(--gsc-ink-secondary)]">
                      密钥：{s.keyConfigured ? '已配置' : '未配置'}
                    </span>
                    <span className="text-[var(--gsc-border)]" aria-hidden="true">|</span>
                    {s.probeStatus === 'probing' ? (
                      <span className="font-medium text-[var(--gsc-tau)]">探测中</span>
                    ) : s.keyVerified ? (
                      <span
                        className="inline-flex items-center gap-1.5 font-medium"
                        style={{ color: 'var(--gsc-emerald)' }}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: 'var(--gsc-emerald)' }}
                          aria-hidden="true"
                        />
                        <span>已验证</span>
                      </span>
                    ) : s.keyConfigured ? (
                      <span
                        className="inline-flex items-center gap-1.5 font-medium"
                        style={{ color: 'var(--gsc-amber)' }}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: 'var(--gsc-amber)' }}
                          aria-hidden="true"
                        />
                        <span>已配置，未验证</span>
                      </span>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1.5 font-medium"
                        style={{ color: 'var(--gsc-crimson)' }}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: 'var(--gsc-crimson)' }}
                          aria-hidden="true"
                        />
                        <span>未连接</span>
                      </span>
                    )}
                  </div>

                  <ActionButton
                    size="sm"
                    variant="cf-primary"
                    disabled={s.probeStatus === 'probing'}
                    onClick={() => gscActions.probeModelConnection(true)}
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${s.probeStatus === 'probing' ? 'animate-spin' : ''}`}
                      strokeWidth={1.5}
                    />
                    <span>探测连接</span>
                  </ActionButton>
                </div>
              </section>

              {/* ② 服务商与凭证配置区（12 家第三方模型服务商 Logo 阵列） */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-[16px] font-semibold">第三方服务商与凭证</h2>
                  <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                    已接入 {PROVIDER_CATALOG.length} 个模型提供方 · 点击图标切换主连接
                  </span>
                </div>

                <div
                  className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5"
                  role="radiogroup"
                  aria-label="第三方模型服务商列表"
                >
                  {PROVIDER_CATALOG.map((p) => {
                    const active = savedProviderMeta.id === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => handleSelectProvider(p.id)}
                        className={`cf-card-interactive group flex flex-col justify-between p-3.5 text-left cursor-pointer ${
                          active
                            ? 'border-[var(--cf-orange)] ring-1 ring-[var(--cf-orange)]/25'
                            : 'hover:border-[var(--gsc-border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                          <span
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-[6px] border transition-colors duration-75 ${
                              active
                                ? 'bg-[var(--cf-orange-soft)] border-[var(--cf-orange)]/40 text-[var(--cf-orange)]'
                                : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] group-hover:text-[var(--gsc-ink-primary)]'
                            }`}
                          >
                            <ProviderLogo id={p.id} size={18} />
                          </span>
                          {active && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--cf-orange)]">
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-[var(--cf-orange)]"
                                aria-hidden="true"
                              />
                              <span>当前</span>
                            </span>
                          )}
                        </div>
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-[13px] font-medium text-[var(--gsc-ink-primary)] truncate">
                            {p.label}
                          </div>
                          <div className="text-[11px] text-[var(--gsc-ink-muted)] truncate">
                            {p.tag}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {showEmptyModelState ? (
                  <EmptyState
                    description="当前未配置任何外部模型密钥，对话操作流将停留在本地规则推演模式。"
                    actionLabel="填入密钥"
                    onAction={() => setEditingCredentials(true)}
                    secondaryLabel="启用纯本地演示引擎"
                    onSecondaryAction={() => handleSelectProvider('local_demo')}
                  />
                ) : (
                  <div className="cf-card p-5 space-y-4">
                    <form onSubmit={handleSaveCredentials} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label
                            htmlFor="model-select"
                            className="block text-[12px] text-[var(--gsc-ink-muted)]"
                          >
                            默认主模型
                          </label>
                          <select
                            id="model-select"
                            value={draftModelName}
                            onChange={(e) => setDraftModelName(e.target.value)}
                            className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
                          >
                            {activeProviderMeta.models.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="model-baseurl"
                            className="block text-[12px] text-[var(--gsc-ink-muted)]"
                          >
                            服务端点（Base URL）
                          </label>
                          <input
                            id="model-baseurl"
                            type="text"
                            value={draftBaseUrl}
                            onChange={(e) => setDraftBaseUrl(e.target.value)}
                            className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
                          />
                        </div>
                      </div>

                      {needsKey && (
                        <div className="space-y-1.5">
                          <label
                            htmlFor="model-apikey"
                            className="block text-[12px] text-[var(--gsc-ink-muted)]"
                          >
                            访问密钥（仅存本地演示存储，修改后将重设为未验证）
                          </label>
                          <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                              <input
                                id="model-apikey"
                                type={showKeyText ? 'text' : 'password'}
                                value={draftRawKey}
                                onChange={(e) => setDraftRawKey(e.target.value)}
                                placeholder={
                                  s.apiKeyMasked
                                    ? `当前已保存：${s.apiKeyMasked}（留空保持不变）`
                                    : '输入新的服务商密钥…'
                                }
                                className="cf-input-well w-full h-9 pl-3 pr-9 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
                              />
                              <button
                                type="button"
                                onClick={() => setShowKeyText((v) => !v)}
                                className="absolute right-2.5 top-2.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                                aria-label={showKeyText ? '隐藏密钥' : '显示密钥'}
                              >
                                {showKeyText ? (
                                  <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                                ) : (
                                  <Eye className="h-4 w-4" strokeWidth={1.5} />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <ActionButton type="submit" size="sm" variant="cf-primary">
                            保存配置
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            variant="outline"
                            disabled={s.probeStatus === 'probing'}
                            onClick={() => gscActions.probeModelConnection(false)}
                          >
                            模拟探测失败
                          </ActionButton>
                        </div>

                        {needsKey && s.keyConfigured && (
                          <ActionButton
                            size="sm"
                            variant="ghost"
                            onClick={() => gscActions.removeModelKey()}
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                            <span>移除密钥</span>
                          </ActionButton>
                        )}
                      </div>
                    </form>

                    {/* 内联探测反馈流（三枚渐变光球或明确诊断文字） */}
                    <div className="pt-3 border-t border-[var(--gsc-border)]">
                      {s.probeStatus === 'probing' ? (
                        <ThinkingOrbs label="正在向模型端点发送健康探测…" />
                      ) : (
                        <p
                          className="text-[12px]"
                          style={{
                            color: s.keyVerified
                              ? 'var(--gsc-emerald)'
                              : s.probeStatus === 'failed'
                              ? 'var(--gsc-crimson)'
                              : 'var(--gsc-amber)',
                          }}
                        >
                          {s.probeMessage}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </section>

              {/* ③ GSC 任务路由矩阵（44px 紧凑表格） */}
              <section className="space-y-3">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="text-[16px] font-semibold">任务路由矩阵</h2>
                  <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                    按工作台任务分工指定模型与严谨度
                  </span>
                </div>

                <div className="cf-card overflow-x-auto overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] text-[var(--gsc-ink-muted)]">
                        <th className="py-2.5 px-4 font-medium">工作台任务</th>
                        <th className="py-2.5 px-3 font-medium">绑定模型</th>
                        <th className="py-2.5 px-4 font-medium text-right">推演策略</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--gsc-border)] text-[13px]">
                      {(
                        [
                          {
                            key: 'drafting',
                            label: '材料梳理与起草',
                            hint: '生成 Cluster 定义草案、归组与重命名建议',
                          },
                          {
                            key: 'chat',
                            label: '对话操作流',
                            hint: '拆解 Plan 步骤、关联来源并起草提案',
                          },
                          {
                            key: 'contrast',
                            label: '跨视角对照（伴灵 Gamma）',
                            hint: '识别多文档冲突观点，给出反方质询',
                          },
                        ] as const
                      ).map((row) => {
                        const cfg = s.taskRoutes[row.key];
                        return (
                          <tr key={row.key} className="h-[44px]">
                            <td className="py-2.5 pl-4 pr-4">
                              <div className="font-medium text-[var(--gsc-ink-primary)]">
                                {row.label}
                              </div>
                              <div className="text-[11px] text-[var(--gsc-ink-muted)]">
                                {row.hint}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="inline-flex items-center gap-2">
                                <span
                                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-secondary)]"
                                  aria-hidden="true"
                                >
                                  <ProviderLogo id={findProviderByModel(cfg.model)} size={14} />
                                </span>
                                <select
                                  aria-label={`${row.label}绑定模型`}
                                  value={cfg.model}
                                  onChange={(e) =>
                                    gscActions.updateTaskRoute(row.key, {
                                      model: e.target.value,
                                    })
                                  }
                                  className="cf-input-well h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
                                >
                                  {ALL_ROUTE_MODELS.map((item) => (
                                    <option key={item.model} value={item.model}>
                                      {item.providerLabel} · {item.model}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </td>
                            <td className="py-2.5 pr-4 text-right">
                              <select
                                aria-label={`${row.label}推演策略`}
                                value={cfg.stance}
                                onChange={(e) =>
                                  gscActions.updateTaskRoute(row.key, {
                                    stance: e.target.value as TaskRouteConfig['stance'],
                                  })
                                }
                                className="cf-input-well h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                              >
                                {STANCE_OPTIONS.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                  边界约束：无论路由到哪一模型，所有产出均受提案状态锁约束，未经你裁决不会直接改写 Cluster 事实。
                </p>
              </section>

              {/* ④ 模型切换提案（体现机器只提议、人裁决才生效） */}
              {s.modelSuggestion.status === 'pending' && (
                <section className="cf-card border-[var(--gsc-tau)]/55 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                      路由优化建议
                    </span>
                    <PendingMarker />
                  </div>
                  <div className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                    {s.modelSuggestion.title}
                  </div>
                  <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                    {s.modelSuggestion.reason}
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <ActionButton
                      size="sm"
                      variant="tau"
                      onClick={() => gscActions.adjudicateModelSuggestion('accepted')}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>采用</span>
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="outline"
                      onClick={() => gscActions.adjudicateModelSuggestion('rejected')}
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>不用</span>
                    </ActionButton>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* 2. 标签体系（支持增删值 + 自动标牌提案开关） */}
          {/* ============================================================== */}
          {activeSection === 'tags' && (
            <div className="space-y-6">
              <section className="cf-card p-6 space-y-5">
                <div className="space-y-1">
                  <h2 className="text-[16px] font-semibold">标签体系（定义列表）</h2>
                  <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                    统一工作台内材料与结构化对象的标签词表，供人工归类与机器提案引用。
                  </p>
                </div>

                <dl className="divide-y divide-[var(--gsc-border)]">
                  {s.tags.map((group) => (
                    <div key={group.key} className="py-4 space-y-2.5">
                      <dt className="text-[13px] font-semibold text-[var(--gsc-ink-primary)]">
                        {group.key}
                      </dt>
                      <dd className="space-y-2.5">
                        <div className="flex flex-wrap gap-2">
                          {group.values.map((val) => (
                            <span
                              key={val}
                              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 py-1 text-[12px] text-[var(--gsc-ink-primary)]"
                            >
                              <span>{val}</span>
                              {group.key !== '四轴维度' && (
                                <button
                                  type="button"
                                  onClick={() => gscActions.removeTagValue(group.key, val)}
                                  className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                                  aria-label={`移除标签 ${val}`}
                                >
                                  <X className="h-3 w-3" strokeWidth={1.5} />
                                </button>
                              )}
                            </span>
                          ))}
                        </div>

                        {group.key !== '四轴维度' && (
                          <div className="flex items-center gap-2 max-w-[320px]">
                            <input
                              type="text"
                              value={newTagInputs[group.key] ?? ''}
                              onChange={(e) =>
                                setNewTagInputs((prev) => ({
                                  ...prev,
                                  [group.key]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && (newTagInputs[group.key] ?? '').trim()) {
                                  e.preventDefault();
                                  gscActions.addTagValue(
                                    group.key,
                                    newTagInputs[group.key] ?? ''
                                  );
                                  setNewTagInputs((prev) => ({ ...prev, [group.key]: '' }));
                                }
                              }}
                              placeholder={`为「${group.key}」新增词条…`}
                              className="cf-input-well flex-1 h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                            />
                            <ActionButton
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                gscActions.addTagValue(
                                  group.key,
                                  newTagInputs[group.key] ?? ''
                                );
                                setNewTagInputs((prev) => ({ ...prev, [group.key]: '' }));
                              }}
                            >
                              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                              <span>添加</span>
                            </ActionButton>
                          </div>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section className="cf-card px-6 py-4">
                <ToggleRow
                  title="导入材料时自动起草标签建议"
                  description="开启后新导入的材料会生成“待确认”标签提案，依然需要你点击采用。"
                  checked={s.autoTagProposals}
                  onToggle={() =>
                    gscActions.updateSettings({ autoTagProposals: !s.autoTagProposals })
                  }
                />
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* 3. 工作台偏好（外观、动效、默认落点、防误触） */}
          {/* ============================================================== */}
          {activeSection === 'preferences' && (
            <div className="space-y-6">
              <section className="cf-card p-6 space-y-4">
                <h2 className="text-[16px] font-semibold">外观与动效</h2>

                <div className="flex items-center justify-between gap-4 py-1">
                  <div>
                    <div className="text-[14px] font-medium">界面主题</div>
                    <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                      Cloudflare 纯白浅色与深邃冷黑双主题，保留伴灵提案识别色
                    </div>
                  </div>
                  <div
                    className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5"
                    style={{ boxShadow: 'var(--gsc-well-inset)' }}
                  >
                    {(
                      [
                        { id: 'light', label: '浅色纸墨' },
                        { id: 'dark', label: '深邃冷黑' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => gscActions.updateSettings({ theme: opt.id })}
                        className={`px-3 h-7 rounded-[4px] text-[12px] cursor-pointer transition-all duration-75 ${
                          s.theme === opt.id
                            ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                            : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-[var(--gsc-border)] pt-2 divide-y divide-[var(--gsc-border)]">
                  <ToggleRow
                    title="减少动态效果"
                    description="关闭页面转场位移、数字滚动计数及思考试球脉冲，即时响应。"
                    checked={s.reduceMotion}
                    onToggle={() => {
                      gscActions.updateSettings({ reduceMotion: !s.reduceMotion });
                      flashSaved();
                    }}
                  />
                  <div className="flex min-h-[44px] items-center justify-between gap-4 py-2.5">
                    <div>
                      <div className="text-[14px] font-medium">启动默认落点</div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        进入工作台时优先呈现的视图
                      </div>
                    </div>
                    <select
                      aria-label="启动默认落点"
                      value={s.defaultLanding}
                      onChange={(e) => {
                        gscActions.updateSettings({
                          defaultLanding: e.target.value as typeof s.defaultLanding,
                        });
                        flashSaved();
                      }}
                      className="cf-input-well h-8 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                    >
                      <option value="/">开始（一句话 + 输入框）</option>
                      <option value="/overview">概览（今日动态 + 待裁决）</option>
                      <option value="/clusters/cluster_001">「智能床垫」产品线</option>
                    </select>
                  </div>
                </div>
              </section>

              <section className="cf-card p-6 space-y-2">
                <h2 className="text-[16px] font-semibold pb-2">人机裁决与工作流保护</h2>
                <div className="divide-y divide-[var(--gsc-border)]">
                  <div className="flex flex-wrap min-h-[44px] items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5 min-w-0 max-w-[460px]">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        裁决闸门策略（分级治理）
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        分级治理下，随手投喂的碎片先存为可撤回草稿；仅修改 Cluster 定义或对外共享时触发严格待确认。
                      </div>
                    </div>
                    <div
                      className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0"
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                    >
                      {(
                        [
                          { id: 'tiered', label: '分级治理（推荐）' },
                          { id: 'strict', label: '严格全锁' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            gscActions.updateSettings({ governanceMode: opt.id });
                            flashSaved(`已切至「${opt.label}」`);
                          }}
                          className={`px-3 h-7 rounded-[4px] text-[12px] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-75 ${
                            s.governanceMode === opt.id
                              ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <ToggleRow
                    title="低置信度提案醒目标注"
                    description="机器按文件名或弱规则生成的重命名建议标出黄色警示，降低误点采用。"
                    checked={s.lowConfidenceGuard}
                    onToggle={() => {
                      gscActions.updateSettings({
                        lowConfidenceGuard: !s.lowConfidenceGuard,
                      });
                      flashSaved();
                    }}
                  />
                  <ToggleRow
                    title="对话流默认展开计划卡步骤"
                    description="进入对话时直接展开 ≤ 5 步执行清单，便于检查每步来源与撤销。"
                    checked={s.expandPlanByDefault}
                    onToggle={() => {
                      gscActions.updateSettings({
                        expandPlanByDefault: !s.expandPlanByDefault,
                      });
                      flashSaved();
                    }}
                  />
                  <ToggleRow
                    title="在 1280px 窄屏自动收起 Cluster 左栏"
                    description="优先保障中间“理解与能力问题”区不低于 560pt 阅读宽度。"
                    checked={s.rememberLeftCollapsed}
                    onToggle={() => {
                      gscActions.updateSettings({
                        rememberLeftCollapsed: !s.rememberLeftCollapsed,
                      });
                      flashSaved();
                    }}
                  />
                </div>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* 4. 账户与伴灵 */}
          {/* ============================================================== */}
          {activeSection === 'account' && (
            <section className="cf-card p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-[16px] font-semibold">账户与伴灵</h2>
                  <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                    所有身份仅存在于本机工作台，不联网注册或上传个人画像。
                  </p>
                </div>
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => navigate('/login')}
                >
                  切换 / 注册本地账户
                </ActionButton>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[12px] text-[var(--gsc-ink-muted)]" htmlFor="acct-name">
                    本地账户名称
                  </label>
                  <input
                    id="acct-name"
                    type="text"
                    value={s.localAccountName}
                    onChange={(e) =>
                      gscActions.updateSettings({ localAccountName: e.target.value })
                    }
                    className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[12px] text-[var(--gsc-ink-muted)]" htmlFor="comp-name">
                    主伴灵称呼
                  </label>
                  <input
                    id="comp-name"
                    type="text"
                    value={s.companionName}
                    onChange={(e) =>
                      gscActions.updateSettings({ companionName: e.target.value })
                    }
                    className="cf-input-well w-full h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--gsc-border)]">
                <div className="cf-panel p-4 flex items-start gap-3">
                  <TauSpirit size={40} className="shrink-0" />
                  <div className="space-y-1">
                    <div className="text-[13px] font-semibold">
                      伴灵 {s.companionName}（主）
                    </div>
                    <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                      承担空态引导、思考态光球与“待确认”提案发起。
                    </p>
                  </div>
                </div>
                <div className="cf-panel p-4 flex items-start gap-3">
                  <GammaSpirit size={40} className="shrink-0" />
                  <div className="space-y-1">
                    <div className="text-[13px] font-semibold">伴灵 Gamma（备）</div>
                    <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                      在多文档观点冲突时切入提供“另一个视角”。
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t border-[var(--gsc-border)] pt-2">
                <ToggleRow
                  title="文档结论冲突时唤醒伴灵 Gamma 提示"
                  description="例如检测到《架构备忘 A》与《架构备忘 B》立论相反时，自动保留双视角而非强行合并。"
                  checked={s.gammaContrastAlert}
                  onToggle={() =>
                    gscActions.updateSettings({
                      gammaContrastAlert: !s.gammaContrastAlert,
                    })
                  }
                />
              </div>
            </section>
          )}

          {/* ============================================================== */}
          {/* 5. 快捷键与存储 */}
          {/* ============================================================== */}
          {activeSection === 'storage' && (
            <div className="space-y-6">
              <section className="cf-card p-6 space-y-4">
                <h2 className="text-[16px] font-semibold">键盘快捷键</h2>
                <dl className="divide-y divide-[var(--gsc-border)] text-[13px]">
                  {[
                    { key: 'Esc', desc: '关闭当前打开的裁决浮层、新建 Cluster 弹层或引用面板' },
                    { key: '← / →', desc: '在「概览」Cluster 视图或横滑区切换焦点 Cluster' },
                    { key: '@', desc: '在对话输入框中呼出条目 / Cluster / 提案引用选择器' },
                    { key: '鼠标滚轮', desc: '在「用户画像」画布中平滑缩放 L0–L3 四个层级' },
                  ].map((item) => (
                    <div key={item.key} className="flex items-center justify-between gap-4 py-2.5">
                      <dt className="font-mono-tabular text-[12px] font-medium px-2 py-0.5 rounded-[4px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] shadow-[var(--shadow-btn-secondary)]">
                        {item.key}
                      </dt>
                      <dd className="text-[var(--gsc-ink-secondary)] text-right">
                        {item.desc}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section className="cf-card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-[16px] font-semibold">本地存储快照</h2>
                    <p className="mt-0.5 text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                      当前浏览器 localStorage 占用约 {storageSizeKb} KB · 共 {store.items.length} 条目 / {store.clusters.length} Cluster
                    </p>
                  </div>
                  <ActionButton size="sm" variant="outline" onClick={handleExportSettingsSnapshot}>
                    <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>导出设置快照</span>
                  </ActionButton>
                </div>
                {snapshotNotice && (
                  <p className="text-[12px] text-[var(--gsc-ink-primary)]">{snapshotNotice}</p>
                )}
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* 6. 产品自述（嵌入设置子页面） */}
          {/* ============================================================== */}
          {activeSection === 'docs' && <DocsPage embedded />}

          {/* ============================================================== */}
          {/* 7. 危险区 */}
          {/* ============================================================== */}
          {activeSection === 'danger' && (
            <section className="rounded-[8px] border border-[var(--gsc-crimson)]/40 bg-[var(--gsc-crimson-soft)] p-6 space-y-4 shadow-[var(--shadow-card)]">
              <div className="flex items-center gap-2 text-[var(--gsc-crimson)]">
                <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
                <h2 className="text-[16px] font-semibold">危险区</h2>
              </div>
              <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
                清空本地工作台数据将移除所有 Cluster、条目与提案（可用于验证全站空态表现）。之后可随时点击“恢复演示默认数据”。
              </p>

              <div className="flex flex-wrap gap-2">
                <ActionButton
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmClearOpen(true)}
                >
                  清空全部数据
                </ActionButton>
                <ActionButton
                  variant="outline"
                  size="sm"
                  onClick={() => gscActions.resetDemoData()}
                >
                  恢复演示默认数据
                </ActionButton>
              </div>

              {confirmClearOpen && (
                <div className="cf-card p-4 space-y-3 border-[var(--gsc-crimson)]/50">
                  <div className="text-[13px] font-medium">
                    二次确认：请输入 <span className="font-mono-tabular font-semibold">GSC</span> 以清空全部本地数据
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={confirmText}
                      onChange={(e) => setConfirmText(e.target.value)}
                      placeholder="输入 GSC"
                      className="cf-input-well h-9 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[13px] focus:outline-none focus:border-[var(--gsc-crimson)]"
                    />
                    <ActionButton
                      variant="danger"
                      size="sm"
                      disabled={confirmText.trim() !== 'GSC'}
                      onClick={() => {
                        gscActions.clearAllData();
                        setConfirmClearOpen(false);
                        setConfirmText('');
                      }}
                    >
                      立即清空
                    </ActionButton>
                    <ActionButton
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setConfirmClearOpen(false);
                        setConfirmText('');
                      }}
                    >
                      放弃
                    </ActionButton>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
