import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ExternalLink,
  Link2,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  Unlink,
  UserCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { GSCLogo } from '../brand/BrandAssets';
import { ActionButton, emitTactileToast, SegmentedControl } from '../ui/Primitives';
import { navigate } from '../../router';
import { gscActions, useGscStore } from '../../store/store';
import type { ExtensionBoundAccount, ExtensionCaptureMode } from '../../types/gsc';
import { formatRelativeTime } from '../../utils/time';

interface ExtensionSettingsViewProps {
  /** 当嵌入 /extension 模拟浏览器页签中时提供返回当前网页的能力 */
  embeddedInBrowser?: boolean;
  /** 当嵌入 /sync 同步与接入中心页签中时隐藏独立外链头栏 */
  embeddedInSync?: boolean;
  onBackToWebPage?: () => void;
  onCaptureModeChanged?: (mode: ExtensionCaptureMode) => void;
}

const PROVIDER_LABELS: Record<ExtensionBoundAccount['authProvider'], string> = {
  google: 'Google 账户',
  github: 'GitHub 账户',
  email: '邮箱直连',
  gsc_local: '本地工作台',
};

export const ExtensionSettingsView: React.FC<ExtensionSettingsViewProps> = ({
  embeddedInBrowser = false,
  embeddedInSync = false,
  onBackToWebPage,
  onCaptureModeChanged,
}) => {
  const store = useGscStore();
  const ext = store.extensionGateway;
  const bound = ext.boundAccount;

  const [accountName, setAccountName] = useState(bound.accountName);
  const [email, setEmail] = useState(bound.email);
  const [workspaceName, setWorkspaceName] = useState(bound.workspaceName);
  const [authProvider, setAuthProvider] =
    useState<ExtensionBoundAccount['authProvider']>(bound.authProvider);
  const [syncEndpoint, setSyncEndpoint] = useState(bound.syncEndpoint);
  const [editingAccountForm, setEditingAccountForm] = useState(!bound.isBound);

  const [newRulePattern, setNewRulePattern] = useState('');
  const [newRuleLabel, setNewRuleLabel] = useState('');
  const [newExcludedDomain, setNewExcludedDomain] = useState('');
  const [pingResult, setPingResult] = useState<string | null>(null);

  useEffect(() => {
    setAccountName(bound.accountName);
    setEmail(bound.email);
    setWorkspaceName(bound.workspaceName);
    setAuthProvider(bound.authProvider);
    setSyncEndpoint(bound.syncEndpoint);
    if (!bound.isBound) {
      setEditingAccountForm(true);
    }
  }, [
    bound.accountName,
    bound.authProvider,
    bound.email,
    bound.isBound,
    bound.syncEndpoint,
    bound.workspaceName,
  ]);

  const queuedCount = ext.recentCaptures.filter(
    (r) => r.status === 'queued_offline'
  ).length;
  const isPaused = Boolean(
    ext.autoPausedUntilMs && ext.autoPausedUntilMs > Date.now()
  );

  const handleBindSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountName.trim() || !email.trim()) {
      emitTactileToast('请填写账户名称与绑定邮箱', 'info');
      return;
    }
    gscActions.bindExtensionAccount({
      accountName,
      email,
      workspaceName,
      authProvider,
      syncEndpoint,
    });
    setEditingAccountForm(false);
    emitTactileToast(`已绑定账户 ${accountName.trim()} 并同步上下文网关`, 'success');
  };

  const handleSwitchLocalUser = (userId: string) => {
    const target = store.users.find((u) => u.id === userId);
    if (!target) return;
    const derivedEmail =
      target.id === 'user_ceaser'
        ? 'zhaoceaser@gmail.com'
        : `${target.id.replace('user_', '')}@gsc.workspace`;
    gscActions.bindExtensionAccount({
      userId: target.id,
      accountName: target.name,
      email: derivedEmail,
      workspaceName: `${target.name} 的上下文工作台`,
      authProvider: 'gsc_local',
      syncEndpoint,
    });
    setEditingAccountForm(false);
    emitTactileToast(`已切换并绑定本地账户：${target.name}`, 'success');
  };

  const handleUnbind = () => {
    gscActions.unbindExtensionAccount();
    setEditingAccountForm(true);
    emitTactileToast('已解绑账户，拓展已切换为本地离线暂存模式', 'info');
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRulePattern.trim()) return;
    gscActions.addExtensionAutoRule(newRulePattern, newRuleLabel || newRulePattern);
    setNewRulePattern('');
    setNewRuleLabel('');
    emitTactileToast('已新增自动采集规则', 'success');
  };

  const handleAddExcluded = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExcludedDomain.trim()) return;
    gscActions.excludeExtensionDomain(newExcludedDomain);
    setNewExcludedDomain('');
    emitTactileToast('已加入排除站点名单', 'info');
  };

  const handleTestEndpoint = () => {
    const latency = 18 + Math.floor(Math.random() * 24);
    setPingResult(`连通正常 · ${latency} ms`);
    emitTactileToast(`网关节点连通正常 (${latency} ms)`, 'success');
  };

  const handleSyncConnection = () => {
    if (ext.connectionStatus === 'connected') {
      gscActions.setExtensionConnection('offline');
      emitTactileToast('已切换为离线队列模式', 'info');
      return;
    }
    const { flushedCount } = gscActions.setExtensionConnection('connected');
    if (flushedCount > 0) {
      emitTactileToast(`已重新连线并同步 ${flushedCount} 条离线捕获`, 'success');
    } else {
      emitTactileToast('已连接到 GSC 工作台', 'success');
    }
  };

  return (
    <div
      className={
        embeddedInSync
          ? 'w-full space-y-5 pb-4'
          : 'mx-auto w-full max-w-[820px] space-y-5 pb-10'
      }
    >
      {/* 顶部标题行 */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border-subtle)] pb-4">
        <div className="space-y-1">
          {!embeddedInSync && (
            <div className="flex items-center gap-2.5">
              {embeddedInBrowser && onBackToWebPage ? (
                <button
                  type="button"
                  onClick={onBackToWebPage}
                  className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>返回网页</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/extension')}
                  className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>返回浏览器拓展</span>
                </button>
              )}
              <span aria-hidden="true" className="text-[var(--gsc-border-strong)]">
                /
              </span>
              <span className="text-[12.5px] font-medium text-[var(--gsc-ink-muted)]">
                Gateway Options
              </span>
            </div>
          )}
          <h2 className="text-[18px] font-semibold tracking-tight text-[var(--gsc-ink-primary)] [text-wrap:balance]">
            Chrome 浏览器拓展与采集网关
          </h2>
          <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
            管理绑定的 GSC 工作台账户、同步端点、默认采集方式与自动收录规则。
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {embeddedInSync ? (
            <ActionButton
              variant="cf-primary"
              size="sm"
              onClick={() => navigate('/extension')}
            >
              <span>打开 Side Panel 交互原型</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </ActionButton>
          ) : (
            <>
              {embeddedInBrowser && (
                <ActionButton
                  variant="outline"
                  size="sm"
                  onClick={() => navigate('/extension/settings')}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>独立页面打开</span>
                </ActionButton>
              )}
              <ActionButton
                variant="outline"
                size="sm"
                onClick={() => navigate('/settings')}
              >
                <span>主应用设置</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </ActionButton>
            </>
          )}
        </div>
      </div>

      {/* 色块 1：账户绑定与工作区同步（Cobalt Azure Glass） */}
      <section
        aria-label="账户绑定与工作区同步"
        className="gsc-color-block gsc-block-context p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                账户绑定与工作区同步
              </span>
              <span
                className={`inline-flex items-center gap-1 text-[12px] font-medium ${
                  bound.isBound
                    ? 'text-[var(--gsc-emerald)]'
                    : 'text-[var(--gsc-amber)]'
                }`}
              >
                {bound.isBound ? (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>已绑定</span>
                  </>
                ) : (
                  <>
                    <Unlink className="h-3.5 w-3.5" />
                    <span>未绑定（本地访客模式）</span>
                  </>
                )}
              </span>
            </div>
            <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
              将浏览器捕捉到的网页与划词摘录实时写入所选账户的 GSC 工作台与 Context。
            </p>
          </div>

          {bound.isBound && (
            <div className="flex items-center gap-2">
              <ActionButton
                variant="outline"
                size="sm"
                onClick={() => setEditingAccountForm((prev) => !prev)}
              >
                {editingAccountForm ? '收起表单' : '更换绑定'}
              </ActionButton>
              <ActionButton
                variant="outline"
                size="sm"
                onClick={handleUnbind}
              >
                <Unlink className="h-3.5 w-3.5" />
                <span>解绑</span>
              </ActionButton>
            </div>
          )}
        </div>

        {/* 当前已绑定身份展示 */}
        {bound.isBound && (
          <div className="gsc-inner-well rounded-[10px] p-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[14px] font-semibold text-white shadow-sm"
                style={{
                  backgroundColor:
                    store.users.find((u) => u.id === store.loggedInUserId)?.color ??
                    '#0051c3',
                }}
              >
                {bound.accountName.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-[var(--gsc-ink-primary)]">
                  <span>{bound.accountName}</span>
                  <span aria-hidden="true" className="text-[var(--gsc-ink-muted)] font-normal">
                    ·
                  </span>
                  <span className="font-mono-tabular text-[12.5px] font-normal text-[var(--gsc-ink-secondary)]">
                    {bound.email}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--gsc-ink-muted)]">
                  <span>{bound.workspaceName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{PROVIDER_LABELS[bound.authProvider]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    绑定于 {formatRelativeTime(bound.boundAt)}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/login')}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--cf-blue)] hover:underline shrink-0 cursor-pointer"
            >
              <span>管理 GSC 主账户</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* 快速切换本地已登录工作台身份 */}
        <div className="space-y-2">
          <div className="text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
            快速切换并绑定本机工作台身份
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {store.users.map((u) => {
              const isCurrent =
                bound.isBound &&
                store.loggedInUserId === u.id &&
                bound.accountName === u.name;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleSwitchLocalUser(u.id)}
                  className={`cf-keycap inline-flex items-center gap-2 rounded-[8px] px-3 py-1.5 text-[12.5px] font-medium transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-[var(--cf-blue)] text-white shadow-sm'
                      : 'gsc-inner-well text-[var(--gsc-ink-primary)] hover:border-[var(--cf-blue)]/40'
                  }`}
                >
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold text-white shrink-0"
                    style={{ backgroundColor: u.color }}
                  >
                    {u.initial}
                  </span>
                  <span>{u.name}</span>
                  <span
                    className={`text-[11px] ${
                      isCurrent ? 'text-white/80' : 'text-[var(--gsc-ink-muted)]'
                    }`}
                  >
                    {u.roleLabel}
                  </span>
                  {isCurrent && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* 绑定或更改外部 / 云端账号表单 */}
        {editingAccountForm && (
          <form
            onSubmit={handleBindSubmit}
            className="gsc-inner-well rounded-[10px] p-4 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[var(--gsc-ink-primary)]">
                绑定外部账号或指定同步工作区
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'google', label: 'Google' },
                    { id: 'github', label: 'GitHub' },
                    { id: 'email', label: '邮箱直连' },
                    { id: 'gsc_local', label: '本地节点' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setAuthProvider(p.id)}
                    className={`rounded-[6px] px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer ${
                      authProvider === p.id
                        ? 'bg-[var(--cf-blue)] text-white'
                        : 'bg-[var(--gsc-surface-muted)]/70 text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="ext-bind-name"
                  className="text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
                >
                  显示名称
                </label>
                <input
                  id="ext-bind-name"
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="例如 Ceaser"
                  className="h-8 w-full rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-blue)]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="ext-bind-email"
                  className="text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
                >
                  绑定邮箱
                </label>
                <input
                  id="ext-bind-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="h-8 w-full rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-2.5 text-[12.5px] font-mono-tabular text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-blue)]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="ext-bind-workspace"
                  className="text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
                >
                  目标工作区名称
                </label>
                <input
                  id="ext-bind-workspace"
                  type="text"
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  placeholder="例如 Ceaser 的全局上下文工作台"
                  className="h-8 w-full rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-2.5 text-[12.5px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-blue)]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="ext-bind-endpoint"
                  className="text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
                >
                  网关同步地址
                </label>
                <input
                  id="ext-bind-endpoint"
                  type="text"
                  value={syncEndpoint}
                  onChange={(e) => setSyncEndpoint(e.target.value)}
                  placeholder="https://gateway.gsc.local/v1"
                  className="h-8 w-full rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-2.5 text-[12px] font-mono-tabular text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-blue)]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>使用登录/注册页创建新身份 ↗</span>
              </button>

              <ActionButton type="submit" variant="cf-primary" size="sm">
                <Link2 className="h-3.5 w-3.5" />
                <span>{bound.isBound ? '更新账户绑定' : '立即绑定并同步'}</span>
              </ActionButton>
            </div>
          </form>
        )}
      </section>

      {/* 双列色块行：采集默认设置（暖琥珀橙） + 外观与网关连接（鼠尾草绿） */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {/* 色块 2：采集默认行为与快捷键（Amber Optical Glass） */}
        <section
          aria-label="采集默认行为"
          className="gsc-color-block gsc-block-capture p-5 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="space-y-0.5">
              <h2 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                采集默认行为
              </h2>
              <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                设定打开 Side Panel 时的默认采集形式与网页划词交互。
              </p>
            </div>

            <div className="gsc-inner-well rounded-[10px] p-3 flex items-center justify-between gap-3">
              <span className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                默认捕获模式
              </span>
              <SegmentedControl<ExtensionCaptureMode>
                size="xs"
                tone="orange"
                ariaLabel="默认捕获模式"
                value={ext.defaultCaptureMode}
                onChange={(next) => {
                  gscActions.updateExtensionPreferences({ defaultCaptureMode: next });
                  onCaptureModeChanged?.(next);
                }}
                options={[
                  { id: 'page', label: 'Page' },
                  { id: 'selection', label: 'Selection' },
                  { id: 'link', label: 'Link' },
                ]}
              />
            </div>

            <div className="gsc-inner-well rounded-[10px] divide-y divide-[var(--gsc-border-subtle)] px-3">
              <label className="flex items-center justify-between gap-3 py-2.5 cursor-pointer">
                <div className="space-y-0.5">
                  <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                    记住上次选择的 Context
                  </div>
                  <div className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                    下次捕获自动沿用最近归属上下文
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={ext.rememberLastContext}
                  onChange={() =>
                    gscActions.updateExtensionPreferences({
                      rememberLastContext: !ext.rememberLastContext,
                    })
                  }
                  className="h-4 w-4 accent-[var(--cf-orange)] cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-3 py-2.5 cursor-pointer">
                <div className="space-y-0.5">
                  <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                    网页正文划词浮窗
                  </div>
                  <div className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                    选中段落文本时原地弹出玻璃快捷条
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={ext.floatingPopoverEnabled}
                  onChange={() =>
                    gscActions.updateExtensionPreferences({
                      floatingPopoverEnabled: !ext.floatingPopoverEnabled,
                    })
                  }
                  className="h-4 w-4 accent-[var(--cf-orange)] cursor-pointer"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 text-[11.5px] text-[var(--gsc-ink-secondary)]">
            <div className="flex items-center justify-between">
              <span>切换模式</span>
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
              <span>开关面板</span>
              <kbd className="gsc-kbd">⌘ .</kbd>
            </div>
          </div>
        </section>

        {/* 色块 3：网关连接与外观主题（Jade Mint Optical Glass） */}
        <section
          aria-label="网关连接与外观"
          className="gsc-color-block gsc-block-recent p-5 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="space-y-0.5">
              <h2 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                网关连接与外观
              </h2>
              <p className="text-[12px] text-[var(--gsc-ink-secondary)]">
                控制离线队列策略、同步延迟探测与昼夜主题外观。
              </p>
            </div>

            <div className="gsc-inner-well rounded-[10px] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                  {ext.connectionStatus === 'connected' ? (
                    <>
                      <Wifi className="h-4 w-4 text-[var(--gsc-emerald)]" />
                      <span>已连接 GSC 主工作台</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-4 w-4 text-[var(--gsc-amber)]" />
                      <span>离线队列模式（待同步 {queuedCount} 条）</span>
                    </>
                  )}
                </div>

                <ActionButton
                  variant="outline"
                  size="sm"
                  onClick={handleSyncConnection}
                >
                  {ext.connectionStatus === 'connected' ? '模拟离线' : '立即重连同步'}
                </ActionButton>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[var(--gsc-border-subtle)] pt-2.5 text-[12px]">
                <span className="font-mono-tabular text-[var(--gsc-ink-muted)] truncate">
                  {pingResult ?? bound.syncEndpoint}
                </span>
                <button
                  type="button"
                  onClick={handleTestEndpoint}
                  className="inline-flex items-center gap-1 font-medium text-[var(--cf-blue)] hover:underline shrink-0 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>测速</span>
                </button>
              </div>
            </div>

            <div className="gsc-inner-well rounded-[10px] p-3 flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                  外观模式
                </div>
                <div className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                  与主工作台实时同步 Liquid Glass 昼夜质感
                </div>
              </div>

              <ActionButton
                variant="outline"
                size="sm"
                onClick={() => gscActions.toggleTheme()}
              >
                {store.settings.theme === 'light' ? (
                  <>
                    <Moon className="h-3.5 w-3.5" />
                    <span>切至深色</span>
                  </>
                ) : (
                  <>
                    <Sun className="h-3.5 w-3.5" />
                    <span>切至浅色</span>
                  </>
                )}
              </ActionButton>
            </div>

            <div className="gsc-inner-well rounded-[10px] p-3 flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                  界面语言 / Language
                </div>
                <div className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                  同步切换主工作台导航与时间戳语言
                </div>
              </div>

              <div className="flex items-center gap-1 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/80 p-0.5">
                {(
                  [
                    { id: 'zh-CN', label: '简中' },
                    { id: 'zh-TW', label: '繁中' },
                    { id: 'en-US', label: 'EN' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      gscActions.updateSettings({ language: opt.id });
                      emitTactileToast(
                        opt.id === 'en-US'
                          ? 'Switched to English'
                          : opt.id === 'zh-TW'
                          ? '已切換為繁體中文'
                          : '已切换为简体中文',
                        'success'
                      );
                    }}
                    className={`rounded-[5px] px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      store.settings.language === opt.id
                        ? 'bg-[var(--cf-orange)] text-white'
                        : 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[12px] text-[var(--gsc-ink-secondary)] pt-1">
            <span>累计扩展采集记录：{ext.recentCaptures.length} 条</span>
            <button
              type="button"
              onClick={() => navigate('/raw')}
              className="inline-flex items-center gap-1 font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
            >
              <span>管理全部材料</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* 色块 4：Auto Mode 自动采集规则与排除名单（Tau Rose Optical Glass） */}
      <section
        aria-label="自动规则与排除网站"
        className={`gsc-color-block p-5 space-y-4 ${
          ext.autoModeEnabled ? 'gsc-block-auto' : 'gsc-block-auto-off'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold text-[var(--gsc-ink-primary)]">
                Auto Mode 自动采集规则与排除名单
              </h2>
              <span className="text-[12px] font-medium text-[#be366f] dark:text-[#f28db6]">
                {!ext.autoModeEnabled
                  ? '已关闭'
                  : isPaused
                  ? '已暂停 30 分钟'
                  : `${ext.autoRules.filter((r) => r.enabled).length} 条规则监听中`}
              </span>
            </div>
            <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
              访问命中通配符规则的网站时自动入库草稿；排除名单中的域名绝不会被自动捕获。
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {ext.autoModeEnabled && (
              <ActionButton
                variant="outline"
                size="sm"
                onClick={() =>
                  gscActions.pauseExtensionAutoMode(isPaused ? null : 30)
                }
              >
                {isPaused ? (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    <span>立即恢复</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    <span>暂停 30 分钟</span>
                  </>
                )}
              </ActionButton>
            )}

            <button
              type="button"
              role="switch"
              aria-checked={ext.autoModeEnabled}
              aria-label="切换全局 Auto Mode"
              onClick={() => gscActions.toggleExtensionAutoMode()}
              className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                ext.autoModeEnabled
                  ? 'bg-[var(--gsc-tau)] border-[var(--gsc-tau)]'
                  : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border-strong)]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  ext.autoModeEnabled ? 'translate-x-[18px]' : 'translate-x-[2px]'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 左侧：网站通配规则 */}
          <div className="gsc-inner-well rounded-[10px] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
              <span>自动收录规则</span>
              <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)]">
                {ext.autoRules.length} 条
              </span>
            </div>

            <ul className="space-y-1.5 max-h-[180px] overflow-y-auto pr-0.5">
              {ext.autoRules.map((rule) => (
                <li
                  key={rule.id}
                  className="flex items-center justify-between gap-2 rounded-[7px] bg-[var(--gsc-surface)]/75 px-2.5 py-1.5"
                >
                  <button
                    type="button"
                    onClick={() => gscActions.toggleExtensionAutoRule(rule.id)}
                    className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                  >
                    <span
                      className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border transition-colors ${
                        rule.enabled
                          ? 'bg-[var(--gsc-tau)] border-[var(--gsc-tau)] text-white'
                          : 'border-[var(--gsc-border-strong)] bg-transparent'
                      }`}
                    >
                      {rule.enabled && <Check className="h-2.5 w-2.5" strokeWidth={2.5} />}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-mono-tabular text-[12px] text-[var(--gsc-ink-primary)] truncate">
                        {rule.pattern}
                      </span>
                      <span className="block text-[11px] text-[var(--gsc-ink-muted)] truncate">
                        {rule.label}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => gscActions.removeExtensionAutoRule(rule.id)}
                    aria-label={`删除规则 ${rule.pattern}`}
                    className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] shrink-0 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>

            <form onSubmit={handleAddRule} className="space-y-1.5 pt-1">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newRulePattern}
                  onChange={(e) => setNewRulePattern(e.target.value)}
                  placeholder="域名规则，如 *.arxiv.org"
                  className="h-8 flex-1 min-w-0 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-2.5 text-[12px] font-mono-tabular text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--gsc-tau)]"
                />
                <input
                  type="text"
                  value={newRuleLabel}
                  onChange={(e) => setNewRuleLabel(e.target.value)}
                  placeholder="备注名称（可选）"
                  className="h-8 w-28 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-2 text-[12px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--gsc-tau)]"
                />
                <ActionButton type="submit" variant="outline" size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  <span>添加</span>
                </ActionButton>
              </div>
            </form>
          </div>

          {/* 右侧：排除名单 */}
          <div className="gsc-inner-well rounded-[10px] p-3.5 space-y-2.5 flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[12.5px] font-medium text-[var(--gsc-ink-primary)]">
                <span>排除网站名单</span>
                <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)]">
                  {ext.excludedDomains.length} 个域名
                </span>
              </div>

              {ext.excludedDomains.length === 0 ? (
                <p className="text-[12px] text-[var(--gsc-ink-muted)] py-3">
                  暂未排除任何域名。
                </p>
              ) : (
                <ul className="divide-y divide-[var(--gsc-border-subtle)] max-h-[180px] overflow-y-auto">
                  {ext.excludedDomains.map((dom) => (
                    <li
                      key={dom}
                      className="flex items-center justify-between gap-2 py-1.5 text-[12px]"
                    >
                      <span className="font-mono-tabular text-[var(--gsc-ink-primary)] truncate">
                        {dom}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          gscActions.removeExcludedExtensionDomain(dom);
                          emitTactileToast(`已取消排除 ${dom}`, 'info');
                        }}
                        aria-label={`移除排除 ${dom}`}
                        className="text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-crimson)] shrink-0 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <form onSubmit={handleAddExcluded} className="flex items-center gap-1.5 pt-1">
              <input
                type="text"
                value={newExcludedDomain}
                onChange={(e) => setNewExcludedDomain(e.target.value)}
                placeholder="输入需排除域名，如 notion.so"
                className="h-8 flex-1 min-w-0 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/85 px-2.5 text-[12px] font-mono-tabular text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--gsc-tau)]"
              />
              <ActionButton type="submit" variant="outline" size="sm">
                <Plus className="h-3.5 w-3.5" />
                <span>排除</span>
              </ActionButton>
            </form>
          </div>
        </div>
      </section>

      <div className="flex items-center justify-center gap-4 pt-1 text-[12px] text-[var(--gsc-ink-muted)]">
        <GSCLogo height={16} className="text-[var(--gsc-ink-muted)]" />
        <span>·</span>
        <span>Web 与 GSC 之间的轻量上下文网关</span>
      </div>
    </div>
  );
};
