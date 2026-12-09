import React from 'react';
import { pickLang, useI18n } from '../../i18n/locale';
import type { OnboardingPlatformId, OnboardingStageId } from './onboardingConfig';

export interface ConnectedOriginEntry {
  id: OnboardingPlatformId;
  label: string;
  handle: string;
}

export interface ProfileTraitLine {
  id: string;
  text: string;
  sourceLabel: string;
}

interface MinimalistProfileStreamProps {
  userName: string;
  companionName: string;
  stage: OnboardingStageId;
  stageStepNumber: number;
  deepExtract: boolean;
  connectedOrigins: ConnectedOriginEntry[];
  coordinates: string;
  profileLines: ProfileTraitLine[];
  metaTags: string[];
  calibrationCount: number;
  lastUpdatedSection: 'origins' | 'synthesis' | 'calibration' | 'companion' | null;
  updatePulseKey: number;
}

export const MinimalistProfileStream: React.FC<MinimalistProfileStreamProps> = ({
  userName,
  companionName,
  stage,
  stageStepNumber,
  deepExtract,
  connectedOrigins,
  coordinates,
  profileLines,
  metaTags,
  calibrationCount,
  lastUpdatedSection,
  updatePulseKey,
}) => {
  const { language } = useI18n();
  const L = (map: { 'zh-CN': string; 'zh-TW': string; 'en-US': string }) =>
    pickLang(language, map);

  const cleanPartner = companionName.trim() || 'Tau';
  const cleanCoords = coordinates.trim();

  const stateTitle = (() => {
    if (stage === 'connect') {
      return L({
        'zh-CN': '等待接入起始坐标',
        'zh-TW': '等待接入起始座標',
        'en-US': 'Awaiting initial origins',
      });
    }
    if (stage === 'synthesize') {
      return L({
        'zh-CN': 'Meta User Profile 已生成',
        'zh-TW': 'Meta User Profile 已生成',
        'en-US': 'Meta User Profile synthesized',
      });
    }
    if (stage === 'calibrate') {
      return L({
        'zh-CN': '正在按你的回答微调画像',
        'zh-TW': '正在依你的回答微調畫像',
        'en-US': 'Calibrating with your signals',
      });
    }
    return L({
      'zh-CN': '个人上下文底座已就绪',
      'zh-TW': '個人上下文底座已就緒',
      'en-US': 'Personal context ready',
    });
  })();

  const renderSectionSweep = (sectionKey: 'origins' | 'synthesis' | 'calibration' | 'companion') => {
    if (lastUpdatedSection !== sectionKey || updatePulseKey === 0) return null;
    return (
      <span
        key={`${sectionKey}-${updatePulseKey}`}
        aria-hidden="true"
        className="gsc-profile-flash-bar pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-[var(--cf-orange)]/[0.12] to-transparent"
      />
    );
  };

  return (
    <aside
      aria-label={L({
        'zh-CN': '实时工作台文字档案',
        'zh-TW': '即時工作台文字檔案',
        'en-US': 'Live Minimalist Profile Dossier',
      })}
      className="w-full lg:pl-10 lg:border-l border-t lg:border-t-0 pt-7 lg:pt-1 border-[var(--gsc-border-subtle)] text-[var(--gsc-ink-primary)] select-text"
    >
      {/* Quiet Typographic Header */}
      <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-[var(--gsc-border)]">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] tracking-[0.06em] text-[var(--gsc-ink-muted)] font-mono-tabular">
            <span>{userName}</span>
            <span aria-hidden="true">·</span>
            <span>
              {L({
                'zh-CN': '实时画像文本档案',
                'zh-TW': '即時畫像文本檔案',
                'en-US': 'Live Profile Draft',
              })}
            </span>
          </div>
          <h2 className="mt-1.5 text-[17px] font-semibold tracking-tight text-[var(--gsc-ink-primary)]">
            {stateTitle}
          </h2>
        </div>

        <span className="shrink-0 font-mono-tabular text-[12px] text-[var(--gsc-ink-muted)]">
          0{stageStepNumber} / 04
        </span>
      </div>

      {/* Block 1: Connected Origins */}
      <section className="relative overflow-hidden py-4 border-b border-[var(--gsc-border-subtle)]">
        {renderSectionSweep('origins')}
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
            {L({
              'zh-CN': '01. 认识你的起点',
              'zh-TW': '01. 認識你的起點',
              'en-US': '01. Starting Origins',
            })}
          </span>
          <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)]">
            {connectedOrigins.length + (cleanCoords ? 1 : 0)}{' '}
            {L({
              'zh-CN': '处已连接',
              'zh-TW': '處已連接',
              'en-US': 'linked',
            })}
          </span>
        </div>

        {connectedOrigins.length === 0 && !cleanCoords ? (
          <p className="mt-2.5 text-[13px] leading-relaxed text-[var(--gsc-ink-muted)]">
            {L({
              'zh-CN': '点亮左侧平台图标或填入网址坐标，这里会逐行写下你的入口轨迹。',
              'zh-TW': '點亮左側平台圖示或填入網址座標，這裡會逐行寫下你的入口軌跡。',
              'en-US': 'Select any platform mark or enter a URL to stream your initial context origins here.',
            })}
          </p>
        ) : (
          <ul className="mt-2.5 space-y-2">
            {connectedOrigins.map((item) => (
              <li
                key={`${item.id}-${item.handle}`}
                className="gsc-profile-line-enter flex items-baseline justify-between gap-3 text-[13px]"
              >
                <span className="font-medium text-[var(--gsc-ink-primary)] truncate">
                  {item.label}
                </span>
                <span className="font-mono-tabular text-[12px] text-[var(--gsc-ink-secondary)] truncate max-w-[60%] text-right">
                  {item.handle}
                </span>
              </li>
            ))}
            {cleanCoords && (
              <li
                key={`coord-${cleanCoords}`}
                className="gsc-profile-line-enter flex items-baseline justify-between gap-3 text-[13px]"
              >
                <span className="font-medium text-[var(--cf-blue)] shrink-0">
                  {L({
                    'zh-CN': '秘密基地坐标',
                    'zh-TW': '秘密基地座標',
                    'en-US': 'Coordinates',
                  })}
                </span>
                <span className="font-mono-tabular text-[12px] text-[var(--gsc-ink-secondary)] truncate max-w-[65%] text-right">
                  {cleanCoords}
                </span>
              </li>
            )}
          </ul>
        )}

        <div className="mt-2.5 flex items-center gap-2 text-[11.5px] text-[var(--gsc-ink-muted)]">
          <span>
            {deepExtract
              ? L({
                  'zh-CN': '思考模式 · 深度提炼上下文脉络',
                  'zh-TW': '思考模式 · 深度提煉上下文脈絡',
                  'en-US': 'Thinking mode · Deep context extraction',
                })
              : L({
                  'zh-CN': '轻快模式 · 仅索引核心坐标',
                  'zh-TW': '輕快模式 · 僅索引核心座標',
                  'en-US': 'Direct mode · Index core handles only',
                })}
          </span>
        </div>
      </section>

      {/* Block 2: Meta User Profile (Animated text stream) */}
      <section className="relative overflow-hidden py-4 border-b border-[var(--gsc-border-subtle)]">
        {renderSectionSweep(stage === 'calibrate' ? 'calibration' : 'synthesis')}
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
            {L({
              'zh-CN': '02. Meta User Profile',
              'zh-TW': '02. Meta User Profile',
              'en-US': '02. Meta User Profile',
            })}
          </span>
          <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)]">
            {profileLines.length}{' '}
            {L({
              'zh-CN': '条脉络',
              'zh-TW': '條脈絡',
              'en-US': 'notes',
            })}
          </span>
        </div>

        {profileLines.length === 0 ? (
          <p className="mt-2.5 text-[13px] leading-relaxed text-[var(--gsc-ink-muted)]">
            {L({
              'zh-CN': '提交起始坐标后，系统会在这里为你铺展出最初的个人理解草稿。',
              'zh-TW': '提交起始座標後，系統會在這裡為你鋪展出最初的個人理解草稿。',
              'en-US': 'Once submitted, your initial personal understanding lines will appear here.',
            })}
          </p>
        ) : (
          <ul className="mt-2.5 space-y-2.5">
            {profileLines.map((line, index) => (
              <li
                key={line.id}
                style={{ animationDelay: `${Math.min(index * 55, 220)}ms` }}
                className="gsc-profile-line-enter text-[13.5px] leading-[1.6] text-[var(--gsc-ink-primary)]"
              >
                <div className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-[7px] h-1.5 w-1.5 rounded-full shrink-0 bg-[var(--cf-orange)]"
                  />
                  <div className="min-w-0">
                    <p className="text-[var(--gsc-ink-primary)]">{line.text}</p>
                    <p className="mt-0.5 text-[11.5px] text-[var(--gsc-ink-muted)]">
                      {line.sourceLabel}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Block 3: Meta Tag Pipeline (Unboxed plain text with dot separators) */}
      <section className="relative overflow-hidden py-4 border-b border-[var(--gsc-border-subtle)]">
        {renderSectionSweep('calibration')}
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[12px] font-medium text-[var(--gsc-ink-muted)]">
            {L({
              'zh-CN': '03. Meta Tag 管线分配',
              'zh-TW': '03. Meta Tag 管線分配',
              'en-US': '03. Meta Tag Pipeline',
            })}
          </span>
          <span className="font-mono-tabular text-[11.5px] text-[var(--gsc-ink-muted)]">
            {calibrationCount} / 3
          </span>
        </div>

        {metaTags.length === 0 ? (
          <p className="mt-2.5 text-[13px] text-[var(--gsc-ink-muted)]">
            {L({
              'zh-CN': '待构建完成后自动归类标签…',
              'zh-TW': '待建構完成後自動歸類標籤…',
              'en-US': 'Tags will resolve once synthesis begins…',
            })}
          </p>
        ) : (
          <p className="mt-2.5 text-[13.5px] leading-[1.75] text-[var(--gsc-ink-secondary)]">
            {metaTags.map((tag, i) => (
              <React.Fragment key={tag}>
                <span
                  style={{ animationDelay: `${Math.min(i * 45, 220)}ms` }}
                  className="gsc-profile-line-enter inline-block font-medium text-[var(--gsc-ink-primary)] underline decoration-[var(--cf-orange)]/40 decoration-1 underline-offset-4"
                >
                  {tag}
                </span>
                {i < metaTags.length - 1 && (
                  <span aria-hidden="true" className="mx-2 text-[var(--gsc-ink-muted)]">
                    ·
                  </span>
                )}
              </React.Fragment>
            ))}
          </p>
        )}
      </section>

      {/* Block 4: Companion Signature Footer */}
      <section className="relative overflow-hidden pt-4">
        {renderSectionSweep('companion')}
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[12.5px]">
          <div className="flex items-baseline gap-2">
            <span className="text-[var(--gsc-ink-muted)]">
              {L({
                'zh-CN': '同行伴灵',
                'zh-TW': '同行伴靈',
                'en-US': 'Companion',
              })}
            </span>
            <span
              key={cleanPartner}
              className="gsc-profile-line-enter font-semibold text-[var(--gsc-tau)]"
            >
              {cleanPartner}
            </span>
          </div>

          <span className="text-[12px] text-[var(--gsc-ink-muted)]">
            {L({
              'zh-CN': '角色与模型挡位可在进入工作台后设置',
              'zh-TW': '角色與模型檔位可在進入工作台後設定',
              'en-US': 'Role & model tiers configurable in Settings later',
            })}
          </span>
        </div>
      </section>
    </aside>
  );
};
