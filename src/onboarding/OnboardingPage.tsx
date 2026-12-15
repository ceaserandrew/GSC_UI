import React, { useCallback } from 'react';
import { LanguageQuickSwitch } from '../components/i18n/LanguageQuickSwitch';
import { emitTactileToast } from '../components/ui/Primitives';
import { pickLang, useI18n } from '../i18n/locale';
import { navigate } from '../router';
import { gscActions, useGscStore } from '../store/store';
import { buildContextPassport } from '../utils/passport';
import { OnboardingView } from './OnboardingView';
import type {
  OnboardingCompletionPayload,
  OnboardingPassportSummary,
} from './types';

export const OnboardingPage: React.FC = () => {
  const store = useGscStore();
  const { language } = useI18n();

  const currentUser =
    store.users.find((u) => u.id === store.loggedInUserId) ?? store.users[0];
  const displayName =
    currentUser?.name === 'Ceaser' ? 'Ceaser' : currentUser?.name || 'Ceaser';

  const handleToggleTheme = useCallback(() => {
    gscActions.updateSettings({
      theme: store.settings.theme === 'dark' ? 'light' : 'dark',
    });
  }, [store.settings.theme]);

  const handleComplete = useCallback((payload: OnboardingCompletionPayload) => {
    gscActions.completeOnboardingWithProfile(payload);
    navigate('/');
  }, []);

  const handleSkip = useCallback(() => {
    gscActions.completeOnboarding();
    navigate('/');
  }, []);

  const handleCopyPassport = useCallback(
    async ({ companionName, profileLines, metaTags }: OnboardingPassportSummary) => {
      const base = buildContextPassport(store, {
        scopeClusterId: 'all',
        format: 'prompt',
      });
      const supplement = [
        `\n\n[GSC Onboarding · Partner: ${companionName}]`,
        metaTags.length > 0 ? `Meta Tags: ${metaTags.join(' · ')}` : null,
        ...profileLines.map((line) => `- ${line.text}`),
      ]
        .filter(Boolean)
        .join('\n');

      await navigator.clipboard.writeText(`${base.content}${supplement}`);
      emitTactileToast(
        pickLang(language, {
          'zh-CN': '已复制 Context Passport',
          'zh-TW': '已複製 Context Passport',
          'en-US': 'Copied Context Passport',
        }),
        'success'
      );
    },
    [store, language]
  );

  return (
    <OnboardingView
      userName={displayName}
      initialCompanionName={store.settings.companionName || 'Tau'}
      language={language}
      theme={store.settings.theme}
      onToggleTheme={handleToggleTheme}
      headerLanguageSlot={<LanguageQuickSwitch compact />}
      onComplete={handleComplete}
      onSkip={handleSkip}
      onCopyPassport={handleCopyPassport}
    />
  );
};
