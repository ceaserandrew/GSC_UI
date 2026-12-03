import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Eye, EyeOff, Moon, Sun, X } from 'lucide-react';
import loginArtwork from '../assets/images/login_edge_adjudication_1796205013215.jpg';
import { GSCLogo, GammaSpirit, TauSpirit } from '../components/brand/BrandAssets';
import { CfCornerTicks, CfFramedArtwork } from '../components/brand/CloudflareArt';
import { ActionButton, PendingMarker } from '../components/ui/Primitives';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { UserRole } from '../types/gsc';

interface LoginPageProps {
  initialMode?: 'login' | 'register';
}

const ROLE_OPTIONS: Array<{
  id: UserRole;
  label: string;
  hint: string;
}> = [
  { id: 'owner', label: '所有者', hint: '完整裁决与设置权限' },
  { id: 'editor', label: '协作者', hint: '起草提案与参与裁决' },
  { id: 'viewer', label: '只读', hint: '浏览 Cluster 与证据链' },
];

export const LoginPage: React.FC<LoginPageProps> = ({ initialMode = 'login' }) => {
  const store = useGscStore();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const [selectedUserId, setSelectedUserId] = useState<string>(
    store.loggedInUserId || store.users[0]?.id || 'user_ceaser'
  );

  // 登录表单状态（邮箱 + 本地口令）
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPasscode, setLoginPasscode] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // 注册表单状态
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPasscode, setRegPasscode] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);
  const [regRole, setRegRole] = useState<UserRole>('owner');
  const [regCompanion, setRegCompanion] = useState(store.settings.companionName || 'Tau');
  const [runOnboarding, setRunOnboarding] = useState(true);
  const [regError, setRegError] = useState<string | null>(null);

  // 左侧交互式规则预览状态
  const [demoVerdict, setDemoVerdict] = useState<'pending' | 'accepted' | 'rejected'>('pending');

  const selectedUser =
    store.users.find((u) => u.id === selectedUserId) ?? store.users[0];

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setLoginError(null);
    setRegError(null);
    navigate(next === 'register' ? '/register' : '/login');
  };

  const handleQuickEnter = () => {
    const targetId = selectedUser?.id ?? 'user_ceaser';
    gscActions.loginLocal(targetId);
    navigate(store.settings.defaultLanding || '/');
  };

  const handleCredentialLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const email = loginEmail.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setLoginError('请输入格式正确的邮箱地址（例如 ceaser@gsc.local）。');
      return;
    }
    if (loginPasscode.trim().length < 4) {
      setLoginError('请输入至少 4 位的本地访问口令。');
      return;
    }
    setLoginError(null);

    const localPrefix = email.split('@')[0].toLowerCase();
    const matchedUser =
      store.users.find((u) => u.name.toLowerCase() === localPrefix) ?? selectedUser;
    if (matchedUser) {
      gscActions.loginLocal(matchedUser.id);
    }
    navigate(store.settings.defaultLanding || '/');
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = regName.trim();
    const email = regEmail.trim();
    if (name.length < 1) {
      setRegError('请填写你的工作台称呼。');
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setRegError('请填写有效邮箱或本地标识（例如 lin@studio.local）。');
      return;
    }
    if (regPasscode.trim().length > 0 && regPasscode.trim().length < 4) {
      setRegError('若设置本地访问口令，长度至少为 4 位。');
      return;
    }
    setRegError(null);

    gscActions.registerLocalAccount({
      name,
      email,
      role: regRole,
      companionName: regCompanion,
    });
    navigate(runOnboarding ? '/onboarding' : store.settings.defaultLanding || '/');
  };

  const previewInitial = regName.trim() ? regName.trim().slice(0, 1).toUpperCase() : '新';
  const previewRoleLabel =
    ROLE_OPTIONS.find((r) => r.id === regRole)?.label ?? '所有者';

  return (
    <div className="gsc-page-enter min-h-screen grid grid-cols-1 lg:grid-cols-[minmax(380px,46%)_1fr] bg-[var(--gsc-canvas)] text-[var(--gsc-ink-primary)]">
      {/* ==================================================================== */}
      {/* 左栏：GSC 品牌叙事与交互式“待确认 → 裁决”规则标本                       */}
      {/* ==================================================================== */}
      <aside className="cf-stage-glow relative flex flex-col justify-between bg-[var(--gsc-surface)] border-b lg:border-b-0 lg:border-r border-[var(--gsc-border)] px-8 py-8 lg:px-12 lg:py-10">
        {/* 顶栏：标志 + 返回 & 明暗切换 */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center text-[var(--gsc-ink-primary)] cursor-pointer"
            aria-label="返回开始页"
          >
            <GSCLogo height={22} />
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--shadow-btn-secondary)] px-2.5 text-[12px] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)] transition-all duration-75 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>回到工作台</span>
            </button>
            <button
              type="button"
              onClick={() => gscActions.toggleTheme()}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--shadow-btn-secondary)] text-[var(--gsc-ink-muted)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)] transition-all duration-75 cursor-pointer"
              aria-label="切换明暗主题"
              title={store.settings.theme === 'light' ? '切换深色模式' : '切换浅色模式'}
            >
              {store.settings.theme === 'light' ? (
                <Moon className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Sun className="h-4 w-4" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>

        {/* 中段主焦点：品牌核心信念 + 高精轴测渲染图 + 可体验标本 */}
        <div className="my-8 max-w-[460px] space-y-5">
          <div className="space-y-3.5">
            <div className="flex items-end gap-2">
              <TauSpirit size={46} />
              <GammaSpirit size={32} className="opacity-90" />
            </div>

            <h1 className="text-[28px] font-semibold tracking-tight leading-snug text-balance">
              把零散材料整理成可执行的 Cluster 上下文
            </h1>

            <p className="text-[14px] leading-relaxed text-[var(--gsc-ink-secondary)]">
              机器只负责提议与对照，任何归组、改名或定义修改，都必须由你亲手裁决后才能写入事实库。
            </p>
          </div>

          <CfFramedArtwork
            src={loginArtwork}
            alt="GSC 边缘裁决架构三维示意图"
            caption="FRAGMENTED INPUT → QUARANTINE (TAU) → VERIFIED FACT"
            fallbackVariant="adjudication"
            className="aspect-[16/9]"
          />

          {/* 单层交互标本卡：展示“待确认 → 采用/不用”核心约定 */}
          <div className="cf-card relative p-5 space-y-3">
            <CfCornerTicks />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                工作台核心机制示例
              </span>
              {demoVerdict === 'pending' ? (
                <PendingMarker />
              ) : (
                <span className="text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
                  {demoVerdict === 'accepted' ? '已写入事实库' : '已跳过该提议'}
                </span>
              )}
            </div>

            <p className="text-[14px] font-medium text-[var(--gsc-ink-primary)] leading-snug">
              建议将《第三轮用户复访》中的价格顾虑原话归入「智能床垫」核心能力问题
            </p>

            <div className="text-[12px] text-[var(--gsc-ink-muted)]">
              依据：本地访谈纪要 · 影响范围：仅补充 1 条证据引用
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <ActionButton
                  size="sm"
                  variant={demoVerdict === 'accepted' ? 'tau' : 'outline'}
                  onClick={() => setDemoVerdict('accepted')}
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>{demoVerdict === 'accepted' ? '已采用' : '采用'}</span>
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="outline"
                  onClick={() => setDemoVerdict('rejected')}
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>{demoVerdict === 'rejected' ? '已跳过' : '不用'}</span>
                </ActionButton>
              </div>
              {demoVerdict !== 'pending' && (
                <button
                  type="button"
                  onClick={() => setDemoVerdict('pending')}
                  className="text-[12px] text-[var(--cf-blue)] hover:underline cursor-pointer"
                >
                  重置示例
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 底栏：本地沙盒说明 */}
        <div className="text-[12px] text-[var(--gsc-ink-muted)]">
          本地演示工作台 · 数据仅保存于当前浏览器 · 支持多角色身份切换
        </div>
      </aside>

      {/* ==================================================================== */}
      {/* 右栏：登录 / 注册切换舞台                                             */}
      {/* ==================================================================== */}
      <main className="flex items-center justify-center px-6 py-10 lg:px-12">
        <div className="w-full max-w-[420px] space-y-6">
          {/* 登录 / 注册分段切换器 */}
          <div className="space-y-4">
            <div
              className="grid grid-cols-2 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-1"
              style={{ boxShadow: 'var(--gsc-well-inset)' }}
              role="tablist"
              aria-label="账户操作模式"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`h-8 rounded-[4px] text-[13px] transition-all duration-75 cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[var(--gsc-surface)] border border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)] font-medium text-[var(--gsc-ink-primary)]'
                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                }`}
              >
                登录工作台
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`h-8 rounded-[4px] text-[13px] transition-all duration-75 cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[var(--gsc-surface)] border border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)] font-medium text-[var(--gsc-ink-primary)]'
                    : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                }`}
              >
                注册本地账户
              </button>
            </div>

            <div className="space-y-1">
              <h2 className="text-[20px] font-semibold tracking-tight">
                {mode === 'login' ? '选择或验证本地身份' : '新建本地工作台账户'}
              </h2>
              <p className="text-[13px] text-[var(--gsc-ink-muted)]">
                {mode === 'login'
                  ? '可直接切入本机已保存的协作身份，或通过邮箱口令进入。'
                  : '创建的新身份将即时写入本机工作台，并可启用校准引导。'}
              </p>
            </div>
          </div>

          {/* ============================================================== */}
          {/* Tab 1: 登录工作台                                               */}
          {/* ============================================================== */}
          {mode === 'login' && (
            <div className="space-y-6">
              {/* 本机已有身份列表 */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[12px] text-[var(--gsc-ink-muted)]">
                  <span>本机已保存身份</span>
                  <span className="tabular-nums">{store.users.length} 个账户</span>
                </div>

                <div className="space-y-2" role="radiogroup" aria-label="选择本机账户">
                  {store.users.map((u) => {
                    const active = u.id === selectedUser?.id;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setSelectedUserId(u.id)}
                        className={`flex w-full items-center gap-3.5 rounded-[8px] border p-3.5 text-left transition-all duration-75 cursor-pointer ${
                          active
                            ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] shadow-[var(--shadow-card-hover)]'
                            : 'cf-card-interactive'
                        }`}
                      >
                        <span
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                          style={{ backgroundColor: u.color }}
                        >
                          {u.initial}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[14px] font-medium text-[var(--gsc-ink-primary)] truncate">
                              {u.name}
                              <span className="ml-2 text-[12px] font-normal text-[var(--gsc-ink-muted)]">
                                · {u.roleLabel}
                              </span>
                            </span>
                            {active && (
                              <span className="text-[11px] font-medium text-[var(--cf-orange)] shrink-0">
                                已选中
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[12px] text-[var(--gsc-ink-muted)] truncate">
                            {u.bio}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <ActionButton
                  variant="cf-primary"
                  size="md"
                  className="w-full h-10 mt-1"
                  onClick={handleQuickEnter}
                >
                  以 {selectedUser?.name ?? 'Ceaser'} 身份进入工作台
                </ActionButton>
              </div>

              {/* 邮箱与口令登录 */}
              <div className="space-y-4 pt-4 border-t border-[var(--gsc-border)]">
                <div className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
                  或通过邮箱与本地口令验证登录
                </div>

                <form onSubmit={handleCredentialLogin} className="space-y-3" noValidate>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="login-email"
                      className="block text-[12px] text-[var(--gsc-ink-secondary)]"
                    >
                      工作台邮箱
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      value={loginEmail}
                      onChange={(e) => {
                        setLoginEmail(e.target.value);
                        if (loginError) setLoginError(null);
                      }}
                      placeholder="例如 ceaser@gsc.local"
                      className="cf-input-well w-full h-10 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 text-[13px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="login-passcode"
                      className="block text-[12px] text-[var(--gsc-ink-secondary)]"
                    >
                      访问口令
                    </label>
                    <div className="relative">
                      <input
                        id="login-passcode"
                        type={showLoginPass ? 'text' : 'password'}
                        value={loginPasscode}
                        onChange={(e) => {
                          setLoginPasscode(e.target.value);
                          if (loginError) setLoginError(null);
                        }}
                        placeholder="输入本地口令（至少 4 位）"
                        className="cf-input-well w-full h-10 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] pl-3 pr-9 text-[13px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPass((v) => !v)}
                        className="absolute right-2.5 top-2.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                        aria-label={showLoginPass ? '隐藏口令' : '显示口令'}
                      >
                        {showLoginPass ? (
                          <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                        ) : (
                          <Eye className="h-4 w-4" strokeWidth={1.5} />
                        )}
                      </button>
                    </div>
                  </div>

                  {loginError && (
                    <p className="text-[12px] text-[var(--gsc-crimson)]" role="alert">
                      {loginError}
                    </p>
                  )}

                  <ActionButton type="submit" variant="outline" className="w-full">
                    验证并进入工作台
                  </ActionButton>
                </form>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* Tab 2: 注册本地账户                                             */}
          {/* ============================================================== */}
          {mode === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-4" noValidate>
              {/* 实时身份名片预览 */}
              <div className="cf-card flex items-center gap-3 p-3.5">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--cf-orange)] text-white text-[14px] font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
                  {previewInitial}
                </span>
                <div className="min-w-0">
                  <div className="text-[14px] font-medium text-[var(--gsc-ink-primary)] truncate">
                    {regName.trim() || '未命名新身份'}
                    <span className="ml-2 text-[12px] font-normal text-[var(--gsc-ink-muted)]">
                      · {previewRoleLabel}
                    </span>
                  </div>
                  <div className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
                    {regEmail.trim() || '等待填入邮箱'} · 伴灵 {regCompanion.trim() || 'Tau'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-name"
                    className="block text-[12px] text-[var(--gsc-ink-secondary)]"
                  >
                    你的称呼
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={regName}
                    onChange={(e) => {
                      setRegName(e.target.value);
                      if (regError) setRegError(null);
                    }}
                    placeholder="例如 Lin"
                    className="cf-input-well w-full h-10 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 text-[13px] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-companion"
                    className="block text-[12px] text-[var(--gsc-ink-secondary)]"
                  >
                    主伴灵名称
                  </label>
                  <input
                    id="reg-companion"
                    type="text"
                    value={regCompanion}
                    onChange={(e) => setRegCompanion(e.target.value)}
                    placeholder="默认 Tau"
                    className="cf-input-well w-full h-10 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 text-[13px] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reg-email"
                  className="block text-[12px] text-[var(--gsc-ink-secondary)]"
                >
                  邮箱或本地标识
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={regEmail}
                  onChange={(e) => {
                    setRegEmail(e.target.value);
                    if (regError) setRegError(null);
                  }}
                  placeholder="例如 lin@studio.local"
                  className="cf-input-well w-full h-10 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3 text-[13px] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reg-passcode"
                  className="block text-[12px] text-[var(--gsc-ink-secondary)]"
                >
                  本地口令（可选，若填写至少 4 位）
                </label>
                <div className="relative">
                  <input
                    id="reg-passcode"
                    type={showRegPass ? 'text' : 'password'}
                    value={regPasscode}
                    onChange={(e) => {
                      setRegPasscode(e.target.value);
                      if (regError) setRegError(null);
                    }}
                    placeholder="留空则默认免密快切"
                    className="cf-input-well w-full h-10 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] pl-3 pr-9 text-[13px] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPass((v) => !v)}
                    className="absolute right-2.5 top-2.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    aria-label={showRegPass ? '隐藏口令' : '显示口令'}
                  >
                    {showRegPass ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.5} />
                    )}
                  </button>
                </div>
              </div>

              {/* 角色权限选择 */}
              <div className="space-y-1.5">
                <div className="text-[12px] text-[var(--gsc-ink-secondary)]">工作台身份权限</div>
                <div
                  className="grid grid-cols-3 gap-2"
                  role="radiogroup"
                  aria-label="选择工作台角色"
                >
                  {ROLE_OPTIONS.map((r) => {
                    const active = regRole === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setRegRole(r.id)}
                        className={`rounded-[6px] border p-2.5 text-left transition-all duration-75 cursor-pointer ${
                          active
                            ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] shadow-[var(--shadow-card-hover)]'
                            : 'cf-card-interactive'
                        }`}
                      >
                        <div className="text-[13px] font-medium text-[var(--gsc-ink-primary)]">
                          {r.label}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[var(--gsc-ink-muted)] leading-tight">
                          {r.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2.5 pt-1 text-[13px] text-[var(--gsc-ink-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={runOnboarding}
                  onChange={(e) => setRunOnboarding(e.target.checked)}
                  className="h-4 w-4 accent-[var(--cf-orange)] rounded"
                />
                <span>创建后立即进入 3 步上下文校准引导</span>
              </label>

              {regError && (
                <p className="text-[12px] text-[var(--gsc-crimson)]" role="alert">
                  {regError}
                </p>
              )}

              <ActionButton type="submit" variant="cf-primary" size="md" className="w-full h-10">
                创建本地账户并进入
              </ActionButton>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};

