import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  AudioWaveform,
  Check,
  ChevronDown,
  Copy,
  Lightbulb,
  Link2,
  Mic,
  Moon,
  Plus,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  GSCLogo,
  GammaSpirit,
  TauSpirit,
  ThinkingOrbs,
} from '../components/brand/BrandAssets';
import { CfCornerTicks, CfTechIllustration } from '../components/brand/CloudflareArt';
import { ActionButton, PendingMarker } from '../components/ui/Primitives';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import { buildContextPassport } from '../utils/passport';

type OnboardingStage =
  | 'connect'
  | 'synthesizing'
  | 'profile_reveal'
  | 'tau_guide'
  | 'welcome_finale';

interface SourcePlatform {
  id: 'x' | 'substack' | 'claude' | 'notion';
  name: string;
  subtitle: string;
  placeholder: string;
  defaultHandle: string;
}

const SOURCE_PLATFORMS: SourcePlatform[] = [
  {
    id: 'x',
    name: 'X (Twitter)',
    subtitle: '公开动态与短观点脉络',
    placeholder: '例如 @ceaser_build 或个人主页链接',
    defaultHandle: '@ceaser_build',
  },
  {
    id: 'substack',
    name: 'Substack',
    subtitle: '长文通讯与订阅专栏档案',
    placeholder: '输入 Substack 专栏域名或 RSS 地址',
    defaultHandle: 'ceaser.substack.com',
  },
  {
    id: 'claude',
    name: 'Claude 对话记录',
    subtitle: '导入历史深度讨论与推理草稿',
    placeholder: '贴入导出包标识或对话归档链接',
    defaultHandle: 'claude-export-2026-11.json',
  },
  {
    id: 'notion',
    name: 'Notion / 双链笔记',
    subtitle: '个人研究库与秘密基地坐标',
    placeholder: '输入 Notion 工作区或双链发布网址',
    defaultHandle: 'notion.so/ceaser-context-lab',
  },
];

const PlatformLogo: React.FC<{ id: SourcePlatform['id']; size?: number }> = ({
  id,
  size = 34,
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 36 36',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    className: 'shrink-0',
    'aria-hidden': true as const,
  };

  switch (id) {
    case 'x':
      return (
        <svg {...common}>
          <path
            d="M7 6h5.5l6.8 9.7L27.2 6H30l-9.3 11.4L30.5 30H25l-7.2-10.3L9.2 30H6.3l9.9-12L7 6Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'substack':
      return (
        <svg {...common}>
          <path
            d="M8 7h20M8 12.5h20M8 18v12l10-5.4L28 30V18H8Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'claude':
      return (
        <svg {...common}>
          <path
            d="M18 4v28M4 18h28M8.1 8.1l19.8 19.8M27.9 8.1 8.1 27.9M12.6 5.1l10.8 25.8M5.1 23.4 30.9 12.6M5.1 12.6l25.8 10.8M23.4 5.1 12.6 30.9"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'notion':
      return (
        <svg {...common}>
          <path
            d="M15.5 8.5 8.2 15.8a4.2 4.2 0 0 0 6 6l8.6-8.6"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="m20.5 27.5 7.3-7.3a4.2 4.2 0 0 0-6-6l-8.6 8.6"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
};

const QUICK_ATTACH_PRESETS = [
  { label: '导入本地研究样本（智能床垫访谈.md）', value: 'local://智能床垫三轮访谈原话.md' },
  { label: '贴入公开长文坐标（Agent 上下文备忘）', value: 'https://notes.gsc.local/agent-context-lock' },
  { label: '接入飞书 / Notion 归档地址', value: 'https://notion.so/gsc-workspace-archive' },
];

const TAU_VOICE_LINES = [
  '太令人激动了…… 等等，我已经从你刚才连接的坐标里捕捉到几条有意思的线索。',
  '在把这些线索正式写进你的 Meta User Profile 之前，我需要由你亲手裁决这 3 条初始判断。',
];

export const OnboardingPage: React.FC = () => {
  const store = useGscStore();
  const currentUser =
    store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];

  const [stage, setStage] = useState<OnboardingStage>('connect');

  // Stage 1: Connect sources & coordinates
  const [connectedMap, setConnectedMap] = useState<Record<string, string>>({
    x: '@ceaser_build',
  });
  const [authorizingId, setAuthorizingId] = useState<SourcePlatform['id'] | null>(null);
  const [authDraft, setAuthDraft] = useState('');
  const [coordinates, setCoordinates] = useState('');
  const [deepThink, setDeepThink] = useState(true);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [listeningVoice, setListeningVoice] = useState(false);

  // Stage 2: Synthesis & Sequential Reveal
  const [synthStep, setSynthStep] = useState(0);
  const [revealStep, setRevealStep] = useState(0);
  const [companionName, setCompanionName] = useState(
    store.settings.companionName || 'Tau'
  );
  const [countdown, setCountdown] = useState(4);
  const [pauseCountdown, setPauseCountdown] = useState(false);

  // Stage 3: Tau voice guide & 3 inferences adjudication
  const [tauTranscriptIdx, setTauTranscriptIdx] = useState(0);
  const [voiceActive, setVoiceActive] = useState(true);
  const [verdicts, setVerdicts] = useState<Record<string, 'accepted' | 'rejected'>>({});
  const [selectedMetaTags, setSelectedMetaTags] = useState<string[]>([
    '产品定义与硬件',
    '人机共治裁决',
    '一线实证优先',
  ]);

  // Stage 4: Finale touch/scroll transition guard & portable passport copy
  const [copiedPassport, setCopiedPassport] = useState(false);
  const finishingRef = useRef(false);
  const touchStartYRef = useRef<number | null>(null);

  const connectedKeys = useMemo(
    () => Object.keys(connectedMap).filter((k) => Boolean(connectedMap[k])),
    [connectedMap]
  );

  const synthesizedInferences = useMemo(() => {
    const sourceHint =
      connectedKeys.length > 0
        ? `来自已连接的 ${connectedKeys
            .map((id) => SOURCE_PLATFORMS.find((p) => p.id === id)?.name ?? id)
            .join('、')}`
        : '来自你输入的秘密基地坐标';

    return [
      {
        id: 'inf_1',
        text: '你在整理复杂 Cluster 时，习惯先把零散访谈与文章锚定到具体的用户阻力，而不是直接堆砌结论。',
        source: sourceHint,
      },
      {
        id: 'inf_2',
        text: '你明确要求 AI 生成的任何归类、改名与 Meta Tag 都停留在「待确认」态，由你裁决后再写入事实库。',
        source: 'GSC 人机共治默认边界',
      },
      {
        id: 'inf_3',
        text: coordinates.trim()
          ? `你补充的坐标「${coordinates.trim().slice(0, 22)}」将作为首批冷启动上下文索引入口。`
          : '你偏好用“信息 / 轨迹 / 方向 / 立场”四维坐标检验一个 Cluster 是否已经准备就绪。',
        source: coordinates.trim() ? '手动输入坐标' : 'Meta Tag Pipeline 初筛',
      },
    ];
  }, [connectedKeys, coordinates]);

  // 过渡动画 -> 自动进入依次展示阶段
  useEffect(() => {
    if (stage !== 'synthesizing') return;
    setSynthStep(1);
    const t1 = window.setTimeout(() => setSynthStep(2), 520);
    const t2 = window.setTimeout(() => setSynthStep(3), 1050);
    const t3 = window.setTimeout(() => {
      setRevealStep(1);
      setStage('profile_reveal');
    }, 1550);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [stage]);

  // 依次展示动画（构建中 -> 已完成 -> 介绍新伙伴 -> Tau + 命名 + Meta Tag Pipeline）
  useEffect(() => {
    if (stage !== 'profile_reveal') return;
    setRevealStep(1);
    setCountdown(4);
    const t1 = window.setTimeout(() => setRevealStep(2), 450);
    const t2 = window.setTimeout(() => setRevealStep(3), 900);
    const t3 = window.setTimeout(() => setRevealStep(4), 1350);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [stage]);

  // profile_reveal 倒计时（若用户在改名输入框则暂停，不打扰输入）
  useEffect(() => {
    if (stage !== 'profile_reveal' || revealStep < 4 || pauseCountdown) return;
    if (countdown <= 0) {
      setStage('tau_guide');
      return;
    }
    const timer = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [stage, revealStep, countdown, pauseCountdown]);

  // Stage 3: 文字渐进提示
  useEffect(() => {
    if (stage !== 'tau_guide') return;
    setTauTranscriptIdx(1);
    const t = window.setTimeout(() => setTauTranscriptIdx(2), 1400);
    return () => clearTimeout(t);
  }, [stage]);

  // Stage 3: Tau 语音播报（支持 Web SpeechSynthesis，受限环境静默降级）
  useEffect(() => {
    if (stage !== 'tau_guide' || !voiceActive) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(TAU_VOICE_LINES.join(' '));
        utter.lang = 'zh-CN';
        utter.rate = 1.02;
        window.speechSynthesis.speak(utter);
      } catch {
        // 忽略受限环境语音异常
      }
    }

    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [stage, voiceActive]);

  const handleOpenAuth = (platform: SourcePlatform) => {
    if (authorizingId === platform.id) {
      setAuthorizingId(null);
      return;
    }
    setAuthorizingId(platform.id);
    setAuthDraft(connectedMap[platform.id] || platform.defaultHandle);
  };

  const handleConfirmPlatform = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorizingId) return;
    const val = authDraft.trim();
    setConnectedMap((prev) => {
      const next = { ...prev };
      if (val) {
        next[authorizingId] = val;
      } else {
        delete next[authorizingId];
      }
      return next;
    });
    setAuthorizingId(null);
  };

  const handleDisconnectPlatform = (id: SourcePlatform['id']) => {
    setConnectedMap((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setAuthorizingId(null);
  };

  const handleSimulateVoice = () => {
    if (listeningVoice) return;
    setListeningVoice(true);
    window.setTimeout(() => {
      setCoordinates((prev) =>
        prev.trim()
          ? prev
          : 'https://notes.ceaser.studio/mattress-interviews'
      );
      setListeningVoice(false);
    }, 900);
  };

  const handleStartSynthesis = () => {
    setStage('synthesizing');
  };

  const toggleMetaTag = (tag: string) => {
    setSelectedMetaTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleCopyInitialPassport = async () => {
    const accepted = synthesizedInferences.filter(
      (inf) => verdicts[inf.id] !== 'rejected'
    );
    const base = buildContextPassport(store, { scopeClusterId: 'all', format: 'prompt' });
    const onboardingSupplement =
      accepted.length > 0
        ? `\n\n[本次校准刚确认的背景]\n${accepted.map((a) => `- ${a.text}`).join('\n')}`
        : '';
    try {
      await navigator.clipboard.writeText(`${base.content}${onboardingSupplement}`);
      setCopiedPassport(true);
      window.setTimeout(() => setCopiedPassport(false), 1800);
    } catch {
      // Ignore clipboard error in restricted sandbox
    }
  };

  const finishAndEnterWorkspace = () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    const accepted = synthesizedInferences.filter(
      (inf) => verdicts[inf.id] !== 'rejected'
    );
    gscActions.completeOnboardingWithProfile({
      companionName: companionName.trim() || 'Tau',
      connectedPlatforms: connectedKeys,
      coordinatesInput: coordinates,
      acceptedInferences: accepted,
    });
    navigate('/');
  };

  const allInferencesDecided = synthesizedInferences.every((i) => verdicts[i.id]);

  const stageIndex =
    stage === 'connect'
      ? 1
      : stage === 'synthesizing' || stage === 'profile_reveal'
      ? 2
      : stage === 'tau_guide'
      ? 3
      : 4;

  const authorizingMeta = SOURCE_PLATFORMS.find((p) => p.id === authorizingId);

  return (
    <div
      className="gsc-page-enter cf-stage-glow relative min-h-screen flex flex-col justify-between bg-[var(--gsc-canvas)] text-[var(--gsc-ink-primary)] px-6 py-7 sm:px-10"
      onWheel={(e) => {
        if (stage === 'welcome_finale' && e.deltaY > 24) {
          finishAndEnterWorkspace();
        }
      }}
      onTouchStart={(e) => {
        touchStartYRef.current = e.touches[0]?.clientY ?? null;
      }}
      onTouchEnd={(e) => {
        if (stage !== 'welcome_finale' || touchStartYRef.current === null) return;
        const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
        if (touchStartYRef.current - endY > 40) {
          finishAndEnterWorkspace();
        }
        touchStartYRef.current = null;
      }}
    >
      {/* 顶部栏：极简标志 + 步骤指示 + 明暗切换 + 跳过 */}
      <header className="flex items-center justify-between max-w-[920px] w-full mx-auto">
        <GSCLogo height={22} />

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)] tabular-nums">
            <span>0{stageIndex} / 04</span>
          </div>
          <button
            type="button"
            onClick={() => gscActions.toggleTheme()}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] shadow-[var(--shadow-btn-secondary)] text-[var(--gsc-ink-muted)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)] transition-all duration-75 cursor-pointer"
            aria-label="切换明暗主题"
          >
            {store.settings.theme === 'light' ? (
              <Moon className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Sun className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
          <ActionButton
            variant="ghost"
            size="sm"
            onClick={() => {
              gscActions.completeOnboarding();
              navigate('/');
            }}
          >
            跳过引导
          </ActionButton>
        </div>
      </header>

      {/* ==================================================================== */}
      {/* 主舞台                                                               */}
      {/* ==================================================================== */}
      <main className="flex-1 flex items-center justify-center py-8">
        {/* ------------------------------------------------------------------ */}
        {/* STAGE 1: 我们从哪里开始认识你？                                     */}
        {/* ------------------------------------------------------------------ */}
        {stage === 'connect' && (
          <div className="gsc-page-enter w-full max-w-[620px] flex flex-col items-center space-y-8">
            <div className="text-center space-y-2.5">
              <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight leading-tight text-balance">
                {currentUser?.name ?? 'Ceaser'},
                <br />
                我们从哪里开始认识你？
              </h1>
              <p className="text-[13px] text-[var(--gsc-ink-muted)]">
                点击图标连接并授权你的日常思考来源，或直接在下方填入秘密基地坐标。
              </p>
            </div>

            {/* 2×2 第三方数据源 Logo 矩阵 */}
            <div className="grid grid-cols-2 gap-3.5 sm:gap-4 w-full max-w-[360px]">
              {SOURCE_PLATFORMS.map((plat) => {
                const connectedVal = connectedMap[plat.id];
                const isSelected = authorizingId === plat.id;
                return (
                  <button
                    key={plat.id}
                    type="button"
                    onClick={() => handleOpenAuth(plat)}
                    className={`group relative flex flex-col items-center justify-center rounded-[8px] border p-5 transition-all duration-75 cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] shadow-[var(--shadow-card-hover)]'
                        : connectedVal
                        ? 'cf-card-interactive border-[var(--gsc-border-strong)] hover:border-[var(--cf-orange)]'
                        : 'cf-card-interactive'
                    }`}
                  >
                    <div className="relative flex h-12 w-12 items-center justify-center text-[var(--gsc-ink-primary)]">
                      <PlatformLogo id={plat.id} size={34} />
                      {connectedVal && (
                        <span
                          className="absolute -bottom-0.5 -right-1 inline-flex h-5 w-5 items-center justify-center rounded-full text-white shadow-[0_1px_2px_rgba(0,0,0,0.2)]"
                          style={{ backgroundColor: 'var(--gsc-emerald)' }}
                          title={`已添加：${connectedVal}`}
                        >
                          <Check className="h-3 w-3" strokeWidth={2.5} />
                        </span>
                      )}
                    </div>
                    <span className="mt-2.5 text-[13px] font-medium text-[var(--gsc-ink-primary)]">
                      {plat.name}
                    </span>
                    <span className="mt-0.5 text-[11px] text-[var(--gsc-ink-muted)] truncate max-w-full">
                      {connectedVal ? connectedVal : plat.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 点击图标后展开的轻量链接授权抽屉 */}
            {authorizingMeta && (
              <form
                onSubmit={handleConfirmPlatform}
                className="gsc-page-enter cf-card w-full p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[13px] font-medium">
                    <Link2 className="h-4 w-4 text-[var(--cf-blue)]" strokeWidth={1.5} />
                    <span>链接并授权 {authorizingMeta.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuthorizingId(null)}
                    className="p-1 rounded-[6px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                    aria-label="收起授权面板"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={authDraft}
                    onChange={(e) => setAuthDraft(e.target.value)}
                    placeholder={authorizingMeta.placeholder}
                    className="cf-input-well flex-1 h-9 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-3 text-[13px] focus:outline-none"
                    autoFocus
                  />
                  <div className="flex items-center gap-2">
                    <ActionButton type="submit" size="sm" variant="cf-primary">
                      确认添加
                    </ActionButton>
                    {connectedMap[authorizingMeta.id] && (
                      <ActionButton
                        size="sm"
                        variant="outline"
                        onClick={() => handleDisconnectPlatform(authorizingMeta.id)}
                      >
                        移除
                      </ActionButton>
                    )}
                  </div>
                </div>
              </form>
            )}

            {/* 底部万用坐标输入框 */}
            <div className="w-full relative">
              {showAttachMenu && (
                <div
                  className="cf-card absolute bottom-full left-0 mb-2 w-full max-w-[380px] p-1.5 z-30"
                  style={{ boxShadow: 'var(--shadow-overlay)' }}
                >
                  {QUICK_ATTACH_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => {
                        setCoordinates(preset.value);
                        setShowAttachMenu(false);
                      }}
                      className="flex w-full items-center justify-between rounded-[6px] px-3 py-2 text-left text-[12px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
                    >
                      <span className="truncate">{preset.label}</span>
                    </button>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleStartSynthesis();
                }}
                className="cf-card cf-input-well p-3.5 space-y-3"
              >
                <input
                  type="text"
                  value={coordinates}
                  onChange={(e) => setCoordinates(e.target.value)}
                  placeholder="输入任何网址，或是你的秘密基地 coordinates"
                  aria-label="输入网址或秘密基地坐标"
                  className="w-full h-9 bg-transparent px-1 text-[14px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none"
                />

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowAttachMenu((v) => !v)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
                      aria-label="附加样本或链接"
                      title="附加样本或常用坐标"
                    >
                      <Plus className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeepThink((v) => !v)}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-[12px] transition-colors duration-75 cursor-pointer ${
                        deepThink
                          ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border-strong)] text-[var(--gsc-ink-primary)] font-medium'
                          : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                      }`}
                    >
                      <Lightbulb
                        className={`h-3.5 w-3.5 ${
                          deepThink ? 'text-[var(--cf-orange)]' : ''
                        }`}
                        strokeWidth={1.5}
                      />
                      <span>思考一下</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSimulateVoice}
                      className={`inline-flex h-8 items-center gap-1 rounded-[6px] border px-2 text-[12px] transition-colors duration-75 cursor-pointer ${
                        listeningVoice
                          ? 'bg-[var(--gsc-tau-soft)] border-[var(--gsc-tau)]/40 text-[var(--gsc-tau)]'
                          : 'border-transparent text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)]'
                      }`}
                      aria-label="语音输入坐标"
                      title="模拟语音录入坐标"
                    >
                      <Mic className="h-4 w-4" strokeWidth={1.5} />
                      {listeningVoice && <span>聆听中…</span>}
                    </button>

                    <button
                      type="submit"
                      className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[var(--cf-orange)] px-3.5 text-[13px] font-medium text-white hover:bg-[var(--cf-orange-hover)] transition-colors duration-75 cursor-pointer"
                      aria-label="开始生成初始画像"
                    >
                      <AudioWaveform className="h-4 w-4" strokeWidth={1.6} />
                      <span>生成画像</span>
                    </button>
                  </div>
                </div>
              </form>

              <div className="mt-2.5 flex items-center justify-between px-1 text-[12px] text-[var(--gsc-ink-muted)]">
                <span>已连接 {connectedKeys.length} 处来源</span>
                <span>{deepThink ? '将启用深度语义 Tag 提取' : '标准快速归纳'}</span>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* STAGE 2A: 过渡动画（连接解析 → 合成 Meta User Profile）              */}
        {/* ------------------------------------------------------------------ */}
        {stage === 'synthesizing' && (
          <div className="gsc-page-enter cf-card relative w-full max-w-[460px] p-8 flex flex-col items-center text-center space-y-6">
            <CfCornerTicks />
            <div className="flex flex-col items-center gap-4">
              <TauSpirit size={64} />
              <CfTechIllustration variant="onboarding" />
            </div>

            <div className="space-y-2">
              <ThinkingOrbs label="正在将零散线索合成为 Meta User Profile…" />
              <div className="text-[13px] text-[var(--gsc-ink-secondary)]">
                {synthStep === 1 && '正在读取你授权的平台动态与秘密基地坐标…'}
                {synthStep === 2 && '正在生成你的初始 Meta User Profile…'}
                {synthStep >= 3 && '正在运行分配 Meta Tag 的 Pipeline…'}
              </div>
            </div>

            <div
              className="w-full max-w-[280px] h-2 rounded-[3px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] overflow-hidden"
              style={{ boxShadow: 'var(--gsc-well-inset)' }}
            >
              <div
                className="h-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, synthStep * 33 + 1)}%`,
                  background: 'linear-gradient(90deg, #ff8f36 0%, var(--cf-orange) 100%)',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.32)',
                }}
              />
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* STAGE 2B: 依次展示（构建完成 → 介绍伴灵 Tau + 命名 + Meta Tag 结果） */}
        {/* ------------------------------------------------------------------ */}
        {stage === 'profile_reveal' && (
          <div className="gsc-page-enter w-full max-w-[560px] space-y-6">
            {/* 依次展示的进程条 */}
            <div className="space-y-2">
              <div className="gsc-page-enter cf-card inline-flex items-center gap-2 px-3 py-1.5 text-[13px] text-[var(--gsc-ink-secondary)]">
                <ThinkingOrbs label="正在构建你的初始用户画像" />
              </div>

              {revealStep >= 2 && (
                <div className="block">
                  <div
                    className="gsc-page-enter cf-card inline-flex items-center gap-2 px-3 py-1.5 text-[13px] font-medium"
                    style={{ color: 'var(--gsc-emerald)' }}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>已完成 Meta User Profile 与 Meta Tag Pipeline</span>
                  </div>
                </div>
              )}

              {revealStep >= 3 && (
                <div className="block">
                  <div className="gsc-page-enter cf-card inline-flex items-center px-3.5 py-2 text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                    容我向你介绍你的新伙伴——
                  </div>
                </div>
              )}
            </div>

            {/* 主角 Tau 登场 + 实时命名 */}
            {revealStep >= 4 && (
              <div className="gsc-page-enter space-y-6 pt-2">
                <div className="cf-card relative flex flex-col sm:flex-row sm:items-center gap-6 p-6">
                  <CfCornerTicks />
                  <TauSpirit size={84} className="shrink-0" />
                  <div className="space-y-3 min-w-0">
                    <div className="text-[28px] font-semibold tracking-tight text-[var(--gsc-tau)]">
                      {companionName.trim() || 'Tau'}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[14px] text-[var(--gsc-ink-secondary)]">
                      <label htmlFor="companion-rename-input">或者你想叫他</label>
                      <input
                        id="companion-rename-input"
                        type="text"
                        value={companionName}
                        onFocus={() => setPauseCountdown(true)}
                        onBlur={() => setPauseCountdown(false)}
                        onChange={(e) => setCompanionName(e.target.value)}
                        placeholder="Tau"
                        className="w-32 border-b-2 border-[var(--gsc-tau)] bg-transparent px-1 pb-0.5 text-[15px] font-medium text-[var(--gsc-ink-primary)] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* 生成的 Meta User Profile & Meta Tag Pipeline 摘要 */}
                <div className="cf-panel p-5 space-y-2.5">
                  <div className="flex items-center justify-between text-[12px] text-[var(--gsc-ink-muted)]">
                    <span>Meta Tag Pipeline 初步产出</span>
                    <span>已关联 {connectedKeys.length} 个来源</span>
                  </div>
                  <div className="text-[13px] text-[var(--gsc-ink-primary)]">
                    主轴定位：产品定义取舍 · 用户研究原话 · 提案状态锁工作流
                  </div>
                  <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                    已提取候选 Meta Tags：产品策略 · 用户阻力 · 硬件体验 · 反方对照
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setPauseCountdown((p) => !p)}
                    className="text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  >
                    {pauseCountdown ? '已暂停自动继续' : `${countdown} 秒后自动进入校准`}
                  </button>

                  <ActionButton
                    variant="cf-primary"
                    size="md"
                    onClick={() => setStage('tau_guide')}
                  >
                    <span>继续画像的初始化{pauseCountdown ? '' : ` · ${countdown}`}</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </ActionButton>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* STAGE 3: Tau 引导完成用户画像初始化（语音 + 逐条裁决）               */}
        {/* ------------------------------------------------------------------ */}
        {stage === 'tau_guide' && (
          <div className="gsc-page-enter w-full max-w-[680px] space-y-6">
            {/* Tau 语音播报头部 */}
            <div className="cf-card flex items-start justify-between gap-4 p-5">
              <div className="flex items-start gap-4 min-w-0">
                <TauSpirit size={52} className="shrink-0" />
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                    <span className="font-medium text-[var(--gsc-tau)]">
                      {companionName.trim() || 'Tau'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>语音引导初始化</span>
                  </div>
                  <div className="space-y-1 text-[14px] text-[var(--gsc-ink-primary)] leading-relaxed">
                    {TAU_VOICE_LINES.slice(0, tauTranscriptIdx).map((line, i) => (
                      <p key={i} className="gsc-page-enter">
                        {line}
                      </p>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setVoiceActive((v) => !v)}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] shadow-[var(--shadow-btn-secondary)] px-2.5 text-[12px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                title={voiceActive ? '关闭语音播报' : '开启语音播报'}
              >
                {voiceActive ? (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-[var(--gsc-tau)]" strokeWidth={1.5} />
                    <span>播报中</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>已静音</span>
                  </>
                )}
              </button>
            </div>

            {/* 逐条裁决初始推断 */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[12px] text-[var(--gsc-ink-muted)]">
                <span>请裁决这 3 条初始画像判断</span>
                <PendingMarker label="未经裁决不写入画像" />
              </div>

              {synthesizedInferences.map((inf) => {
                const state = verdicts[inf.id];
                return (
                  <div
                    key={inf.id}
                    className={`cf-card p-4 transition-all duration-75 ${
                      state
                        ? 'opacity-90'
                        : 'border-[var(--gsc-border-strong)]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <p className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                          {inf.text}
                        </p>
                        <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                          {inf.source}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <ActionButton
                          size="sm"
                          variant={state === 'accepted' ? 'tau' : 'outline'}
                          onClick={() =>
                            setVerdicts((prev) => ({ ...prev, [inf.id]: 'accepted' }))
                          }
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>{state === 'accepted' ? '已采用' : '采用'}</span>
                        </ActionButton>
                        <ActionButton
                          size="sm"
                          variant={state === 'rejected' ? 'primary' : 'outline'}
                          onClick={() =>
                            setVerdicts((prev) => ({ ...prev, [inf.id]: 'rejected' }))
                          }
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>{state === 'rejected' ? '已跳过' : '不用'}</span>
                        </ActionButton>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Meta Tag 关注领域微调 */}
            <div className="cf-panel p-4 space-y-2.5">
              <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                保留你关注的初始 Meta Tags（可点击增减）：
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  '产品定义与硬件',
                  '人机共治裁决',
                  '一线实证优先',
                  '多视角冲突对照',
                  '个人知识归档',
                ].map((tag) => {
                  const active = selectedMetaTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleMetaTag(tag)}
                      className={`h-7 rounded-[6px] border px-2.5 text-[12px] transition-all duration-75 cursor-pointer ${
                        active
                          ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] shadow-[var(--shadow-btn-primary)] text-white font-medium'
                          : 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] shadow-[var(--shadow-btn-secondary)] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)]'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <ActionButton
                variant="outline"
                size="sm"
                onClick={() => setStage('profile_reveal')}
              >
                返回上一步
              </ActionButton>

              <ActionButton
                variant={allInferencesDecided ? 'tau' : 'cf-primary'}
                size="md"
                onClick={() => setStage('welcome_finale')}
              >
                <span>
                  {allInferencesDecided ? '完成校准，查看欢迎页' : '跳过剩余项并继续'}
                </span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </ActionButton>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* STAGE 4: 无论您走到哪里，连接上 GSC，就会瞬间感到宾至如归 + Scroll Down */}
        {/* ------------------------------------------------------------------ */}
        {stage === 'welcome_finale' && (
          <div className="gsc-page-enter relative w-full max-w-[820px] min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
            <div className="cf-card relative p-8 flex flex-col sm:flex-row items-center gap-6 max-w-[680px]">
              <CfCornerTicks />
              <TauSpirit size={80} className="shrink-0" />
              <div className="space-y-3 sm:text-left">
                <h1 className="text-[26px] sm:text-[30px] font-semibold tracking-tight leading-snug text-balance">
                  无论您走到哪里，连接上 GSC，
                  <br />
                  就会瞬间感到宾至如归
                </h1>
                <p className="text-[14px] text-[var(--gsc-ink-secondary)]">
                  你的初始画像与伴灵「{companionName.trim() || 'Tau'}」已准备就绪，所有变更仍遵守“人裁决后才生效”。
                </p>
              </div>
            </div>

            {/* 刚完成校准即可一键带走的 Context Passport */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <ActionButton
                size="md"
                variant="cf-primary"
                onClick={handleCopyInitialPassport}
              >
                {copiedPassport ? (
                  <Check className="h-4 w-4" strokeWidth={1.6} />
                ) : (
                  <Copy className="h-4 w-4" strokeWidth={1.5} />
                )}
                <span>
                  {copiedPassport
                    ? '已复制 Context Passport（可直接粘贴到任意 AI）'
                    : '带走我的首张 Context Passport'}
                </span>
              </ActionButton>
            </div>

            {/* 底部提示 Scroll Down 进入工作台 */}
            <div className="mt-9 flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={finishAndEnterWorkspace}
                className="group inline-flex flex-col items-center gap-1.5 text-[13px] text-[var(--cf-blue)] hover:underline cursor-pointer"
              >
                <span>向下滚动或点击进入工作台</span>
                <ChevronDown
                  className="h-5 w-5 transition-transform group-hover:translate-y-1"
                  strokeWidth={1.5}
                />
              </button>
            </div>

            {/* 右下角探头的伴灵 Gamma */}
            <div
              className="hidden sm:flex fixed bottom-8 right-10 items-center gap-2 opacity-90"
              title="伴灵 Gamma：随时在对话框 @Gamma 开启另一侧对照视角"
            >
              <GammaSpirit size={54} />
            </div>
          </div>
        )}
      </main>

      {/* 底部安静注脚 */}
      <footer className="max-w-[920px] w-full mx-auto flex items-center justify-between text-[11px] text-[var(--gsc-ink-muted)]">
        <span>GSC · 机器只提议，人裁决后才成为事实</span>
        <span>全部坐标与画像数据均保存在本机演示存储</span>
      </footer>
    </div>
  );
};

