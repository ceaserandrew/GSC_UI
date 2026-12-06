import type { AppLanguage } from '../types/gsc';

// 演示基准时间固定为 2026-11-30T11:20:00.000Z，保证所有相对时间稳定可读
export const DEMO_BASE_NOW_MS = new Date('2026-11-30T11:20:00.000Z').getTime();

let currentLang: AppLanguage = 'zh-CN';
let currentDateFormat: 'relative' | 'absolute' = 'relative';

export function setTimeDisplayConfig(
  language: AppLanguage,
  dateFormat: 'relative' | 'absolute'
) {
  currentLang = language;
  currentDateFormat = dateFormat;
}

export function formatRelativeTime(isoString: string): string {
  if (currentDateFormat === 'absolute') {
    return formatShortDate(isoString);
  }

  const targetMs = new Date(isoString).getTime();
  if (Number.isNaN(targetMs)) {
    return currentLang === 'en-US' ? 'just now' : currentLang === 'zh-TW' ? '剛剛' : '刚刚';
  }

  const diffSec = Math.max(0, Math.floor((DEMO_BASE_NOW_MS - targetMs) / 1000));
  if (diffSec < 60) {
    return currentLang === 'en-US' ? 'just now' : currentLang === 'zh-TW' ? '剛剛' : '刚刚';
  }

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return currentLang === 'en-US'
      ? `${diffMin}m ago`
      : currentLang === 'zh-TW'
      ? `${diffMin} 分鐘前`
      : `${diffMin} 分钟前`;
  }

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return currentLang === 'en-US'
      ? `${diffHours}h ago`
      : currentLang === 'zh-TW'
      ? `${diffHours} 小時前`
      : `${diffHours} 小时前`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return currentLang === 'en-US' ? 'yesterday' : '昨天';
  }
  if (diffDays < 30) {
    return currentLang === 'en-US'
      ? `${diffDays}d ago`
      : `${diffDays} 天前`;
  }

  return isoString.slice(0, 10);
}

export function nowIsoString(): string {
  // 新操作统一锚定在基准时间附近以维持演示相对时间合理性
  return new Date(DEMO_BASE_NOW_MS).toISOString();
}

export function formatShortDate(isoString: string): string {
  return isoString.slice(0, 16).replace('T', ' ');
}
