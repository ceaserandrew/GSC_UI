import React, { useEffect, useState } from 'react';
import { Check, FileText, Globe, MessageSquare, X } from 'lucide-react';
import { GSCLogo, TauSpirit } from '../components/brand/BrandAssets';
import { ActionButton, PendingMarker } from '../components/ui/Primitives';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';

const STREAM_FRAGMENTS = [
  '读取到《华东中高端用户复访》中的 4 段价格锚点原话…',
  '识别出高频关注维度：置换沉没成本 · 上下文边界 · 提案状态锁…',
  '从 22 份材料中提炼出 3 条关于你工作习惯的初步推断（待你裁决）…',
];

const INITIAL_INFERENCES = [
  {
    id: 'inf_1',
    text: '你在评估硬件产品时，会优先追问“用户不买单的真实阻力层”，而非只看参数对比。',
    source: '来自《第三轮访谈》与《用户原话摘录》',
  },
  {
    id: 'inf_2',
    text: '你明确要求 AI 生成的任何归类与命名都必须停在“待确认”态，反对静默写入。',
    source: '来自《提案驱动写回协议》',
  },
  {
    id: 'inf_3',
    text: '你习惯以“信息 / 轨迹 / 立场”三个问题来检验一个项目是否已经准备就绪。',
    source: '来自《「智能床垫」产品线》',
  },
];

export const OnboardingPage: React.FC = () => {
  const store = useGscStore();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [selectedSources, setSelectedSources] = useState<string[]>(['files', 'chats']);
  const [companionName, setCompanionName] = useState(store.settings.companionName || 'Tau');
  const [progress, setProgress] = useState(0);
  const [visibleFragments, setVisibleFragments] = useState(0);
  const [verdicts, setVerdicts] = useState<Record<string, 'accepted' | 'rejected'>>({});

  useEffect(() => {
    if (step !== 1) return;
    setProgress(12);
    setVisibleFragments(0);

    const t1 = window.setTimeout(() => {
      setProgress(48);
      setVisibleFragments(1);
    }, 350);
    const t2 = window.setTimeout(() => {
      setProgress(82);
      setVisibleFragments(2);
    }, 800);
    const t3 = window.setTimeout(() => {
      setProgress(100);
      setVisibleFragments(3);
    }, 1250);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [step]);

  const toggleSource = (id: string) => {
    setSelectedSources((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const allDecided = INITIAL_INFERENCES.every((inf) => verdicts[inf.id]);

  const handleFinish = () => {
    gscActions.updateSettings({ companionName: companionName.trim() || 'Tau' });
    gscActions.completeOnboarding();
    navigate('/overview');
  };

  return (
    <div className="gsc-page-enter min-h-screen flex flex-col justify-between bg-[var(--gsc-canvas)] px-8 py-8">
      {/* 页头 */}
      <div className="flex items-center justify-between max-w-[820px] w-full mx-auto">
        <GSCLogo height={22} />
        <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
          <span>0{step + 1} / 03</span>
        </div>
      </div>

      {/* 三屏共用一个中心舞台，切换靠横向滑动 */}
      <div className="w-full max-w-[760px] mx-auto overflow-hidden py-8">
        <div
          className="flex transition-transform duration-250"
          style={{
            transform: `translate3d(-${step * 100}%, 0, 0)`,
            transitionTimingFunction: 'var(--ease-gsc)',
          }}
        >
          {/* ① 接来源 */}
          <div className="w-full shrink-0 px-2 space-y-6">
            <div className="space-y-2">
              <div className="text-[12px] text-[var(--gsc-ink-muted)]">第一步 · 接来源</div>
              <h1 className="text-[28px] font-semibold tracking-tight">
                先选几处你的材料来源
              </h1>
              <p className="text-[14px] text-[var(--gsc-ink-secondary)]">
                一切数据仅保留在本机演示沙盒中，你可以随时切换或清空。
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'files', label: '本地文件', desc: 'Markdown / 表格 / PDF', icon: FileText },
                { id: 'web', label: '网页剪藏', desc: '竞品文章与技术博客', icon: Globe },
                { id: 'chats', label: '对话导出', desc: '飞书 / Notion 纪要', icon: MessageSquare },
              ].map((src) => {
                const Icon = src.icon;
                const active = selectedSources.includes(src.id);
                return (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => toggleSource(src.id)}
                    className={`rounded-[12px] p-4 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--gsc-surface)] ring-1 ring-[var(--gsc-ink-primary)]'
                        : 'bg-[var(--gsc-surface)]/55 hover:bg-[var(--gsc-surface)]'
                    }`}
                  >
                    <Icon className="h-5 w-5 text-[var(--gsc-ink-primary)]" strokeWidth={1.5} />
                    <div className="mt-3 text-[14px] font-medium">{src.label}</div>
                    <div className="mt-1 text-[12px] text-[var(--gsc-ink-muted)]">{src.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ② 合成画像（伴灵 Tau 出现并命名，进度条 + 逐条出现的碎片，不能是转圈） */}
          <div className="w-full shrink-0 px-2 space-y-6">
            <div className="flex items-start gap-4">
              <TauSpirit size={56} className="shrink-0" />
              <div className="space-y-1.5">
                <div className="text-[12px] text-[var(--gsc-ink-muted)]">第二步 · 合成画像</div>
                <h2 className="text-[28px] font-semibold tracking-tight">
                  认识你的工作台伴灵
                </h2>
                <p className="text-[14px] text-[var(--gsc-ink-secondary)]">
                  它只负责梳理线索并提出“待确认”建议，绝不会替你做决定。
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <label htmlFor="tau-name-input" className="text-[13px] text-[var(--gsc-ink-secondary)]">
                为伴灵命名：
              </label>
              <input
                id="tau-name-input"
                type="text"
                value={companionName}
                onChange={(e) => setCompanionName(e.target.value)}
                className="h-9 w-40 rounded-[8px] bg-[var(--gsc-surface)] px-3 text-[13px] font-medium"
              />
            </div>

            {/* 进度条 + 逐条出现的碎片 */}
            <div className="rounded-[12px] bg-[var(--gsc-surface)] p-5 space-y-4">
              <div className="space-y-1.5">
                <div className="flex justify-between text-[12px] text-[var(--gsc-ink-muted)] tabular-nums">
                  <span>正在读你的材料…</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--gsc-canvas)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--gsc-tau)] transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              <ul className="space-y-2">
                {STREAM_FRAGMENTS.slice(0, visibleFragments).map((frag, idx) => (
                  <li
                    key={idx}
                    className="gsc-page-enter rounded-[8px] bg-[var(--gsc-canvas)] px-3 py-2 text-[13px] text-[var(--gsc-ink-secondary)]"
                  >
                    {frag}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* ③ 校准（提案制的第一次亮相：逐条 ✓ / ✗，全裁决后才算完成） */}
          <div className="w-full shrink-0 px-2 space-y-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-[12px] text-[var(--gsc-ink-muted)]">
                <span>第三步 · 校准</span>
                <span aria-hidden="true">·</span>
                <PendingMarker label="机器推断需由你逐条裁决" />
              </div>
              <h2 className="text-[28px] font-semibold tracking-tight">
                逐条确认或否决初始推断
              </h2>
            </div>

            <div className="space-y-3">
              {INITIAL_INFERENCES.map((inf) => {
                const state = verdicts[inf.id];
                return (
                  <div
                    key={inf.id}
                    className={`rounded-[12px] p-4 transition-colors ${
                      state
                        ? 'bg-[var(--gsc-surface)]/55 opacity-75'
                        : 'bg-[var(--gsc-surface)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-[14px] font-medium text-[var(--gsc-ink-primary)]">
                          {inf.text}
                        </p>
                        <div className="text-[12px] text-[var(--gsc-ink-muted)]">{inf.source}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <ActionButton
                          size="sm"
                          variant={state === 'accepted' ? 'tau' : 'secondary'}
                          onClick={() =>
                            setVerdicts((prev) => ({ ...prev, [inf.id]: 'accepted' }))
                          }
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>{state === 'accepted' ? '已采用' : '采用'}</span>
                        </ActionButton>
                        <ActionButton
                          size="sm"
                          variant={state === 'rejected' ? 'primary' : 'ghost'}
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
          </div>
        </div>
      </div>

      {/* 底部只有“继续 / 跳过”，不放大按钮 */}
      <div className="flex items-center justify-between max-w-[760px] w-full mx-auto pt-4 border-t border-[var(--gsc-border)]">
        <ActionButton variant="ghost" size="sm" onClick={() => navigate('/overview')}>
          跳过引导
        </ActionButton>
        <div className="flex items-center gap-2">
          {step > 0 && (
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={() => setStep((s) => (s > 0 ? ((s - 1) as 0 | 1 | 2) : s))}
            >
              上一步
            </ActionButton>
          )}
          {step < 2 ? (
            <ActionButton
              variant="primary"
              size="sm"
              disabled={step === 1 && progress < 100}
              onClick={() => setStep((s) => ((s + 1) as 0 | 1 | 2))}
            >
              继续
            </ActionButton>
          ) : (
            <ActionButton
              variant="tau"
              size="sm"
              disabled={!allDecided}
              onClick={handleFinish}
            >
              {allDecided ? '完成校准并进入' : '请先裁决以上 3 条'}
            </ActionButton>
          )}
        </div>
      </div>
    </div>
  );
};
