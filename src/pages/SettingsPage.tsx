import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Crown,
  Download,
  Eye,
  EyeOff,
  Globe,
  Languages,
  Layers,
  Lock,
  PanelRight,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlink,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { GammaSpirit, TauSpirit, ThinkingOrbs } from '../components/brand/BrandAssets';
import { PROVIDER_CATALOG, ProviderLogo } from '../components/brand/ProviderLogos';
import {
  ActionButton,
  EmptyState,
  PendingMarker,
  SegmentedControl,
  emitTactileToast,
} from '../components/ui/Primitives';
import { MODEL_TIERS, getPlanSpec } from '../data/plans';
import { getLocaleStrings } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type {
  AppLanguage,
  ExtensionCaptureMode,
  ModelProviderId,
  TaskRouteConfig,
} from '../types/gsc';
import { formatRelativeTime } from '../utils/time';
import { DocsPage } from './DocsPage';

export type SettingsSectionId =
  | 'general'
  | 'model'
  | 'preferences'
  | 'tags'
  | 'account'
  | 'integrations'
  | 'storage'
  | 'docs'
  | 'danger';

interface SettingsPageProps {
  initialSection?: SettingsSectionId;
}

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
  initialSection = 'general',
}) => {
  const store = useGscStore();
  const s = store.settings;
  const ext = store.extensionGateway;
  const t = getLocaleStrings(s.language);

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

  // Danger zone & backup state
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [snapshotNotice, setSnapshotNotice] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const flashSaved = (msg?: string) => {
    setSavedNotice(msg ?? t.settings.savedToast);
  };

  useEffect(() => {
    if (!savedNotice) return;
    const timer = window.setTimeout(() => setSavedNotice(null), 2400);
    return () => window.clearTimeout(timer);
  }, [savedNotice]);

  const sub = store.subscription;
  const planSpec = getPlanSpec(sub.plan);
  const canCustomApi = planSpec.allowCustomApi;
  const activeTier = s.modelTier ?? 'heavy';
  const isCustomApiMode = s.modelSourceMode === 'custom_api' && canCustomApi;

  const activeProviderMeta =
    PROVIDER_CATALOG.find((p) => p.id === draftProviderId) ?? PROVIDER_CATALOG[0];

  const savedProviderMeta =
    PROVIDER_CATALOG.find((p) => p.id === s.providerId) ?? PROVIDER_CATALOG[0];

  const handleSelectProvider = (pid: ModelProviderId) => {
    if (!canCustomApi) {
      emitTactileToast('自定义外部模型仅限 Plus 及以上套餐使用', 'info');
      navigate('/billing?plan=plus');
      return;
    }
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
    if (!canCustomApi) {
      emitTactileToast('升级至 Plus 及以上套餐后可绑定自有 API 密钥', 'info');
      navigate('/billing?plan=plus');
      return;
    }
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
    setSnapshotNotice(t.settings.storage.settingsSnapshotDone);
  };

  const handleExportFullWorkspace = () => {
    const safeStore = {
      exportedAt: new Date().toISOString(),
      users: store.users,
      items: store.items,
      clusters: store.clusters,
      proposals: store.proposals,
      events: store.events,
      settings: { ...s, apiKeyMasked: s.keyConfigured ? '[REDACTED]' : '' },
      extensionGateway: store.extensionGateway,
    };
    const blob = new Blob([JSON.stringify(safeStore, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gsc-workspace-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    setSnapshotNotice(t.settings.storage.workspaceSnapshotDone);
  };

  const navItems: Array<{ id: SettingsSectionId; label: string }> = [
    { id: 'general', label: t.settings.sections.general },
    { id: 'model', label: t.settings.sections.model },
    { id: 'preferences', label: t.settings.sections.preferences },
    { id: 'tags', label: t.settings.sections.tags },
    { id: 'account', label: t.settings.sections.account },
    { id: 'integrations', label: t.settings.sections.integrations },
    { id: 'storage', label: t.settings.sections.storage },
    { id: 'docs', label: t.settings.sections.docs },
    { id: 'danger', label: t.settings.sections.danger },
  ];

  const needsKey = savedProviderMeta.needsKey;
  const showEmptyModelState = needsKey && !s.keyConfigured && !editingCredentials;

  return (
    <div className="gsc-page-enter max-w-[1040px] space-y-6 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">{t.settings.pageTitle}</h1>
          <p className="mt-1 text-[13px] text-[var(--gsc-ink-muted)]">
            {t.settings.pageSubtitle}
          </p>
        </div>
        {savedNotice && (
          <div className="cf-card inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-[var(--gsc-ink-primary)]">
            <Check className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={1.75} />
            <span>{savedNotice}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[206px_1fr] gap-8">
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
          {/* 0. 语言与外观（语言切换、时间格式、昼夜主题、字体与字号密度） */}
          {/* ============================================================== */}
          {activeSection === 'general' && (
            <div className="space-y-6">
              <section className="cf-card p-6 space-y-5">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-2 text-[var(--cf-blue)]">
                    <Languages className="h-4 w-4" strokeWidth={1.7} />
                  </div>
                  <div className="space-y-0.5">
                    <h2 className="text-[16px] font-semibold">
                      {t.settings.general.languageHeading}
                    </h2>
                    <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                      {t.settings.general.languageDesc}
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-[var(--gsc-border)]">
                  {/* 界面语言切换 */}
                  <div className="flex flex-wrap items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.settings.general.interfaceLanguage}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.general.interfaceLanguageHint}
                      </div>
                    </div>

                    <div
                      className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0"
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                      role="radiogroup"
                      aria-label={t.settings.general.interfaceLanguage}
                    >
                      {(
                        [
                          { id: 'zh-CN', label: '简体中文' },
                          { id: 'zh-TW', label: '繁體中文' },
                          { id: 'en-US', label: 'English' },
                        ] as const
                      ).map((langOpt) => (
                        <button
                          key={langOpt.id}
                          type="button"
                          role="radio"
                          aria-checked={s.language === langOpt.id}
                          onClick={() => {
                            gscActions.updateSettings({
                              language: langOpt.id as AppLanguage,
                            });
                            flashSaved(
                              langOpt.id === 'en-US'
                                ? 'Language switched to English'
                                : langOpt.id === 'zh-TW'
                                ? '已切換為繁體中文'
                                : '已切换为简体中文'
                            );
                          }}
                          className={`px-3 h-7 rounded-[4px] text-[12px] whitespace-nowrap cursor-pointer transition-all duration-75 ${
                            s.language === langOpt.id
                              ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {langOpt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 时间格式 */}
                  <div className="flex flex-wrap items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.settings.general.dateFormat}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.general.dateFormatHint} · 示例：
                        <span className="font-mono-tabular text-[var(--gsc-ink-secondary)] ml-1">
                          {formatRelativeTime('2026-11-30T09:15:00.000Z')}
                        </span>
                      </div>
                    </div>

                    <select
                      aria-label={t.settings.general.dateFormat}
                      value={s.dateFormat}
                      onChange={(e) => {
                        gscActions.updateSettings({
                          dateFormat: e.target.value as 'relative' | 'absolute',
                        });
                        flashSaved();
                      }}
                      className="cf-input-well h-8 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                    >
                      <option value="relative">{t.settings.general.dateRelative}</option>
                      <option value="absolute">{t.settings.general.dateAbsolute}</option>
                    </select>
                  </div>
                </div>
              </section>

              <section className="cf-card p-6 space-y-5">
                <div className="space-y-0.5">
                  <h2 className="text-[16px] font-semibold">
                    {t.settings.general.appearanceHeading}
                  </h2>
                  <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                    {t.settings.general.appearanceDesc}
                  </p>
                </div>

                <div className="divide-y divide-[var(--gsc-border)]">
                  {/* 昼夜主题（含跟随系统） */}
                  <div className="flex flex-wrap items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.settings.general.themeLabel}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.general.themeHint}
                      </div>
                    </div>

                    <div
                      className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0"
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                    >
                      {(
                        [
                          { id: 'light', label: t.settings.general.themeLight },
                          { id: 'dark', label: t.settings.general.themeDark },
                          { id: 'system', label: t.settings.general.themeSystem },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            gscActions.updateSettings({ themeMode: opt.id });
                            flashSaved();
                          }}
                          className={`px-3 h-7 rounded-[4px] text-[12px] whitespace-nowrap cursor-pointer transition-all duration-75 ${
                            s.themeMode === opt.id
                              ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 英文排版字体 */}
                  <div className="flex flex-wrap items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.settings.general.englishFontLabel}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.general.englishFontHint}
                      </div>
                    </div>

                    <div
                      className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0"
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                    >
                      {(
                        [
                          { id: 'sans', label: t.settings.general.fontSans },
                          { id: 'manrope', label: t.settings.general.fontManrope },
                          { id: 'system', label: t.settings.general.fontSystem },
                          { id: 'serif', label: t.settings.general.fontSerif },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            gscActions.updateSettings({ englishFontStyle: opt.id });
                            flashSaved();
                          }}
                          className={`px-3 h-7 rounded-[4px] text-[12px] whitespace-nowrap cursor-pointer transition-all duration-75 ${
                            s.englishFontStyle === opt.id
                              ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 阅读字号密度 */}
                  <div className="flex flex-wrap items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.settings.general.densityLabel}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.general.densityHint}
                      </div>
                    </div>

                    <div
                      className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0"
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                    >
                      {(
                        [
                          { id: 'compact', label: t.settings.general.densityCompact },
                          { id: 'comfortable', label: t.settings.general.densityComfortable },
                          { id: 'spacious', label: t.settings.general.densitySpacious },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            gscActions.updateSettings({ fontDensity: opt.id });
                            flashSaved();
                          }}
                          className={`px-3 h-7 rounded-[4px] text-[12px] whitespace-nowrap cursor-pointer transition-all duration-75 ${
                            s.fontDensity === opt.id
                              ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* 1. 模型与路由 */}
          {/* ============================================================== */}
          {activeSection === 'model' && (
            <div className="space-y-6">
              {/* ① 默认托管 DeepSeek 挡位与额度 */}
              <section className="cf-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {isCustomApiMode ? (
                      <ProviderLogo id={savedProviderMeta.id} size={36} />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--gsc-border)] bg-[var(--cf-orange-soft)] text-[var(--cf-orange)]">
                        <Layers className="h-4.5 w-4.5" strokeWidth={2.2} />
                      </div>
                    )}
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {isCustomApiMode
                          ? '当前使用自定义外部 API 路由'
                          : '默认内置挡位（Default） · Fast / Heavy / MAX'}
                      </div>
                      <div className="text-[15px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                        {isCustomApiMode
                          ? `${savedProviderMeta.label} · ${s.modelName}`
                          : `Default · ${
                              activeTier === 'fast'
                                ? 'Fast'
                                : activeTier === 'max'
                                ? 'MAX'
                                : 'Heavy'
                            }`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-tabular text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                      方案：{planSpec.name}
                    </span>
                    <ActionButton
                      size="sm"
                      variant={canCustomApi ? 'outline' : 'cf-primary'}
                      onClick={() => navigate('/billing')}
                    >
                      <Crown className="h-3.5 w-3.5" />
                      <span>{canCustomApi ? '管理额度与账单' : '升级 Plus 扩容与解锁 API'}</span>
                    </ActionButton>
                  </div>
                </div>

                {/* Fast / Heavy / MAX 直接切换卡片 */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {MODEL_TIERS.map((tier) => {
                    const usage = sub.tierUsage[tier.id];
                    const active = !isCustomApiMode && activeTier === tier.id;
                    const pct = Math.min(
                      100,
                      Math.round((usage.used / Math.max(1, usage.limit)) * 100)
                    );
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => {
                          gscActions.selectModelTier(tier.id);
                          flashSaved(`已切换至 Default · ${tier.label} 挡位`);
                        }}
                        className={`rounded-[10px] border p-3.5 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[var(--cf-orange)] bg-[var(--gsc-surface-muted)]/60 ring-1 ring-[var(--cf-orange)]/25'
                            : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/25 hover:border-[var(--gsc-border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13.5px] font-bold text-[var(--gsc-ink-primary)]">
                            {tier.label}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)]">
                            {tier.engineLabel}
                          </span>
                        </div>
                        <div className="mt-1 text-[11.5px] text-[var(--gsc-ink-muted)] line-clamp-1">
                          {tier.description}
                        </div>
                        <div className="mt-2.5 h-1.5 w-full rounded-full bg-[var(--gsc-border)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--cf-orange)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                          <span>
                            {usage.used} / {usage.limit} 次
                          </span>
                          {active && (
                            <span className="font-sans font-semibold text-[var(--cf-orange)]">
                              当前默认
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* ② 第三方服务商与自定义 API 凭证区（仅 Plus 及以上解锁） */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[16px] font-semibold">自定义第三方 API 与端点</h2>
                    {!canCustomApi && (
                      <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--cf-orange)]">
                        <Lock className="h-3 w-3" />
                        <span>仅 Plus 及以上可用</span>
                      </span>
                    )}
                  </div>
                  <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                    支持 {PROVIDER_CATALOG.length} 个主流模型与本地 Ollama
                  </span>
                </div>

                {!canCustomApi ? (
                  <div className="cf-card p-6 space-y-4 border-[var(--gsc-border-strong)]">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1.5 max-w-[560px]">
                        <div className="flex items-center gap-2 text-[15px] font-bold text-[var(--gsc-ink-primary)]">
                          <Lock className="h-4 w-4 text-[var(--cf-orange)]" />
                          <span>升级至 Plus 解锁自定义 API 密钥与多模型路由</span>
                        </div>
                        <p className="text-[12.5px] text-[var(--gsc-ink-secondary)] leading-relaxed">
                          当前为 Free 免费版，内置 DeepSeek Fast / Heavy / MAX 挡位可直接使用。如需接入个人 OpenAI、Anthropic Claude、Google Gemini、Kimi 或本地 Ollama 端点，请先升级至 Plus 或 Pro 套餐。
                        </p>
                      </div>
                      <ActionButton
                        size="md"
                        variant="cf-primary"
                        onClick={() => navigate('/billing?plan=plus')}
                      >
                        <Crown className="h-4 w-4" />
                        <span>升级 Plus（¥68/月）</span>
                      </ActionButton>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 opacity-60">
                      {PROVIDER_CATALOG.slice(0, 8).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => navigate('/billing?plan=plus')}
                          className="flex items-center gap-2 rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/40 px-3 py-2 text-left cursor-pointer hover:opacity-90 transition-opacity"
                        >
                          <ProviderLogo id={p.id} size={18} />
                          <span className="text-[12px] font-medium text-[var(--gsc-ink-secondary)] truncate">
                            {p.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="cf-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 text-[12px]">
                        <span className="text-[var(--gsc-ink-secondary)]">
                          自有密钥：{s.keyConfigured ? '已配置' : '未配置'}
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
                          <ProviderLogo id={p.id} size={30} />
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
                          <div className="text-[13px] font-semibold text-[var(--gsc-ink-primary)] truncate">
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
                  </>
                )}
              </section>

              {/* ③ GSC 任务路由矩阵 */}
              <section className="space-y-3">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="text-[16px] font-semibold">任务路由矩阵</h2>
                  <span className="text-[12px] text-[var(--gsc-ink-muted)]">
                    {canCustomApi
                      ? '按工作台任务分工指定模型与严谨度'
                      : '当前绑定 DeepSeek Fast / Heavy / MAX 默认路由'}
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
                                <ProviderLogo id={findProviderByModel(cfg.model)} size={22} />
                                <select
                                  aria-label={`${row.label}绑定模型`}
                                  disabled={!canCustomApi}
                                  value={cfg.model}
                                  onChange={(e) =>
                                    gscActions.updateTaskRoute(row.key, {
                                      model: e.target.value,
                                    })
                                  }
                                  className="cf-input-well h-8 px-2.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)] disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                  {PROVIDER_CATALOG.map((provider) => (
                                    <optgroup key={provider.id} label={provider.label}>
                                      {provider.models.map((model) => (
                                        <option key={model} value={model}>
                                          {model}
                                        </option>
                                      ))}
                                    </optgroup>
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

              {/* ④ 模型切换提案 */}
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
          {/* 2. 工作流与通知偏好 */}
          {/* ============================================================== */}
          {activeSection === 'preferences' && (
            <div className="space-y-6">
              <section className="cf-card p-6 space-y-3">
                <h2 className="text-[16px] font-semibold">
                  {t.settings.preferences.motionAndLandingHeading}
                </h2>

                <div className="divide-y divide-[var(--gsc-border)]">
                  <ToggleRow
                    title={t.settings.preferences.reduceMotion}
                    description={t.settings.preferences.reduceMotionHint}
                    checked={s.reduceMotion}
                    onToggle={() => {
                      gscActions.updateSettings({ reduceMotion: !s.reduceMotion });
                      flashSaved();
                    }}
                  />
                  <ToggleRow
                    title={t.settings.preferences.toastLabel}
                    description={t.settings.preferences.toastHint}
                    checked={s.toastNotifications}
                    onToggle={() => {
                      gscActions.updateSettings({
                        toastNotifications: !s.toastNotifications,
                      });
                      flashSaved();
                    }}
                  />
                  <ToggleRow
                    title={t.settings.preferences.sidebarBadgeLabel}
                    description={t.settings.preferences.sidebarBadgeHint}
                    checked={s.sidebarPendingBadge}
                    onToggle={() => {
                      gscActions.updateSettings({
                        sidebarPendingBadge: !s.sidebarPendingBadge,
                      });
                      flashSaved();
                    }}
                  />
                  <div className="flex min-h-[44px] items-center justify-between gap-4 py-2.5">
                    <div>
                      <div className="text-[14px] font-medium">
                        {t.settings.preferences.defaultLanding}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.preferences.defaultLandingHint}
                      </div>
                    </div>
                    <select
                      aria-label={t.settings.preferences.defaultLanding}
                      value={s.defaultLanding}
                      onChange={(e) => {
                        gscActions.updateSettings({
                          defaultLanding: e.target.value as typeof s.defaultLanding,
                        });
                        flashSaved();
                      }}
                      className="cf-input-well h-8 px-3 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[12px] focus:outline-none focus:border-[var(--cf-orange)]"
                    >
                      <option value="/">{t.settings.preferences.landingStart}</option>
                      <option value="/overview">
                        {t.settings.preferences.landingOverview}
                      </option>
                      <option value="/clusters/cluster_001">
                        {t.settings.preferences.landingCluster}
                      </option>
                    </select>
                  </div>
                </div>
              </section>

              <section className="cf-card p-6 space-y-2">
                <h2 className="text-[16px] font-semibold pb-2">
                  {t.settings.preferences.governanceHeading}
                </h2>
                <div className="divide-y divide-[var(--gsc-border)]">
                  <div className="flex flex-wrap min-h-[44px] items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5 min-w-0 max-w-[460px]">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.settings.preferences.governanceMode}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.preferences.governanceModeHint}
                      </div>
                    </div>
                    <div
                      className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0"
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                    >
                      {(
                        [
                          { id: 'tiered', label: t.settings.preferences.governanceTiered },
                          { id: 'strict', label: t.settings.preferences.governanceStrict },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            gscActions.updateSettings({ governanceMode: opt.id });
                            flashSaved();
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

                  <div className="flex flex-wrap min-h-[44px] items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.settings.preferences.undoWindow}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.preferences.undoWindowHint}
                      </div>
                    </div>
                    <div
                      className="inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0"
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                    >
                      {([5, 10, 30] as const).map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => {
                            gscActions.updateSettings({ undoWindowSeconds: sec });
                            flashSaved();
                          }}
                          className={`px-3 h-7 rounded-[4px] font-mono-tabular text-[12px] cursor-pointer transition-all duration-75 ${
                            s.undoWindowSeconds === sec
                              ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>

                  <ToggleRow
                    title={t.settings.preferences.lowConfidence}
                    description={t.settings.preferences.lowConfidenceHint}
                    checked={s.lowConfidenceGuard}
                    onToggle={() => {
                      gscActions.updateSettings({
                        lowConfidenceGuard: !s.lowConfidenceGuard,
                      });
                      flashSaved();
                    }}
                  />
                  <ToggleRow
                    title={t.settings.preferences.expandPlan}
                    description={t.settings.preferences.expandPlanHint}
                    checked={s.expandPlanByDefault}
                    onToggle={() => {
                      gscActions.updateSettings({
                        expandPlanByDefault: !s.expandPlanByDefault,
                      });
                      flashSaved();
                    }}
                  />
                  <ToggleRow
                    title={t.settings.preferences.narrowCollapse}
                    description={t.settings.preferences.narrowCollapseHint}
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

              <section className="cf-card p-6 space-y-2">
                <h2 className="text-[16px] font-semibold pb-2">
                  {t.settings.preferences.checkInHeading}
                </h2>
                <div className="divide-y divide-[var(--gsc-border)]">
                  <ToggleRow
                    title={t.settings.preferences.checkInEnabled}
                    description={t.settings.preferences.checkInEnabledHint}
                    checked={Boolean(s.checkInEnabled)}
                    onToggle={() => {
                      gscActions.updateSettings({
                        checkInEnabled: !s.checkInEnabled,
                      });
                      flashSaved();
                    }}
                  />

                  <div className="flex flex-wrap min-h-[44px] items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                        {t.settings.preferences.checkInInterval}
                      </div>
                      <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.preferences.checkInIntervalHint}
                      </div>
                    </div>
                    <div
                      className={`inline-flex rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5 shrink-0 ${
                        !s.checkInEnabled ? 'opacity-50' : ''
                      }`}
                      style={{ boxShadow: 'var(--gsc-well-inset)' }}
                    >
                      {([15, 30, 60] as const).map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          disabled={!s.checkInEnabled}
                          onClick={() => {
                            gscActions.updateSettings({ checkInIntervalMinutes: mins });
                            flashSaved();
                          }}
                          className={`px-3 h-7 rounded-[4px] font-mono-tabular text-[12px] cursor-pointer disabled:cursor-not-allowed transition-all duration-75 ${
                            (s.checkInIntervalMinutes ?? 30) === mins
                              ? 'bg-[var(--cf-orange)] text-white font-medium shadow-[var(--shadow-btn-primary)]'
                              : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {mins} {t.settings.preferences.checkInMinutes}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* 3. 标签体系 */}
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
          {/* 4. 账户与伴灵 */}
          {/* ============================================================== */}
          {activeSection === 'account' && (
            <div className="space-y-6">
              {/* 当前订阅方案与额度摘要 */}
              <section className="cf-card p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <Crown
                    className={`h-5 w-5 shrink-0 ${
                      canCustomApi ? 'text-[var(--gsc-emerald)]' : 'text-[var(--cf-orange)]'
                    }`}
                  />
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-[14.5px] font-bold text-[var(--gsc-ink-primary)]">
                      当前订阅：{planSpec.name} 套餐
                    </div>
                    <div className="text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                      DeepSeek Fast {sub.tierUsage.fast.used}/{sub.tierUsage.fast.limit} · Heavy{' '}
                      {sub.tierUsage.heavy.used}/{sub.tierUsage.heavy.limit} · MAX{' '}
                      {sub.tierUsage.max.used}/{sub.tierUsage.max.limit}
                    </div>
                  </div>
                </div>
                <ActionButton
                  size="sm"
                  variant={canCustomApi ? 'outline' : 'cf-primary'}
                  onClick={() => navigate('/billing')}
                >
                  <span>{canCustomApi ? '管理订阅与账单' : '升级 Plus 套餐'}</span>
                </ActionButton>
              </section>

              <section className="cf-card p-6 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="text-[16px] font-semibold">{t.settings.account.heading}</h2>
                    <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                      {t.settings.account.desc}
                    </p>
                  </div>
                  <ActionButton
                    size="sm"
                    variant="outline"
                    onClick={() => navigate('/login')}
                  >
                    {t.settings.account.switchOrRegister}
                  </ActionButton>
                </div>

                {/* 快速切换本地成员身份 */}
                <div className="space-y-2">
                  <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                    {t.settings.account.quickSwitchUser}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {store.users.map((u) => {
                      const isCurrent = store.loggedInUserId === u.id;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            gscActions.loginLocal(u.id);
                            flashSaved(`已切换至 ${u.name}`);
                          }}
                          className={`cf-card-interactive flex items-center gap-2.5 p-3 text-left cursor-pointer ${
                            isCurrent
                              ? 'border-[var(--cf-orange)] ring-1 ring-[var(--cf-orange)]/25'
                              : ''
                          }`}
                        >
                          <span
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold text-white"
                            style={{ backgroundColor: u.color }}
                          >
                            {u.initial}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                              {u.name}
                            </div>
                            <div className="text-[11px] text-[var(--gsc-ink-muted)] truncate">
                              {u.roleLabel}
                            </div>
                          </div>
                          {isCurrent && (
                            <Check className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--gsc-border)]">
                  <div className="space-y-1.5">
                    <label
                      className="text-[12px] text-[var(--gsc-ink-muted)]"
                      htmlFor="acct-name"
                    >
                      {t.settings.account.localAccountName}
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
                    <label
                      className="text-[12px] text-[var(--gsc-ink-muted)]"
                      htmlFor="comp-name"
                    >
                      {t.settings.account.companionName}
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
                        {s.companionName}
                      </div>
                      <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.account.tauRole}
                      </p>
                    </div>
                  </div>
                  <div className="cf-panel p-4 flex items-start gap-3">
                    <GammaSpirit size={40} className="shrink-0" />
                    <div className="space-y-1">
                      <div className="text-[13px] font-semibold">Gamma</div>
                      <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.account.gammaRole}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="border-t border-[var(--gsc-border)] pt-2">
                  <ToggleRow
                    title={t.settings.account.gammaToggle}
                    description={t.settings.account.gammaToggleHint}
                    checked={s.gammaContrastAlert}
                    onToggle={() => {
                      gscActions.updateSettings({
                        gammaContrastAlert: !s.gammaContrastAlert,
                      });
                      flashSaved();
                    }}
                  />
                </div>
              </section>

              {/* 浏览器拓展账号绑定摘要卡片 */}
              <section className="cf-card p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                      {t.settings.account.extBoundHeading}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11.5px] font-medium ${
                        ext.boundAccount.isBound
                          ? 'text-[var(--gsc-emerald)]'
                          : 'text-[var(--gsc-amber)]'
                      }`}
                    >
                      {ext.boundAccount.isBound ? (
                        <>
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>{t.settings.account.extBound}</span>
                        </>
                      ) : (
                        <>
                          <Unlink className="h-3.5 w-3.5" />
                          <span>{t.settings.account.extUnbound}</span>
                        </>
                      )}
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                    {ext.boundAccount.isBound
                      ? `${ext.boundAccount.accountName} · ${ext.boundAccount.email} · ${ext.boundAccount.workspaceName}`
                      : t.settings.account.extBoundDesc}
                  </p>
                </div>

                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => navigate('/sync/extension')}
                >
                  {t.settings.account.extManageBtn}
                </ActionButton>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* 5. 拓展与同步 */}
          {/* ============================================================== */}
          {activeSection === 'integrations' && (
            <div className="space-y-6">
              <section className="cf-card p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-2 text-[var(--cf-orange)]">
                      <PanelRight className="h-4 w-4" strokeWidth={1.7} />
                    </div>
                    <div className="space-y-0.5">
                      <h2 className="text-[16px] font-semibold">
                        {t.settings.integrations.extHeading}
                      </h2>
                      <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                        {t.settings.integrations.extDesc}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <ActionButton
                      size="sm"
                      variant="outline"
                      onClick={() => navigate('/sync/extension')}
                    >
                      <span>{t.settings.integrations.openExtSettings}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="cf-primary"
                      onClick={() => navigate('/extension')}
                    >
                      {t.settings.integrations.openExtPrototype}
                    </ActionButton>
                  </div>
                </div>

                <div className="divide-y divide-[var(--gsc-border)]">
                  <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--gsc-ink-primary)]">
                      {ext.connectionStatus === 'connected' ? (
                        <>
                          <Wifi className="h-4 w-4 text-[var(--gsc-emerald)]" />
                          <span>{t.settings.integrations.extStatusOnline}</span>
                        </>
                      ) : (
                        <>
                          <WifiOff className="h-4 w-4 text-[var(--gsc-amber)]" />
                          <span>{t.settings.integrations.extStatusOffline}</span>
                        </>
                      )}
                    </div>
                    <ActionButton
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        gscActions.setExtensionConnection(
                          ext.connectionStatus === 'connected' ? 'offline' : 'connected'
                        );
                        flashSaved();
                      }}
                    >
                      {ext.connectionStatus === 'connected' ? '切换离线演示' : '恢复连接'}
                    </ActionButton>
                  </div>

                  <ToggleRow
                    title={t.settings.integrations.extAutoMode}
                    description={t.settings.integrations.extAutoModeHint}
                    checked={ext.autoModeEnabled}
                    onToggle={() => {
                      gscActions.toggleExtensionAutoMode();
                      flashSaved();
                    }}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span className="text-[13.5px] font-medium text-[var(--gsc-ink-primary)]">
                      {t.settings.integrations.extDefaultMode}
                    </span>
                    <SegmentedControl<ExtensionCaptureMode>
                      size="xs"
                      tone="orange"
                      ariaLabel={t.settings.integrations.extDefaultMode}
                      value={ext.defaultCaptureMode}
                      onChange={(mode) => {
                        gscActions.updateExtensionPreferences({ defaultCaptureMode: mode });
                        flashSaved();
                      }}
                      options={[
                        { id: 'page', label: 'Page' },
                        { id: 'selection', label: 'Selection' },
                        { id: 'link', label: 'Link' },
                      ]}
                    />
                  </div>
                </div>
              </section>

              <section className="cf-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <h2 className="text-[16px] font-semibold">
                      {t.settings.integrations.syncHeading}
                    </h2>
                    <p className="text-[12px] text-[var(--gsc-ink-muted)]">
                      {t.settings.integrations.syncDesc}
                    </p>
                  </div>
                  <ActionButton size="sm" variant="outline" onClick={() => navigate('/sync')}>
                    <span>{t.settings.integrations.openSyncCenter}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </ActionButton>
                </div>

                <ul className="divide-y divide-[var(--gsc-border)]">
                  {store.syncSources.map((src) => (
                    <li
                      key={src.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-[13px]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Globe className="h-3.5 w-3.5 text-[var(--gsc-ink-muted)] shrink-0" />
                        <span className="font-medium text-[var(--gsc-ink-primary)] truncate">
                          {src.name}
                        </span>
                        <span className="text-[11.5px] text-[var(--gsc-ink-muted)] shrink-0">
                          · {src.type}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)] shrink-0">
                        <span>{src.itemCount} 条</span>
                        <span>{formatRelativeTime(src.lastSyncedAt)}</span>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--gsc-border)]">
                  <span className="text-[12px] text-[var(--gsc-ink-muted)] mr-1">
                    更多协议与开发接口：
                  </span>
                  <ActionButton size="sm" variant="outline" onClick={() => navigate('/sync/mcp')}>
                    MCP 服务管理
                  </ActionButton>
                  <ActionButton size="sm" variant="outline" onClick={() => navigate('/sync/cli')}>
                    CLI 命令行
                  </ActionButton>
                  <ActionButton size="sm" variant="outline" onClick={() => navigate('/sync/apis')}>
                    REST API 与 Webhook
                  </ActionButton>
                </div>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* 6. 快捷键与数据备份 */}
          {/* ============================================================== */}
          {activeSection === 'storage' && (
            <div className="space-y-6">
              <section className="cf-card p-6 space-y-4">
                <h2 className="text-[16px] font-semibold">{t.settings.storage.shortcutsHeading}</h2>
                <dl className="divide-y divide-[var(--gsc-border)] text-[13px]">
                  {[
                    { key: 'Esc', desc: '关闭当前打开的裁决浮层、新建 Cluster 弹层或引用面板' },
                    { key: '← / →', desc: '在「概览」Cluster 视图或横滑区切换焦点 Cluster' },
                    { key: '@', desc: '在对话输入框中呼出条目 / Cluster / 提案引用选择器' },
                    { key: '⌘ K / ⌘ ⏎', desc: '在浏览器拓展 Side Panel 中快速搜索 Context 或执行捕获' },
                    { key: '鼠标滚轮', desc: '在「用户画像」画布中平滑缩放 L0–L3 四个层级' },
                  ].map((item) => (
                    <div key={item.key} className="flex items-center justify-between gap-4 py-2.5">
                      <dt className="font-mono-tabular text-[12px] font-medium px-2 py-0.5 rounded-[4px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] shadow-[var(--shadow-btn-secondary)] shrink-0">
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
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[16px] font-semibold">{t.settings.storage.backupHeading}</h2>
                    <p className="mt-0.5 text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                      localStorage 占用约 {storageSizeKb} KB · {store.items.length} 材料 ·{' '}
                      {store.clusters.length} Cluster · {store.chats.length} 对话 ·{' '}
                      {store.proposals.length} 提案
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ActionButton size="sm" variant="outline" onClick={handleExportSettingsSnapshot}>
                      <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{t.settings.storage.exportSettings}</span>
                    </ActionButton>
                    <ActionButton size="sm" variant="cf-primary" onClick={handleExportFullWorkspace}>
                      <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{t.settings.storage.exportWorkspace}</span>
                    </ActionButton>
                  </div>
                </div>
                {snapshotNotice && (
                  <p className="text-[12px] text-[var(--gsc-emerald)]">{snapshotNotice}</p>
                )}
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* 7. 产品自述 */}
          {/* ============================================================== */}
          {activeSection === 'docs' && <DocsPage embedded />}

          {/* ============================================================== */}
          {/* 8. 危险区 */}
          {/* ============================================================== */}
          {activeSection === 'danger' && (
            <section className="rounded-[8px] border border-[var(--gsc-crimson)]/40 bg-[var(--gsc-crimson-soft)] p-6 space-y-4 shadow-[var(--shadow-card)]">
              <div className="flex items-center gap-2 text-[var(--gsc-crimson)]">
                <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
                <h2 className="text-[16px] font-semibold">{t.settings.danger.heading}</h2>
              </div>
              <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
                {t.settings.danger.desc}
              </p>

              <div className="flex flex-wrap gap-2">
                <ActionButton
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmClearOpen(true)}
                >
                  {t.settings.danger.clearBtn}
                </ActionButton>
                <ActionButton
                  variant="outline"
                  size="sm"
                  onClick={() => gscActions.resetDemoData()}
                >
                  {t.settings.danger.resetBtn}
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
