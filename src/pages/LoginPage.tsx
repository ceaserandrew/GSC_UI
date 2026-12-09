import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { GSCLogo, GammaSpirit, TauSpirit } from '../components/brand/BrandAssets';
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
  { id: 'owner', label: '所有者', hint: '完整裁决权' },
  { id: 'editor', label: '协作者', hint: '起草与裁决' },
  { id: 'viewer', label: '只读', hint: '浏览证据链' },
];

interface ShowcaseScenario {
  id: string;
  tabLabel: string;
  userPrompt: string;
  aiSummary: string;
  proposalTitle: string;
  proposalSource: string;
  proposalImpact: string;
  acceptedText: string;
  rejectedText: string;
}

const SHOWCASE_SCENARIOS: ShowcaseScenario[] = [
  {
    id: 'adjudication',
    tabLabel: '提案隔离裁决',
    userPrompt: '梳理第三轮用户访谈，找出与“旗舰一体床”假设冲突的一手原话。',
    aiSummary:
      '已检索《华东第三轮访谈》并唤起 @Gamma 对照检查，发现 3 位高频出差用户明确拒绝整床更换，建议修订产品主线定义并补充反方证据：',
    proposalTitle: '将「分体轻薄适配垫优先」纳入「智能床垫」核心能力问题',
    proposalSource: '依据：华东第三轮访谈原话 #14 · @Gamma 交叉核验',
    proposalImpact: '仅更新 1 条能力定义与 2 处证据锚点',
    acceptedText: '已写入「智能床垫」Cluster 事实库并记录事件溯源',
    rejectedText: '已忽略该建议，原项目定义保持不变',
  },
  {
    id: 'contrast',
    tabLabel: '@Gamma 反方对照',
    userPrompt: '@Gamma 检查《架构备忘 A/B》是否存在单一上下文过早收敛风险。',
    aiSummary:
      '对照引擎发现备忘 B 忽略了跨 Cluster 检索噪音实测数据。建议为当前工作流新增一条防幻觉写回红线：',
    proposalTitle: '未裁决的 Pending Proposal 禁止被下游子 Agent 读取或互相引用',
    proposalSource: '依据：Multi-Agent 幻觉传播复盘 · 实测降漂移 73%',
    proposalImpact: '写入「Agent 架构研究」协作红线规则',
    acceptedText: '已锁定协作红线，子 Agent 仅可读取已确认事实',
    rejectedText: '已保留现有策略，未启用写回锁定',
  },
  {
    id: 'passport',
    tabLabel: 'Context Passport',
    userPrompt: '打包「Novbee 项目」核心取舍与待补齐阻塞，生成外部交接简报。',
    aiSummary:
      '已按严格勾选边界提取 4 项已确认决策与 1 项未闭合阻塞，生成可直接粘贴至外部模型的标准上下文护照：',
    proposalTitle: '签发「Novbee 项目」v2.4 Context Passport（含三栏实测依据）',
    proposalSource: '依据：Novbee 首屏信息密度对比 + 权限边界确认',
    proposalImpact: '生成只读交接快照，不修改原始材料',
    acceptedText: '已签发 Context Passport v2.4 并归档交接记录',
    rejectedText: '已取消本次交接快照签发',
  },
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
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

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

  // 右侧 Anthropic 风格产品展示卡交互状态
  const [scenarioIndex, setScenarioIndex] = useState(0);
  const [demoVerdict, setDemoVerdict] = useState<'pending' | 'accepted' | 'rejected'>('pending');

  const selectedUser =
    store.users.find((u) => u.id === selectedUserId) ?? store.users[0];
  const activeScenario = SHOWCASE_SCENARIOS[scenarioIndex] ?? SHOWCASE_SCENARIOS[0];

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setLoginError(null);
    setRegError(null);
    setUserDropdownOpen(false);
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
    <div className="gsc-page-enter min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[var(--gsc-canvas)] text-[var(--gsc-ink-primary)]">
      {/* ==================================================================== */}
      {/* LEFT COLUMN (50%): Anthropic-Grade Minimal Editorial Auth Canvas     */}
      {/* ==================================================================== */}
      <div className="flex flex-col justify-between px-6 py-6 sm:px-10 lg:px-12 lg:py-8">
        {/* Minimal Top Header */}
        <header className="flex items-center justify-between gap-4">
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
              className="inline-flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-[12px] font-medium text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span>回到工作台</span>
            </button>
            <button
              type="button"
              onClick={() => gscActions.toggleTheme()}
              className="gsc-machined-keycap inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              aria-label="切换明暗主题"
              title={store.settings.theme === 'light' ? '切换深色模式' : '切换浅色模式'}
            >
              {store.settings.theme === 'light' ? (
                <Moon className="h-4 w-4" strokeWidth={1.8} />
              ) : (
                <Sun className="h-4 w-4" strokeWidth={1.8} />
              )}
            </button>
          </div>
        </header>

        {/* Centered Editorial Auth Column */}
        <main className="w-full max-w-[400px] mx-auto my-8 space-y-6">
          {/* Editorial Serif Headline Block */}
          <div className="text-center space-y-2.5">
            <h1 className="font-serif text-[34px] sm:text-[40px] font-normal tracking-[-0.025em] leading-[1.12] text-balance text-[var(--gsc-ink-primary)]">
              {mode === 'login' ? '思考有据，裁决由你' : '开启你的思考工作台'}
            </h1>
            <p className="text-[14px] text-[var(--gsc-ink-secondary)] leading-relaxed">
              {mode === 'login'
                ? '人类与 Agent 共同的上下文基础设施，让每次归纳都可追溯。'
                : '创建本地协作身份，将零散资料转化为可验证事实库。'}
            </p>
          </div>

          {/* Crisp Framed Auth Card (Anthropic claude.ai/login structure) */}
          <div className="rounded-[20px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] p-6 sm:p-7 shadow-[var(--shadow-card)] space-y-5">
            {mode === 'login' ? (
              <>
                {/* 1. Primary Quick-Continue Action (mirrors Continue with Google slot) */}
                <div className="space-y-2 relative">
                  <div className="flex items-stretch gap-1.5">
                    <button
                      type="button"
                      onClick={handleQuickEnter}
                      className="gsc-machined-keycap flex-1 h-11 rounded-[10px] px-3.5 inline-flex items-center justify-center gap-2.5 text-[13.5px] font-semibold text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      <span
                        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold text-white"
                        style={{ backgroundColor: selectedUser?.color || '#0285ff' }}
                      >
                        {selectedUser?.initial ?? 'C'}
                      </span>
                      <span className="truncate">
                        以 {selectedUser?.name ?? 'Ceaser'} 身份快速继续
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setUserDropdownOpen((v) => !v)}
                      aria-expanded={userDropdownOpen}
                      aria-label="切换本机已保存账户"
                      title="切换其他本机账户"
                      className="gsc-machined-keycap h-11 w-11 shrink-0 rounded-[10px] inline-flex items-center justify-center text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    >
                      <ChevronDown
                        className={`h-4 w-4 transition-transform duration-150 ${
                          userDropdownOpen ? 'rotate-180' : ''
                        }`}
                        strokeWidth={2}
                      />
                    </button>
                  </div>

                  {/* Optional Local Identity Switcher Popover */}
                  {userDropdownOpen && (
                    <div
                      role="listbox"
                      aria-label="本机已保存身份"
                      className="cf-card gsc-row-drop-in absolute left-0 right-0 top-full mt-1.5 z-30 p-1.5 space-y-0.5"
                      style={{ boxShadow: 'var(--shadow-overlay)' }}
                    >
                      <div className="px-2.5 py-1 text-[11px] font-medium text-[var(--gsc-ink-muted)] flex items-center justify-between">
                        <span>本机已保存身份</span>
                        <span className="font-mono-tabular tabular-nums">
                          {store.users.length} 个
                        </span>
                      </div>
                      {store.users.map((u) => {
                        const active = u.id === selectedUser?.id;
                        return (
                          <button
                            key={u.id}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setSelectedUserId(u.id);
                              setUserDropdownOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-[12.5px] transition-colors cursor-pointer ${
                              active
                                ? 'bg-[var(--gsc-surface-muted)] font-semibold text-[var(--gsc-ink-primary)]'
                                : 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)]/65 hover:text-[var(--gsc-ink-primary)]'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                                style={{ backgroundColor: u.color }}
                              >
                                {u.initial}
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate">
                                  {u.name} · {u.roleLabel}
                                </span>
                                <span className="block text-[11px] font-normal text-[var(--gsc-ink-muted)] truncate">
                                  {u.bio}
                                </span>
                              </span>
                            </span>
                            {active && (
                              <Check
                                className="h-3.5 w-3.5 text-[var(--cf-orange)] shrink-0"
                                strokeWidth={2.3}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 2. Quiet "OR" Divider */}
                <div className="flex items-center gap-3">
                  <div className="h-[1px] flex-1 bg-[var(--gsc-border)]" />
                  <span className="text-[11px] font-medium text-[var(--gsc-ink-muted)]">
                    或
                  </span>
                  <div className="h-[1px] flex-1 bg-[var(--gsc-border)]" />
                </div>

                {/* 3. Email & Passcode Form */}
                <form onSubmit={handleCredentialLogin} className="space-y-3.5" noValidate>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="login-email"
                      className="sr-only"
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
                      placeholder="输入你的工作台邮箱（如 ceaser@gsc.local）"
                      className="cf-input-well w-full h-11 rounded-[10px] border border-[var(--gsc-border-strong)]/70 bg-[var(--gsc-canvas)]/70 px-3.5 text-[13.5px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                  </div>

                  <div className="relative">
                    <label htmlFor="login-passcode" className="sr-only">
                      访问口令
                    </label>
                    <input
                      id="login-passcode"
                      type={showLoginPass ? 'text' : 'password'}
                      value={loginPasscode}
                      onChange={(e) => {
                        setLoginPasscode(e.target.value);
                        if (loginError) setLoginError(null);
                      }}
                      placeholder="输入本地访问口令（至少 4 位）"
                      className="cf-input-well w-full h-11 rounded-[10px] border border-[var(--gsc-border-strong)]/70 bg-[var(--gsc-canvas)]/70 pl-3.5 pr-10 text-[13.5px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((v) => !v)}
                      className="absolute right-3 top-3 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                      aria-label={showLoginPass ? '隐藏口令' : '显示口令'}
                    >
                      {showLoginPass ? (
                        <EyeOff className="h-4 w-4" strokeWidth={1.7} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={1.7} />
                      )}
                    </button>
                  </div>

                  {loginError && (
                    <p className="text-[12px] text-[var(--gsc-crimson)]" role="alert">
                      {loginError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="cf-keycap w-full h-11 rounded-[10px] bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] text-[13.5px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    使用邮箱继续
                  </button>
                </form>

                <p className="text-center text-[11.5px] leading-relaxed text-[var(--gsc-ink-muted)]">
                  本地沙盒凭证仅用于当前浏览器工作台，不会上传外部服务器。
                </p>
              </>
            ) : (
              /* Register Mode */
              <form onSubmit={handleRegisterSubmit} className="space-y-4" noValidate>
                {/* Live Identity Preview Row */}
                <div className="flex items-center gap-3 pb-3 border-b border-[var(--gsc-border-subtle)]">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--cf-orange)] text-white text-[14px] font-semibold">
                    {previewInitial}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                      {regName.trim() || '未命名新身份'}
                      <span className="ml-1.5 text-[12px] font-normal text-[var(--gsc-ink-muted)]">
                        · {previewRoleLabel}
                      </span>
                    </div>
                    <div className="text-[11.5px] text-[var(--gsc-ink-muted)] truncate">
                      {regEmail.trim() || '等待填入邮箱'} · 伴灵 {regCompanion.trim() || 'Tau'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="reg-name"
                      className="block text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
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
                      className="cf-input-well w-full h-10 rounded-[9px] border border-[var(--gsc-border-strong)]/70 bg-[var(--gsc-canvas)]/70 px-3 text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="reg-companion"
                      className="block text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
                    >
                      主伴灵名称
                    </label>
                    <input
                      id="reg-companion"
                      type="text"
                      value={regCompanion}
                      onChange={(e) => setRegCompanion(e.target.value)}
                      placeholder="默认 Tau"
                      className="cf-input-well w-full h-10 rounded-[9px] border border-[var(--gsc-border-strong)]/70 bg-[var(--gsc-canvas)]/70 px-3 text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="reg-email"
                    className="block text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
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
                    className="cf-input-well w-full h-10 rounded-[9px] border border-[var(--gsc-border-strong)]/70 bg-[var(--gsc-canvas)]/70 px-3 text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="reg-passcode"
                    className="block text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]"
                  >
                    访问口令（可选，若填写至少 4 位）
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
                      className="cf-input-well w-full h-10 rounded-[9px] border border-[var(--gsc-border-strong)]/70 bg-[var(--gsc-canvas)]/70 pl-3 pr-9 text-[13px] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPass((v) => !v)}
                      className="absolute right-2.5 top-2.5 text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                      aria-label={showRegPass ? '隐藏口令' : '显示口令'}
                    >
                      {showRegPass ? (
                        <EyeOff className="h-4 w-4" strokeWidth={1.7} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={1.7} />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]">
                    工作台权限
                  </div>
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
                          className={`cf-keycap rounded-[9px] border p-2 text-left cursor-pointer transition-all ${
                            active
                              ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)]/55 text-[var(--gsc-ink-primary)]'
                              : 'border-[var(--gsc-border)] bg-[var(--gsc-canvas)]/50 text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
                          }`}
                        >
                          <div className="text-[12.5px] font-semibold">{r.label}</div>
                          <div className="text-[10.5px] text-[var(--gsc-ink-muted)] truncate">
                            {r.hint}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-[12.5px] text-[var(--gsc-ink-secondary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={runOnboarding}
                    onChange={(e) => setRunOnboarding(e.target.checked)}
                    className="h-4 w-4 accent-[var(--cf-orange)] rounded"
                  />
                  <span>创建后立即进入 4 步上下文校准引导</span>
                </label>

                {regError && (
                  <p className="text-[12px] text-[var(--gsc-crimson)]" role="alert">
                    {regError}
                  </p>
                )}

                <button
                  type="submit"
                  className="cf-keycap w-full h-11 rounded-[10px] bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)] text-[13.5px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  创建本地账户并继续
                </button>
              </form>
            )}
          </div>

          {/* Clean Mode Toggle Beneath Card */}
          <div className="text-center text-[13px] text-[var(--gsc-ink-secondary)]">
            {mode === 'login' ? (
              <>
                <span>还没有工作台账户？</span>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="ml-1.5 font-semibold text-[var(--gsc-ink-primary)] underline underline-offset-4 decoration-[var(--gsc-border-strong)] hover:decoration-[var(--cf-orange)] cursor-pointer"
                >
                  创建本地身份
                </button>
              </>
            ) : (
              <>
                <span>已有本地身份？</span>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="ml-1.5 font-semibold text-[var(--gsc-ink-primary)] underline underline-offset-4 decoration-[var(--gsc-border-strong)] hover:decoration-[var(--cf-orange)] cursor-pointer"
                >
                  返回登录
                </button>
              </>
            )}
          </div>
        </main>

        {/* Quiet Editorial Footer */}
        <footer className="flex items-center justify-between text-[11.5px] text-[var(--gsc-ink-muted)]">
          <span>GSC Workspace</span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>机器只提议 · 人裁决后成为事实</span>
          </span>
        </footer>
      </div>

      {/* ==================================================================== */}
      {/* RIGHT COLUMN (50%): Anthropic-Style Padded Interactive Showcase      */}
      {/* ==================================================================== */}
      <aside
        aria-label="GSC 交互工作流示例"
        className="p-3 sm:p-4 lg:p-5 flex"
      >
        <div className="relative flex-1 rounded-[24px] border border-[var(--gsc-border)] bg-[#EFECE6] dark:bg-[#17181C] overflow-hidden flex flex-col justify-between p-6 sm:p-8 lg:p-10">
          {/* Subtle Ambient Light Wash (Cool Sapphire / Tau — zero orange) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-75 dark:opacity-100"
            style={{
              backgroundImage:
                'radial-gradient(60% 48% at 82% 8%, rgba(2,133,255,0.08) 0%, transparent 70%), radial-gradient(48% 52% at 15% 88%, rgba(227,93,148,0.06) 0%, transparent 72%)',
            }}
          />

          {/* Top Editorial Scenario Switcher */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--gsc-ink-secondary)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={2} />
              <span>真实工作台切片</span>
            </div>

            <div className="flex items-center gap-1.5" role="tablist" aria-label="演示场景切换">
              {SHOWCASE_SCENARIOS.map((sc, idx) => {
                const active = idx === scenarioIndex;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setScenarioIndex(idx);
                      setDemoVerdict('pending');
                    }}
                    className={`h-7 rounded-[7px] px-2.5 text-[11.5px] transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] font-semibold shadow-[var(--shadow-btn-secondary)] border border-[var(--gsc-border)]'
                        : 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    {sc.tabLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center Floating Interactive Artifact Card (Claude-style conversation + artifact) */}
          <div className="relative z-10 my-8 w-full max-w-[500px] mx-auto">
            <div className="rounded-[18px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--shadow-overlay)] overflow-hidden">
              {/* Simulated Conversation Stream */}
              <div className="p-5 sm:p-6 space-y-5">
                {/* User Message Bubble */}
                <div className="flex justify-end">
                  <div className="max-w-[88%] rounded-[14px] rounded-tr-[4px] bg-[var(--gsc-surface-muted)] px-4 py-2.5 text-[13px] text-[var(--gsc-ink-primary)] leading-relaxed">
                    {activeScenario.userPrompt}
                  </div>
                </div>

                {/* Companion Response + Interactive Proposal Card */}
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--gsc-border)] bg-[var(--gsc-surface)]">
                    <TauSpirit size={19} />
                  </div>

                  <div className="min-w-0 flex-1 space-y-3.5">
                    <p className="text-[13px] leading-[1.6] text-[var(--gsc-ink-secondary)]">
                      {activeScenario.aiSummary}
                    </p>

                    {/* Interactive Proposal Card */}
                    <div className="rounded-[12px] border border-[var(--gsc-border-strong)]/80 bg-[var(--gsc-canvas)]/70 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--gsc-ink-muted)]">
                          <GammaSpirit size={16} />
                          <span>候选提案</span>
                        </span>
                        {demoVerdict === 'pending' ? (
                          <PendingMarker />
                        ) : (
                          <span
                            className={`text-[11.5px] font-semibold ${
                              demoVerdict === 'accepted'
                                ? 'text-[var(--gsc-emerald)]'
                                : 'text-[var(--gsc-ink-muted)]'
                            }`}
                          >
                            {demoVerdict === 'accepted' ? '已写入事实库' : '已跳过该提议'}
                          </span>
                        )}
                      </div>

                      <div className="text-[13.5px] font-semibold text-[var(--gsc-ink-primary)] leading-snug">
                        {activeScenario.proposalTitle}
                      </div>

                      <div className="text-[11.5px] text-[var(--gsc-ink-muted)] leading-relaxed">
                        {activeScenario.proposalSource} · {activeScenario.proposalImpact}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <div className="flex items-center gap-2">
                          <ActionButton
                            size="sm"
                            variant={demoVerdict === 'accepted' ? 'tau' : 'outline'}
                            onClick={() => setDemoVerdict('accepted')}
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={2} />
                            <span>{demoVerdict === 'accepted' ? '已采用' : '采用'}</span>
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            variant={demoVerdict === 'rejected' ? 'primary' : 'outline'}
                            onClick={() => setDemoVerdict('rejected')}
                          >
                            <X className="h-3.5 w-3.5" strokeWidth={2} />
                            <span>{demoVerdict === 'rejected' ? '已跳过' : '不用'}</span>
                          </ActionButton>
                        </div>

                        {demoVerdict !== 'pending' && (
                          <button
                            type="button"
                            onClick={() => setDemoVerdict('pending')}
                            className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--cf-blue)] hover:underline cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" strokeWidth={2} />
                            <span>重置</span>
                          </button>
                        )}
                      </div>

                      {demoVerdict !== 'pending' && (
                        <div className="pt-2 border-t border-[var(--gsc-border-subtle)] text-[11.5px] text-[var(--gsc-ink-secondary)]">
                          {demoVerdict === 'accepted'
                            ? activeScenario.acceptedText
                            : activeScenario.rejectedText}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Simulated Composer Strip inside Showcase */}
              <div className="border-t border-[var(--gsc-border-subtle)] bg-[var(--gsc-surface-muted)]/45 px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--gsc-ink-secondary)]">
                    <Layers className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={2} />
                    <span>Default · Heavy</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>仅限已勾选上下文边界</span>
                </div>
                <span
                  aria-hidden="true"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--gsc-ink-primary)] text-[var(--gsc-canvas)]"
                >
                  <ArrowUp className="h-3.5 w-3.5" strokeWidth={2.2} />
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Editorial Caption inside Showcase */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[var(--gsc-ink-secondary)]">
            <span className="font-serif italic text-[14px] text-[var(--gsc-ink-primary)]">
              “Drafted by AI. Verified by you.”
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--gsc-ink-muted)]">
              <Lock className="h-3 w-3" strokeWidth={1.9} />
              <span>可点击上方「采用 / 不用」直接体验裁决锁</span>
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
};
