import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  GitBranch,
  Inbox,
  Play,
  ShieldAlert,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { gscActions, useGscStore } from '../../store/store';
import type {
  AutomationAccentColor,
  AutomationCatalogPreset,
  AutomationCategory,
  AutomationIconKey,
  AutomationRule,
  AutomationTriggerType,
  ProposalType,
} from '../../types/gsc';
import { ActionButton } from '../ui/Primitives';
import { ClusterSymbol } from '../ui/TypeIcon';
import {
  AUTOMATION_ACCENT_BG_MAP,
  AUTOMATION_CATEGORY_LABELS,
  AUTOMATION_ICON_CHOICES,
  PROPOSAL_OUTPUT_OPTIONS,
  renderAutomationGlyph,
} from './automationVisuals';

interface ArchetypeBlueprint {
  id: string;
  title: string;
  subtitle: string;
  category: AutomationCategory;
  icon: AutomationIconKey;
  accentColor: AutomationAccentColor;
  triggerType: AutomationTriggerType;
  scheduleLabel: string;
  proposalKind: ProposalType;
  promptInstruction: string;
  description: string;
}

const ARCHETYPE_BLUEPRINTS: ArchetypeBlueprint[] = [
  {
    id: 'arch_conflict',
    title: '冲突与证据哨兵',
    subtitle: '监听观点互斥与指标偏差',
    category: 'gsc_pipeline',
    icon: 'shield',
    accentColor: 'blue',
    triggerType: 'on_conflict',
    scheduleLabel: '材料矛盾触发 · 实时巡检',
    proposalKind: 'definition',
    description:
      '自动扫描多份材料间的立论矛盾，唤起 Gamma 对照视角并提交待裁决提案。',
    promptInstruction:
      '每当目标 Cluster 出现观点相反或关键数据冲突的材料时，提取双侧原话与数值口径差异，禁止自动合并，并生成一条待裁决的边界对照提案。',
  },
  {
    id: 'arch_brief',
    title: '定时简报与复盘',
    subtitle: '每日或每周定时汇总上下文',
    category: 'productivity',
    icon: 'sun',
    accentColor: 'orange',
    triggerType: 'schedule',
    scheduleLabel: '每天 08:30',
    proposalKind: 'tag',
    description:
      '按固定节奏汇总近期材料增量、待裁决队列与未答能力问题，输出速览简报。',
    promptInstruction:
      '汇总近 24 小时目标范围内的材料增量、已采纳决策与悬而未决阻塞项，提炼 3 条今日最高优先级行动项，以待裁决提案挂载到工作台。',
  },
  {
    id: 'arch_triage',
    title: '新材料自动分流',
    subtitle: '新入库内容自动匹配 Cluster',
    category: 'gsc_pipeline',
    icon: 'inbox',
    accentColor: 'emerald',
    triggerType: 'on_material',
    scheduleLabel: '新材料入库触发',
    proposalKind: 'group',
    description:
      '当浏览器扩展或本地文件夹投递新片段时，推荐匹配的 Cluster 并排队裁决。',
    promptInstruction:
      '解析新入库材料的核心实体与关键词，匹配最相近的活跃 Cluster 与能力问题轴，生成一条自动归类提案供人工确认。',
  },
  {
    id: 'arch_portrait',
    title: '个人模型演化侦察',
    subtitle: '捕捉跨项目稳定工作偏好',
    category: 'gsc_pipeline',
    icon: 'sparkles',
    accentColor: 'tau',
    triggerType: 'schedule',
    scheduleLabel: '每周五 18:00',
    proposalKind: 'portrait',
    description:
      '交叉比对跨项目对话与批注，发现稳定重复的判断习惯并提出画像更新。',
    promptInstruction:
      '检索近 7 天已确认的讨论与笔记，识别至少跨 2 个 Cluster 出现的工程/产品取舍原则，附带出处 ID 生成候选 Personal Model 提案。',
  },
];

const TRIGGER_OPTIONS: Array<{
  id: AutomationTriggerType;
  label: string;
  hint: string;
  defaultSchedule: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
}> = [
  {
    id: 'schedule',
    label: '定时调度',
    hint: '按每日、工作日或每周固定时间巡检',
    defaultSchedule: '每天 09:00',
    icon: Clock,
  },
  {
    id: 'on_material',
    label: '新材料入库',
    hint: '当扩展捕获或文件同步导入时自动执行',
    defaultSchedule: '新材料入库触发',
    icon: Inbox,
  },
  {
    id: 'on_conflict',
    label: '观点或口径冲突',
    hint: '检测到数据偏差或互斥结论时立刻警觉',
    defaultSchedule: '材料矛盾触发 · 实时巡检',
    icon: ShieldAlert,
  },
  {
    id: 'webhook',
    label: '外部 Webhook',
    hint: '由 GitHub PR、CI 或外部工作流触发',
    defaultSchedule: 'GitHub Webhook 触发',
    icon: GitBranch,
  },
];

const SCHEDULE_PRESETS: Record<AutomationTriggerType, string[]> = {
  schedule: ['每天 08:30', '工作日 09:00', '每周五 18:00', '每周日 20:30', '每 4 小时'],
  on_material: [
    '新材料入库触发',
    '仅浏览器扩展捕获触发',
    '表格 / BOM 更新触发',
    '会议纪要入库触发',
  ],
  on_conflict: [
    '材料矛盾触发 · 实时巡检',
    '关键数值偏差 > 10% 时触发',
    '存在反证材料未标注时触发',
  ],
  webhook: [
    'GitHub Webhook 触发',
    'PR 合并完成时触发',
    'REST API 事件推送触发',
  ],
};

const PROMPT_SNIPPETS: Array<{ label: string; snippet: string }> = [
  {
    label: '+ 唤起 @Gamma 对照',
    snippet: '如出现单侧论据过早收敛，强制唤起 @Gamma 补充反方视角对照。',
  },
  {
    label: '+ 强制附带原始出处 ID',
    snippet: '每条结论必须显式标注引用的材料标题或条目 ID。',
  },
  {
    label: '+ 核查数值口径偏差',
    snippet: '优先比对单价、延迟、毛利率等量化指标相较历史定稿的变化幅度。',
  },
  {
    label: '+ 输出 3 条可验证行动项',
    snippet: '在提案理由末尾提炼 3 条可直接验证的下一步行动建议。',
  },
];

type StudioStep = 1 | 2 | 3;

export interface AutomationBuilderModalProps {
  open: boolean;
  onClose: () => void;
  initialPreset?: AutomationCatalogPreset | null;
  onCreated: (rule: AutomationRule, runImmediately: boolean) => void;
}

export const AutomationBuilderModal: React.FC<AutomationBuilderModalProps> = ({
  open,
  onClose,
  initialPreset = null,
  onCreated,
}) => {
  const store = useGscStore();

  const [step, setStep] = useState<StudioStep>(1);
  const [selectedArchetypeId, setSelectedArchetypeId] = useState<string>('arch_conflict');
  const [intentDraft, setIntentDraft] = useState('');

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<AutomationCategory>('gsc_pipeline');
  const [icon, setIcon] = useState<AutomationIconKey>('radar');
  const [accentColor, setAccentColor] = useState<AutomationAccentColor>('blue');
  const [triggerType, setTriggerType] = useState<AutomationTriggerType>('on_conflict');
  const [scheduleLabel, setScheduleLabel] = useState('材料矛盾触发 · 实时巡检');
  const [targetClusterId, setTargetClusterId] = useState<string>(
    store.clusters[0]?.id ?? ''
  );
  const [proposalKind, setProposalKind] = useState<ProposalType>('definition');
  const [promptInstruction, setPromptInstruction] = useState('');

  // Reset / hydrate whenever modal opens or initialPreset changes
  useEffect(() => {
    if (!open) return;
    if (initialPreset) {
      setStep(2);
      setSelectedArchetypeId('custom_template');
      setIntentDraft('');
      setName(initialPreset.name);
      setDescription(initialPreset.description);
      setCategory(initialPreset.category);
      setIcon(initialPreset.icon);
      setAccentColor(initialPreset.accentColor);
      setTriggerType(initialPreset.triggerType);
      setScheduleLabel(initialPreset.scheduleLabel);
      setTargetClusterId(
        initialPreset.defaultClusterId ?? store.clusters[0]?.id ?? ''
      );
      setProposalKind(initialPreset.proposalKind);
      setPromptInstruction(initialPreset.promptInstruction);
    } else {
      const firstArch = ARCHETYPE_BLUEPRINTS[0];
      setStep(1);
      setSelectedArchetypeId(firstArch.id);
      setIntentDraft('');
      setName(firstArch.title);
      setDescription(firstArch.description);
      setCategory(firstArch.category);
      setIcon(firstArch.icon);
      setAccentColor(firstArch.accentColor);
      setTriggerType(firstArch.triggerType);
      setScheduleLabel(firstArch.scheduleLabel);
      setTargetClusterId(store.clusters[0]?.id ?? '');
      setProposalKind(firstArch.proposalKind);
      setPromptInstruction(firstArch.promptInstruction);
    }
  }, [open, initialPreset, store.clusters]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const applyArchetype = (arch: ArchetypeBlueprint) => {
    setSelectedArchetypeId(arch.id);
    setName(arch.title);
    setDescription(arch.description);
    setCategory(arch.category);
    setIcon(arch.icon);
    setAccentColor(arch.accentColor);
    setTriggerType(arch.triggerType);
    setScheduleLabel(arch.scheduleLabel);
    setProposalKind(arch.proposalKind);
    setPromptInstruction(arch.promptInstruction);
  };

  const handleSmartParseIntent = () => {
    const raw = intentDraft.trim();
    if (!raw) return;

    const matchedCluster =
      store.clusters.find(
        (c) =>
          raw.includes(c.name) ||
          (c.id === 'cluster_001' && /(床垫|BOM|硬件|渠道|试销)/.test(raw)) ||
          (c.id === 'cluster_002' && /(Agent|架构|状态锁|幻觉|论文)/.test(raw)) ||
          (c.id === 'cluster_004' && /Novbee/i.test(raw))
      ) ?? store.clusters[0];

    const isPortrait = /(画像|偏好|Personal Model|习惯|风格)/.test(raw);
    const isConflict = /(冲突|矛盾|反证|核对|偏差|BOM|异动)/.test(raw);
    const isTriage = /(归类|分流|入库|扩展|自动整理)/.test(raw);
    const isBrief = /(早报|日报|周报|复盘|每天|每周|简报)/.test(raw);

    if (isPortrait) {
      setCategory('gsc_pipeline');
      setIcon('sparkles');
      setAccentColor('tau');
      setTriggerType('schedule');
      setScheduleLabel('每周五 18:00');
      setProposalKind('portrait');
    } else if (isConflict) {
      setCategory('gsc_pipeline');
      setIcon('shield');
      setAccentColor('blue');
      setTriggerType('on_conflict');
      setScheduleLabel('材料矛盾触发 · 实时巡检');
      setProposalKind('definition');
    } else if (isTriage) {
      setCategory('gsc_pipeline');
      setIcon('inbox');
      setAccentColor('emerald');
      setTriggerType('on_material');
      setScheduleLabel('新材料入库触发');
      setProposalKind('group');
    } else if (isBrief) {
      setCategory('productivity');
      setIcon('sun');
      setAccentColor('orange');
      setTriggerType('schedule');
      setScheduleLabel(
        /每周|周五/.test(raw)
          ? '每周五 18:00'
          : /每晚|晚上/.test(raw)
          ? '每天 20:00'
          : '每天 08:30'
      );
      setProposalKind('tag');
    }

    if (matchedCluster) setTargetClusterId(matchedCluster.id);
    setName(raw.length > 18 ? `${raw.slice(0, 18)}…` : raw);
    setDescription(raw);
    setPromptInstruction(
      `围绕「${matchedCluster?.name ?? '当前工作台'}」执行目标：${raw}。执行时核对已有材料证据 ID，并将结论包装为待人工裁决提案写回工作台。`
    );
    setSelectedArchetypeId('smart_parsed');
    setStep(2);
  };

  const targetCluster = useMemo(
    () => store.clusters.find((c) => c.id === targetClusterId),
    [store.clusters, targetClusterId]
  );

  const clusterItemCount = useMemo(() => {
    if (!targetCluster) return store.items.length;
    return store.items.filter((i) => i.clusterIds.includes(targetCluster.id))
      .length;
  }, [store.items, targetCluster]);

  const selectedProposalOption =
    PROPOSAL_OUTPUT_OPTIONS.find((o) => o.kind === proposalKind) ??
    PROPOSAL_OUTPUT_OPTIONS[0];

  const canFinish =
    name.trim().length > 0 && promptInstruction.trim().length > 0;

  const submitAutomation = (runImmediately: boolean) => {
    if (!canFinish) return;
    const created = gscActions.createCustomAutomation({
      name: name.trim(),
      description: description.trim() || promptInstruction.trim().slice(0, 64),
      category,
      icon,
      accentColor,
      triggerType,
      scheduleLabel: scheduleLabel.trim() || '每天 09:00',
      promptInstruction: promptInstruction.trim(),
      targetClusterId: targetClusterId || undefined,
      proposalKind,
      enabled: true,
      templateId: initialPreset?.templateId,
    });
    onCreated(created, runImmediately);
    onClose();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="创建自动化向导"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-[920px] flex-col overflow-hidden rounded-[18px] border border-[var(--gsc-border-strong)] bg-[var(--gsc-surface)] dark:bg-[var(--gsc-canvas)] shadow-[var(--shadow-overlay)]"
      >
        {/* Top Header + Interactive Stepper */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--gsc-border)] px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-[17px] font-bold text-[var(--gsc-ink-primary)] truncate">
              {initialPreset
                ? `定制自动化：${initialPreset.name}`
                : '创建自动化工作流'}
            </h2>
            <p className="text-[12px] text-[var(--gsc-ink-muted)] mt-0.5">
              三步装配触发条件、作用域边界与待裁决写回规则，支持创建后直接试跑验证。
            </p>
          </div>

          <div className="flex items-center gap-3">
            <nav
              aria-label="创建步骤"
              className="hidden sm:inline-flex items-center rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] p-0.5"
            >
              {[
                { id: 1 as StudioStep, label: '01. 目标与原型' },
                { id: 2 as StudioStep, label: '02. 触发与边界' },
                { id: 3 as StudioStep, label: '03. 指令与写回' },
              ].map((st) => {
                const active = step === st.id;
                const passed = step > st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStep(st.id)}
                    className={`rounded-[8px] px-3 h-7 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[var(--gsc-surface)] text-[var(--gsc-ink-primary)] shadow-[var(--shadow-btn-secondary)]'
                        : passed
                        ? 'text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                        : 'text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-secondary)]'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={onClose}
              className="rounded-[8px] p-1.5 text-[var(--gsc-ink-muted)] hover:bg-[var(--gsc-surface-muted)] hover:text-[var(--gsc-ink-primary)] cursor-pointer"
              aria-label="关闭创建向导"
            >
              <X className="h-4 w-4" strokeWidth={2.2} />
            </button>
          </div>
        </header>

        {/* Main Split Workspace: Step Form (7/12) + Live Pipeline Preview (5/12) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-y-auto">
          {/* Left Form Stage */}
          <div className="lg:col-span-7 p-6 space-y-5 overflow-y-auto">
            {step === 1 && (
              <div className="space-y-5">
                {/* Natural Language Quick Assembly Bar */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[var(--gsc-ink-primary)]">
                      用一句话描述目标（可选）
                    </span>
                    <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                      自动推荐触发器、范围与指令草案
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={intentDraft}
                      onChange={(e) => setIntentDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSmartParseIntent();
                        }
                      }}
                      placeholder="例如：每周五对比智能床垫 BOM 偏差并提交校准提案"
                      className="h-9 flex-1 rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-3 text-[13px] text-[var(--gsc-ink-primary)] placeholder:text-[var(--gsc-ink-muted)] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                    <ActionButton
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!intentDraft.trim()}
                      onClick={handleSmartParseIntent}
                    >
                      <Wand2 className="h-3.5 w-3.5 text-[var(--cf-orange)]" />
                      <span>智能装配</span>
                    </ActionButton>
                  </div>
                </div>

                {/* Archetype Visual Selector */}
                <div className="space-y-2">
                  <span className="block text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                    选择自动化原型起点
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {ARCHETYPE_BLUEPRINTS.map((arch) => {
                      const active = selectedArchetypeId === arch.id;
                      return (
                        <button
                          key={arch.id}
                          type="button"
                          onClick={() => applyArchetype(arch)}
                          className={`flex items-start gap-3 rounded-[12px] border p-3 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--cf-orange)]/75 bg-[var(--cf-orange-soft)]/50'
                              : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)] hover:bg-[var(--gsc-surface-muted)]/40'
                          }`}
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] ${
                              AUTOMATION_ACCENT_BG_MAP[arch.accentColor]
                            }`}
                          >
                            {renderAutomationGlyph(arch.icon, 'h-4 w-4')}
                          </span>
                          <div className="min-w-0">
                            <div className="text-[13px] font-bold text-[var(--gsc-ink-primary)] truncate">
                              {arch.title}
                            </div>
                            <div className="text-[11.5px] text-[var(--gsc-ink-muted)] truncate mt-0.5">
                              {arch.subtitle}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Name, Category, Glyph & Color */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <label className="space-y-1">
                    <span className="text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                      自动化名称 *
                    </span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="例如：每日架构冲突哨兵"
                      className="h-9 w-full rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-3 text-[13px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                      目录分类
                    </span>
                    <select
                      value={category}
                      onChange={(e) =>
                        setCategory(e.target.value as AutomationCategory)
                      }
                      className="h-9 w-full rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-3 text-[13px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                    >
                      <option value="gsc_pipeline">GSC 知识管线</option>
                      <option value="news">新闻</option>
                      <option value="research">研究</option>
                      <option value="productivity">生产力</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                  <div className="space-y-1.5">
                    <span className="block text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                      图标徽章
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {AUTOMATION_ICON_CHOICES.map((opt) => {
                        const active = icon === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setIcon(opt.key)}
                            title={opt.label}
                            aria-label={opt.label}
                            className={`flex h-8 w-8 items-center justify-center rounded-[8px] border cursor-pointer transition-colors ${
                              active
                                ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)] text-[var(--gsc-ink-primary)]'
                                : 'border-[var(--gsc-border)] bg-[var(--gsc-canvas)] text-[var(--gsc-ink-muted)] hover:text-[var(--gsc-ink-primary)]'
                            }`}
                          >
                            {renderAutomationGlyph(opt.key, 'h-3.5 w-3.5')}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                      主题色彩
                    </span>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {(
                        [
                          'orange',
                          'blue',
                          'tau',
                          'emerald',
                          'amber',
                          'rose',
                        ] as AutomationAccentColor[]
                      ).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setAccentColor(c)}
                          className={`flex h-7 w-7 items-center justify-center rounded-[7px] ${
                            AUTOMATION_ACCENT_BG_MAP[c]
                          } cursor-pointer transition-transform ${
                            accentColor === c
                              ? 'ring-2 ring-[var(--gsc-ink-primary)] ring-offset-2 ring-offset-[var(--gsc-surface)] scale-105'
                              : 'opacity-70 hover:opacity-100'
                          }`}
                          aria-label={`选择主题色 ${c}`}
                        >
                          {accentColor === c && (
                            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                {/* Trigger Mechanism Cards */}
                <div className="space-y-2">
                  <span className="block text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                    何时触发执行
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {TRIGGER_OPTIONS.map((opt) => {
                      const active = triggerType === opt.id;
                      const TrigIcon = opt.icon;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setTriggerType(opt.id);
                            setScheduleLabel(opt.defaultSchedule);
                          }}
                          className={`flex items-start gap-3 rounded-[12px] border p-3 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--cf-orange)]/75 bg-[var(--cf-orange-soft)]/50'
                              : 'border-[var(--gsc-border)] bg-[var(--gsc-surface)] hover:border-[var(--gsc-border-strong)]'
                          }`}
                        >
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border ${
                              active
                                ? 'border-[var(--cf-orange)]/50 bg-[var(--gsc-surface)] text-[var(--cf-orange)]'
                                : 'border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-secondary)]'
                            }`}
                          >
                            <TrigIcon className="h-4 w-4" strokeWidth={2.1} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[13px] font-bold text-[var(--gsc-ink-primary)]">
                              {opt.label}
                            </div>
                            <div className="text-[11.5px] text-[var(--gsc-ink-muted)] mt-0.5 leading-snug">
                              {opt.hint}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Contextual Schedule / Trigger Cadence Presets */}
                <div className="space-y-2">
                  <span className="block text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                    具体触发频率或条件
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {SCHEDULE_PRESETS[triggerType].map((presetLabel) => {
                      const selected = scheduleLabel === presetLabel;
                      return (
                        <button
                          key={presetLabel}
                          type="button"
                          onClick={() => setScheduleLabel(presetLabel)}
                          className={`h-7 rounded-[7px] border px-2.5 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            selected
                              ? 'border-[var(--cf-orange)] bg-[var(--cf-orange-soft)] text-[var(--gsc-ink-primary)]'
                              : 'border-[var(--gsc-border)] bg-[var(--gsc-canvas)] text-[var(--gsc-ink-secondary)] hover:text-[var(--gsc-ink-primary)]'
                          }`}
                        >
                          {presetLabel}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={scheduleLabel}
                    onChange={(e) => setScheduleLabel(e.target.value)}
                    placeholder="或直接输入自定义节律说明…"
                    className="h-9 w-full rounded-[9px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] px-3 text-[13px] text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                  />
                </div>

                {/* Target Cluster Visual Scope Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[var(--gsc-ink-secondary)]">
                      限定作用 Cluster 边界
                    </span>
                    <span className="text-[11.5px] text-[var(--gsc-ink-muted)]">
                      提案将定向投递到所选项目队列
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[190px] overflow-y-auto pr-0.5">
                    <button
                      type="button"
                      onClick={() => setTargetClusterId('')}
                      className={`flex items-center justify-between gap-2 rounded-[10px] border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        targetClusterId === ''
                          ? 'border-[var(--cf-orange)]/75 bg-[var(--cf-orange-soft)]/50'
                          : 'border-[var(--gsc-border)] bg-[var(--gsc-canvas)] hover:border-[var(--gsc-border-strong)]'
                      }`}
                    >
                      <span className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                        全局工作台上下文
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                        {store.items.length} 项
                      </span>
                    </button>

                    {store.clusters.map((c) => {
                      const active = targetClusterId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setTargetClusterId(c.id)}
                          className={`flex items-center justify-between gap-2 rounded-[10px] border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--cf-orange)]/75 bg-[var(--cf-orange-soft)]/50'
                              : 'border-[var(--gsc-border)] bg-[var(--gsc-canvas)] hover:border-[var(--gsc-border-strong)]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <ClusterSymbol symbol={c.symbol} size={14} />
                            <span className="text-[12.5px] font-semibold text-[var(--gsc-ink-primary)] truncate">
                              {c.name}
                            </span>
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                            {c.itemIds.length} 份
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                {/* Editable Agent Prompt + Clickable Instruction Snippets */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                      伴灵巡检指令（Prompt） *
                    </span>
                    <span className="text-[11px] text-[var(--gsc-ink-muted)]">
                      点击下方能力芯片可快速追加约束
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PROMPT_SNIPPETS.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() =>
                          setPromptInstruction((prev) =>
                            prev.trim()
                              ? `${prev.trim()} ${item.snippet}`
                              : item.snippet
                          )
                        }
                        className="h-7 rounded-[7px] border border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/60 px-2.5 text-[11.5px] font-medium text-[var(--gsc-ink-secondary)] hover:border-[var(--cf-orange)]/60 hover:text-[var(--gsc-ink-primary)] cursor-pointer transition-colors whitespace-nowrap"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={4}
                    value={promptInstruction}
                    onChange={(e) => setPromptInstruction(e.target.value)}
                    placeholder="描述触发后伴灵应如何扫描材料、提取冲突或构造提案…"
                    className="w-full rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-canvas)] p-3 text-[13px] leading-relaxed text-[var(--gsc-ink-primary)] focus:outline-none focus:border-[var(--cf-orange)]"
                  />
                </div>

                {/* Proposal Output Guardrail */}
                <div className="space-y-2">
                  <span className="block text-[12px] font-semibold text-[var(--gsc-ink-secondary)]">
                    产出写回形态（遵循防静默篡改护栏）
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {PROPOSAL_OUTPUT_OPTIONS.map((opt) => {
                      const active = proposalKind === opt.kind;
                      return (
                        <button
                          key={opt.kind}
                          type="button"
                          onClick={() => setProposalKind(opt.kind)}
                          className={`rounded-[11px] border p-3 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--cf-orange)]/75 bg-[var(--cf-orange-soft)]/50'
                              : 'border-[var(--gsc-border)] bg-[var(--gsc-canvas)] hover:border-[var(--gsc-border-strong)]'
                          }`}
                        >
                          <div className="text-[12.5px] font-bold text-[var(--gsc-ink-primary)]">
                            {opt.label}
                          </div>
                          <div className="text-[11.5px] text-[var(--gsc-ink-muted)] mt-1 leading-snug">
                            {opt.hint}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Live Pipeline Flow & Simulated Proposal Preview */}
          <aside className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-[var(--gsc-border)] bg-[var(--gsc-surface-muted)]/35 p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="text-[11.5px] font-semibold text-[var(--gsc-ink-muted)]">
                实时流水线预览
              </div>

              {/* Identity Header Preview */}
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[11px] shadow-xs ${
                    AUTOMATION_ACCENT_BG_MAP[accentColor]
                  }`}
                >
                  {renderAutomationGlyph(icon, 'h-5 w-5')}
                </div>
                <div className="min-w-0">
                  <div className="text-[15px] font-bold text-[var(--gsc-ink-primary)] truncate">
                    {name.trim() || '未命名自动化任务'}
                  </div>
                  <div className="text-[12px] text-[var(--gsc-ink-muted)] truncate">
                    {AUTOMATION_CATEGORY_LABELS[category]} · {scheduleLabel || '未指定节奏'}
                  </div>
                </div>
              </div>

              {/* 3-Node Schematic Chain */}
              <div className="space-y-2.5 pt-2 border-t border-[var(--gsc-border-subtle)] text-[12px]">
                <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3.5 py-2.5">
                  <div className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                    01 · 触发条件
                  </div>
                  <div className="font-semibold text-[var(--gsc-ink-primary)] mt-0.5">
                    {TRIGGER_OPTIONS.find((t) => t.id === triggerType)?.label} ·{' '}
                    {scheduleLabel || '即时'}
                  </div>
                </div>

                <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3.5 py-2.5">
                  <div className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                    02 · 检索作用域
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <span className="font-semibold text-[var(--gsc-ink-primary)] truncate">
                      {targetCluster ? targetCluster.name : '全局工作台上下文'}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--gsc-ink-muted)] shrink-0">
                      {clusterItemCount} 份已入库
                    </span>
                  </div>
                </div>

                <div className="rounded-[10px] border border-[var(--gsc-border)] bg-[var(--gsc-surface)] px-3.5 py-2.5 space-y-1">
                  <div className="text-[11px] font-mono-tabular text-[var(--gsc-ink-muted)]">
                    03 · 预期写入产物（待裁决队列）
                  </div>
                  <div className="font-semibold text-[var(--gsc-tau)]">
                    {selectedProposalOption.label}
                  </div>
                  <p className="text-[11.5px] text-[var(--gsc-ink-secondary)] line-clamp-3 leading-relaxed">
                    {promptInstruction.trim() ||
                      '暂未填写指令，将在第三步配置扫描逻辑与引用依据要求。'}
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-[var(--gsc-border-subtle)] pt-3 text-[11.5px] leading-relaxed text-[var(--gsc-ink-muted)]">
              任何自动化触发后均只提交「待裁决提案」，需经你人工点选「采用」才会正式写回规范事实或个人画像。
            </div>
          </aside>
        </div>

        {/* Footer Controls */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--gsc-border)] px-6 py-3.5 bg-[var(--gsc-surface)]">
          <div className="flex items-center gap-2">
            <span className="font-mono-tabular text-[12px] text-[var(--gsc-ink-muted)]">
              步骤 {step} / 3
            </span>
            {step > 1 && (
              <ActionButton
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>上一步</span>
              </ActionButton>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ActionButton type="button" size="sm" variant="ghost" onClick={onClose}>
              取消
            </ActionButton>

            {step < 3 ? (
              <>
                {canFinish && (
                  <ActionButton
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => submitAutomation(false)}
                  >
                    直接创建并启用
                  </ActionButton>
                )}
                <ActionButton
                  type="button"
                  size="sm"
                  variant="cf-primary"
                  disabled={step === 1 && !name.trim()}
                  onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                >
                  <span>下一步</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </ActionButton>
              </>
            ) : (
              <>
                <ActionButton
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!canFinish}
                  onClick={() => submitAutomation(false)}
                >
                  创建并启用
                </ActionButton>
                <ActionButton
                  type="button"
                  size="sm"
                  variant="cf-primary"
                  disabled={!canFinish}
                  onClick={() => submitAutomation(true)}
                >
                  <Play className="h-3.5 w-3.5" strokeWidth={2.2} />
                  <span>创建并立即试跑</span>
                </ActionButton>
              </>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
};
