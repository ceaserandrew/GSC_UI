import React from 'react';
import {
  BookOpen,
  Calendar,
  Flame,
  Inbox,
  ListChecks,
  Newspaper,
  Radar,
  ShieldAlert,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import type {
  AutomationAccentColor,
  AutomationCategory,
  AutomationIconKey,
  ProposalType,
} from '../../types/gsc';

export const AUTOMATION_CATEGORY_LABELS: Record<AutomationCategory, string> = {
  gsc_pipeline: 'GSC 知识管线',
  news: '新闻',
  research: '研究',
  productivity: '生产力',
};

export const AUTOMATION_ACCENT_BG_MAP: Record<AutomationAccentColor, string> = {
  orange: 'bg-[#0285FF] text-white',
  blue: 'bg-[#0284C7] text-white',
  tau: 'bg-[#E35D94] text-white',
  emerald: 'bg-[#059669] text-white',
  amber: 'bg-[#4F46E5] text-white',
  rose: 'bg-[#EC2678] text-white',
};

export const AUTOMATION_ICON_CHOICES: Array<{
  key: AutomationIconKey;
  label: string;
}> = [
  { key: 'radar', label: '哨兵扫描' },
  { key: 'shield', label: '冲突守护' },
  { key: 'sparkles', label: '画像演化' },
  { key: 'inbox', label: '入库分流' },
  { key: 'sun', label: '每日早报' },
  { key: 'newspaper', label: '资讯提炼' },
  { key: 'book', label: '文献对齐' },
  { key: 'calendar', label: '日程节奏' },
];

export const PROPOSAL_OUTPUT_OPTIONS: Array<{
  kind: ProposalType;
  label: string;
  hint: string;
}> = [
  {
    kind: 'tag',
    label: '摘要与标签核验提案',
    hint: '为相关材料追加巡检标签与要点结论，不改动原文档正文',
  },
  {
    kind: 'definition',
    label: 'Cluster 定义校准提案',
    hint: '发现新风险或路线偏离时，建议修订目标项目的核心定位定义',
  },
  {
    kind: 'group',
    label: '自动归类归属提案',
    hint: '为新捕获的零散材料推荐归属 Cluster，待你一键采用',
  },
  {
    kind: 'portrait',
    label: 'Personal Model 画像提案',
    hint: '向你的个人模型提交新观测到的协作习惯或认知偏好节点',
  },
];

export function renderAutomationGlyph(
  icon: AutomationIconKey,
  className = 'h-4 w-4'
) {
  switch (icon) {
    case 'shield':
      return <ShieldAlert className={className} strokeWidth={2.2} />;
    case 'sparkles':
      return <Sparkles className={className} strokeWidth={2.2} />;
    case 'sun':
      return <Sun className={className} strokeWidth={2.2} />;
    case 'flame':
      return <Flame className={className} strokeWidth={2.2} />;
    case 'newspaper':
      return <Newspaper className={className} strokeWidth={2.2} />;
    case 'calendar':
      return <Calendar className={className} strokeWidth={2.2} />;
    case 'inbox':
      return <Inbox className={className} strokeWidth={2.2} />;
    case 'checklist':
      return <ListChecks className={className} strokeWidth={2.2} />;
    case 'book':
      return <BookOpen className={className} strokeWidth={2.2} />;
    case 'radar':
      return <Radar className={className} strokeWidth={2.2} />;
    default:
      return <Zap className={className} strokeWidth={2.2} />;
  }
}
