import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCheck,
  Chrome,
  Cpu,
  FileText,
  FolderGit2,
  Layers,
  Lightbulb,
  Link2,
  Lock,
  Mic,
  Moon,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  GSCLogo,
  GammaSpirit,
  TauSpirit,
  ThinkingOrbs,
} from '../components/brand/BrandAssets';
import { LiveWorkspaceDossier } from '../components/onboarding/LiveWorkspaceDossier';
import {
  FOCUS_TAG_OPTIONS,
  ONBOARDING_STEPS,
  QUICK_ATTACH_PRESETS,
  QUICK_BUNDLES,
  ROLE_ARCHETYPES,
  SOURCE_PLATFORMS,
  type OnboardingGuardrails,
  type OnboardingInference,
  type OnboardingStepId,
  type PlatformId,
  type RoleArchetypeId,
  type SourcePlatform,
} from '../components/onboarding/onboardingConfig';
import { ActionButton, PendingMarker, emitTactileToast } from '../components/ui/Primitives';
import { MODEL_TIERS, getModelTierMeta } from '../data/plans';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { ModelTierId } from '../types/gsc';
import { buildContextPassport } from '../utils/passport';

const PlatformIcon: React.FC<{ id: PlatformId }> = ({ id }) => {
  switch (id) {
    case 'obsidian':
      return <BookOpen className="h-4 w-4" strokeWidth={1.8} />;
    case 'extension':
      return <Chrome className="h-4 w-4" strokeWidth={1.8} />;
    case 'notion':
      return <FileText className="h-4 w-4" strokeWidth={1.8} />;
    case 'mcp':
      return <Terminal className="h-4 w-4" strokeWidth={1.8} />;
    case 'github':
      return <FolderGit2 className="h-4 w-4" strokeWidth={1.8} />;
    case 'feishu':
      return <Sparkles className="h-4 w-4" strokeWidth={1.8} />;
    case 'x':
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 4h4.5l4.8 6.9L19.1 4H21l-6.6 8.1L21.5 20H17l-5.1-7.3L5.6 20H3.7l7-8.5L4 4Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'substack':
      return <Link2 className="h-4 w-4" strokeWidth={1.8} />;
  }
};

export const OnboardingPage: React.FC = () => {
  const store = useGscStore();
  const currentUser =
    store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];
  const displayName =
    currentUser?.name === 'Ceaser'
      ? 'CeaserZhao'
      : currentUser?.name ?? 'Ceaser';

  // Step & transition states
  const [step, setStep] = useState<OnboardingStepId>('role');
  const [maxReachedIndex, setMaxReachedIndex] = useState(0);
  const [isSynthesizing, setIsSynthesizing] = useState(false);

  // Step 01: Role & Companion Calibration
  const [roleId, setRoleId] = useState<RoleArchetypeId>('researcher');
  const [companionName, setCompanionName] = useState(
    store.settings.companionName || 'Tau'
  );
  const [goalNote, setGoalNote] = useState('');

  // Step 02: Source Gateway Matrix
  const [sourcesCustomized, setSourcesCustomized] = useState(false);
  const [connectedMap, setConnectedMap] = useState<Partial<Record<PlatformId, string>>>({
    obsidian: '~/Documents/ObsidianVault/GSC',
    extension: '已开启实时上下文网关',
    notion: 'notion.so/ceaser-context-lab',
  });
  const [editingPlatformId, setEditingPlatformId] = useState<PlatformId | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [coordinates, setCoordinates] = useState('');
  const [deepExtractTags, setDeepExtractTags] = useState(true);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [listeningVoice, setListeningVoice] = useState(false);

  // Step 03: Default Tier & Governance
  const [tierCustomized, setTierCustomized] = useState(false);
  const [selectedTier, setSelectedTier] = useState<ModelTierId>(
    store.settings.modelTier ?? 'heavy'
  );
  const [guardrails, setGuardrails] = useState<OnboardingGuardrails>({
    proposalLock: true,
    gammaContrast: store.settings.lowConfidenceGuard ?? true,
    strictBoundary: true,
  });

  // Step 04: Initial Personal Model Verdict
  const [verdicts, setVerdicts] = useState<Record<string, 'accepted' | 'rejected'>>({});
  const [tagsCustomized, setTagsCustomized] = useState(false);
  const [selectedMetaTags, setSelectedMetaTags] = useState<string[]>([
    '一手实证优先',
    '多视角冲突对照',
    '人机共治裁决',
  ]);
  const [voiceActive, setVoiceActive] = useState(false);
  const [copiedPassport, setCopiedPassport] = useState(false);

  const finishingRef = useRef(false);
  const synthTimerRef = useRef<number | null>(null);

  // Sliding thumb measurement for Step 03 Default Tier Well
  const tierTrackRef = useRef<HTMLDivElement>(null);
  const tierBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [thumbRect, setThumbRect] = useState<{
    left: number;
    width: number;
    ready: boolean;
  }>({ left: 0, width: 0, ready: false });

  const measureTierThumb = useCallback(() => {
    const activeBtn = tierBtnRefs.current[selectedTier];
    if (!activeBtn) return;
    setThumbRect({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      ready: true,
    });
  }, [selectedTier]);

  useLayoutEffect(() => {
    if (step === 'tier') {
      measureTierThumb();
    }
  }, [step, measureTierThumb]);

  useEffect(() => {
    const el = tierTrackRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureTierThumb());
    ro.observe(el);
    return () => ro.disconnect();
  }, [measureTierThumb, step]);

  useEffect(() => {
    return () => {
      if (synthTimerRef.current !== null) {
        clearTimeout(synthTimerRef.current);
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const activeRole = useMemo(
    () => ROLE_ARCHETYPES.find((r) => r.id === roleId) ?? ROLE_ARCHETYPES[0],
    [roleId]
  );

  const connectedEntries = useMemo(
    () =>
      SOURCE_PLATFORMS.filter((p) => Boolean(connectedMap[p.id])).map((p) => ({
        id: p.id,
        label: p.name,
        handle: connectedMap[p.id]!,
      })),
    [connectedMap]
  );

  const activeTierMeta = getModelTierMeta(selectedTier);
  const tierQuota = store.subscription.tierUsage[selectedTier];

  const synthesizedInferences = useMemo<OnboardingInference[]>(() => {
    const sourceHint =
      connectedEntries.length > 0
        ? `已挂载 ${connectedEntries
            .slice(0, 3)
            .map((e) => e.label)
            .join('、')}${connectedEntries.length > 3 ? ` 等 ${connectedEntries.length} 处来源` : ''}`
        : '默认本地会话边界';

    const thirdLine = goalNote.trim()
      ? `首期聚焦目标「${goalNote.trim().slice(0, 36)}」已锚定至「${activeRole.title}」工作流与 Default · ${activeTierMeta.label} 挡位。`
      : coordinates.trim()
      ? `补充坐标「${coordinates.trim().slice(0, 28)}」已纳入首批检索边界，配合 Default · ${activeTierMeta.label} 自动调度。`
      : `围绕「${activeRole.title}」场景，采用无边框笔记流与「信息 / 轨迹 / 方向 / 立场」四维就绪度校准。`;

    return [
      {
        id: 'inf_1',
        title: `${activeRole.title}：一手原话优先于抽象概括`,
        text: `在「${activeRole.title}」梳理中，优先沉淀可追溯来源的一手观察与原话，而非直接生成脱离上下文的概括。`,
        source: sourceHint,
        axis: '信息',
      },
      {
        id: 'inf_2',
        title: guardrails.proposalLock
          ? '人机共治：未裁决提案保持隔离锁定'
          : '协作模式：保留候选变更可追溯审计流',
        text: guardrails.proposalLock
          ? '所有机器生成的归类、摘要与个人模型推断均保持「待裁决」隔离态，经你手动确认后才写入正式事实库。'
          : '允许快速沉淀候选摘要，同时在事件流保留每次机器提取的来源锚点与一键撤回通道。',
        source: guardrails.gammaContrast
          ? '提案写回隔离锁 + @Gamma 对照'
          : 'GSC 边界规则',
        axis: '立场',
      },
      {
        id: 'inf_3',
        title: goalNote.trim()
          ? `初始目标：${goalNote.trim().slice(0, 20)}`
          : `Default · ${activeTierMeta.label} 挡位基准`,
        text: thirdLine,
        source: goalNote.trim()
          ? '第 01 步聚焦目标'
          : `Default · ${activeTierMeta.label}（${activeTierMeta.shortTag}）`,
        axis: '方向',
      },
    ];
  }, [
    connectedEntries,
    activeRole.title,
    guardrails.proposalLock,
    guardrails.gammaContrast,
    goalNote,
    coordinates,
    activeTierMeta.label,
    activeTierMeta.shortTag,
  ]);

  // Optional Tau speech synthesis on Step 04
  useEffect(() => {
    if (step !== 'verdict' || isSynthesizing || !voiceActive) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(
          `我已经为你准备好 ${activeRole.title} 工作台，连接了 ${connectedEntries.length} 处来源并配置 Default ${activeTierMeta.label} 挡位，确认这三条初始判断即可开始。`
        );
        utter.lang = 'zh-CN';
        utter.rate = 1.04;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore restricted environments
      }
    }

    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [step, isSynthesizing, voiceActive, activeRole.title, connectedEntries.length, activeTierMeta.label]);

  const currentStepIndex = ONBOARDING_STEPS.findIndex((s) => s.id === step);

  const goToStep = (targetStep: OnboardingStepId) => {
    const idx = ONBOARDING_STEPS.findIndex((s) => s.id === targetStep);
    if (targetStep === 'verdict' && step !== 'verdict') {
      setStep('verdict');
      setMaxReachedIndex((prev) => Math.max(prev, idx));
      setIsSynthesizing(true);
      if (synthTimerRef.current !== null) clearTimeout(synthTimerRef.current);
      synthTimerRef.current = window.setTimeout(() => {
        setIsSynthesizing(false);
      }, 720);
      return;
    }
    setIsSynthesizing(false);
    setStep(targetStep);
    setMaxReachedIndex((prev) => Math.max(prev, idx));
  };

  const handleSelectRole = (nextRoleId: RoleArchetypeId) => {
    setRoleId(nextRoleId);
    const meta = ROLE_ARCHETYPES.find((r) => r.id === nextRoleId);
    if (!meta) return;

    if (!sourcesCustomized) {
      const nextMap: Partial<Record<PlatformId, string>> = {};
      meta.recommendedPlatforms.forEach((pid) => {
        const plat = SOURCE_PLATFORMS.find((p) => p.id === pid);
        if (plat) nextMap[pid] = plat.defaultHandle;
      });
      setConnectedMap(nextMap);
    }

    if (!tierCustomized) {
      setSelectedTier(meta.recommendedTier);
    }

    if (!tagsCustomized) {
      setSelectedMetaTags(meta.defaultTags);
    }
  };

  const toggleInstantBind = (plat: SourcePlatform) => {
    setSourcesCustomized(true);
    const isBound = Boolean(connectedMap[plat.id]);
    setConnectedMap((prev) => {
      const next = { ...prev };
      if (isBound) {
        delete next[plat.id];
      } else {
        next[plat.id] = plat.defaultHandle;
      }
      return next;
    });
    if (editingPlatformId === plat.id && isBound) {
      setEditingPlatformId(null);
    }
  };

  const applyQuickBundle = (bundle: (typeof QUICK_BUNDLES)[number]) => {
    setSourcesCustomized(true);
    setConnectedMap((prev) => {
      const next = { ...prev };
      bundle.platforms.forEach((pid) => {
        if (!next[pid]) {
          const meta = SOURCE_PLATFORMS.find((s) => s.id === pid);
          if (meta) next[pid] = meta.defaultHandle;
        }
      });
      return next;
    });
    emitTactileToast(`已一键挂载「${bundle.label}」`, 'success');
  };

  const handleSaveInlineHandle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlatformId) return;
    setSourcesCustomized(true);
    const val = editDraft.trim();
    setConnectedMap((prev) => {
      const next = { ...prev };
      if (val) {
        next[editingPlatformId] = val;
      } else {
        delete next[editingPlatformId];
      }
      return next;
    });
    setEditingPlatformId(null);
  };

  const handleSimulateVoice = () => {
    if (listeningVoice) return;
    setListeningVoice(true);
    window.setTimeout(() => {
      setCoordinates((prev) =>
        prev.trim() ? prev : 'https://notes.ceaser.studio/mattress-interviews'
      );
      setListeningVoice(false);
    }, 620);
  };

  const handleTierTrackKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const nextIdx = (idx + delta + MODEL_TIERS.length) % MODEL_TIERS.length;
    const nextTier = MODEL_TIERS[nextIdx];
    setTierCustomized(true);
    setSelectedTier(nextTier.id);
    tierBtnRefs.current[nextTier.id]?.focus();
  };

  const toggleMetaTag = (tag: string) => {
    setTagsCustomized(true);
    setSelectedMetaTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleCopyInitialPassport = async () => {
    const accepted = synthesizedInferences.filter(
      (inf) => verdicts[inf.id] !== 'rejected'
    );
    const base = buildContextPassport(store, { scopeClusterId: 'all', format: 'prompt' });
    const supplement = [
      `\n\n[入驻校准 · ${activeRole.title} · Default ${activeTierMeta.label}]`,
      goalNote.trim() ? `聚焦目标：${goalNote.trim()}` : null,
      ...accepted.map((a) => `- ${a.text}`),
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(`${base.content}${supplement}`);
      setCopiedPassport(true);
      emitTactileToast('已复制 Context Passport', 'success');
      window.setTimeout(() => setCopiedPassport(false), 1800);
    } catch {
      // Ignore restricted clipboard
    }
  };

  const finishAndEnterWorkspace = (acceptAll = false) => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    const accepted = acceptAll
      ? synthesizedInferences
      : synthesizedInferences.filter((inf) => verdicts[inf.id] !== 'rejected');

    gscActions.completeOnboardingWithProfile({
      companionName: companionName.trim() || 'Tau',
      connectedPlatforms: connectedEntries,
      coordinatesInput: coordinates,
      acceptedInferences: accepted,
      selectedMetaTags,
      modelTier: selectedTier,
      roleLabel: activeRole.title,
      goalNote: goalNote.trim() || undefined,
      guardrails,
      bindExtension: Boolean(connectedMap.extension),
    });
    navigate('/');
  };

  const editingPlatformMeta = SOURCE_PLATFORMS.find((p) => p.id === editingPlatformId);
  const allRejectedInVerdict =
    synthesizedInferences.length > 0 &&
    synthesizedInferences.every((inf) => verdicts[inf.id] === 'rejected');

  return (
    <div className="gsc-page-enter gsc-onb-ambient relative min-h-screen flex flex-col justify-between bg-[var(--gsc-canvas)] text-[var(--gsc-ink-primary)] px-5 py-5 sm:px-8 lg:px-10 font-['Manrope','PingFang_SC','Noto_Sans_SC',sans-serif]">
      {/* Top 3-Zone Navigation Bar */}
      <header className="w-full max-w-[1160px] mx-auto flex items-center justify-between gap-4 pb-4 border-b border-[var(--gsc-border-subtle)]">
        <div className="shrink-0">
          <GSCLogo height={22} />
        </div>

        {/* Center Interactive 4-Step Progress Bar */}
        <nav
          aria-label="入驻校准步骤"
          className="hidden md:flex items-center gap-1.5"
        >
          {ONBOARDING_STEPS.map((item, idx) => {
            const isCurrent = item.id === step;
            const isReachable = idx <= maxReachedIndex;
            const isCompleted = idx < currentStepIndex;
            return (
              <React.Fragment key={item.id}>
                <button
                  type="button"
                  disabled={!isReachable}
                  onClick={() => isReachable && goToStep(item.id)}
                  className={`inline-flex items-center gap-2 rounded-[9px] px-3 py-1.5 text-[12px] transition-all whitespace-nowrap shrink-0 ${
                    isCurrent
                      ? 'gsc-machined-keycap font-bold text-[var(--gsc-ink-primary)]'
                      : isReachable
                      ? 'text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer font-medium'
                      : 'text-[var(--gsc-ink-muted)]/60 cursor-not-allowed font-medium'
                  }`}
                >
                  <span
                    className={`font-mono-tabular tabular-nums text-[11px] ${
                      isCurrent
                        ? 'text-[var(--cf-orange)]'
                        : isCompleted
                        ? 'text-[var(--gsc-emerald)]'
                        : 'text-[var(--gsc-ink-muted)]'
                    }`}
                  >
                    {isCompleted ? '✓' : item.code}
                  </span>
                  <span>{item.label}</span>
                </button>
                {idx < ONBOARDING_STEPS.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="h-[1px] w-3 bg-[var(--gsc-border-strong)]"
                  />
                )}
              </React.Fragment>
            );
          })}
        </nav>

        {/* Right Actions: Theme Switch + Skip */}
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="md:hidden font-mono-tabular tabular-nums text-[11.5px] text-[var(--gsc-ink-muted)]">
            0{currentStepIndex + 1}/04
          </span>
          <button
            type="button"
            onClick={() => gscActions.toggleTheme()}
            className="gsc-machined-keycap inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
            aria-label="切换明暗主题"
            title="切换深浅主题"
          >
            {store.settings.theme === 'light' ? (
              <Moon className="h-4 w-4" strokeWidth={1.8} />
            ) : (
              <Sun className="h-4 w-4" strokeWidth={1.8} />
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

      {/* Main Split-Screen Calibration Stage */}
      <main className="flex-1 w-full max-w-[1160px] mx-auto py-6 lg:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-9 items-start">
          {/* ================================================================ */}
          {/* LEFT PANE (7 cols): Progressive 4-Step Control Canvas            */}
          {/* ================================================================ */}
          <section
            aria-label="工作台校准配置"
            className="lg:col-span-7 space-y-6"
          >
            {/* -------------------------------------------------------------- */}
            {/* STEP 01: 身份场景与伴灵校准                                       */}
            {/* -------------------------------------------------------------- */}
            {step === 'role' && (
              <div key="step-role" className="gsc-page-enter space-y-6">
                <div className="space-y-2">
                  <div className="text-[12px] font-mono-tabular text-[var(--cf-orange)] font-semibold">
                    01 · 身份与场景校准
                  </div>
                  <h1 className="text-[26px] sm:text-[32px] font-bold tracking-[-0.02em] leading-[1.2] text-balance">
                    你好，{displayName} — 定义你的思考主场
                  </h1>
                  <p className="text-[13.5px] text-[var(--gsc-ink-secondary)] leading-relaxed max-w-[540px]">
                    选择最贴近当下工作的角色预设，右侧档案将实时为你联动推荐思考来源、默认挡位与人机共治边界。
                  </p>
                </div>

                {/* 4 Role Archetype Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {ROLE_ARCHETYPES.map((r) => {
                    const active = roleId === r.id;
                    const tierMeta = getModelTierMeta(r.recommendedTier);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => handleSelectRole(r.id)}
                        aria-pressed={active}
                        className={`cf-keycap group relative flex flex-col justify-between rounded-[14px] border p-4 text-left transition-all duration-150 cursor-pointer ${
                          active
                            ? 'border-[var(--cf-orange)]/75 bg-[var(--gsc-surface)] shadow-[var(--shadow-card-hover)] ring-1 ring-[var(--cf-orange)]/25'
                            : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)]/70 hover:border-[var(--gsc-border-strong)] hover:bg-[var(--gsc-surface)]'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[14.5px] font-bold text-[var(--gsc-ink-primary)]">
                              {r.title}
                            </span>
                            <span
                              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                active
                                  ? 'border-[var(--cf-orange)] bg-[var(--cf-orange)] text-white'
                                  : 'border-[var(--gsc-border-strong)] text-transparent group-hover:border-[var(--gsc-ink-muted)]'
                              }`}
                              aria-hidden="true"
                            >
                              <Check className="h-3 w-3" strokeWidth={2.5} />
                            </span>
                          </div>
                          <p className="text-[12.5px] text-[var(--gsc-ink-secondary)] leading-[1.5]">
                            {r.subtitle}
                          </p>
                        </div>

                        <div className="mt-3.5 pt-2.5 border-t border-[var(--gsc-border-subtle)] flex items-center justify-between gap-2 text-[11px] text-[var(--gsc-ink-muted)]">
                          <span className="truncate">{r.workflowFocus}</span>
                          <span className="font-mono-tabular shrink-0 text-[var(--cf-blue)] font-medium">
                            Default {tierMeta.label}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Companion Pairing + Goal Anchor */}
                <div className="cf-card p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <TauSpirit size={38} />
                      <div>
                        <div className="text-[13px] font-bold text-[var(--gsc-ink-primary)]">
                          伴灵双元协作校准
                        </div>
                        <div className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                          主伴灵负责沉淀与提案，@Gamma 负责跨视角反方核验
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <label
                        htmlFor="onb-companion-name"
                        className="text-[12px] font-medium text-[var(--gsc-ink-secondary)] whitespace-nowrap"
                      >
                        主伴灵称呼
                      </label>
                      <input
                        id="onb-companion-name"
                        type="text"
                        value={companionName}
                        onChange={(e) => setCompanionName(e.target.value)}
                        placeholder="Tau"
                        className="cf-input-well w-28 h-8 rounded-[8px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 text-[12.5px] font-semibold text-[var(--gsc-tau)] focus:outline-none focus:border-[var(--gsc-tau)]"
                      />
                    </div>
                  </div>

                  <div className="border-t border-[var(--gsc-border-subtle)] pt-3.5 space-y-1.5">
                    <label
                      htmlFor="onb-goal-note"
                      className="block text-[12px] font-semibold text-[var(--gsc-ink-secondary)]"
                    >
                      当前最想推进的一件事（可选 · 将自动锚定至首批方向节点）
                    </label>
                    <input
                      id="onb-goal-note"
                      type="text"
                      value={goalNote}
                      onChange={(e) => setGoalNote(e.target.value)}
                      placeholder={activeRole.goalPlaceholder}
                      className="cf-input-well w-full h-9 rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-3 text-[13px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                  </div>
                </div>

                {/* Step Footer */}
                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                    <GammaSpirit size={24} />
                    <span>随时可在后续步骤回退调整</span>
                  </div>
                  <ActionButton
                    variant="cf-primary"
                    size="md"
                    onClick={() => goToStep('sources')}
                  >
                    <span>下一步 · 连接思考来源</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={2} />
                  </ActionButton>
                </div>
              </div>
            )}

            {/* -------------------------------------------------------------- */}
            {/* STEP 02: 思考来源快连                                            */}
            {/* -------------------------------------------------------------- */}
            {step === 'sources' && (
              <div key="step-sources" className="gsc-page-enter space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="text-[12px] font-mono-tabular text-[var(--cf-orange)] font-semibold">
                      02 · 思考来源快连
                    </div>
                    <h1 className="text-[24px] sm:text-[28px] font-bold tracking-[-0.02em] leading-tight text-balance">
                      挂载外部知识通道与初始坐标
                    </h1>
                    <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
                      点击通道即可即时绑定或取消；也可先留空跳过，随时在工作台「同步」页补全。
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 font-mono-tabular tabular-nums text-[12px] font-medium text-[var(--gsc-emerald)] shrink-0">
                    <Zap className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>已挂载 {connectedEntries.length} 处来源</span>
                  </div>
                </div>

                {/* Quick Bundles */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[12px] font-medium text-[var(--gsc-ink-muted)] mr-1">
                    场景预设套装：
                  </span>
                  {QUICK_BUNDLES.map((bundle) => {
                    const allActive = bundle.platforms.every((pid) =>
                      Boolean(connectedMap[pid])
                    );
                    return (
                      <button
                        key={bundle.id}
                        type="button"
                        onClick={() => applyQuickBundle(bundle)}
                        className={`gsc-machined-keycap inline-flex h-8 items-center gap-2 rounded-[9px] px-3 text-[12px] cursor-pointer whitespace-nowrap ${
                          allActive
                            ? '!border-[var(--cf-orange)]/65 ring-1 ring-[var(--cf-orange)]/25 font-semibold text-[var(--gsc-ink-primary)]'
                            : 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] font-medium'
                        }`}
                      >
                        {allActive ? (
                          <Check className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={2.3} />
                        ) : (
                          <Zap className="h-3.5 w-3.5 text-[var(--cf-orange)]" strokeWidth={1.9} />
                        )}
                        <span>{bundle.label}</span>
                        <span className="hidden sm:inline text-[11px] text-[var(--gsc-ink-muted)]">
                          · {bundle.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* 8-Channel Source Matrix */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {SOURCE_PLATFORMS.map((plat) => {
                    const handle = connectedMap[plat.id];
                    const isBound = Boolean(handle);
                    const isEditing = editingPlatformId === plat.id;

                    return (
                      <div
                        key={plat.id}
                        className={`cf-keycap relative flex flex-col justify-between rounded-[12px] border p-3 transition-all duration-150 ${
                          isEditing
                            ? 'bg-[var(--gsc-surface)] border-[var(--cf-orange)] ring-1 ring-[var(--cf-orange)]/25'
                            : isBound
                            ? 'bg-[var(--gsc-surface)] border-[var(--gsc-border-strong)] shadow-[var(--shadow-card)]'
                            : 'bg-[var(--gsc-surface)]/55 border-[var(--gsc-border)] hover:border-[var(--gsc-border-strong)] hover:bg-[var(--gsc-surface)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleInstantBind(plat)}
                          className="flex items-start justify-between gap-2 text-left cursor-pointer w-full"
                        >
                          <div className="space-y-2 min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] border transition-colors ${
                                  isBound
                                    ? 'border-[var(--cf-orange)]/35 bg-[var(--cf-orange-soft)] text-[var(--cf-orange)]'
                                    : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-secondary)]'
                                }`}
                              >
                                <PlatformIcon id={plat.id} />
                              </span>
                              <span
                                className={`inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                  isBound
                                    ? 'border-[var(--gsc-emerald)] bg-[var(--gsc-emerald)] text-white'
                                    : 'border-[var(--gsc-border-strong)] text-transparent'
                                }`}
                                aria-hidden="true"
                              >
                                <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                              </span>
                            </div>

                            <div className="min-w-0">
                              <div className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                                {plat.name}
                              </div>
                              <div className="text-[11px] text-[var(--gsc-ink-muted)] truncate">
                                {plat.subtitle}
                              </div>
                            </div>
                          </div>
                        </button>

                        <div className="mt-2.5 pt-2 border-t border-[var(--gsc-border-subtle)] flex items-center justify-between gap-1 text-[10.5px]">
                          <span
                            className={`truncate font-mono-tabular ${
                              isBound
                                ? 'text-[var(--gsc-ink-secondary)]'
                                : 'text-[var(--gsc-ink-muted)]'
                            }`}
                          >
                            {isBound ? handle : '点击挂载'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditing) {
                                setEditingPlatformId(null);
                              } else {
                                setEditingPlatformId(plat.id);
                                setEditDraft(handle || plat.defaultHandle);
                              }
                            }}
                            className="shrink-0 rounded-[5px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                            title={`修改 ${plat.name} 绑定路径`}
                            aria-label={`修改 ${plat.name} 绑定路径`}
                          >
                            <Pencil className="h-3 w-3" strokeWidth={1.7} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Inline Path Editor Well */}
                {editingPlatformMeta && (
                  <form
                    onSubmit={handleSaveInlineHandle}
                    className="gsc-row-drop-in cf-card px-4 py-3 flex flex-wrap items-center gap-2.5"
                  >
                    <span className="text-[12px] font-semibold text-[var(--gsc-ink-primary)] whitespace-nowrap">
                      {editingPlatformMeta.name} 路径 / 坐标：
                    </span>
                    <input
                      type="text"
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      placeholder={editingPlatformMeta.placeholder}
                      className="cf-input-well flex-1 min-w-[200px] h-8 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 text-[12px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
                      autoFocus
                    />
                    <ActionButton type="submit" size="sm" variant="cf-primary">
                      更新绑定
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingPlatformId(null)}
                    >
                      取消
                    </ActionButton>
                  </form>
                )}

                {/* Supplemental Coordinate Drop */}
                <div className="relative cf-card p-3.5 space-y-2.5">
                  {showAttachMenu && (
                    <div
                      className="cf-card gsc-row-drop-in absolute bottom-full left-0 mb-2 w-full max-w-[380px] p-1.5 z-30"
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
                          className="flex w-full items-center justify-between rounded-[7px] px-3 py-2 text-left text-[12px] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] transition-colors cursor-pointer"
                        >
                          <span className="truncate">{preset.label}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <input
                    type="text"
                    value={coordinates}
                    onChange={(e) => setCoordinates(e.target.value)}
                    placeholder="可选：贴入任意参考网址、本地 Vault 路径或研究样本地址…"
                    aria-label="输入补充坐标或网址"
                    className="w-full h-8 bg-transparent px-1 text-[13px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--gsc-border-subtle)]">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowAttachMenu((v) => !v)}
                        className="gsc-machined-keycap inline-flex h-7 w-7 items-center justify-center rounded-[7px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                        aria-label="填入示例坐标"
                        title="填入示例坐标"
                      >
                        <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeepExtractTags((v) => !v)}
                        className={`inline-flex h-7 items-center gap-1.5 rounded-[7px] border px-2.5 text-[11.5px] transition-colors cursor-pointer ${
                          deepExtractTags
                            ? 'bg-[var(--cf-orange-soft)] border-[var(--cf-orange)]/40 text-[var(--gsc-ink-primary)] font-medium'
                            : 'border-transparent text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                        }`}
                      >
                        <Lightbulb
                          className={`h-3.5 w-3.5 ${
                            deepExtractTags ? 'text-[var(--cf-orange)]' : ''
                          }`}
                          strokeWidth={1.9}
                        />
                        <span>深度提取初始标签</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSimulateVoice}
                        className={`inline-flex h-7 items-center gap-1 rounded-[7px] border px-2 text-[11.5px] transition-colors cursor-pointer ${
                          listeningVoice
                            ? 'bg-[var(--gsc-tau-soft)] border-[var(--gsc-tau)]/40 text-[var(--gsc-tau)]'
                            : 'border-transparent text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)]'
                        }`}
                        aria-label="语音输入坐标"
                      >
                        <Mic className="h-3.5 w-3.5" strokeWidth={1.8} />
                        <span>{listeningVoice ? '聆听中…' : '语音填入'}</span>
                      </button>
                    </div>
                    <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                      支持稍后在「同步」页增量导入
                    </span>
                  </div>
                </div>

                {/* Step Footer */}
                <div className="flex items-center justify-between pt-1">
                  <ActionButton
                    variant="outline"
                    size="md"
                    onClick={() => goToStep('role')}
                  >
                    <ArrowLeft className="h-4 w-4" strokeWidth={1.9} />
                    <span>上一步</span>
                  </ActionButton>
                  <ActionButton
                    variant="cf-primary"
                    size="md"
                    onClick={() => goToStep('tier')}
                  >
                    <span>下一步 · 设定挡位与边界</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={2} />
                  </ActionButton>
                </div>
              </div>
            )}

            {/* -------------------------------------------------------------- */}
            {/* STEP 03: Default 挡位偏好与共治边界                              */}
            {/* -------------------------------------------------------------- */}
            {step === 'tier' && (
              <div key="step-tier" className="gsc-page-enter space-y-6">
                <div className="space-y-1.5">
                  <div className="text-[12px] font-mono-tabular text-[var(--cf-orange)] font-semibold">
                    03 · 推理挡位与人机共治边界
                  </div>
                  <h1 className="text-[24px] sm:text-[28px] font-bold tracking-[-0.02em] leading-tight text-balance">
                    选择默认思考力度与防呆保护锁
                  </h1>
                  <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
                    GSC 默认提供三档内置算力调度（无需自备密钥），在进入对话流后也可随时一键滑动切换。
                  </p>
                </div>

                {/* Default Tier Section */}
                <div className="cf-card p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[var(--cf-orange-soft)] text-[var(--cf-orange)]">
                        <Layers className="h-4 w-4" strokeWidth={2.2} />
                      </span>
                      <div>
                        <div className="text-[13.5px] font-bold text-[var(--gsc-ink-primary)]">
                          Default 推理挡位体验
                        </div>
                        <div className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                          当前为「{activeRole.title}」推荐 {getModelTierMeta(activeRole.recommendedTier).label} 挡位
                        </div>
                      </div>
                    </div>

                    {/* Machined Sliding Switch */}
                    <div
                      ref={tierTrackRef}
                      role="radiogroup"
                      aria-label="选择默认推理挡位"
                      className="gsc-tier-well relative inline-flex h-[36px] items-center rounded-[10px] p-[3px] select-none"
                    >
                      {thumbRect.ready && (
                        <>
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute top-[3px] bottom-[3px] left-0 rounded-[7px] bg-[var(--cf-orange)]/14 transition-[transform,width] duration-[560ms] [transition-timing-function:var(--ease-glide-lag)] will-change-transform"
                            style={{
                              width: `${thumbRect.width}px`,
                              transform: `translate3d(${thumbRect.left}px, 0, 0)`,
                            }}
                          />
                          <span
                            aria-hidden="true"
                            data-tier={selectedTier}
                            className="gsc-tier-thumb pointer-events-none absolute top-[3px] bottom-[3px] left-0 rounded-[7px] transition-[transform,width] duration-[340ms] [transition-timing-function:var(--ease-detent)] will-change-transform"
                            style={{
                              width: `${thumbRect.width}px`,
                              transform: `translate3d(${thumbRect.left}px, 0, 0)`,
                            }}
                          />
                        </>
                      )}

                      {MODEL_TIERS.map((tier, idx) => {
                        const active = selectedTier === tier.id;
                        return (
                          <button
                            key={tier.id}
                            ref={(node) => {
                              tierBtnRefs.current[tier.id] = node;
                            }}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => {
                              setTierCustomized(true);
                              setSelectedTier(tier.id);
                            }}
                            onKeyDown={(e) => handleTierTrackKeyDown(e, idx)}
                            className={`relative z-10 inline-flex h-[28px] items-center justify-center rounded-[7px] px-3.5 text-[12px] font-semibold tracking-[0.01em] whitespace-nowrap cursor-pointer transition-[color,transform] duration-150 active:scale-[0.96] ${
                              active
                                ? tier.id === 'max'
                                  ? 'text-[var(--cf-orange)] dark:text-[#7ec0ff]'
                                  : 'text-[var(--gsc-ink-primary)]'
                                : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-secondary)]'
                            }`}
                          >
                            {tier.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3-Column Tier Spec Matrix */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {MODEL_TIERS.map((tier) => {
                      const active = selectedTier === tier.id;
                      const usage = store.subscription.tierUsage[tier.id];
                      const remaining = Math.max(0, usage.limit - usage.used);
                      const pct = Math.min(
                        100,
                        Math.round((remaining / Math.max(1, usage.limit)) * 100)
                      );
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => {
                            setTierCustomized(true);
                            setSelectedTier(tier.id);
                          }}
                          className={`cf-keycap rounded-[11px] border p-3 text-left transition-all cursor-pointer ${
                            active
                              ? 'border-[var(--cf-orange)]/75 bg-[var(--gsc-canvas)] ring-1 ring-[var(--cf-orange)]/25'
                              : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 hover:border-[var(--gsc-border-strong)] hover:bg-[var(--gsc-canvas)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-bold text-[var(--gsc-ink-primary)]">
                              {tier.label}
                            </span>
                            <span className="font-mono-tabular text-[11px] text-[var(--cf-blue)]">
                              {tier.latencyHint}
                            </span>
                          </div>
                          <div className="mt-1 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)]">
                            {tier.shortTag}
                          </div>
                          <p className="mt-1.5 text-[11.5px] text-[var(--gsc-ink-muted)] leading-[1.45] min-h-[34px]">
                            {tier.description}
                          </p>
                          <div className="mt-2.5 space-y-1">
                            <div className="h-1 w-full rounded-full bg-[var(--gsc-border)] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[var(--cf-orange)] transition-all duration-300"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[10.5px] font-mono-tabular tabular-nums text-[var(--gsc-ink-muted)]">
                              <span>本月余量</span>
                              <span>
                                {remaining}/{usage.limit}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)] pt-0.5">
                    <Cpu className="h-3.5 w-3.5 text-[var(--cf-blue)] shrink-0" strokeWidth={1.9} />
                    <span>
                      升级 Plus 或 Pro 套餐后，可在「设置 → 模型路由」中接入自有 OpenAI / Claude / Gemini / Ollama 端点。
                    </span>
                  </div>
                </div>

                {/* Governance Guardrails */}
                <div className="cf-card p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-bold text-[var(--gsc-ink-primary)]">
                      人机共治边界开关
                    </span>
                    <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                      机器只提议，人裁决后才成为事实
                    </span>
                  </div>

                  <div className="divide-y divide-[var(--gsc-border-subtle)]">
                    {[
                      {
                        key: 'proposalLock' as const,
                        title: '提案写回隔离锁',
                        desc: '机器自动提取的归类、规则与画像仅生成待裁决提案，未经确认绝不静默篡改事实库。',
                      },
                      {
                        key: 'gammaContrast' as const,
                        title: '@Gamma 跨视角反方对照',
                        desc: '当多份来源出现矛盾论据或低置信度推断时，自动提示开启反方视角交叉检验。',
                      },
                      {
                        key: 'strictBoundary' as const,
                        title: '严格上下文边界约束',
                        desc: '伴灵仅基于当前勾选材料与显式 @ 引用的条目作答，不越权混入未授权记忆。',
                      },
                    ].map((item) => {
                      const enabled = guardrails[item.key];
                      return (
                        <button
                          key={item.key}
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          onClick={() =>
                            setGuardrails((prev) => ({
                              ...prev,
                              [item.key]: !prev[item.key],
                            }))
                          }
                          className="w-full py-3 first:pt-1 last:pb-0 flex items-start justify-between gap-4 text-left cursor-pointer group"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--gsc-ink-primary)] group-hover:text-[var(--cf-blue)] transition-colors">
                              <ShieldCheck
                                className={`h-3.5 w-3.5 shrink-0 ${
                                  enabled
                                    ? 'text-[var(--gsc-emerald)]'
                                    : 'text-[var(--gsc-ink-muted)]'
                                }`}
                                strokeWidth={2}
                              />
                              <span>{item.title}</span>
                            </div>
                            <p className="text-[12px] text-[var(--gsc-ink-muted)] leading-relaxed pl-5.5">
                              {item.desc}
                            </p>
                          </div>

                          <span
                            aria-hidden="true"
                            className={`mt-0.5 relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-200 ${
                              enabled
                                ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)]'
                                : 'bg-[var(--gsc-surface-muted)] border-[var(--gsc-border-strong)]'
                            }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                                enabled ? 'translate-x-[18px]' : 'translate-x-[2px]'
                              }`}
                            />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step Footer */}
                <div className="flex items-center justify-between pt-1">
                  <ActionButton
                    variant="outline"
                    size="md"
                    onClick={() => goToStep('sources')}
                  >
                    <ArrowLeft className="h-4 w-4" strokeWidth={1.9} />
                    <span>上一步</span>
                  </ActionButton>
                  <ActionButton
                    variant="cf-primary"
                    size="md"
                    onClick={() => goToStep('verdict')}
                  >
                    <Sparkles className="h-4 w-4" strokeWidth={2} />
                    <span>合成初始画像并裁决</span>
                  </ActionButton>
                </div>
              </div>
            )}

            {/* -------------------------------------------------------------- */}
            {/* STEP 04: 光学合成过渡 & 初始画像裁决                              */}
            {/* -------------------------------------------------------------- */}
            {step === 'verdict' && (
              <div key="step-verdict" className="gsc-page-enter space-y-5">
                {isSynthesizing ? (
                  <div className="cf-card p-8 sm:p-10 flex flex-col items-center text-center space-y-5">
                    <div className="relative flex h-16 w-16 items-center justify-center rounded-[18px] border border-[var(--cf-orange)]/30 bg-[var(--cf-orange-soft)]">
                      <TauSpirit size={46} />
                    </div>
                    <div className="space-y-2">
                      <ThinkingOrbs
                        label={`正在为「${activeRole.title}」编排初始上下文档案…`}
                      />
                      <p className="text-[12.5px] text-[var(--gsc-ink-secondary)]">
                        聚合 {connectedEntries.length} 处来源 · 对齐 Default {activeTierMeta.label} 挡位 · 生成待裁决提案
                      </p>
                    </div>
                    <div className="relative w-full max-w-[300px] h-1.5 rounded-full bg-[var(--gsc-surface-muted)] overflow-hidden">
                      <div
                        className="gsc-synth-beam absolute inset-y-0 w-2/3 rounded-full"
                        style={{
                          background:
                            'linear-gradient(90deg, transparent 0%, var(--cf-orange) 45%, var(--gsc-tau) 85%, transparent 100%)',
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="text-[12px] font-mono-tabular text-[var(--cf-orange)] font-semibold">
                          04 · 初始画像裁决
                        </div>
                        <h1 className="text-[24px] sm:text-[28px] font-bold tracking-[-0.02em] leading-tight text-balance">
                          确认首批 Personal Model 提案
                        </h1>
                        <p className="text-[13px] text-[var(--gsc-ink-secondary)]">
                          亲手裁决机器基于你前几步生成的第一组建议；右侧工作台档案将即时同步状态。
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <PendingMarker label="未确认前不生效" />
                        <button
                          type="button"
                          onClick={() => setVoiceActive((v) => !v)}
                          className="gsc-machined-keycap inline-flex h-7 items-center gap-1.5 rounded-[8px] px-2.5 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                          title={voiceActive ? '关闭语音播报' : '语音朗读校准摘要'}
                        >
                          {voiceActive ? (
                            <Volume2
                              className="h-3.5 w-3.5 text-[var(--gsc-tau)]"
                              strokeWidth={1.9}
                            />
                          ) : (
                            <VolumeX className="h-3.5 w-3.5" strokeWidth={1.8} />
                          )}
                          <span>{voiceActive ? '播报中' : '语音'}</span>
                        </button>
                      </div>
                    </div>

                    {/* 3 Personalized Pending Proposal Cards */}
                    <div className="space-y-2.5">
                      {synthesizedInferences.map((inf, idx) => {
                        const state = verdicts[inf.id];
                        return (
                          <div
                            key={inf.id}
                            className={`cf-card p-4 transition-all duration-150 ${
                              state === 'accepted'
                                ? 'border-[var(--gsc-emerald)]/45 bg-[var(--gsc-surface)]'
                                : state === 'rejected'
                                ? 'opacity-65 bg-[var(--gsc-surface)]/65'
                                : 'border-[var(--gsc-border-strong)]'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              <div className="space-y-1 min-w-0">
                                <div className="flex items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
                                  <span className="font-mono-tabular tabular-nums text-[var(--cf-blue)] font-semibold">
                                    0{idx + 1}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>{inf.axis}维度</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate">{inf.source}</span>
                                </div>
                                <p className="text-[13.5px] font-medium text-[var(--gsc-ink-primary)] leading-relaxed">
                                  {inf.text}
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <ActionButton
                                  size="sm"
                                  variant={state === 'accepted' ? 'tau' : 'outline'}
                                  onClick={() =>
                                    setVerdicts((prev) => ({
                                      ...prev,
                                      [inf.id]: 'accepted',
                                    }))
                                  }
                                >
                                  <Check className="h-3.5 w-3.5" strokeWidth={2} />
                                  <span>{state === 'accepted' ? '已采用' : '采用'}</span>
                                </ActionButton>
                                <ActionButton
                                  size="sm"
                                  variant={state === 'rejected' ? 'primary' : 'outline'}
                                  onClick={() =>
                                    setVerdicts((prev) => ({
                                      ...prev,
                                      [inf.id]: 'rejected',
                                    }))
                                  }
                                >
                                  <X className="h-3.5 w-3.5" strokeWidth={2} />
                                  <span>{state === 'rejected' ? '已跳过' : '跳过'}</span>
                                </ActionButton>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Focus Interest Tags */}
                    <div className="cf-panel p-4 space-y-2.5">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-semibold text-[var(--gsc-ink-secondary)]">
                          初始关注领域（点击可微调）
                        </span>
                        <span className="font-mono-tabular tabular-nums text-[11px] text-[var(--gsc-ink-muted)]">
                          已选 {selectedMetaTags.length} 项
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {FOCUS_TAG_OPTIONS.map((tag) => {
                          const active = selectedMetaTags.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => toggleMetaTag(tag)}
                              aria-pressed={active}
                              className={`cf-keycap h-8 rounded-[8px] border px-3 text-[12px] font-medium transition-all cursor-pointer ${
                                active
                                  ? 'border-[var(--cf-orange)] bg-[var(--cf-orange)] text-white shadow-[var(--shadow-btn-primary)]'
                                  : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)]'
                              }`}
                            >
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Final Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <ActionButton
                        variant="outline"
                        size="md"
                        onClick={() => goToStep('tier')}
                      >
                        <ArrowLeft className="h-4 w-4" strokeWidth={1.9} />
                        <span>返回修改挡位</span>
                      </ActionButton>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <ActionButton
                          variant="secondary"
                          size="md"
                          onClick={() => finishAndEnterWorkspace(false)}
                        >
                          <span>
                            {allRejectedInVerdict
                              ? '不写入初始画像，直接进入工作台'
                              : '按当前选择进入工作台'}
                          </span>
                        </ActionButton>
                        <ActionButton
                          variant="cf-primary"
                          size="md"
                          onClick={() => finishAndEnterWorkspace(true)}
                        >
                          <CheckCheck className="h-4 w-4" strokeWidth={2} />
                          <span>全部采用并进入工作台</span>
                        </ActionButton>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </section>

          {/* ================================================================ */}
          {/* RIGHT PANE (5 cols): Live Liquid Glass Workspace Dossier         */}
          {/* ================================================================ */}
          <div className="lg:col-span-5 lg:sticky lg:top-6">
            <LiveWorkspaceDossier
              userName={displayName}
              companionName={companionName}
              activeStep={step}
              isSynthesizing={isSynthesizing}
              role={activeRole}
              goalNote={goalNote}
              connectedEntries={connectedEntries}
              coordinates={coordinates}
              selectedTier={selectedTier}
              tierQuota={tierQuota}
              guardrails={guardrails}
              inferences={synthesizedInferences}
              verdicts={verdicts}
              selectedMetaTags={selectedMetaTags}
              copiedPassport={copiedPassport}
              onCopyPassport={handleCopyInitialPassport}
            />
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="w-full max-w-[1160px] mx-auto pt-4 border-t border-[var(--gsc-border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-3 w-3" strokeWidth={1.8} />
          <span>GSC · 机器只提议，人裁决后才成为事实</span>
        </span>
        <span>来源通道、默认挡位与模型路由均可随时在「同步与接口」「设置」微调</span>
      </footer>
    </div>
  );
};
