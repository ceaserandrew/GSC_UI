import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  AudioWaveform,
  BookOpen,
  Check,
  CheckCheck,
  ChevronDown,
  Chrome,
  Copy,
  Cpu,
  FileText,
  FolderGit2,
  Lightbulb,
  Link2,
  Mic,
  Moon,
  Pencil,
  Plus,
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
import { CfCornerTicks, CfTechIllustration } from '../components/brand/CloudflareArt';
import { PROVIDER_CATALOG, ProviderLogo } from '../components/brand/ProviderLogos';
import { ActionButton, PendingMarker, emitTactileToast } from '../components/ui/Primitives';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import type { ModelProviderId } from '../types/gsc';
import { buildContextPassport } from '../utils/passport';

type OnboardingStage = 'connect' | 'synthesizing' | 'calibrate_finale';

type PlatformId =
  | 'obsidian'
  | 'extension'
  | 'notion'
  | 'mcp'
  | 'github'
  | 'feishu'
  | 'x'
  | 'substack';

interface SourcePlatform {
  id: PlatformId;
  name: string;
  subtitle: string;
  placeholder: string;
  defaultHandle: string;
}

const SOURCE_PLATFORMS: SourcePlatform[] = [
  {
    id: 'obsidian',
    name: 'Obsidian Vault',
    subtitle: '本地双链笔记库直连',
    placeholder: '~/Documents/ObsidianVault',
    defaultHandle: '~/Documents/ObsidianVault/GSC',
  },
  {
    id: 'extension',
    name: 'Chrome 浏览器扩展',
    subtitle: '网页划词与标签页秒收',
    placeholder: '绑定至当前 GSC 工作台',
    defaultHandle: '已开启实时上下文网关',
  },
  {
    id: 'notion',
    name: 'Notion 工作区',
    subtitle: '团队 Wiki 与研究档案',
    placeholder: 'notion.so/your-workspace',
    defaultHandle: 'notion.so/ceaser-context-lab',
  },
  {
    id: 'mcp',
    name: 'Cursor / Claude MCP',
    subtitle: 'Agent 读写协议桥接',
    placeholder: 'mcp://127.0.0.1:4318',
    defaultHandle: 'mcp://gsc-local-bridge',
  },
  {
    id: 'github',
    name: 'GitHub 仓库',
    subtitle: 'Issue / RFC / 代码设计决策',
    placeholder: 'github.com/username',
    defaultHandle: 'github.com/ceaserzhao',
  },
  {
    id: 'feishu',
    name: '飞书文档',
    subtitle: '会议纪要与项目周报流',
    placeholder: 'feishu.cn/drive/folder',
    defaultHandle: 'feishu.cn/drive/gsc-sync',
  },
  {
    id: 'x',
    name: 'X (Twitter)',
    subtitle: '公开思考脉络与书签',
    placeholder: '@handle',
    defaultHandle: '@ceaser_build',
  },
  {
    id: 'substack',
    name: 'Substack 专栏',
    subtitle: '长文通讯与深度订阅',
    placeholder: 'name.substack.com',
    defaultHandle: 'ceaser.substack.com',
  },
];

const QUICK_BUNDLES: Array<{
  id: string;
  label: string;
  hint: string;
  platforms: PlatformId[];
}> = [
  {
    id: 'researcher',
    label: '研究者极速包',
    hint: 'Obsidian + 扩展 + Notion',
    platforms: ['obsidian', 'extension', 'notion'],
  },
  {
    id: 'engineer',
    label: 'AI 工程师包',
    hint: 'GitHub + Cursor MCP + Obsidian',
    platforms: ['github', 'mcp', 'obsidian'],
  },
  {
    id: 'pm',
    label: '产品决策包',
    hint: 'Notion + 飞书 + X',
    platforms: ['notion', 'feishu', 'x'],
  },
];

const QUICK_PROVIDER_IDS: ModelProviderId[] = [
  'gemini',
  'anthropic',
  'openai',
  'deepseek',
  'qwen',
  'moonshot',
];

const PlatformIcon: React.FC<{ id: PlatformId }> = ({ id }) => {
  switch (id) {
    case 'obsidian':
      return <BookOpen className="h-4 w-4" strokeWidth={1.7} />;
    case 'extension':
      return <Chrome className="h-4 w-4" strokeWidth={1.7} />;
    case 'notion':
      return <FileText className="h-4 w-4" strokeWidth={1.7} />;
    case 'mcp':
      return <Terminal className="h-4 w-4" strokeWidth={1.7} />;
    case 'github':
      return <FolderGit2 className="h-4 w-4" strokeWidth={1.7} />;
    case 'feishu':
      return <Sparkles className="h-4 w-4" strokeWidth={1.7} />;
    case 'x':
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 4h4.5l4.8 6.9L19.1 4H21l-6.6 8.1L21.5 20H17l-5.1-7.3L5.6 20H3.7l7-8.5L4 4Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'substack':
      return <Link2 className="h-4 w-4" strokeWidth={1.7} />;
  }
};

const QUICK_ATTACH_PRESETS = [
  { label: '导入本地研究样本（智能床垫访谈.md）', value: 'local://智能床垫三轮访谈原话.md' },
  { label: '贴入公开长文坐标（Agent 上下文备忘）', value: 'https://notes.gsc.local/agent-context-lock' },
  { label: '绑定本地 Obsidian Vault 收件箱', value: '~/Documents/ObsidianVault/GSC-Inbox' },
];

export const OnboardingPage: React.FC = () => {
  const store = useGscStore();
  const currentUser =
    store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];

  const [stage, setStage] = useState<OnboardingStage>('connect');

  // Stage 1: Instant Bind Map (click toggles immediate binding!)
  const [connectedMap, setConnectedMap] = useState<Partial<Record<PlatformId, string>>>({
    obsidian: '~/Documents/ObsidianVault/GSC',
    extension: '已开启实时上下文网关',
  });
  const [editingPlatformId, setEditingPlatformId] = useState<PlatformId | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const [selectedProviderId, setSelectedProviderId] = useState<ModelProviderId>(
    store.settings.providerId || 'gemini'
  );
  const [companionName, setCompanionName] = useState(
    store.settings.companionName || 'Tau'
  );

  const [coordinates, setCoordinates] = useState('');
  const [deepThink, setDeepThink] = useState(true);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [listeningVoice, setListeningVoice] = useState(false);

  // Stage 2: Fast Synthesis
  const [synthStep, setSynthStep] = useState(0);

  // Stage 3: Calibrate & Finale
  const [voiceActive, setVoiceActive] = useState(false);
  const [verdicts, setVerdicts] = useState<Record<string, 'accepted' | 'rejected'>>({});
  const [selectedMetaTags, setSelectedMetaTags] = useState<string[]>([
    '产品定义与硬件',
    '人机共治裁决',
    '一线实证优先',
  ]);
  const [copiedPassport, setCopiedPassport] = useState(false);
  const finishingRef = useRef(false);
  const touchStartYRef = useRef<number | null>(null);

  const connectedEntries = useMemo(
    () =>
      SOURCE_PLATFORMS.filter((p) => Boolean(connectedMap[p.id])).map((p) => ({
        id: p.id,
        label: p.name,
        handle: connectedMap[p.id]!,
      })),
    [connectedMap]
  );

  const selectedProviderMeta = useMemo(
    () =>
      PROVIDER_CATALOG.find((p) => p.id === selectedProviderId) ?? PROVIDER_CATALOG[0],
    [selectedProviderId]
  );

  const synthesizedInferences = useMemo(() => {
    const sourceHint =
      connectedEntries.length > 0
        ? `来自已绑定的 ${connectedEntries
            .slice(0, 3)
            .map((e) => e.label)
            .join('、')}${connectedEntries.length > 3 ? ` 等 ${connectedEntries.length} 处来源` : ''}`
        : '来自你的默认工作区配置';

    return [
      {
        id: 'inf_1',
        text: '在整理复杂主题时，优先沉淀可追溯来源的一手观察与原话，而不是直接生成抽象概括。',
        source: sourceHint,
      },
      {
        id: 'inf_2',
        text: '所有机器生成的归类、摘要与个人模型推断均需保持「待裁决」隔离态，由你手动确认后再入库。',
        source: 'GSC 人机共治边界规则',
      },
      {
        id: 'inf_3',
        text: coordinates.trim()
          ? `补充坐标「${coordinates.trim().slice(0, 24)}」与「${selectedProviderMeta.label}」引擎已纳入首批上下文入口。`
          : `默认采用无边框 Markdown 笔记流与「信息 / 轨迹 / 方向 / 立场」四维校验项目就绪度。`,
        source: coordinates.trim() ? '初始坐标绑定' : `${selectedProviderMeta.label} 引擎配置`,
      },
    ];
  }, [connectedEntries, coordinates, selectedProviderMeta.label]);

  // Fast 850ms synthesis transition
  useEffect(() => {
    if (stage !== 'synthesizing') return;
    setSynthStep(1);
    const t1 = window.setTimeout(() => setSynthStep(2), 280);
    const t2 = window.setTimeout(() => setSynthStep(3), 580);
    const t3 = window.setTimeout(() => {
      setStage('calibrate_finale');
    }, 900);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [stage]);

  // Optional Tau speech synthesis on toggle
  useEffect(() => {
    if (stage !== 'calibrate_finale' || !voiceActive) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(
          `我已经为你连接了 ${connectedEntries.length} 个思考来源，确认这三条初始判断即可进入工作台。`
        );
        utter.lang = 'zh-CN';
        utter.rate = 1.05;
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
  }, [stage, voiceActive, connectedEntries.length]);

  const toggleInstantBind = (plat: SourcePlatform) => {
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
    emitTactileToast(`已一键绑定「${bundle.label}」`, 'success');
  };

  const handleSaveInlineHandle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlatformId) return;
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
    }, 650);
  };

  const toggleMetaTag = (tag: string) => {
    setSelectedMetaTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleCopyInitialPassport = async () => {
    const accepted = synthesizedInferences.filter((inf) => verdicts[inf.id] !== 'rejected');
    const base = buildContextPassport(store, { scopeClusterId: 'all', format: 'prompt' });
    const supplement =
      accepted.length > 0
        ? `\n\n[入驻快速绑定初始确认]\n${accepted.map((a) => `- ${a.text}`).join('\n')}`
        : '';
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
      providerId: selectedProviderMeta.id,
      modelName: selectedProviderMeta.models[0],
      bindExtension: Boolean(connectedMap.extension),
    });
    navigate('/');
  };

  const stageIndex = stage === 'connect' ? 1 : stage === 'synthesizing' ? 2 : 3;
  const editingPlatformMeta = SOURCE_PLATFORMS.find((p) => p.id === editingPlatformId);

  return (
    <div
      className="gsc-page-enter cf-stage-glow relative min-h-screen flex flex-col justify-between bg-[var(--gsc-canvas)] text-[var(--gsc-ink-primary)] px-5 py-6 sm:px-10"
      onWheel={(e) => {
        if (stage === 'calibrate_finale' && e.deltaY > 36) {
          finishAndEnterWorkspace(false);
        }
      }}
      onTouchStart={(e) => {
        touchStartYRef.current = e.touches[0]?.clientY ?? null;
      }}
      onTouchEnd={(e) => {
        if (stage !== 'calibrate_finale' || touchStartYRef.current === null) return;
        const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
        if (touchStartYRef.current - endY > 44) {
          finishAndEnterWorkspace(false);
        }
        touchStartYRef.current = null;
      }}
    >
      {/* 顶部栏 */}
      <header className="flex items-center justify-between max-w-[960px] w-full mx-auto">
        <GSCLogo height={22} />

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 text-[12px] font-mono-tabular text-[var(--gsc-ink-muted)] tabular-nums">
            <span>0{stageIndex} / 03</span>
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

      {/* 主舞台 */}
      <main className="flex-1 flex items-center justify-center py-6">
        {/* ================================================================ */}
        {/* STAGE 1: 极速多通道一键绑定                                        */}
        {/* ================================================================ */}
        {stage === 'connect' && (
          <div className="gsc-page-enter w-full max-w-[820px] space-y-6">
            {/* 标题 + 场景一键秒绑 */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <h1 className="text-[26px] sm:text-[30px] font-semibold tracking-tight leading-tight text-balance">
                  {currentUser?.name ?? 'Ceaser'}，快速绑定你的思考来源
                </h1>
                <p className="text-[13.5px] text-[var(--gsc-ink-muted)]">
                  点击卡片即可秒速绑定或取消，无需逐一跳转授权；也可以一键套用下方场景预设。
                </p>
              </div>

              <div className="flex items-center gap-1.5 text-[12px] font-mono-tabular text-[var(--gsc-emerald)] shrink-0">
                <Zap className="h-3.5 w-3.5" strokeWidth={1.8} />
                <span>已就绪 {connectedEntries.length} 处来源</span>
              </div>
            </div>

            {/* 场景预设秒绑栏 */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[12px] text-[var(--gsc-ink-muted)] mr-1">一键秒绑套装：</span>
              {QUICK_BUNDLES.map((bundle) => {
                const allActive = bundle.platforms.every((pid) => Boolean(connectedMap[pid]));
                return (
                  <button
                    key={bundle.id}
                    type="button"
                    onClick={() => applyQuickBundle(bundle)}
                    className={`inline-flex items-center gap-2 rounded-[8px] border px-3 py-1.5 text-[12px] cursor-pointer transition-all whitespace-nowrap ${
                      allActive
                        ? 'border-[var(--cf-orange)]/60 bg-[var(--cf-orange-soft)] text-[var(--gsc-ink-primary)] font-medium'
                        : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)] hover:text-[var(--gsc-ink-primary)]'
                    }`}
                  >
                    {allActive ? (
                      <Check className="h-3 w-3 text-[var(--cf-orange)]" strokeWidth={2.2} />
                    ) : (
                      <Zap className="h-3 w-3 text-[var(--cf-orange)]" strokeWidth={1.8} />
                    )}
                    <span>{bundle.label}</span>
                    <span className="hidden sm:inline text-[11px] opacity-70">
                      · {bundle.hint}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 8 通道直连矩阵（点击即绑定，点击铅笔改坐标） */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {SOURCE_PLATFORMS.map((plat) => {
                const handle = connectedMap[plat.id];
                const isBound = Boolean(handle);
                const isEditing = editingPlatformId === plat.id;

                return (
                  <div
                    key={plat.id}
                    className={`group relative flex flex-col justify-between rounded-[10px] border p-3.5 transition-all duration-100 ${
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
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] border transition-colors ${
                            isBound
                              ? 'border-[var(--cf-orange)]/35 bg-[var(--cf-orange-soft)] text-[var(--cf-orange)]'
                              : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-secondary)]'
                          }`}
                        >
                          <PlatformIcon id={plat.id} />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                            {plat.name}
                          </div>
                          <div className="text-[11px] text-[var(--gsc-ink-muted)] truncate">
                            {plat.subtitle}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`mt-0.5 inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          isBound
                            ? 'border-[var(--gsc-emerald)] bg-[var(--gsc-emerald)] text-white'
                            : 'border-[var(--gsc-border-strong)] bg-transparent text-transparent group-hover:border-[var(--gsc-ink-muted)]'
                        }`}
                        aria-hidden="true"
                      >
                        <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                      </span>
                    </button>

                    <div className="mt-2.5 pt-2 border-t border-[var(--gsc-border-subtle)] flex items-center justify-between gap-1.5 text-[11px]">
                      <span
                        className={`truncate font-mono-tabular ${
                          isBound ? 'text-[var(--gsc-ink-secondary)]' : 'text-[var(--gsc-ink-muted)]'
                        }`}
                      >
                        {isBound ? handle : '点击立即绑定'}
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
                        className="shrink-0 rounded-[4px] p-1 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                        title={`修改 ${plat.name} 绑定路径`}
                        aria-label={`修改 ${plat.name} 绑定路径`}
                      >
                        <Pencil className="h-3 w-3" strokeWidth={1.6} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 可选内联编辑某通道路径 */}
            {editingPlatformMeta && (
              <form
                onSubmit={handleSaveInlineHandle}
                className="gsc-page-enter cf-card px-4 py-3 flex flex-wrap items-center gap-2.5"
              >
                <span className="text-[12.5px] font-medium text-[var(--gsc-ink-primary)] whitespace-nowrap">
                  {editingPlatformMeta.name} 路径 / 账号：
                </span>
                <input
                  type="text"
                  value={editDraft}
                  onChange={(e) => setEditDraft(e.target.value)}
                  placeholder={editingPlatformMeta.placeholder}
                  className="cf-input-well flex-1 min-w-[200px] h-8 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 text-[12.5px] font-mono-tabular focus:outline-none focus:border-[var(--cf-orange)]"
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

            {/* 主推理模型与伴灵极速绑定条 */}
            <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)]/75 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--gsc-ink-secondary)] mr-1">
                  <Cpu className="h-3.5 w-3.5 text-[var(--cf-blue)]" strokeWidth={1.7} />
                  <span>默认推理引擎：</span>
                </span>
                {QUICK_PROVIDER_IDS.map((pid) => {
                  const pMeta = PROVIDER_CATALOG.find((p) => p.id === pid);
                  if (!pMeta) return null;
                  const active = selectedProviderId === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => setSelectedProviderId(pid)}
                      className={`inline-flex items-center gap-1.5 rounded-[7px] border px-2 py-1 text-[11.5px] cursor-pointer transition-all whitespace-nowrap ${
                        active
                          ? 'border-[var(--cf-orange)] bg-[var(--gsc-surface)] font-semibold text-[var(--gsc-ink-primary)] shadow-[var(--shadow-card)]'
                          : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/40 text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
                      }`}
                    >
                      <ProviderLogo id={pid} size={14} />
                      <span>{pMeta.label.replace(/^通义千问\s|^Google\s|^Anthropic\s|^Moonshot\s/, '')}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 text-[12px]">
                <label
                  htmlFor="onb-companion-name"
                  className="text-[var(--gsc-ink-muted)] whitespace-nowrap"
                >
                  伴灵名称
                </label>
                <input
                  id="onb-companion-name"
                  type="text"
                  value={companionName}
                  onChange={(e) => setCompanionName(e.target.value)}
                  placeholder="Tau"
                  className="cf-input-well w-24 h-7 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-2 text-[12px] font-semibold text-[var(--gsc-tau)] focus:outline-none focus:border-[var(--gsc-tau)]"
                />
              </div>
            </div>

            {/* 底部万用坐标 + 双轨极速完成栏 */}
            <div className="w-full relative">
              {showAttachMenu && (
                <div
                  className="cf-card absolute bottom-full left-0 mb-2 w-full max-w-[400px] p-1.5 z-30"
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
                  setStage('synthesizing');
                }}
                className="cf-card cf-input-well p-3.5 space-y-3"
              >
                <input
                  type="text"
                  value={coordinates}
                  onChange={(e) => setCoordinates(e.target.value)}
                  placeholder="可选：补充任意网页链接、本地路径或一句话工作方向（留空也可直接完成绑定）"
                  aria-label="输入补充坐标或网址"
                  className="w-full h-9 bg-transparent px-1 text-[13.5px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowAttachMenu((v) => !v)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)] transition-colors duration-75 cursor-pointer"
                      aria-label="附加样本或链接"
                      title="填入示例坐标"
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
                        className={`h-3.5 w-3.5 ${deepThink ? 'text-[var(--cf-orange)]' : ''}`}
                        strokeWidth={1.5}
                      />
                      <span>深度提取 Tag</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSimulateVoice}
                      className={`inline-flex h-8 items-center gap-1 rounded-[6px] border px-2 text-[12px] transition-colors duration-75 cursor-pointer ${
                        listeningVoice
                          ? 'bg-[var(--gsc-tau-soft)] border-[var(--gsc-tau)]/40 text-[var(--gsc-tau)]'
                          : 'border-transparent text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface)] hover:text-[var(--gsc-ink-primary)]'
                      }`}
                      aria-label="语音输入坐标"
                    >
                      <Mic className="h-3.5 w-3.5" strokeWidth={1.5} />
                      {listeningVoice && <span>聆听中…</span>}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <ActionButton
                      size="md"
                      variant="outline"
                      onClick={() => finishAndEnterWorkspace(true)}
                    >
                      <span>直接进工作台</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
                    </ActionButton>

                    <button
                      type="submit"
                      className="inline-flex h-9 items-center gap-1.5 rounded-[7px] bg-[var(--cf-orange)] px-4 text-[13px] font-medium text-white hover:bg-[var(--cf-orange-hover)] transition-colors duration-75 cursor-pointer"
                    >
                      <AudioWaveform className="h-4 w-4" strokeWidth={1.6} />
                      <span>合成画像并校准</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* STAGE 2: 900ms 瞬时合成                                            */}
        {/* ================================================================ */}
        {stage === 'synthesizing' && (
          <div className="gsc-page-enter cf-card relative w-full max-w-[460px] p-8 flex flex-col items-center text-center space-y-6">
            <CfCornerTicks />
            <div className="flex flex-col items-center gap-4">
              <TauSpirit size={64} />
              <CfTechIllustration variant="onboarding" />
            </div>

            <div className="space-y-2">
              <ThinkingOrbs label="正在聚合所绑定的上下文通道…" />
              <div className="text-[13px] text-[var(--gsc-ink-secondary)]">
                {synthStep === 1 &&
                  `正在连接 ${connectedEntries.length || 1} 处来源与 ${selectedProviderMeta.label}…`}
                {synthStep === 2 && '正在生成你的初始 Personal Model 建议…'}
                {synthStep >= 3 && '准备就绪，即将呈现确认台…'}
              </div>
            </div>

            <div
              className="w-full max-w-[280px] h-2 rounded-[3px] bg-[var(--gsc-surface-muted)] border border-[var(--gsc-border)] overflow-hidden"
              style={{ boxShadow: 'var(--gsc-well-inset)' }}
            >
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, synthStep * 33 + 1)}%`,
                  background: 'linear-gradient(90deg, #ff8f36 0%, var(--cf-orange) 100%)',
                }}
              />
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* STAGE 3: 确认初始画像与即时进入                                    */}
        {/* ================================================================ */}
        {stage === 'calibrate_finale' && (
          <div className="gsc-page-enter relative w-full max-w-[740px] space-y-6">
            {/* Tau 欢迎横幅 */}
            <div className="cf-card relative p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <CfCornerTicks />
              <div className="flex items-start gap-4 min-w-0">
                <TauSpirit size={62} className="shrink-0" />
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                    <span className="font-semibold text-[var(--gsc-tau)]">
                      {companionName.trim() || 'Tau'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>已绑定 {connectedEntries.length} 处来源</span>
                    <span aria-hidden="true">·</span>
                    <span>引擎 {selectedProviderMeta.label}</span>
                  </div>
                  <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-tight leading-snug text-balance">
                    无论您走到哪里，连接上 GSC，就会感到宾至如归
                  </h2>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setVoiceActive((v) => !v)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] px-2.5 text-[12px] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
                  title={voiceActive ? '关闭语音播报' : '语音朗读'}
                >
                  {voiceActive ? (
                    <Volume2 className="h-3.5 w-3.5 text-[var(--gsc-tau)]" strokeWidth={1.6} />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" strokeWidth={1.6} />
                  )}
                  <span>{voiceActive ? '播报中' : '语音'}</span>
                </button>
              </div>
            </div>

            {/* 3 条初始断言裁决 */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                <span>确认写入你的 Personal Model（也可直接一键全部采用）：</span>
                <PendingMarker label="未确认前不自动生效" />
              </div>

              {synthesizedInferences.map((inf) => {
                const state = verdicts[inf.id];
                return (
                  <div
                    key={inf.id}
                    className={`cf-card p-4 transition-all duration-100 ${
                      state ? 'opacity-90' : 'border-[var(--gsc-border-strong)]'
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
                          <Check className="h-3.5 w-3.5" strokeWidth={1.6} />
                          <span>{state === 'accepted' ? '已采用' : '采用'}</span>
                        </ActionButton>
                        <ActionButton
                          size="sm"
                          variant={state === 'rejected' ? 'primary' : 'outline'}
                          onClick={() =>
                            setVerdicts((prev) => ({ ...prev, [inf.id]: 'rejected' }))
                          }
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.6} />
                          <span>{state === 'rejected' ? '已跳过' : '不用'}</span>
                        </ActionButton>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 关注领域 Tags 微调 */}
            <div className="cf-panel p-4 space-y-2.5">
              <div className="text-[12px] text-[var(--gsc-ink-muted)]">
                初始关注领域标签（点击可增减）：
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
                          ? 'bg-[var(--cf-orange)] border-[var(--cf-orange)] text-white font-medium'
                          : 'bg-[var(--gsc-surface)] border-[var(--gsc-border)] text-[var(--gsc-ink-secondary)] hover:border-[var(--gsc-border-strong)]'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 底部行动条 */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <ActionButton
                  variant="outline"
                  size="sm"
                  onClick={() => setStage('connect')}
                >
                  返回修改绑定
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={handleCopyInitialPassport}
                >
                  {copiedPassport ? (
                    <Check className="h-3.5 w-3.5 text-[var(--gsc-emerald)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedPassport ? '已复制 Passport' : '复制 Context Passport'}</span>
                </ActionButton>
              </div>

              <div className="flex items-center gap-2.5">
                <ActionButton
                  variant="cf-primary"
                  size="md"
                  onClick={() => finishAndEnterWorkspace(true)}
                >
                  <CheckCheck className="h-4 w-4" strokeWidth={1.8} />
                  <span>全部采用并进入工作台</span>
                </ActionButton>
              </div>
            </div>

            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => finishAndEnterWorkspace(false)}
                className="inline-flex items-center gap-1 text-[12px] text-[var(--gsc-ink-muted)] hover:text-[var(--cf-blue)] cursor-pointer"
              >
                <span>按当前选择进入工作台</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>

            <div
              className="hidden sm:flex fixed bottom-8 right-10 items-center gap-2 opacity-90"
              title="伴灵 Gamma：随时在对话框 @Gamma 开启反方对照视角"
            >
              <GammaSpirit size={52} />
            </div>
          </div>
        )}
      </main>

      <footer className="max-w-[960px] w-full mx-auto flex items-center justify-between text-[11px] text-[var(--gsc-ink-muted)]">
        <span>GSC · 机器只提议，人裁决后才成为事实</span>
        <span>所绑定的来源与模型路由均可随时在「同步与接口」「设置」调整</span>
      </footer>
    </div>
  );
};
