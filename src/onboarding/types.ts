import type React from 'react';

export type OnboardingLanguage = 'zh-CN' | 'zh-TW' | 'en-US';

export type OnboardingStageId = 'connect' | 'synthesize' | 'calibrate' | 'homecoming';

export type OnboardingPlatformId =
  | 'x'
  | 'chatgpt'
  | 'claude'
  | 'substack'
  | 'notion'
  | 'obsidian';

export interface OnboardingPlatformMeta {
  id: OnboardingPlatformId;
  name: string;
  shortHint: string;
  placeholder: string;
  defaultHandle: string;
  primaryGrid: boolean;
  inferredTrait: string;
  inferredTag: string;
}

export interface CalibrationOption {
  id: string;
  label: string;
  detail: string;
  profileLine: string;
  metaTag: string;
  tauReaction: string;
}

export interface CalibrationQuestion {
  id: string;
  index: number;
  prompt: string;
  tauPromptSpeech: string;
  options: CalibrationOption[];
}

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

export interface OnboardingCompletionPayload {
  companionName: string;
  connectedPlatforms: ConnectedOriginEntry[];
  coordinatesInput: string;
  acceptedInferences: Array<{ id: string; text: string; source: string }>;
  selectedMetaTags: string[];
}

export interface OnboardingPassportSummary {
  companionName: string;
  profileLines: ProfileTraitLine[];
  metaTags: string[];
}

export interface OnboardingViewProps {
  /** Active display name shown on Stage 1 and in the right-hand Context Note */
  userName: string;
  /** Initial companion name before user edits (defaults to "Tau") */
  initialCompanionName?: string;
  /** Current UI language */
  language: OnboardingLanguage;
  /** Current color theme */
  theme: 'light' | 'dark';
  /** Toggle between light and dark mode */
  onToggleTheme: () => void;
  /** Optional custom language switch rendered in the top-right header */
  headerLanguageSlot?: React.ReactNode;
  /** Called when the user finishes Onboarding and enters the workspace */
  onComplete: (payload: OnboardingCompletionPayload) => void;
  /** Called when the user skips Onboarding */
  onSkip: () => void;
  /** Optional handler to copy the generated Context Passport with host context */
  onCopyPassport?: (summary: OnboardingPassportSummary) => Promise<void> | void;
}
